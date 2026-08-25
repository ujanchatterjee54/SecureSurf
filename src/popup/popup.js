/**
 * @fileoverview Main script for the extension's popup interface.
 * Handles UI interactions, displays site security classifications,
 * and allows users to manage session and database states.
 */

import { Classifier } from '../security/classifier.js';
import { UserDB } from '../database/user_db.js';
import { SessionManager } from '../sessions/session_manager.js';

/**
 * Initializes the popup UI by binding event listeners to static elements,
 * fetching the current active tab, determining its classification,
 * and dynamically updating the UI to reflect its safety status.
 *
 * @async
 * @function init
 * @returns {Promise<void>} Resolves when initialization and DOM manipulation are complete.
 */
async function init() {
  // Bind static buttons first so they work on restricted pages (e.g. chrome:// URLs)
  // These event listeners open extension-specific UI pages in new tabs.
  document.getElementById('btn-manage').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/database/ui.html') });
  });

  document.getElementById('btn-sessions').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/sessions/sessions.html') });
  });

  /**
   * Displays a temporary floating notification in the popup.
   *
   * @function showNotification
   * @param {string} message - The text message to display.
   * @param {boolean} [isError=false] - Whether the notification represents an error state. 
   *                                    Changes the background color (red for error, green for success).
   */
  function showNotification(message, isError = false) {
    const notif = document.getElementById('notification');
    notif.innerText = message;
    notif.style.display = 'block';
    // Use red background for errors, green for success
    notif.style.backgroundColor = isError ? '#D32F2F' : '#4CAF50';
    // Hide the notification automatically after 3 seconds
    setTimeout(() => { notif.style.display = 'none'; }, 3000);
  }

  // Event listener for saving the current browser session
  document.getElementById('btn-save-session').addEventListener('click', async () => {
    // Auto-generate name to avoid blocking prompt(), using locale time for uniqueness
    const name = `Session ${new Date().toLocaleString()}`;
    // Save current window's tabs to local storage
    const success = await SessionManager.saveCurrentSession(name);
    // Notify the user based on whether saving was successful or if no valid tabs were found
    if (success) {
      showNotification("Session saved successfully!");
    } else {
      showNotification("Failed to save session (No valid tabs).", true);
    }
  });

  // Event listener for launching an existing saved session
  document.getElementById('btn-launch-session').addEventListener('click', async () => {
    const sessions = await SessionManager.getSessions();
    // Edge case: No sessions saved yet
    if (sessions.length === 0) {
      showNotification("No sessions exist to launch.", true);
    } 
    // Edge case: Exactly one session saved, launch it directly to save a click
    else if (sessions.length === 1) {
      SessionManager.launchSession(sessions[0].id);
    } 
    // Multiple sessions: Open the Session Manager UI in a new tab so the user can choose
    else {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/sessions/sessions.html') });
    }
  });

  // Query Chrome API to get the currently active tab in the focused window
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  // Edge case: Extension popup opened without an active tab (rare but possible in specific environments)
  if (!tabs || tabs.length === 0) return;
  const currentTab = tabs[0];
  const url = currentTab.url;

  // Edge case: Internal Chrome pages or other extension pages cannot be classified/injected
  if (!url || url.startsWith('chrome://') || url.startsWith('chrome-extension://')) {
    document.getElementById('status-icon').innerText = 'ℹ️';
    document.getElementById('status-text').innerText = 'Internal or Protected Page';
    // Stop further classification logic
    return;
  }

  // Extract the domain name from the active tab's URL
  const domain = Classifier.getDomain(url);
  // Update the UI to show the current domain being analyzed
  document.getElementById('domain-name').innerText = domain;

  // Run the classification logic to determine site safety
  const classification = await Classifier.classify(url);
  
  // Cache DOM elements that will be modified based on classification results
  const iconEl = document.getElementById('status-icon');
  const textEl = document.getElementById('status-text');
  const reasonEl = document.getElementById('reason-text');
  const btnAllow = document.getElementById('btn-allow');
  const btnBlock = document.getElementById('btn-block');

  // Display the detailed reason provided by the Classifier
  reasonEl.innerText = classification.reason;

  // Flow: Safe Category
  if (classification.category === 'safe') {
    iconEl.innerText = '✓';
    iconEl.className = 'icon safe'; // Applies specific CSS styling
    textEl.innerText = 'Safe';
    textEl.className = 'safe';
    // Allow users to block a site even if it is considered safe
    btnBlock.style.display = 'block';
  } 
  // Flow: Suspicious Category
  else if (classification.category === 'suspicious') {
    iconEl.innerText = '⚠️';
    iconEl.className = 'icon suspicious';
    textEl.innerText = 'Potentially Suspicious';
    textEl.className = 'suspicious';
    // Show both Allow and Block buttons so user can decide explicitly
    btnAllow.style.display = 'block';
    btnBlock.style.display = 'block';
  } 
  // Flow: Unsafe Category
  else if (classification.category === 'unsafe') {
    iconEl.innerText = '🛑';
    iconEl.className = 'icon unsafe';
    textEl.innerText = 'Unsafe';
    textEl.className = 'unsafe';
    // No Allow/Block buttons shown here
  }

  // Event listener to explicitly allow the current domain
  btnAllow.addEventListener('click', async () => {
    // Adds domain to the UserDB whitelist
    await UserDB.allowDomain(domain, "Allowed via popup");
    // Close popup immediately after action
    window.close();
  });

  // Event listener to explicitly block the current domain
  btnBlock.addEventListener('click', async () => {
    // Adds domain to the UserDB blacklist
    await UserDB.blockDomain(domain, "Blocked via popup");
    window.close();
  });
}

// Wait for the DOM content to fully load before initializing the popup script
document.addEventListener('DOMContentLoaded', init);
