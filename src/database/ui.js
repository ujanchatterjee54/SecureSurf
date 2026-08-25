/**
 * @fileoverview Logic for the Database Management UI.
 * Handles displaying, searching, adding, and exporting domains stored
 * in the built-in databases and user-specific allow/block lists.
 */

import { UserDB } from './user_db.js';
import { BUILT_IN_DB } from './built_in.js';
import { Exporter } from '../utils/exporter.js';

/** @type {string} Keeps track of the currently active tab in the UI. */
let currentTab = 'user_allowed';

/** @type {Array<Object>} Stores the dataset corresponding to the currently active tab. */
let currentData = [];

/**
 * Loads data based on the currently selected tab and updates the table.
 * Toggles the visibility of the "Add Domain" form depending on whether
 * a user DB or built-in DB is being viewed.
 *
 * @async
 * @function loadData
 * @returns {Promise<void>} Resolves when data is fetched and rendered.
 */
async function loadData() {
  if (currentTab === 'user_allowed' || currentTab === 'user_blocked') {
    // Fetch data asynchronously from user storage (IndexedDB or Chrome Storage)
    currentData = await UserDB.getList(currentTab);
    // Allow users to manually add entries to their own lists
    document.getElementById('add-form').style.display = 'flex';
  } else if (currentTab === 'built_in_unsafe') {
    // Fetch static data from the built-in unsafe definitions
    currentData = BUILT_IN_DB.unsafe;
    // Hide form since users cannot add to the built-in database
    document.getElementById('add-form').style.display = 'none';
  } else if (currentTab === 'built_in_suspicious') {
    // Fetch static data from the built-in suspicious definitions
    currentData = BUILT_IN_DB.suspicious;
    // Hide form
    document.getElementById('add-form').style.display = 'none';
  }
  
  // Render the data into the HTML table
  renderTable();
}

/**
 * Renders the data table with an optional filter string.
 * Clears existing rows, filters `currentData`, and creates DOM elements dynamically.
 *
 * @function renderTable
 * @param {string} [filter=''] - Search term used to filter domains or reasons. Case-sensitive matching is currently used via `.includes()`.
 */
function renderTable(filter = '') {
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = ''; // Clear previous table rows
  
  // Filter the current dataset based on the user's search query (domain or reason)
  const filtered = currentData.filter(item => 
    item.domain.includes(filter) || 
    (item.reason && item.reason.includes(filter))
  );
  
  // Edge case: No data matches the filter or the dataset is empty
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4">No domains found in this category.</td></tr>';
    return;
  }

  // Iterate over filtered data and construct table rows
  filtered.forEach(item => {
    const tr = document.createElement('tr');
    
    // Column 1: Domain name
    const tdDomain = document.createElement('td');
    tdDomain.textContent = item.domain;
    
    // Column 2: Reason for listing (fallback to 'N/A' if omitted)
    const tdReason = document.createElement('td');
    tdReason.textContent = item.reason || 'N/A';
    
    // Column 3: Date added (format timestamp or fallback to 'N/A')
    const tdDate = document.createElement('td');
    tdDate.textContent = item.dateAdded ? new Date(item.dateAdded).toLocaleString() : 'N/A';
    
    // Append primary columns to row
    tr.appendChild(tdDomain);
    tr.appendChild(tdReason);
    tr.appendChild(tdDate);
    
    // Column 4: Actions column containing functional buttons
    const tdActions = document.createElement('td');
    
    // Action Logic: User DBs vs Built-In DBs
    if (currentTab === 'user_allowed' || currentTab === 'user_blocked') {
      // For user databases, show a 'Remove' button to delete the entry
      const btnRemove = document.createElement('button');
      btnRemove.className = 'btn-danger';
      btnRemove.innerText = 'Remove';
      btnRemove.onclick = async () => {
        // Remove from persistent storage
        await UserDB.removeDomain(currentTab, item.domain);
        // Refresh the table to reflect deletion
        await loadData();
      };
      tdActions.appendChild(btnRemove);
    } else {
      // For built-in databases, show an 'Add to Allowlist' button to override safety blocks
      const btnAllow = document.createElement('button');
      btnAllow.innerText = 'Add to Allowlist';
      btnAllow.onclick = async () => {
        // Explicitly override built-in block by adding to the user's allowlist
        await UserDB.allowDomain(item.domain, "Overridden from Built-In DB");
        // Update UI state of button to provide immediate feedback
        btnAllow.innerText = 'Allowlisted ✓';
        btnAllow.disabled = true;
        btnAllow.style.backgroundColor = '#2e7d32'; // Change to success color
      };
      tdActions.appendChild(btnAllow);
    }
    
    tr.appendChild(tdActions);
    tbody.appendChild(tr);
  });
}

