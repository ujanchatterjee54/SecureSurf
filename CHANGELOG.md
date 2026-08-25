# SecureSurf - Changelog & Feature Overview

This document outlines the complete feature set, architecture updates, and development milestones for the SecureSurf browser extension (CS50 Final Project).

## 🚀 Core Architecture (Manifest V3)
- **Service Worker Migration**: Fully implemented a non-persistent background service worker (`service_worker.js`) compliant with Manifest V3.
- **Top-Level ES Modules**: Configured the background script as an ES Module (`"type": "module"`) to support modern `import/export` syntax across security and database utilities.
- **Permissions Framework**: Integrated secure access to `storage`, `tabs`, `webNavigation`, `declarativeNetRequest`, and `scripting`.
- **Session Storage for Ephemeral Data**: Leveraged `chrome.storage.session` to pass context securely between the background worker and the warning page without requiring persistent storage.

## 🛡️ Security Classification Engine
- **Multi-Layered Threat Detection**: Implemented a precedence-based engine checking URLs against:
  1. **User Blocklist** (Highest Priority)
  2. **Built-in Unsafe Database** (Malware/Phishing)
  3. **User Allowlist** (Overrides Suspicious built-ins)
  4. **Built-in Suspicious Database** (Trackers/Adware)
  5. **Heuristics Analyzer** (Lowest Priority)
- **Heuristics Analyzer**: Dynamically flags raw IP addresses, excessive subdomains (e.g. `a.b.c.d.com`), deceptive brand impersonation (e.g. `google-login.com`), URL shorteners, and Punycode/Homoglyph domains (`xn--`).
- **Memory Caching**: Built an LRU-style cache to memorize classifications and prevent redundant analysis.
- **Instant Cache Invalidation**: Wired `chrome.storage.onChanged` to instantly flush the memory cache the moment a user updates their allowlist or blocklist.

## 🚧 Warning Interceptor
- **Pre-emptive Blocking**: Uses `chrome.webNavigation.onBeforeNavigate` to halt requests to malicious sites before the page loads.
- **Redirect Loop Protection**: Uses `onCommitted` to track `server_redirect` and `client_redirect` chains. Drops connections that exceed 8 consecutive redirects (evasion technique).
- **High-Fidelity Warning UI**: Displays a stark, full-screen warning (`warning.html`) detailing the exact threat indicators (e.g. "Uses Punycode").
- **Auto-Recovery**: If a user hits a warning page, uses the Database Manager to unblock the site, and reloads the warning page, the script intelligently detects the new `safe` status and auto-redirects the user to the destination.

## 🗄️ Database Management Dashboard
- **Comprehensive UI**: A full-page, modern dark-theme dashboard (`ui.html`) to manage custom security rules.
- **Tabbed Interface**: View and edit the User Allowlist and User Blocklist. Browse the Read-Only Built-In databases.
- **Quick Overrides**: Implemented an "Add to Allowlist" button directly next to built-in threats for instant testing/bypassing.
- **Real-time Search**: Instantaneous text filtering for large datasets.
- **Export Utility**: Capable of exporting any table view into `JSON`, `CSV`, or `TXT` formats.
- **Scaled Threat Intel**: Programmatically fetched and populated the built-in database with **1,108 realistic domains** (108 live malware domains from URLhaus and 1,000 trackers from the StevenBlack unified hosts list).

## 🪟 Session Manager
- **State Capture**: Can snapshot the exact URLs of all open tabs in the current window.
- **Session Restoration**: Uses `chrome.windows.create` and `chrome.tabs.create` to launch saved sessions into a brand new browser window.
- **Dashboard UI**: Dedicated management interface (`sessions.html`) to rename, delete, and launch past sessions.

## 🖱️ Hover Pre-Analysis
- **Dynamic Content Scripts**: Programmatically injects `hover.js` into active tabs.
- **Event Delegation**: Tracks mouse movements over anchor (`<a>`) tags.
- **Debounced RPC**: Sends the hovered URL back to the Service Worker via `chrome.runtime.sendMessage` with a 300ms debounce to prevent API spam.
- **Live Badge Updates**: The extension icon instantly flashes a yellow Warning (⚠️) or red Stop Sign (🛑) if the user hovers over a dangerous link before they even click it.

## 🎨 UI & UX Overhaul
- **Tailwind-Inspired Design**: Completely revamped the CSS for all HTML pages to feature deep slate backgrounds (`#0f172a`), soft glowing accents, rounded corners, and subtle hover physics.
- **Interactive Popup**: A sleek dropdown interface displaying the current site's security status, dynamic reason text, and quick-action buttons to override the classification or save the current session.
- **In-DOM Notifications**: Stripped out jarring native `alert()` and `prompt()` calls in favor of smooth, animated HTML notifications integrated directly into the popup.

## 🧪 Testing Infrastructure
- **Offline Test Suite**: Built a standalone HTML test runner (`tests/index.html`) to validate local storage wrappers, heuristic algorithms, and classification precedence rules without needing to launch the extension.

## 🛑 Ad Blocker (Partial Implementation)
*Note: Due to the constraints of Manifest V3 and the complexity of dynamic advertising, the ad blocker is currently set to a partial implementation utilizing a dual-engine approach.*
- **Network Level (Declarative Net Request)**: Uses `rules.json` to block network-level requests to well-known ad domains (e.g. `doubleclick.net`, `googleadservices.com`). It successfully intercepts standard scripts, XMLHttpRequests, and `media` (video ad) payloads.
- **DOM Level (Cosmetic Filtering)**: Injects `adblock.js` at `document_start`. This script forcefully injects CSS rules (`display: none !important`) to hide common ad containers (e.g., `.sponsored-post`, `[id*="google_ads"]`).
- **Mutation Resilience**: Uses a `MutationObserver` to ensure the ad-blocking CSS remains in the DOM even if aggressive ad scripts attempt to remove it. 
- *Limitation*: First-party ads and heavily obfuscated dynamic payloads may still bypass these rules.

---
*Generated for CS50 Final Project submission.*

