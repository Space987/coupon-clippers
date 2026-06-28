# Universal Coupon Code Tester

A vanilla JavaScript utility designed to run directly in the browser's Developer Tools to test coupon codes on e-commerce checkout and cart pages. 

It works by generating hundreds of potential coupon permutations and testing them seamlessly in the background without reloading the page.

## Features

- **Platform Auto-Detection:** Automatically identifies the underlying e-commerce platform to target the correct input fields and Apply buttons. Supports:
  - Shopify
  - WooCommerce
  - Salesforce Commerce Cloud (SFCC)
  - BigCommerce
  - Magento
  - Generic / Custom Sites
- **Dynamic Code Generation:** Generates an extensive list of codes based on common patterns (e.g., `SAVE20`, `SPRING24`, `FREESHIPPING`).
- **No Page Reloads:** Intercepts the checkout form and uses background `fetch` requests to submit codes, preventing the page from refreshing and slowing down the process.
- **Concurrent Execution:** Designed to be run in sections across multiple tabs simultaneously to drastically reduce testing time.
- **Local Persistence:** Saves all results (Working, Failed, Unknown) to `localStorage` so data isn't lost if the tab closes.

## Setup & Usage

This script is meant to be run as a Snippet in your browser's Developer Tools.

1. **Copy the Code:** Copy the entire contents of `couponCode.js`.
2. **Open DevTools:** Navigate to your target e-commerce cart or checkout page (ensure you have an item in your cart). Open Developer Tools (`F12` or `Ctrl+Shift+I`).
3. **Create a Snippet:**
   - Go to the **Sources** tab.
   - On the left sidebar, click on the **Snippets** tab (you may need to click the `>>` icon if it's hidden).
   - Click **+ New snippet**.
   - Name it something like `CouponTester`.
4. **Paste and Save:** Paste the code into the editor and save it (`Ctrl+S`).
5. **Run the Script:** Right-click the snippet name and select **Run**, or press `Ctrl+Enter`.

## Configuration Options

At the top of `couponCode.js`, you can modify the `CONFIG` object to suit your needs:

```javascript
const CONFIG = {
  SECTION_INDEX:  0,      // Change this from 0 to 6 if running across multiple tabs
  TOTAL_SECTIONS: 7,      // How many chunks the code list is divided into
  DELAY_MS:       700,    // Milliseconds to wait between fetch attempts
  STORAGE_KEY:    'coupon_results', // Key used for localStorage
};
```

### Running in Parallel (Multiple Tabs)
To speed up testing, you can open the checkout page in 7 different tabs. 
In Tab 1, leave `SECTION_INDEX` as `0` and run the script.
In Tab 2, change `SECTION_INDEX` to `1` and run the script.
Repeat this for all tabs to test the entire code list in a fraction of the time.

## Reading the Results

The script logs its progress live in the DevTools **Console**. 

At any time, or after the script finishes, you can type the following command into the DevTools Console to print a clean table of all working and ambiguous codes found across all sections:

```javascript
printSavedResults()
```

## How It Works Under the Hood

1. **Detection:** Analyzes the page's HTML and URL to determine the platform.
2. **Targeting:** Finds the coupon input box and "Apply" button using platform-specific CSS selectors, falling back to universal selectors if necessary.
3. **Simulation:** Triggers React/Vue-friendly `input` and `change` events to simulate a user typing the code.
4. **Submission:** Submits the code using a background POST request (`fetch`) directly to the form's action endpoint or a dedicated AJAX URL (like in WooCommerce).
5. **Analysis:** Reads the HTML response from the server and checks it against dictionaries of known "success" phrases (e.g., `"discount applied"`) and "fail" phrases (e.g., `"invalid code"`).
