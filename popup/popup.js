document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('start-btn');
  const stopBtn = document.getElementById('stop-btn');
  const statusEl = document.getElementById('status');
  const workingList = document.getElementById('working-list');
  const workingCount = document.getElementById('working-count');

  // Update UI based on current state
  function updateUI(state) {
    if (state.isRunning) {
      startBtn.style.display = 'none';
      stopBtn.style.display = 'block';
      statusEl.textContent = `Testing: ${state.currentCode} (${state.currentIndex + 1}/${state.totalCodes})`;
    } else {
      startBtn.style.display = 'block';
      stopBtn.style.display = 'none';
      statusEl.textContent = state.finished ? 'Testing complete!' : 'Ready to test.';
    }

    // Render working codes
    workingList.innerHTML = '';
    workingCount.textContent = state.workingCodes.length;
    state.workingCodes.forEach(code => {
      const li = document.createElement('li');
      li.textContent = code;
      workingList.appendChild(li);
    });
  }

  // Ask background script for current state
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (response) updateUI(response);
  });

  // Listen for real-time updates from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'STATE_UPDATED') {
      updateUI(message.state);
    }
  });

  // Start button clicked
  startBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'START_TESTING' });
  });

  // Stop button clicked
  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_TESTING' });
  });
});
