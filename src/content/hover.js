/**
 * @fileoverview Content script manager for handling link hover events.
 * Provides functionality to inject scripts that analyze links on mouseover
 * and report them back to the background worker for security classification.
 */

// Helper function to inject hover script (Note: this string constant appears unused
// in the current implementation, as injectHoverScript uses a functional injection instead).
const HOVER_SCRIPT = `
  document.addEventListener('mouseover', (e) => {
    let target = e.target;
    while(target && target.tagName !== 'A') {
      target = target.parentElement;
    }
    if(target && target.href) {
      chrome.runtime.sendMessage({ type: 'hover_link', url: target.href });
    }
  });
`;

/**
 * Class responsible for managing content script injection.
 */
export class ContentScriptManager {
  /**
   * Programmatically injects a hover event listener into a specific tab.
   * Uses chrome.scripting.executeScript to inject a function directly into the page's context.
   *
   * @param {number} tabId - The ID of the tab where the script should be injected.
   */
  static injectHoverScript(tabId) {
    chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        // Prevent multiple injections/listeners on the same page by checking a global flag
        if (!window.__secureSurfHoverInjected) {
          window.__secureSurfHoverInjected = true;
          
          let hoverTimer;
          /**
           * Listens for mouseover events to capture hovered links.
           * Uses event delegation on the document to handle all current and future <a> tags.
           */
          document.addEventListener('mouseover', (e) => {
            // Traverse up the DOM tree to find the nearest anchor tag
            let target = e.target.closest('a');
            
            // If the user is hovering over a valid link with an href
            if (target && target.href) {
              // Clear any existing timer to reset the debounce window
              clearTimeout(hoverTimer);
              
              // Debounce the message sending by 300ms.
              // This prevents spamming the background script if the user rapidly moves their mouse across multiple links.
              hoverTimer = setTimeout(() => {
                chrome.runtime.sendMessage({ type: 'hover_link', url: target.href });
              }, 300); // 300ms debounce
            }
          });
        }
      }
    }).catch(err => console.error("Could not inject hover script:", err)); // Edge case: Injection failure (e.g., restricted URLs)
  }
}