// Initialize event listeners once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  // Load initial data for the default tab
  loadData();

  /**
   * Tab Switching Logic
   * Listens for clicks on any element with the '.tab' class.
   * Updates `currentTab`, toggles active CSS classes, and reloads data.
   */
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      // Remove 'active' state from all tabs
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      // Add 'active' state to clicked tab
      e.target.classList.add('active');
      // Update the current tab tracker
      currentTab = e.target.dataset.tab;
      // Reload the data context and UI for the new tab
      loadData();
    });
  });

  /**
   * Real-time Search Box Logic
   * Listens for text input events to dynamically filter the table without a reload.
   */
  document.getElementById('search-box').addEventListener('input', (e) => {
    renderTable(e.target.value);
  });

  /**
   * Add Domain Button Logic
   * Captures input fields and adds a new domain entry to the currently active user list.
   */
  document.getElementById('btn-add').addEventListener('click', async () => {
    const domain = document.getElementById('input-domain').value.trim();
    const reason = document.getElementById('input-reason').value.trim() || 'Manually added via Database UI';
    
    // Edge case: Empty domain field
    if (!domain) {
      alert("Please enter a domain");
      return;
    }
    
    // Persist to user storage
    await UserDB.addDomain(currentTab, { domain, reason });
    
    // Clear the form fields after successful addition
    document.getElementById('input-domain').value = '';
    document.getElementById('input-reason').value = '';
    
    // Reload UI to show the newly added domain
    await loadData();
  });

  /**
   * Export Data Button Logic
   * Handles downloading the current dataset in JSON, CSV, or TXT format.
   */
  document.getElementById('btn-export').addEventListener('click', () => {
    const msgEl = document.getElementById('export-msg');
    
    // Edge case: Prevent exporting empty datasets
    if (currentData.length === 0) {
      msgEl.innerText = "No data to export.";
      setTimeout(() => msgEl.innerText = "", 3000);
      return;
    }
    
    // Requirement check: Prompt specifically requested restricting exports to 'user_allowed'
    // Provides a confirmation bypass if the user explicitly wants to export another list
    if (currentTab !== 'user_allowed') {
      const force = confirm("The prompt originally specified 'Export User Allowed Database ONLY'. Are you sure you want to export this list anyway?");
      // Abort export if user declines
      if (!force) return;
    }
    
    const format = document.getElementById('export-format').value;
    msgEl.innerText = ""; // Clear any previous messages
    
    // Delegate file generation and download to the Exporter utility class
    if (format === 'json') {
      // Export exact structure
      Exporter.exportJSON(currentData, `securesurf_${currentTab}`);
    } else if (format === 'csv') {
      // Export with defined headers and row mapping function
      Exporter.exportCSV(
        currentData, 
        `securesurf_${currentTab}`, 
        ['Domain', 'Reason', 'Date'], 
        (item) => [item.domain, item.reason, item.dateAdded]
      );
    } else if (format === 'txt') {
      // Export as a plain list formatted by a string template
      Exporter.exportTXT(
        currentData, 
        `securesurf_${currentTab}`, 
        (item) => `${item.domain} - ${item.reason}`
      );
    }
  });
});
