/**
 * @fileoverview Manages browser tab sessions.
 * Provides functionality to save the current window's open tabs, 
 * delete, rename, and launch previously saved sessions.
 */

import { StorageManager } from '../storage/local_storage.js';

/**
 * Storage key used to persist user sessions.
 * @constant {string}
 */
const SESSIONS_KEY = 'user_sessions';

/**
 * Class representing the Session Manager.
 * Handles the state of tabs and window creation for restoring sessions.
 */
export class SessionManager {
  /**
   * Generates a unique identifier for a new session.
   * Uses a combination of the current timestamp and a random string.
   * @returns {Promise<string>} The uniquely generated session ID.
   */
  static async generateId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * Retrieves all saved sessions from storage.
   * Uses the StorageManager wrapper for persistent access.
   * @returns {Promise<Array>} A promise resolving to an array of session objects.
   */
  static async getSessions() {
    // Storage wrapper defaults to returning an empty array if no sessions exist.
    return await StorageManager.get(SESSIONS_KEY, []);
  }

  /**
   * Saves the current active window's tabs as a new session.
   * Captures the tab states and filters out restricted internal pages.
   * @param {string} [name] - Optional custom name for the session.
   * @returns {Promise<boolean>} True if the session was saved successfully, false otherwise.
   */
  static async saveCurrentSession(name) {
    // Query the current active window to capture all its open tabs' states.
    const tabs = await chrome.tabs.query({ currentWindow: true });
    
    // Filter out internal extension pages and empty URLs.
    // This ensures only standard web content is saved in the tab states.
    const urls = tabs
      .map(t => t.url)
      .filter(url => url && !url.startsWith('chrome://') && !url.startsWith('chrome-extension://'));

    // Abort saving if there are no valid URLs to store.
    if (urls.length === 0) {
      return false;
    }

    // Retrieve the existing sessions array via the storage wrapper.
    const sessions = await this.getSessions();
    
    // Construct the new session object representing the current tab states.
    const newSession = {
      id: await this.generateId(),
      name: name || `Session ${new Date().toLocaleString()}`,
      date: new Date().toISOString(),
      urls: urls
    };

    // Append the new session and persist it back to storage.
    sessions.push(newSession);
    await StorageManager.set(SESSIONS_KEY, sessions);
    return true;
  }

  /**
   * Deletes a specific session by its unique ID.
   * @param {string} id - The unique identifier of the session to remove.
   * @returns {Promise<void>}
   */
  static async deleteSession(id) {
    let sessions = await this.getSessions();
    // Filter out the session matching the provided ID.
    sessions = sessions.filter(s => s.id !== id);
    // Persist the updated session list.
    await StorageManager.set(SESSIONS_KEY, sessions);
  }

  /**
   * Renames an existing session.
   * @param {string} id - The unique identifier of the session to rename.
   * @param {string} newName - The new name to assign to the session.
   * @returns {Promise<void>}
   */
  static async renameSession(id, newName) {
    const sessions = await this.getSessions();
    // Locate the specific session to update its name attribute.
    const session = sessions.find(s => s.id === id);
    if (session) {
      session.name = newName;
      // Persist the changes via the storage wrapper.
      await StorageManager.set(SESSIONS_KEY, sessions);
    }
  }

  /**
   * Launches a saved session by opening its URLs.
   * Demonstrates window creation logic by opening the first URL in a new window,
   * and subsequently attaching the remaining URLs as tabs in that window.
   * @param {string} id - The unique identifier of the session to launch.
   * @returns {Promise<void>}
   */
  static async launchSession(id) {
    const sessions = await this.getSessions();
    const session = sessions.find(s => s.id === id);
    
    // Ensure the session exists and contains valid URLs before attempting to launch.
    if (!session || !session.urls || session.urls.length === 0) return;

    // Window Creation Logic: Open first URL in a new window to set the foundation.
    const firstUrl = session.urls[0];
    chrome.windows.create({ url: firstUrl }, (window) => {
      // Loop through the remaining URLs and restore them as new tab states in the newly created window.
      for (let i = 1; i < session.urls.length; i++) {
        chrome.tabs.create({ windowId: window.id, url: session.urls[i] });
      }
    });
  }
}
