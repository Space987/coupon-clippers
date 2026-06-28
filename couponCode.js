// ============================================================
//  UNIVERSAL COUPON CODE TESTER
//  Works on any e-commerce checkout / cart page.
//  Auto-detects: Shopify · WooCommerce · SFCC · BigCommerce
//               Magento · and any generic site.
//
//  SETUP (one time):
//  1. Open DevTools → Sources → Snippets → New Snippet
//  2. Paste this entire file → Ctrl+S to save
//  3. Navigate to the cart/checkout page with items in cart
//  4. Run with Ctrl+Enter
//  5. Change SECTION_INDEX (0–6) per tab when running in parallel
// ============================================================

const CONFIG = {
  SECTION_INDEX:  0,      // 0–6 — change per tab
  TOTAL_SECTIONS: 7,
  DELAY_MS:       700,    // ms between attempts (no page reload = can be fast)
  STORAGE_KEY:    'coupon_results',
};

// ─────────────────────────────────────────────────────────────
// 1. PLATFORM DETECTION
// ─────────────────────────────────────────────────────────────
function detectPlatform() {
  const src  = (document.documentElement.innerHTML || '').slice(0, 80000); // first ~80k chars is enough
  const href = window.location.href;

  if (/boohoo|nastygal/i.test(href) || /boohoo/i.test(src)) return 'boohoo';
  if (/demandware|dwfrm_cart/i.test(src) || /demandware/i.test(href)) return 'sfcc';
  if (/Shopify\.|cdn\.shopify\.com|shopify-section|Shopify\.theme/i.test(src)) return 'shopify';
  if (/woocommerce|\/wc-ajax=|wp-content\/plugins\/woo/i.test(src)) return 'woocommerce';
  if (/bigcommerce|bc-sf-filter|cdn\.bc0a\.com/i.test(src)) return 'bigcommerce';
  if (/Magento|mage\/|var MAGE_/i.test(src)) return 'magento';
  return 'generic';
}

// ─────────────────────────────────────────────────────────────
// 2. PLATFORM CONFIGS
//    Each entry has input + button selectors, AJAX endpoint
//    (when the platform supports it), and phrase lists.
// ─────────────────────────────────────────────────────────────
const PLATFORMS = {
  boohoo: {
    label: 'Boohoo / BoohooMan',
    inputSelectors:   ['[data-test-id="promo-code-input"]', 'input[name="code"]'],
    buttonSelectors:  ['[data-test-id="apply-promo-code-button"]', 'button[value="addDiscountCode"]'],
    ajaxEndpoint:     null,
    successPhrases:   ['applied', 'discount', 'success', '-$'],
    failPhrases:      ['invalid', 'expired', 'not recognised', 'enter a valid code'],
  },
  sfcc: {
    label: 'Salesforce Commerce Cloud',
    inputSelectors:   ['input[name="dwfrm_cart_couponCode"]', 'input[id*="couponCode"]'],
    buttonSelectors:  ['button[name="dwfrm_cart_addCoupon"]', 'input[name="dwfrm_cart_addCoupon"]'],
    ajaxEndpoint:     null,   // use form.action — SFCC always redirects back to cart
    successPhrases:   ['coupon applied','promotion applied','discount applied','promo applied'],
    failPhrases:      ['enter a valid','not valid','not found','cannot be applied','coupon code is not'],
  },
  shopify: {
    label: 'Shopify',
    inputSelectors:   [
      'input[name="discount"]',
      'input#checkout_reduction_code',
      'input[aria-label*="discount" i]',
      'input[aria-label*="coupon" i]',
      'input[placeholder*="discount code" i]',
    ],
    buttonSelectors:  [
      'button[aria-label*="apply" i]',
      'button[id*="checkout_submit" i]',
      'button.field__input-btn',
    ],
    ajaxEndpoint:     null,
    successPhrases:   ['discount code applied','you saved','-$','— $','coupon applied'],
    failPhrases:      ['enter a valid discount code','discount has expired','isn\'t valid','doesn\'t apply'],
  },
  woocommerce: {
    label: 'WooCommerce',
    inputSelectors:   ['input[name="coupon_code"]', 'input#coupon_code'],
    buttonSelectors:  ['button[name="apply_coupon"]', '.apply-coupon', 'button.woocommerce-form-coupon__submit'],
    // WooCommerce supports a true AJAX endpoint — no reload at all on native WC
    ajaxEndpoint:     '/?wc-ajax=apply_coupon',
    buildAjaxBody:    (code, nonce) => `coupon_code=${encodeURIComponent(code)}&security=${nonce || ''}`,
    nonceKey:         'apply_coupon_nonce',   // window.wc_cart_params or inline script
    successPhrases:   ['coupon code applied','discount has been applied','your coupon was applied'],
    failPhrases:      ['coupon does not exist','coupon is not valid','minimum spend','already applied','cannot be used'],
  },
  bigcommerce: {
    label: 'BigCommerce',
    inputSelectors:   ['input[name="couponcode"]', 'input#couponcode', 'input[placeholder*="coupon" i]'],
    buttonSelectors:  ['button.coupon-btn', 'input.coupon-apply', 'button[data-bind*="coupon" i]'],
    ajaxEndpoint:     null,
    successPhrases:   ['coupon applied','you saved','discount applied'],
    failPhrases:      ['coupon code is invalid','coupon has expired','coupon not found','cannot be applied'],
  },
  magento: {
    label: 'Magento',
    inputSelectors:   ['input#coupon_code', 'input[name="coupon_code"]', 'input[id*="coupon" i]'],
    buttonSelectors:  ['button#discount-coupon-apply', 'button.action-apply', 'button[data-role="apply-coupon"]'],
    ajaxEndpoint:     null,
    successPhrases:   ['coupon code applied','your coupon was applied','discount applied'],
    failPhrases:      ['coupon code is not valid','coupon code does not apply','not applicable'],
  },
  generic: {
    label: 'Generic site',
    inputSelectors:   [],
    buttonSelectors:  [],
    ajaxEndpoint:     null,
    successPhrases:   [],
    failPhrases:      [],
  },
};

