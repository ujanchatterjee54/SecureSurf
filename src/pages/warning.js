/**
 * @fileoverview Logic for the warning page shown when a user attempts to visit
 * a suspicious or unsafe website. Allows users to back out, proceed temporarily,
 * or add the site to a permanent allowlist.
 */

import { Classifier } from '../security/classifier.js';
import { UserDB } from '../database/user_db.js';

/**
 * Initializes the warning page. Parses query parameters to identify the target URL,
 * re-evaluates or retrieves classification details, and updates the DOM to
 * warn the user accordingly.
 *
 * @async
 * @function init
 * @returns {Promise<void>} Resolves when the warning UI is fully rendered and listeners are attached.
 */
async function init() {
  // Extract target URL from query parameters
  const urlParams = new URLSearchParams(window.location.search);
  const targetUrl = urlParams.get('target');
  
  // Edge case: If the warning page is loaded directly without a target URL parameter
  if (!targetUrl) {
    document.getElementById('warning-title').innerText = "Error";
    document.getElementById('warning-subtitle').innerText = "No target URL specified.";
    return;
  }

  // Re-run the classifier to fetch up-to-date data for the target URL
  let classification = await Classifier.classify(targetUrl);
  // Extract the domain name for display and allowlisting purposes
  const domain = Classifier.getDomain(targetUrl);

  // Check if a specific override reason was passed in the query params
  // (e.g., from a Service Worker that has its own blocking logic)
  const overrideReason = urlParams.get('reason');
  if (overrideReason) {
    // Force a suspicious classification to ensure the warning is shown with the specific reason
    classification = {
      category: 'suspicious',
      reason: overrideReason
    };
  }

  // Edge case: If the user reloads the warning page after having removed the block 
  // or allowlisted the domain elsewhere, instantly redirect them to the target
  if (classification.category === 'safe') {
    window.location.href = targetUrl;
    return;
  }

  // Update DOM elements with the domain name and the reason for the block/warning
  document.getElementById('domain-name').innerText = domain;
  document.getElementById('reason-text').innerText = classification.reason;

  // Cache container elements for applying theme-specific classes
  const container = document.getElementById('warning-container');
  const title = document.getElementById('warning-title');
  const subtitle = document.getElementById('warning-subtitle');

  // Apply styling and text based on the severity of the classification
  if (classification.category === 'unsafe') {
    // Flow: Unsafe/Dangerous site
    container.classList.add('unsafe');
    title.innerText = "Unsafe Website Blocked";
    title.style.color = "var(--unsafe-color)"; // Uses CSS variable for color
    subtitle.innerText = "This website has been classified as highly dangerous.";
  } else if (classification.category === 'suspicious') {
    // Flow: Potentially suspicious site
    container.classList.add('suspicious');
    title.innerText = "Potentially Suspicious";
    title.style.color = "var(--suspicious-color)";
    subtitle.innerText = "This website exhibits suspicious characteristics.";
  }

  // Optional indicators (e.g., specific phishing signs, malformed URLs, missing SSL)
  // If the classifier returns specific indicators, display them in a list
  if (classification.indicators && classification.indicators.length > 0) {
    document.getElementById('indicators-container').style.display = 'block';
    const list = document.getElementById('indicators-list');
    
    classification.indicators.forEach(ind => {
      const li = document.createElement('li');
      li.innerText = ind;
      list.appendChild(li);
    });
  }

  // --- Button Event Listeners ---

  /**
   * Action: Go back to safety
   * Attempts to navigate to the previous page in history.
   * If there is no history (e.g., opened in a new tab), it closes the tab.
   */
  document.getElementById('btn-back').addEventListener('click', () => {
    // Try to go back; history.length > 1 implies there is a previous page
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close(); // Edge case: Opened in a fresh tab, no history
    }
  });

  /**
   * Action: Continue to site (Temporary/One-time bypass)
   * Asks for confirmation and then redirects the user.
   */
  document.getElementById('btn-continue').addEventListener('click', () => {
    // Adjust confirmation message severity based on classification
    const confirmMsg = classification.category === 'unsafe' 
      ? "WARNING: This site is known to be dangerous. Are you sure you want to continue?"
      : "Are you sure you want to proceed to this suspicious site?";
    
    if (confirm(confirmMsg)) {
      // Temporarily allow this session? For simplicity, we just redirect.
      // But the service worker will block it again on navigation!
      // Therefore, we MUST add it to User Allowed DB to let the request through the extension's interceptor.
      UserDB.allowDomain(domain, "User explicitly allowed from warning page").then(() => {
        window.location.href = targetUrl;
      });
    }
  });

  /**
   * Action: Permanently allow site
   * Adds the domain to the permanent allowlist and redirects.
   */
  document.getElementById('btn-allow').addEventListener('click', async () => {
    if (confirm(`Permanently allow ${domain}?`)) {
      // Save to whitelist database
      await UserDB.allowDomain(domain, "User explicitly allowed");
      // Redirect to the originally requested page
      window.location.href = targetUrl;
    }
  });
}

// Wait for the DOM content to fully load before initializing the warning page script
document.addEventListener('DOMContentLoaded', init);
