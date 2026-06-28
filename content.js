// ─────────────────────────────────────────────────────────────
// PLATFORM CONFIGURATION & SELECTORS
// ─────────────────────────────────────────────────────────────
const PLATFORMS = {
  boohoo: {
    inputSelectors:   ['[data-test-id="promo-code-input"]', 'input[name="code"]'],
    buttonSelectors:  ['[data-test-id="apply-promo-code-button"]', 'button[value="addDiscountCode"]'],
    successPhrases:   ['applied', 'discount', 'success', '-$'],
    failPhrases:      ['invalid', 'expired', 'not recognised', 'enter a valid code'],
  },
  generic: {
    inputSelectors: [
      'input[placeholder*="enter code" i]', 'input[name="code" i]',
      'input[placeholder*="coupon" i]', 'input[placeholder*="promo" i]'
    ],
    buttonSelectors: [
      '[aria-label*="apply discount" i]', 'button[type="submit"][name*="discount" i]',
      'button[id*="apply" i]'
    ],
    successPhrases: ['discount applied','coupon applied','you saved','-$'],
    failPhrases: ['enter a valid','invalid','not found','cannot be applied','expired'],
  }
};

function detectPlatform() {
  const src = document.documentElement.innerHTML.slice(0, 50000);
  if (/boohoo|nastygal/i.test(window.location.href) || /boohoo/i.test(src)) return PLATFORMS.boohoo;
  return PLATFORMS.generic;
}

// ─────────────────────────────────────────────────────────────
// UI AUTOMATION TOOLS
// ─────────────────────────────────────────────────────────────
function findElement(selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.offsetParent !== null) return el; // Must be visible
  }
  return null;
}

function setInputValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter ? setter.call(el, value) : (el.value = value);
  el.dispatchEvent(new InputEvent('input',  { bubbles: true, composed: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

// ─────────────────────────────────────────────────────────────
// THE TESTING LOOP (Called by Background Script)
// ─────────────────────────────────────────────────────────────
async function executeTest(code) {
  const config = detectPlatform();
  const input = findElement(config.inputSelectors);
  const button = findElement(config.buttonSelectors);

  if (!input || !button) {
    console.error("Coupon Clipper: Could not find input or button. Stopping test.");
    chrome.runtime.sendMessage({ type: 'STOP_TESTING' });
    return;
  }

  // 1. Enter the code
  input.focus();
  setInputValue(input, ''); // clear old
  await new Promise(r => setTimeout(r, 100));
  setInputValue(input, code);
  await new Promise(r => setTimeout(r, 200));

  // 2. Take a snapshot of the current text on the screen
  const preClickText = document.body.innerText;

  // 3. Click the Apply Button
  button.click();

  // 4. Wait for the site to process (UI spin, network request, etc.)
  // If the page reloads here, this script dies, but the background script will catch it!
  await new Promise(r => setTimeout(r, 2500)); 

  // 5. Read the new screen text
  const postClickText = document.body.innerText.toLowerCase();
  
  // 6. Analyze the result
  let result = 'fail'; // Default to fail
  
  const failed = config.failPhrases.some(p => postClickText.includes(p.toLowerCase()));
  const succeeded = config.successPhrases.some(p => postClickText.includes(p.toLowerCase()));

  if (succeeded && !failed) {
    result = 'success';
  }

  console.log(`Tested ${code}: Result = ${result}`);

  // 7. Report back to background
  chrome.runtime.sendMessage({ type: 'TEST_RESULT', code: code, result: result });
}

// Listen for instructions from the Background Script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TEST_CODE') {
    executeTest(message.code);
    sendResponse({ received: true });
  }
});
