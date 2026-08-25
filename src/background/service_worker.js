/**
 * @fileoverview Background service worker for the SecureSurf extension.
 * Handles navigation events, redirect tracking, error handling, and message passing.
 * Integrates with the Classifier to analyze URLs and block malicious sites.
 */

import { Classifier } from '../security/classifier.js';
import { ContentScriptManager } from '../content/hover.js';

/** 
 * Tracks the number of redirects per tab to detect potential redirect loops or malicious routing.
 * @type {Map<number, number>} 
 */
const redirectMap = new Map(); // tabId -> count

/** 
 * Maximum allowed consecutive redirects before warning the user.
 * @constant {number} 
 */
const REDIRECT_THRESHOLD = 8;

/**
 * Intercepts navigation requests before they occur.
 * Analyzes the destination URL using the Classifier. If classified as 'unsafe' or 'suspicious',
 * it redirects the user to a warning page and stores the context in session storage.
 * Otherwise, it updates the extension badge to indicate a safe status.
 *
 * @param {chrome.webNavigation.WebNavigationParentedCallbackDetails} details - Details about the navigation event.
 */
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  // Only process top-level frame navigations (frameId 0) to avoid blocking subframes (iframes) unnecessarily
  if (details.frameId !== 0) return;

  const url = details.url;
  
  // Ignore internal extension pages and chrome native URLs
  if (url.startsWith('chrome-extension://') || url.startsWith('chrome://')) return;

  // Asynchronously classify the target URL for potential security threats
  const classification = await Classifier.classify(url);

  if (classification.category === 'unsafe' || classification.category === 'suspicious') {
    /** 
     * Data object storing context about the blocked navigation.
     * Saved to session storage so the warning page can read and display it.
     */
    const warningData = {
      url: url,
      classification: classification,
      tabId: details.tabId
    };
    
    // Construct the URL for the extension's warning page, passing the original target as a query param
    const warningUrl = chrome.runtime.getURL(`src/pages/warning.html?target=${encodeURIComponent(url)}`);
    
    // Redirect the tab to the warning page
    chrome.tabs.update(details.tabId, { url: warningUrl });
    
    // Persist the warning data for retrieval by the warning page
    chrome.storage.session.set({ [url]: warningData });
  } else {
    // URL is safe; update the extension badge to show a green checkmark
    chrome.action.setBadgeText({ text: '✓', tabId: details.tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#28a745', tabId: details.tabId });
  }
});

// Redirect tracking

/**
 * Monitors committed navigations to track the number of server/client-side redirects.
 * Excessive redirects can be a symptom of malicious activity (e.g., evasion techniques).
 *
 * @param {chrome.webNavigation.WebNavigationTransitionCallbackDetails} details - Details about the committed navigation.
 */
chrome.webNavigation.onCommitted.addListener(async (details) => {
  // Only track redirects for the top-level frame
  if (details.frameId !== 0) return;
  
  // Check if the navigation was caused by a server or client redirect
  if (details.transitionQualifiers && 
     (details.transitionQualifiers.includes('server_redirect') || details.transitionQualifiers.includes('client_redirect'))) {
    
    // Increment the redirect count for the current tab
    let count = redirectMap.get(details.tabId) || 0;
    count++;
    redirectMap.set(details.tabId, count);

    // If redirects exceed the threshold, intercept and warn the user
    if (count > REDIRECT_THRESHOLD) {
      const warningUrl = chrome.runtime.getURL(`src/pages/warning.html?target=${encodeURIComponent(details.url)}&reason=Excessive+Redirects`);
      chrome.tabs.update(details.tabId, { url: warningUrl });
    }
  }
});

/**
 * Cleans up redirect tracking data once a navigation successfully completes,
 * and injects the hover analysis script into the page.
 *
 * @param {chrome.webNavigation.WebNavigationFramedCallbackDetails} details - Details about the completed navigation.
 */
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId === 0) {
    // Reset redirect count for the tab since navigation finished
    redirectMap.delete(details.tabId);
    
    // Inject hover script into standard web pages (ignoring internal extension/chrome pages)
    if (!details.url.startsWith('chrome-extension://') && !details.url.startsWith('chrome://')) {
      ContentScriptManager.injectHoverScript(details.tabId);
    }
  }
});

/**
 * Cleans up redirect tracking memory when a tab is closed.
 *
 * @param {number} tabId - The ID of the closed tab.
 */
chrome.tabs.onRemoved.addListener((tabId) => {
  redirectMap.delete(tabId);
});

// Error Detection

/**
 * Catches network errors that occur during navigation and redirects to a custom error page.
 *
 * @param {chrome.webNavigation.WebNavigationErrorCallbackDetails} details - Details about the navigation error.
 */
chrome.webNavigation.onErrorOccurred.addListener((details) => {
  // Only handle errors for the top-level frame
  if (details.frameId !== 0) return;
  
  // Skip if it was cancelled explicitly by the user or extension (e.g., closing a loading tab)
  if (details.error === 'net::ERR_ABORTED') return;

  // Redirect to a custom error page displaying the specific network error
  const errorUrl = chrome.runtime.getURL(`src/pages/error.html?error=${encodeURIComponent(details.error)}`);
  chrome.tabs.update(details.tabId, { url: errorUrl });
});

/**
 * Listens for messages from content scripts (like the hover script).
 * When a user hovers over a link, it receives the URL, classifies it,
 * and updates the extension icon badge to warn the user if the link is malicious.
 *
 * @param {any} message - The message object sent from the content script.
 * @param {chrome.runtime.MessageSender} sender - Information about the sender (tab, frame, etc.).
 * @param {function} sendResponse - Callback function to send a response back.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'hover_link' && message.url) {
    Classifier.classify(message.url).then(classification => {
      // Update badge to stop sign for unsafe links
      if (classification.category === 'unsafe') {
         chrome.action.setBadgeText({ text: '🛑', tabId: sender.tabId });
         chrome.action.setBadgeBackgroundColor({ color: '#d32f2f', tabId: sender.tabId });
      } 
      // Update badge to warning sign for suspicious links
      else if (classification.category === 'suspicious') {
         chrome.action.setBadgeText({ text: '⚠️', tabId: sender.tabId });
         chrome.action.setBadgeBackgroundColor({ color: '#f57c00', tabId: sender.tabId });
      }
    });
  }
});
