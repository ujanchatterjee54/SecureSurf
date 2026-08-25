
# 🛡️ SecureSurf

**SecureSurf** is a privacy-focused, local-first browser extension for Chromium-based browsers that helps protect users from malicious websites, suspicious URLs, intrusive advertisements, and common tracking mechanisms.

Built as a **CS50 Final Project**, SecureSurf combines URL classification, local threat intelligence, navigation interception, ad/tracker filtering, user-configurable security databases, and browser-session management into a single extension.

The project is designed around one core principle:

> **Security and privacy should not require sending a user's browsing activity to a remote server.**

SecureSurf performs its core classification and user-data operations locally on the user's machine.

---

## ⚠️ Project Status

**Current version:** `1.0.0`

**Platform:** Chromium-based browsers using Manifest V3

Currently tested with:

- Google Chrome
- Brave
- Chromium

Other Chromium-based browsers such as Microsoft Edge and Opera may work, but are not currently part of the project's primary test matrix.

Firefox and Safari are **not currently supported**.

---

# 🚀 Features

## 🔴 Multi-Layer Website Classification

SecureSurf evaluates websites using multiple sources of information rather than relying on a single detection mechanism.

The classifier considers:

- User-defined blocklists
- Built-in unsafe-domain database
- User-defined allowlists
- Built-in suspicious-domain database
- URL heuristics
- Domain structure
- Punycode indicators
- Suspicious URL patterns
- Excessive subdomains
- Raw IP-based destinations
- Redirect behavior

The classification engine follows a defined precedence model so that different sources of information do not produce unpredictable results.

### Classification levels

| Classification | Description | Default Action |
|---|---|---|
| 🟢 **Safe** | No known security concerns detected | Allow |
| 🟠 **Suspicious** | Potential indicators of phishing, impersonation, or deceptive behavior | Warn |
| 🔴 **Unsafe** | Known or explicitly blocked destination | Block |

---

# 🛡️ Unsafe Website Blocking

SecureSurf can prevent navigation to domains identified as unsafe.

When a blocked destination is detected, the extension replaces the navigation with a dedicated warning page explaining:

- The destination that was blocked
- The classification
- Why SecureSurf considers it unsafe
- The security signals responsible for the decision
- Available user actions

The warning page is generated locally by the extension.

---

# ⚠️ Suspicious Website Warnings

Not every unusual website is necessarily malicious.

SecureSurf therefore separates **suspicious** destinations from known unsafe destinations.

Potential warning indicators include:

- Suspicious domain names
- Brand impersonation patterns
- Punycode domains
- Homoglyph-style domain structures
- Excessive subdomains
- Raw IP address destinations
- Suspicious URL structures
- Known suspicious domains
- Excessive navigation redirects

Suspicious websites are not automatically treated as confirmed malicious sites.

Instead, the user receives a warning and can decide whether to continue.

---

# 🔎 URL Hover Analysis

SecureSurf can analyze links before the user clicks them.

When the user hovers over a link, the content script can send the destination URL to the security engine for analysis.

This allows SecureSurf to identify potentially suspicious destinations before navigation occurs.

The analysis can detect signals such as:

- Suspicious domain structures
- URL shorteners
- Punycode
- Potential impersonation
- Suspicious subdomains
- Other heuristic indicators

This functionality is designed to provide an additional layer of protection against deceptive links.

---

# 🔄 Redirect Detection

SecureSurf tracks navigation redirects.

Excessive redirects can sometimes be associated with:

- Tracking chains
- Malvertising
- URL cloaking
- Redirect loops
- Suspicious intermediary domains

SecureSurf currently treats more than **8 redirects** during a navigation sequence as an excessive redirect condition.

When this threshold is reached, the extension can interrupt the navigation and display a warning.

---

# 📢 Ad & Tracker Blocking

SecureSurf uses a two-layer filtering approach.

## Network-Level Filtering

The extension uses Chrome's **Declarative Net Request (DNR)** API to block configured advertising, analytics, and tracking requests before they are loaded.

This can reduce:

- Advertising requests
- Tracking requests
- Analytics requests
- Tracking pixels
- Known third-party tracking endpoints

## DOM-Level Filtering

SecureSurf also includes a content-script-based cosmetic filtering layer.

The DOM filter:

- Searches for common advertising elements
- Hides matching elements
- Monitors dynamically generated content
- Uses `MutationObserver` to detect elements added after initial page load

The two layers complement each other:

