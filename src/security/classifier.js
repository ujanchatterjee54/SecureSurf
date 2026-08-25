import { getBuiltInClassification } from '../database/built_in.js';
import { UserDB } from '../database/user_db.js';

/**
 * Class responsible for analyzing and classifying URLs.
 * It determines if a URL is safe, suspicious, or unsafe by checking
 * user-defined databases, built-in lists, and running heuristic analysis.
 */
export class Classifier {
  /**
   * Extracts the hostname (domain) from a given URL string.
   * 
   * @param {string} urlStr - The URL string to parse.
   * @returns {string|null} The extracted domain name, or null if the URL is invalid.
   */
  static getDomain(urlStr) {
    try {
      const url = new URL(urlStr);
      return url.hostname;
    } catch (e) {
      // Return null if URL constructor throws an error due to invalid format
      return null;
    }
  }

  /**
   * Analyzes the given domain and URL string using heuristic rules
   * to detect suspicious patterns indicative of malicious or deceptive behavior.
   * 
   * @param {string} domain - The extracted domain of the URL.
   * @param {string} urlStr - The full URL string.
   * @returns {Object|null} Classification object if suspicious indicators are found, otherwise null.
   */
  static analyzeHeuristics(domain, urlStr) {
    const reasons = [];
    
    // IP Address URLs
    // Regular expression rule to match standard IPv4 addresses.
    // Malicious sites often use raw IP addresses to bypass domain reputation checks.
    const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
    if (ipRegex.test(domain)) {
      reasons.push("URL uses an IP address instead of a domain name.");
    }

    // Suspicious URL Shorteners
    // These domains are often abused to mask the true destination of a link.
    const shorteners = ["bit.ly", "tinyurl.com", "t.co", "is.gd", "goo.gl"];
    if (shorteners.includes(domain)) {
      reasons.push("Uses a known URL shortening service (destination unverified).");
    }

    // Excessive Subdomains (e.g., a.b.c.d.example.com)
    // Attackers may nest subdomains to make a URL look legitimate at first glance.
    const parts = domain.split('.');
    if (parts.length > 4) {
      reasons.push("Domain contains excessive subdomains, which is often used in phishing.");
    }

    // Punycode/Homoglyph (starts with xn--)
    // Indicates an Internationalized Domain Name (IDN) which can be used to
    // spoof popular domains by using lookalike characters from other scripts.
    if (domain.includes('xn--')) {
      reasons.push("Domain uses Punycode, which might be a homoglyph (lookalike) attack.");
    }

    // Misleading brand names
    // Checks if a well-known brand is present in the domain string but isn't the primary domain.
    // For example, google-login.com or security-apple.com.
    const brands = ["google", "apple", "microsoft", "amazon", "paypal", "facebook"];
    for (const brand of brands) {
      // Condition checks if the brand is part of the domain, but NOT the actual brand domain.
      if (domain.includes(brand) && !domain.endsWith(`.${brand}.com`) && domain !== `${brand}.com`) {
         reasons.push(`Domain resembles the brand '${brand}' but may be deceptive.`);
      }
    }
    
    // If any heuristic rule triggered, return a suspicious classification
    if (reasons.length > 0) {
      return {
        category: 'suspicious',
        reason: reasons.join(" "),
        indicators: reasons
      };
    }
    
    // Return null if no heuristic flags were raised
    return null;
  }

  /**
   * In-memory cache to store recent URL classifications.
   * Helps prevent redundant database lookups and expensive heuristic analysis.
   * @type {Map<string, Object>}
   */
  static cache = new Map();

  /**
   * Main entry point to classify a URL. Follows a strict priority order:
   * 1. Cached results
   * 2. User-defined blocklist
   * 3. Built-in blocklist
   * 4. User-defined allowlist
   * 5. Built-in suspicious list
   * 6. Heuristic analysis
   * 
   * @param {string} urlStr - The URL to classify.
   * @returns {Promise<Object>} The resulting classification object.
   */
  static async classify(urlStr) {
    // Return the cached classification if the URL was previously analyzed
    if (this.cache.has(urlStr)) {
      return this.cache.get(urlStr);
    }

    const domain = this.getDomain(urlStr);
    // If domain cannot be extracted, consider it safe by default
    if (!domain) {
      return { category: 'safe', reason: 'Invalid or local URL' };
    }

    let result = null;

    // Step 1: Check User Database (User blocklist has highest priority)
    const userClass = await UserDB.getUserClassification(domain);
    if (userClass && userClass.category === 'unsafe') {
      result = { category: 'unsafe', reason: userClass.reason, source: 'user' };
    } else {
      // Step 2: Check Built-in Database for unsafe domains
      const builtInClass = getBuiltInClassification(domain);
      if (builtInClass && builtInClass.category === 'unsafe') {
        result = { category: 'unsafe', reason: builtInClass.reason, source: 'built-in' };
      } else if (userClass && userClass.category === 'safe') {
        // Step 3: Check User Database for allowed domains (Overrides built-in suspicious)
        result = { category: 'safe', reason: userClass.reason, source: 'user' };
      } else if (builtInClass && builtInClass.category === 'suspicious') {
        // Step 4: Check Built-in Database for suspicious domains
        result = { category: 'suspicious', reason: builtInClass.reason, source: 'built-in' };
      } else {
        // Step 5: Run heuristic analysis for unclassified domains
        const heuristicClass = this.analyzeHeuristics(domain, urlStr);
        if (heuristicClass) {
          result = { category: 'suspicious', reason: heuristicClass.reason, source: 'heuristics', indicators: heuristicClass.indicators };
        } else {
          // Step 6: If no threats are detected, classify as safe
          result = { category: 'safe', reason: 'No threats detected', source: 'system' };
        }
      }
    }

    // Cache the newly computed classification to optimize future lookups
    this.cache.set(urlStr, result);
    
    // Implement an eviction policy (LRU-like approach): limit cache size to 500 entries
    // This prevents unbounded memory growth (memory leak) in long-running sessions.
    if (this.cache.size > 500) {
      // Get the oldest key inserted (Maps maintain insertion order)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    return result;
  }
}

/**
 * Cache invalidation listener.
 * Whenever the user database (stored in chrome.storage.local) changes
 * (e.g., adding/removing an allowed or blocked domain),
 * the entire classification cache is cleared to ensure subsequent requests
 * reflect the latest user preferences.
 */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    Classifier.cache.clear();
  }
});
