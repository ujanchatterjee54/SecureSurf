/**
 * @fileoverview Cosmetic Ad Blocker (Element Hider).
 * Injects CSS rules into the page to forcefully hide elements that match known ad structures.
 */

/**
 * A comprehensive list of CSS selectors targeting common ad-related elements.
 * These selectors target class names, IDs, data attributes, and iframes
 * typically used by ad networks (e.g., Google Ads, Taboola, Outbrain).
 * @type {string[]}
 */
const adSelectors = [
  '[class*="ad-container"]',
  '[class*="ad-slot"]',
  '[class*="advertisement"]',
  '[id*="google_ads_iframe"]',
  '[id*="taboola-"]',
  '[id*="outbrain_widget"]',
  '.sponsored-post',
  '.promo-banner',
  'iframe[src*="doubleclick.net"]',
  'iframe[name*="google_ads_iframe"]',
  'div[data-ad-unit]',
  'div[data-ad-client]',
  'div[class*="native-ad"]',
  'ins.adsbygoogle',
  '.ad_placeholder',
  '.video-ad-container'
];

/**
 * Injects a cosmetic filter (CSS stylesheet) into the document to visually hide ads.
 * This function dynamically creates a <style> tag applying extreme hiding properties
 * (like display: none !important) to all elements matching the \`adSelectors\` list.
 */
function injectCosmeticFilter() {
  // Prevent duplicate injections if the stylesheet already exists
  if (document.getElementById('securesurf-adblock-style')) return;
  
  // Create a new style element to hold our ad-blocking CSS rules
  const style = document.createElement('style');
  style.id = 'securesurf-adblock-style';
  
  // Construct the CSS string.
  // Combines all selectors separated by commas and applies strict hiding rules.
  // Using '!important' ensures these rules override any site-specific styling.
  style.textContent = `
    ${adSelectors.join(',\n    ')} {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      width: 0px !important;
      height: 0px !important;
      pointer-events: none !important;
    }
  `;
  
  // Safely append the style tag to the document <head>.
  // If <head> is not yet parsed, wait for the DOMContentLoaded event.
  if (document.head) {
    document.head.appendChild(style);
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      document.head.appendChild(style);
    });
  }
}

// Initial execution to hide ads as early as possible
injectCosmeticFilter();

/**
 * MutationObserver to ensure the ad-blocking stylesheet persists.
 * Many modern single-page applications (SPAs) or dynamic scripts might
 * rewrite or clear the DOM (including the <head>), which would remove our injected stylesheet.
 * This observer monitors the entire document tree for changes and re-injects
 * the stylesheet if it detects that our <style> tag has been removed.
 */
const observer = new MutationObserver(() => {
  // Check if our specific style tag is missing and if the head element exists
  if (!document.getElementById('securesurf-adblock-style') && document.head) {
    injectCosmeticFilter(); // Re-inject the filter to maintain ad blocking
  }
});

// Start observing the root element for any addition/removal of child nodes deep in the tree.
observer.observe(document.documentElement, { childList: true, subtree: true });
