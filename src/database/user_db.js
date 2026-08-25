/**
 * @fileoverview User database management for storing user-defined domain classifications.
 * Handles the logic for allowing or blocking specific domains and uses the 
 * StorageManager as a persistent storage wrapper.
 */

import { StorageManager } from '../storage/local_storage.js';

/**
 * Constants defining the storage keys used to save user preferences.
 * @constant {Object}
 * @property {string} USER_ALLOWED - Key for retrieving user-allowed domains.
 * @property {string} USER_BLOCKED - Key for retrieving user-blocked domains.
 */
const DB_KEYS = {
  USER_ALLOWED: 'user_allowed',
  USER_BLOCKED: 'user_blocked'
};

/**
 * Class representing the User Database.
 * Provides static methods to manage user-specific domain rules (allowed/blocked).
 */
export class UserDB {
  /**
   * Retrieves a list of domains associated with a specific storage key.
   * @param {string} key - The storage key (e.g., DB_KEYS.USER_ALLOWED).
   * @returns {Promise<Array>} A promise that resolves to an array of domain entries.
   */
  static async getList(key) {
    // Utilize the StorageManager wrapper to retrieve the list, defaulting to an empty array.
    const list = await StorageManager.get(key, []);
    return list;
  }

  /**
   * Adds a domain entry to the specified list (allowed or blocked).
   * Overwrites any existing entry for the same domain to prevent duplicates.
   * @param {string} key - The storage key indicating which list to update.
   * @param {Object} domainEntry - The domain entry object containing domain details.
   * @returns {Promise<void>}
   */
  static async addDomain(key, domainEntry) {
    const list = await this.getList(key);
    // Filter out any existing entries with the same domain name to ensure uniqueness.
    const filteredList = list.filter(item => item.domain !== domainEntry.domain);
    
    // Append the new entry along with the current timestamp.
    filteredList.push({
      ...domainEntry,
      dateAdded: new Date().toISOString()
    });
    
    // Save the updated list back to the storage wrapper.
    await StorageManager.set(key, filteredList);
  }

  /**
   * Removes a specific domain from the designated list.
   * @param {string} key - The storage key indicating which list to modify.
   * @param {string} domain - The domain string to remove.
   * @returns {Promise<void>}
   */
  static async removeDomain(key, domain) {
    const list = await this.getList(key);
    // Retain only those items that do not match the specified domain.
    const filteredList = list.filter(item => item.domain !== domain);
    
    // Persist the filtered list without the removed domain.
    await StorageManager.set(key, filteredList);
  }

  /**
   * Gets the user's classification for a specific domain, determining if it is safe or unsafe.
   * Evaluates the blocked list first as a precedence logic, meaning blocks take priority over allows.
   * @param {string} domain - The domain to check against user preferences.
   * @returns {Promise<Object|null>} An object detailing the category ('safe' or 'unsafe') and reason, or null if unclassified.
   */
  static async getUserClassification(domain) {
    // Precedence Logic Priority 1: Check if the domain is explicitly blocked by the user.
    const blockedList = await this.getList(DB_KEYS.USER_BLOCKED);
    const blockedEntry = blockedList.find(e => e.domain === domain);
    
    // If found in the blocked list, immediately return it as 'unsafe'.
    if (blockedEntry) return { ...blockedEntry, category: 'unsafe' };

    // Precedence Logic Priority 2: Check if the domain is explicitly allowed by the user.
    const allowedList = await this.getList(DB_KEYS.USER_ALLOWED);
    const allowedEntry = allowedList.find(e => e.domain === domain);
    
    // If found in the allowed list, return it as 'safe' with an override reason.
    if (allowedEntry) return { ...allowedEntry, category: 'safe', reason: 'User Allowed override' };

    // Return null if the domain is not in either list, meaning no user-specific classification exists.
    return null;
  }

  /**
   * Explicitly allows a domain, adding it to the allowed list and removing it from the blocked list.
   * @param {string} domain - The domain to allow.
   * @param {string} [reason="User manually allowed"] - The rationale for allowing the domain.
   * @returns {Promise<void>}
   */
  static async allowDomain(domain, reason = "User manually allowed") {
    // Ensure the domain is removed from the blocked list to prevent conflicts.
    await this.removeDomain(DB_KEYS.USER_BLOCKED, domain);
    
    // Add the domain to the allowed list.
    await this.addDomain(DB_KEYS.USER_ALLOWED, { domain, reason });
  }

  /**
   * Explicitly blocks a domain, adding it to the blocked list and removing it from the allowed list.
   * @param {string} domain - The domain to block.
   * @param {string} [reason="User manually blocked"] - The rationale for blocking the domain.
   * @returns {Promise<void>}
   */
  static async blockDomain(domain, reason = "User manually blocked") {
    // Ensure the domain is removed from the allowed list to enforce the block.
    await this.removeDomain(DB_KEYS.USER_ALLOWED, domain);
    
    // Add the domain to the blocked list.
    await this.addDomain(DB_KEYS.USER_BLOCKED, { domain, reason });
  }
}