```text
Network Request
      │
      ▼
 ┌───────────┐
 │    DNR    │
 └─────┬─────┘
       │
       ▼
 Request blocked?
       │
       ├── Yes ──► Stop
       │
       └── No
            │
            ▼
       Page renders
            │
            ▼
      DOM Filtering
            │
            ▼
      Hide matching
       page elements
````

---

# 🧠 Local Threat Intelligence

SecureSurf ships with a built-in database containing **1,100+ threat-related domains**.

The initial database incorporates data derived from publicly available threat-intelligence sources, including:

* URLhaus
* StevenBlack Hosts

The built-in database is bundled with the extension and can therefore be queried locally without requiring a remote threat-intelligence request for every navigation.

See the project's source and attribution information for details about the datasets used.

---

# 🧪 Heuristic URL Analysis

SecureSurf does not rely exclusively on a static database.

The classifier also analyzes URLs dynamically.

Current heuristic checks include:

### Raw IP destinations

Detects URLs that directly use an IP address instead of a conventional domain.

Example:

```text
https://192.0.2.1/login
```

### Punycode

Detects internationalized domains represented using the `xn--` format.

Example:

```text
xn--example-domain
```

Punycode itself is not malicious, so it is treated as a **signal**, not automatic proof of maliciousness.

### Suspicious naming patterns

The classifier can detect patterns associated with deceptive domains, including names resembling legitimate organizations or services.

Example:

```text
paypal-secure-login.example
```

The presence of such a pattern does not automatically prove that a website is malicious.

### Excessive subdomains

Domains containing unusually deep subdomain structures can receive additional scrutiny.

---

# 🗄️ Local Security Databases

SecureSurf provides user-manageable security databases.

The extension maintains separate categories for:

* **Unsafe**
* **Suspicious**
* **User Allowed**

Users can:

* Add domains
* Remove domains
* Move domains between categories
* Override classifications where permitted
* Browse stored entries
* Manage their local security configuration

All user-created database information is stored locally.

---

# ⚙️ Classification Precedence

SecureSurf uses explicit precedence rules to avoid ambiguous classification results.

The classifier conceptually evaluates sources in the following order:

```text
User Blocked
     ↓
Built-In Unsafe
     ↓
User Allowed
     ↓
Built-In Suspicious
     ↓
Heuristics
```

This means that explicit user security decisions and known threat intelligence can take precedence over weaker heuristic signals.

> **Note:** User overrides should be interpreted according to the exact precedence rules implemented by the current version of `classifier.js` and `user_db.js`.

---

# 💾 Session Management

SecureSurf includes a local browser-session manager.

Users can save their currently open tabs as named sessions.

For example:

```text
Session: CS50 Research

https://example.com
https://example.org
https://example.net
```

Multiple sessions can be stored:

```text
CS50 Research
Cybersecurity Research
College Applications
Development
Personal
```

When launching a saved session:

* If only one session exists, it can be launched directly.
* If multiple sessions exist, the user is presented with a session-selection interface.

Saved sessions are stored locally.

---

# 📤 Data Export

SecureSurf allows users to export their locally stored information.

Supported formats include:

* JSON
* CSV
* TXT

Exportable data includes user-created security information and saved sessions according to the export options exposed by the current version.

The export functionality is implemented locally and does not require uploading the user's data to a remote service.

---

# 🔐 Privacy Model

SecureSurf follows a **local-first** architecture.

## Local Processing

Core URL classification and user-created security data are processed locally by the extension.

## Local Storage

User-managed security lists and saved sessions are stored locally using browser-provided storage mechanisms.

## No Required Cloud Classification

SecureSurf does not require a remote server for its basic URL-classification workflow.

## No Advertising Inside SecureSurf

The extension itself does not need advertising to provide its security functionality.

---

# ⚠️ Security Limitations

SecureSurf is a browser extension, not a complete endpoint-security platform.

It should **not** be considered a replacement for:

* Antivirus software
* Endpoint Detection and Response (EDR)
* DNS filtering
* A network firewall
* Browser sandboxing
* Operating-system security controls
* Professional threat-intelligence platforms

A website not detected by SecureSurf is **not guaranteed to be safe**.

Similarly, a heuristic warning does not necessarily mean that a website is malicious.

Security classification is inherently probabilistic and dependent on the quality of available threat intelligence and detection logic.

Users should continue to exercise normal security precautions.

---

# 🏗️ Architecture

SecureSurf is organized into modular components.

```text
SecureSurf
│
├── Browser
│      │
│      ├── Navigation
│      ├── Tabs
│      └── Page Content
│
├── Background Service Worker
│      │
│      ├── Navigation Monitoring
│      ├── Redirect Tracking
│      ├── Error Detection
│      └── Message Routing
│
├── Security Engine
│      │
│      ├── Built-In Database
│      ├── User Database
│      ├── Heuristics
│      └── Classification
│
├── Content Scripts
│      │
│      ├── Link Hover Analysis
│      └── DOM Filtering
│
├── User Interface
│      │
│      ├── Popup
│      ├── Warning Page
│      ├── Error Page
│      ├── Database Manager
│      └── Session Manager
│
└── Local Storage
       │
       ├── User Security Data
       └── Saved Sessions