// Universal selectors — always tried after platform-specific ones
const UNIVERSAL_INPUT_SELECTORS = [
  'input[placeholder*="coupon" i]',
  'input[placeholder*="promo" i]',
  'input[placeholder*="discount" i]',
  'input[placeholder*="voucher" i]',
  'input[placeholder*="gift card" i]',
  'input[placeholder*="enter code" i]',
  'input[name*="coupon" i]',
  'input[name*="promo" i]',
  'input[name*="discount" i]',
  'input[name="code" i]',
  'input[id*="coupon" i]',
  'input[id*="promo" i]',
  'input[id*="discount" i]',
  'input[aria-label*="code" i]'
];
const UNIVERSAL_BUTTON_SELECTORS = [
  '[aria-label*="apply discount" i]',
  '[aria-label*="apply coupon" i]',
  'button[id*="apply" i]',
  'button[class*="coupon" i]',
  'button[data-testid*="coupon" i]',
  'button[data-testid*="discount" i]',
  'button[type="submit"][name*="discount" i]',
  'button[type="submit"][value*="discount" i]'
];
const UNIVERSAL_SUCCESS_PHRASES = [
  'discount applied','coupon applied','promo applied','code applied',
  'savings applied','you saved','-$','- $','savings:','promotion applied','order discount',
];
const UNIVERSAL_FAIL_PHRASES = [
  'enter a valid','invalid','not found','cannot be applied','not valid',
  'expired',"doesn't exist",'does not exist','not applicable','not eligible',
  'not recognized','already used','code is not','coupon not','promo code not',
  'please enter a coupon',
];

