// ─────────────────────────────────────────────────────────────
// CODE GENERATION
// ─────────────────────────────────────────────────────────────
function generateCodes() {
  const numbers = [5,10,15,20,25,30,35,40,45,50]; // Shortened for prototype speed
  const seasons = ['SPRING','SUMMER','FALL','WINTER'];
  const years   = ['24','25','26'];
  const words   = ['OFF','SAVE','WELCOME','FREE','NEW','SHIP','LOVE','TEST'];
  const staticCodes = ['FREESHIP','10OFF','20OFF','WELCOME10'];

  const codes = new Set(staticCodes);
  words.forEach(word => {
    codes.add(word);
    numbers.forEach(num => { codes.add(`${word}${num}`); codes.add(`${num}${word}`); });
    years.forEach(yr   => codes.add(`${word}${yr}`));
  });
  seasons.forEach(season => {
    codes.add(season);
    years.forEach(yr   => { codes.add(`${season}${yr}`); codes.add(`${yr}${season}`); });
    numbers.forEach(num => { codes.add(`${season}${num}`); codes.add(`${num}${season}`); });
  });
  return Array.from(codes);
}

// ─────────────────────────────────────────────────────────────
// STATE MANAGEMENT
// ─────────────────────────────────────────────────────────────
let state = {
  isRunning: false,
  finished: false,
  codes: generateCodes(),
  currentIndex: 0,
  workingCodes: [],
  targetTabId: null
};

// Notify the popup of state changes
function broadcastState() {
  chrome.runtime.sendMessage({ 
    type: 'STATE_UPDATED', 
    state: {
      isRunning: state.isRunning,
      finished: state.finished,
      totalCodes: state.codes.length,
      currentIndex: state.currentIndex,
      currentCode: state.codes[state.currentIndex] || '',
      workingCodes: state.workingCodes
    }
  }).catch(() => {}); // Catch error if popup is closed
}

// ─────────────────────────────────────────────────────────────
// ORCHESTRATION ENGINE
// ─────────────────────────────────────────────────────────────
function testNextCode() {
  if (!state.isRunning) return;

  if (state.currentIndex >= state.codes.length) {
    state.isRunning = false;
    state.finished = true;
    broadcastState();
    return;
  }

  const codeToTest = state.codes[state.currentIndex];
  broadcastState();

  // Send the code to the content script in the active tab
  chrome.tabs.sendMessage(state.targetTabId, { type: 'TEST_CODE', code: codeToTest }, (response) => {
    // If the content script is missing or the page is reloading, we wait.
    if (chrome.runtime.lastError) {
      console.log("Tab busy or reloading. Waiting...");
      return; 
    }
  });
}

// ─────────────────────────────────────────────────────────────
// EVENT LISTENERS
// ─────────────────────────────────────────────────────────────

// Listen for messages from Popup or Content Script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATE') {
    sendResponse({
      isRunning: state.isRunning,
      finished: state.finished,
      totalCodes: state.codes.length,
      currentIndex: state.currentIndex,
      currentCode: state.codes[state.currentIndex] || '',
      workingCodes: state.workingCodes
    });
  } 
  
  else if (message.type === 'START_TESTING') {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      state.targetTabId = tabs[0].id;
      state.isRunning = true;
      state.finished = false;
      if (state.currentIndex >= state.codes.length) {
        state.currentIndex = 0; // reset if already finished
        state.workingCodes = [];
      }
      testNextCode();
    });
  }

  else if (message.type === 'STOP_TESTING') {
    state.isRunning = false;
    broadcastState();
  }

  // Handle result from Content Script
  else if (message.type === 'TEST_RESULT') {
    if (message.result === 'success') {
      state.workingCodes.push(message.code);
    }
    
    // Move to next code
    state.currentIndex++;
    
    // Brief pause between codes so we don't spam the UI instantly
    setTimeout(() => {
      testNextCode();
    }, 1000);
  }
});

// SURVIVAL: If the tab reloads, wait for it to finish, then inject again.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (state.isRunning && tabId === state.targetTabId && changeInfo.status === 'complete') {
    console.log("Tab finished reloading. Resuming test.");
    setTimeout(() => {
      testNextCode();
    }, 2000); // Give the SPA a moment to render after the reload
  }
});