```

---

# 📂 Project Structure

```text
SecureSurf/
│
├── assets/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
│
├── manifest.json
├── rules.json
│
└── src/
    │
    ├── background/
    │   └── service_worker.js
    │
    ├── content/
    │   ├── adblock.js
    │   └── hover.js
    │
    ├── database/
    │   ├── built_in.js
    │   ├── ui.html
    │   ├── ui.js
    │   └── user_db.js
    │
    ├── pages/
    │   ├── error.html
    │   ├── warning.css
    │   ├── warning.html
    │   └── warning.js
    │
    ├── popup/
    │   ├── popup.html
    │   └── popup.js
    │
    ├── security/
    │   └── classifier.js
    │
    ├── sessions/
    │   ├── session_manager.js
    │   ├── sessions.html
    │   └── sessions.js
    │
    ├── storage/
    │   └── local_storage.js
    │
    └── utils/
        └── exporter.js
```

---

# 🧩 Component Overview

## `manifest.json`

The core Chromium extension configuration.

It defines:

* Manifest version
* Extension metadata
* Required permissions
* Host permissions
* Background service worker
* Popup
* Icons
* Declarative Net Request configuration

---

## `rules.json`

Contains static Declarative Net Request rules used for network-level filtering.

The rules target configured advertising, analytics, and tracking endpoints.

---

## `src/background/service_worker.js`

The central extension orchestrator.

Responsibilities include:

* Monitoring navigation
* Running URL classification
* Blocking unsafe destinations
* Redirect tracking
* Handling navigation errors
* Communicating with content scripts
* Updating extension status indicators

The service worker is implemented as an ES module.

---

## `src/content/adblock.js`

Provides the DOM-level cosmetic filtering system.

It:

* Detects matching advertising elements
* Hides unwanted elements
* Monitors dynamically generated DOM content
* Uses `MutationObserver` to react to late-loaded elements

---

## `src/content/hover.js`

Provides link-hover analysis.

It:

* Detects links under the cursor
* Debounces repeated mouse movement
* Extracts destination URLs
* Sends URLs to the background security engine
* Updates security indicators when appropriate

---

## `src/security/classifier.js`

The central security classification engine.

It coordinates:

* User database lookups
* Built-in threat intelligence
* Suspicious-domain detection
* URL heuristics
* Redirect-related signals
* Classification precedence
* In-memory caching

The classifier is designed to avoid unnecessary repeated processing of the same URLs.

---

## `src/database/built_in.js`

Contains the bundled threat-intelligence data used by the extension.

---

## `src/database/user_db.js`

Manages user-created security lists.

It handles:

* Adding domains
* Removing domains
* Classification categories
* User overrides
* Precedence logic

---

## `src/database/ui.html`

The database-management interface.

Users can browse and modify their locally stored security classifications.

---

## `src/sessions/session_manager.js`

Handles browser session serialization and restoration.

It interacts with the Chrome Tabs and Windows APIs to:

* Read currently open tabs
* Save their URLs
* Create named sessions
* Restore sessions into browser windows

---

## `src/sessions/sessions.html`

Provides the user interface for session management.

---

## `src/pages/warning.html`

The security warning interface displayed when navigation is interrupted.

The page provides information about:

* The destination
* Classification
* Detection reason
* Available user actions

---

## `src/pages/error.html`

Provides a user-friendly explanation for certain navigation/network errors detected by the extension.

---

## `src/popup/`

Contains the extension's primary toolbar popup.

The popup can display:

* Current site classification
* Security state
* Relevant actions
* Quick allow/block controls

---

## `src/storage/local_storage.js`

Provides an abstraction layer over browser-local storage.

This helps keep storage operations separate from the rest of the application logic.

---

## `src/utils/exporter.js`

Provides local data-export functionality.

Supported formats include:

* JSON
* CSV
* TXT

---

# 💻 Installation

## Development Installation

SecureSurf currently targets Chromium-based browsers.

### 1. Clone the repository

```bash
git clone <repository-url>
cd SecureSurf
```

### 2. Open the browser extension manager

For Google Chrome:

```text
chrome://extensions/
```

For Chromium:

```text
chrome://extensions/
```

For Brave:

```text
brave://extensions/
```

### 3. Enable Developer Mode

Enable **Developer mode** using the toggle in the extension-management page.

### 4. Load the extension

Click:

```text
Load unpacked
```

Select the directory containing:

```text
manifest.json
```

For example:

```text
SecureSurf-release/
├── manifest.json
├── rules.json
├── assets/
└── src/
```

The extension should then appear in the browser's extension list.

---

# 🧪 Testing

SecureSurf includes testing infrastructure for important internal components.

Tests cover areas including:

* URL classification
* Database operations
* Session management

The project should be tested using safe, controlled destinations rather than real malicious websites.

For example, a user can add a harmless test domain to the local **User Blocked** database and verify that navigation is intercepted.

Likewise, a controlled test domain can be added to the **User Suspicious** database to verify the warning flow.

---

# 🔒 Permissions

SecureSurf requires elevated browser permissions because its functionality involves navigation monitoring, network filtering, tab/session management, and page-level analysis.

The primary permissions include functionality associated with:

* Local storage
* Browser tabs
* Navigation monitoring
* Declarative network filtering
* Script injection
* Downloads for user-requested exports

These permissions are used to implement the extension's security and privacy features.

SecureSurf does not request permissions merely for advertising or unrelated functionality.

---

# 🌐 Browser Compatibility

| Browser        | Status                                       |
| -------------- | -------------------------------------------- |
| Google Chrome  | ✅ Supported                                  |
| Chromium       | ✅ Supported                                  |
| Brave          | ✅ Tested                                     |
| Microsoft Edge | ⚠️ Expected to work, not primary test target |
| Opera          | ⚠️ Expected to work, not primary test target |
| Firefox        | ❌ Not currently supported                    |
| Safari         | ❌ Not currently supported                    |

SecureSurf currently targets the Chromium Manifest V3 extension environment.

Cross-browser support will be considered in a future release.

---

# 🗺️ Roadmap

Possible future improvements include:

* [ ] Larger and regularly updated threat-intelligence datasets
* [ ] Improved phishing detection
* [ ] More sophisticated domain similarity analysis
* [ ] Better redirect-chain analysis
* [ ] Improved tracker classification
* [ ] More granular blocking controls
* [ ] Additional browser compatibility
* [ ] Improved automated testing
* [ ] Performance benchmarking
* [ ] Accessibility improvements
* [ ] Improved database indexing
* [ ] Optional advanced security profiles
* [ ] More detailed security explanations
* [ ] Improved extension update mechanisms

The roadmap is intentionally subject to change based on testing and user feedback.

---

# 🤝 Contributing

Contributions are welcome.

If you find a bug or have an idea for improving SecureSurf:

1. Open an issue describing the problem or proposal.
2. Include steps to reproduce bugs where possible.
3. Explain the expected and actual behavior.
4. For security-related issues, avoid publicly disclosing sensitive information before a fix can be developed.

Pull requests should:

* Follow the existing project structure
* Avoid unnecessary dependencies
* Include tests where appropriate
* Avoid introducing unnecessary permissions
* Preserve the local-first privacy model
* Clearly explain significant architectural changes

---

# 🐛 Reporting Security Issues

If you discover a security vulnerability in SecureSurf, please report it responsibly.

Do not publish sensitive vulnerability details immediately if doing so could put users at risk.

Security reports should include:

* A description of the vulnerability
* Steps to reproduce it
* Expected behavior
* Actual behavior
* Affected component
* Potential impact

---

# 📜 License

This project is open source.

See [`LICENSE`](LICENSE) for the applicable license and redistribution terms.

Third-party datasets and resources may have their own licenses and attribution requirements. Their terms remain applicable to the respective data.

---

# ⚠️ Disclaimer

SecureSurf is provided for educational, research, and personal-use purposes.

No security system can guarantee detection of every malicious website, phishing attempt, advertisement, tracker, or malicious resource.

The absence of a warning from SecureSurf does **not** guarantee that a website is safe.

Users should continue to follow standard security practices, including:

* Keeping browsers and operating systems updated
* Using strong and unique passwords
* Enabling multi-factor authentication where available
* Verifying domains before entering sensitive information
* Avoiding suspicious downloads
* Maintaining appropriate endpoint security

---

# 🛡️ SecureSurf

**Privacy first. Security locally.**

Built with JavaScript, Chromium Manifest V3, and a healthy amount of caffeine. ☕

```