// ─────────────────────────────────────────────────────────────
// 3. CODE GENERATION
// ─────────────────────────────────────────────────────────────
function generateCodes() {
  const numbers = [5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100];
  const seasons = ['SPRING','SUMMER','FALL','WINTER'];
  const years   = ['24','25','26'];
  const words   = [
    'OFF','SAVE','WELCOME','FREE','NEW','SHIP','LOVE','BF','JULY',
    'FLASH','GET','GIFT','MOM','CYBER','BLACK','TEST','ADMIN',
    'EMPLOYEE','MILITARY','DEAL','SORRY','AFFILIATE','AMBASSADOR',
    'THANKYOU','STOCK','WELCOMEBACK','HEALTH','MOBILE','VIP','EXTRA',
    'TAKE','PROMO','CODE','DISCOUNT','SALE','SPECIAL',
  ];
  const staticCodes = [
    'FREESHIP','FREESHIPPING','SHIPFREE','SHIPSFREE','SHIP4FREE','FREESHIP10',
    'HALFOFF','SAVEMORE','SAVEBIG','SAVENOW','10OFF','20OFF','25OFF','30OFF',
    'SUMMERSALE','SUMMERFUN','SUMMERTIME','HELLOSPRING','SPRINGCLEAN',
    'SPRINGSALE','SPRINGTIME','FALLSALE','HELLOFALL','FALLFLASH',
    'JULY4','JULY4TH','4JULY','4THOFJULY','4THJULY',
    'CYBERMONDAY','CYBERWEEK','BLACKFRIDAY','BLACKOUT','BFCM',
    'LOVEMOM','THANKSMOM','MOMSDAY','MOMDAY','FLASHSALE','GIFTNOW',
    'WELCOME24','WELCOME25','WELCOME26',
    'WELCOMEBACK24','WELCOMEBACK25','WELCOMEBACK26',
    'NEWYEAR24','NEWYEAR25','NEWYEAR26',
    'SUMMER24','SUMMER25','SUMMER26',
    'LOVE24','LOVE25','LOVE26','BF24','BF25','BF26',
    'SPRING24','SPRING25','SPRING26','JULY24','JULY25','JULY26',
    'FALL24','FALL25','FALL26','FLASH24','FLASH25','FLASH26',
    'MOM24','MOM25','MOM26','CYBER24','CYBER25','CYBER26',
    'BLACK24','BLACK25','BLACK26',
    'BLACKFRIDAY24','BLACKFRIDAY25','BLACKFRIDAY26',
    'NEW24','NEW25','NEW26',
    'VIP10','VIP15','VIP20','VIP25','VIPONLY','VIPDEAL',
    'LOYALTY10','LOYALTY15','LOYALTY20',
    'APP10','APP15','APP20','MOBILE10','MOBILE15','MOBILE20',
    'FIRST10','FIRST15','FIRST20','FIRSTORDER','FIRSTBUY',
    'EMAIL10','EMAIL15','EMAIL20','SUBSCRIBE10','NEWSLETTER10',
  ];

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
// 4. ELEMENT FINDERS (platform-first, then universal fallback)
// ─────────────────────────────────────────────────────────────
function findInput(platformCfg) {
  for (const sel of [...platformCfg.inputSelectors, ...UNIVERSAL_INPUT_SELECTORS]) {
    const el = document.querySelector(sel);
    if (el && el.offsetParent !== null) return el; // must be visible
  }
  return null;
}

function findButton(platformCfg, inputEl) {
  // 1. Platform-specific named button
  for (const sel of platformCfg.buttonSelectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  // 2. Button inside the same form as the input
  if (inputEl) {
    const parent = inputEl.closest('form, [class*="coupon" i], [class*="promo" i], [id*="discount" i]');
    if (parent) {
      const btn = Array.from(parent.querySelectorAll('button, input[type="submit"], input[type="button"]'))
        .find(el => /apply|redeem|add|go/i.test(el.textContent + (el.value || '')));
      if (btn) return btn;
    }
  }
  // 3. Universal selectors
  for (const sel of UNIVERSAL_BUTTON_SELECTORS) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  // 4. Last resort: any "Apply" button on the page
  return Array.from(document.querySelectorAll('button'))
    .find(el => /^apply$/i.test(el.textContent.trim())) || null;
}

// ─────────────────────────────────────────────────────────────
// 5. LOCK THE FORM — stop ANY submit from reloading the page
// ─────────────────────────────────────────────────────────────
function lockFormReload(inputEl) {
  const form = inputEl?.closest('form');
  if (form) {
    form.addEventListener('submit', e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
    return form;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────
// 6. REACT / VUE SAFE INPUT SETTER
// ─────────────────────────────────────────────────────────────
function setInputValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter ? setter.call(el, value) : (el.value = value);
  el.dispatchEvent(new InputEvent('input',  { bubbles: true, composed: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

// ─────────────────────────────────────────────────────────────
// 7. COUPON SUBMISSION
//    For WooCommerce: use the dedicated AJAX endpoint.
//    For all others:  POST the form via fetch (no redirect/reload).
// ─────────────────────────────────────────────────────────────
function getWooNonce() {
  // WooCommerce embeds the nonce in a JS variable or a hidden field
  try {
    return window.wc_cart_params?.apply_coupon_nonce
        || window.woocommerce_params?.apply_coupon_nonce
        || document.querySelector('input[name="apply_coupon_nonce"]')?.value
        || '';
  } catch { return ''; }
}

async function submitCoupon(platform, platformCfg, form, inputEl, btnEl, code) {
  // ── WooCommerce native AJAX ──
  if (platform === 'woocommerce' && platformCfg.ajaxEndpoint) {
    const nonce = getWooNonce();
    const body  = `coupon_code=${encodeURIComponent(code)}&security=${nonce}`;
    try {
      const resp = await fetch(platformCfg.ajaxEndpoint, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        credentials: 'include',
      });
      return resp.ok ? await resp.text() : null;
    } catch { /* fall through to form POST */ }
  }

  // ── Universal: POST the form via fetch ──
  // Collects all hidden fields (CSRF tokens etc.) automatically
  const formData = form ? new FormData(form) : new FormData();
  formData.set(inputEl.name || 'couponCode', code);
  if (btnEl?.name) formData.set(btnEl.name, btnEl.value || '');

  const action = form?.action || window.location.href;

  try {
    const resp = await fetch(action, {
      method:      'POST',
      headers:     { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:        new URLSearchParams(formData).toString(),
      credentials: 'include',
      redirect:    'follow',
    });
    return resp.ok ? await resp.text() : null;
  } catch (e) {
    console.warn(`  fetch error for "${code}":`, e.message);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// 8. RESULT DETECTION (combines platform phrases + universal)
// ─────────────────────────────────────────────────────────────
function detectResult(html, platformCfg) {
  const t = (html || '').toLowerCase();

  const failPhrases    = [...platformCfg.failPhrases,    ...UNIVERSAL_FAIL_PHRASES];
  const successPhrases = [...platformCfg.successPhrases, ...UNIVERSAL_SUCCESS_PHRASES];

  const failed    = failPhrases.some(p => t.includes(p));
  const succeeded = successPhrases.some(p => t.includes(p));

  if (succeeded && !failed) return 'success';
  if (failed)               return 'fail';

  // Also check the live DOM for discount rows (visible without page reload on some platforms)
  const discountEl = document.querySelector(
    '[data-discount], .discount-row, .savings, .order-discount, ' +
    '[class*="coupon"][class*="saving"], [class*="promo-code"][class*="applied"]'
  );
  if (discountEl) return 'success';

  return 'unknown';
}

// ─────────────────────────────────────────────────────────────
// 9. PERSISTENCE
// ─────────────────────────────────────────────────────────────
const _load = key      => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const _save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

function printSavedResults() {
  const saved = _load(CONFIG.STORAGE_KEY) || {};
  console.log('\n📦 ALL SAVED RESULTS:');
  if (!Object.keys(saved).length) return console.log('  (none yet)');
  Object.entries(saved).forEach(([sec, { working = [], unknown = [] }]) => {
    console.log(`\n  ${sec}:  ✅ ${working.length} working   ⚠️  ${unknown.length} unknown`);
    if (working.length) console.table(working);
    if (unknown.length) { console.log('  Unknown/ambiguous:'); console.table(unknown); }
  });
}

// ─────────────────────────────────────────────────────────────
// 10. MAIN RUNNER
// ─────────────────────────────────────────────────────────────
async function autoApplyCoupons(sectionIndex = CONFIG.SECTION_INDEX) {
  const sleep       = ms => new Promise(r => setTimeout(r, ms));
  const platform    = detectPlatform();
  const platformCfg = PLATFORMS[platform];
  const allCodes    = generateCodes();
  const chunkSize   = Math.ceil(allCodes.length / CONFIG.TOTAL_SECTIONS);
  const section     = allCodes.slice(sectionIndex * chunkSize, (sectionIndex + 1) * chunkSize);

  console.log(`\n🔍 Detected platform: ${platformCfg.label} (${platform})`);
  console.log(`📍 Site: ${window.location.hostname}`);

  // ── Find elements ──
  const inputEl = findInput(platformCfg);
  const btnEl   = findButton(platformCfg, inputEl);

  if (!inputEl) {
    console.error('❌ ABORTED: No coupon input field found on this page.');
    console.log('   → Make sure you\'re on a cart/checkout page with a coupon field visible.');
    console.log('   → If the field is hidden behind a toggle/expand, click it open first.');
    return;
  }
  if (!btnEl) {
    console.error('❌ ABORTED: No Apply button found.');
    return;
  }

  console.log(`✅ Input:  ${inputEl.name || inputEl.id || inputEl.placeholder || '(found)'}`);
  console.log(`✅ Button: ${btnEl.name  || btnEl.textContent.trim().slice(0,30) || '(found)'}`);

  // ── Lock form so clicking Apply can never reload the page ──
  const form = lockFormReload(inputEl);
  console.log(form ? '🔒 Form reload locked.' : '⚠️  No <form> wrapper found — relying on fetch-only path.');

  console.log(`\n🚀 SECTION [${sectionIndex + 1}/${CONFIG.TOTAL_SECTIONS}]  |  ${section.length} codes  |  ~${Math.round(section.length * CONFIG.DELAY_MS / 60000)} min\n`);

  const results = _load(CONFIG.STORAGE_KEY) || {};
  const working = results[`section_${sectionIndex + 1}`]?.working || [];
  const unknown = results[`section_${sectionIndex + 1}`]?.unknown || [];

  for (let i = 0; i < section.length; i++) {
    const code  = section[i];
    const input = findInput(platformCfg);   // re-find — DOM can shift
    const btn   = findButton(platformCfg, input);
    if (!input || !btn) { console.error(`❌ Lost elements at #${i+1}. Stopping.`); break; }

    console.log(`[${i+1}/${section.length}] Trying: "${code}"`);

    input.focus();
    setInputValue(input, '');
    await sleep(80);
    setInputValue(input, code);
    await sleep(150);

    const html   = await submitCoupon(platform, platformCfg, form, input, btn, code);
    await sleep(CONFIG.DELAY_MS);

    const result = detectResult(html, platformCfg);

    if (result === 'success') {
      console.log(`  ✅ WORKS: "${code}"`);
      working.push(code);
    } else if (result === 'unknown') {
      console.log(`  ⚠️  UNKNOWN: "${code}" — saved for manual check`);
      unknown.push(code);
    } else {
      console.log(`  ❌ "${code}"`);
    }

    results[`section_${sectionIndex + 1}`] = { working, unknown };
    _save(CONFIG.STORAGE_KEY, results);

    setInputValue(input, '');   // clear for next round
  }

  // ── Summary ──
  console.log(`\n${'='.repeat(55)}`);
  console.log(`🏁 Section ${sectionIndex + 1} DONE — ${platformCfg.label}`);
  console.log('='.repeat(55));
  if (working.length) { console.log(`\n🎉 WORKING CODES (${working.length}):`); console.table(working); }
  else console.log('❌ No confirmed working codes this section.');
  if (unknown.length) { console.log(`\n⚠️  UNKNOWN (${unknown.length}) — verify manually:`); console.table(unknown); }
  console.log('\n💾 Run printSavedResults() to see all tabs combined.');
  console.log('='.repeat(55) + '\n');
}

// ── Available in console anytime ──
//   printSavedResults()        → all results across all tabs
//   detectPlatform()           → check what platform was detected
//   autoApplyCoupons(0)        → run/re-run a specific section

// ► GO
autoApplyCoupons(CONFIG.SECTION_INDEX);
