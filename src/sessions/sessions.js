import { SessionManager } from './session_manager.js';
import { Exporter } from '../utils/exporter.js';

async function renderSessions() {
  const sessions = await SessionManager.getSessions();
  const listEl = document.getElementById('session-list');
  listEl.innerHTML = '';

  if (sessions.length === 0) {
    listEl.innerHTML = '<p>No saved sessions found.</p>';
    return;
  }

  sessions.forEach(session => {
    const card = document.createElement('div');
    card.className = 'session-card';
    
    const header = document.createElement('div');
    header.className = 'session-header';
    
    const info = document.createElement('div');
    info.innerHTML = `
      <h3 class="session-title">${session.name}</h3>
      <div class="session-date">${new Date(session.date).toLocaleString()} - ${session.urls.length} tabs</div>
    `;
    
    const actions = document.createElement('div');
    
    const btnLaunch = document.createElement('button');
    btnLaunch.innerText = 'Launch';
    btnLaunch.onclick = () => SessionManager.launchSession(session.id);
    
    const btnRename = document.createElement('button');
    btnRename.className = 'btn-secondary';
    btnRename.innerText = 'Rename';
    btnRename.style.marginLeft = '5px';
    btnRename.onclick = async () => {
      const newName = prompt("Enter new session name:", session.name);
      if (newName) {
        await SessionManager.renameSession(session.id, newName);
        renderSessions();
      }
    };

    const btnDelete = document.createElement('button');
    btnDelete.className = 'btn-danger';
    btnDelete.innerText = 'Delete';
    btnDelete.style.marginLeft = '5px';
    btnDelete.onclick = async () => {
      if (confirm("Delete this session?")) {
        await SessionManager.deleteSession(session.id);
        renderSessions();
      }
    };
    
    actions.appendChild(btnLaunch);
    actions.appendChild(btnRename);
    actions.appendChild(btnDelete);
    
    header.appendChild(info);
    header.appendChild(actions);
    
    const urlsDiv = document.createElement('div');
    urlsDiv.className = 'session-urls';
    const ul = document.createElement('ul');
    session.urls.forEach(url => {
      const li = document.createElement('li');
      li.innerText = url;
      ul.appendChild(li);
    });
    urlsDiv.appendChild(ul);
    
    card.appendChild(header);
    card.appendChild(urlsDiv);
    listEl.appendChild(card);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderSessions();

  document.getElementById('btn-save-current').addEventListener('click', async () => {
    const name = prompt("Enter a name for the new session:", `Session ${new Date().toLocaleString()}`);
    if (name) {
      const success = await SessionManager.saveCurrentSession(name);
      if (success) {
        renderSessions();
      } else {
        alert("Failed to save session. Make sure you have valid tabs open.");
      }
    }
  });

  document.getElementById('btn-export-sessions').addEventListener('click', async () => {
    const sessions = await SessionManager.getSessions();
    const msgEl = document.getElementById('sessions-msg');
    
    if (sessions.length === 0) {
      msgEl.innerText = "No sessions to export.";
      setTimeout(() => msgEl.innerText = "", 3000);
      return;
    }
    
    const format = document.getElementById('export-format').value;
    msgEl.innerText = ""; // Clear any previous messages
    
    if (format === 'json') {
      Exporter.exportJSON(sessions, 'securesurf_sessions');
    } else if (format === 'csv') {
      const headers = ['Session Name', 'Date', 'URL Count', 'URLs'];
      Exporter.exportCSV(sessions, 'securesurf_sessions', headers, (s) => [s.name, s.date, s.urls.length, s.urls.join('; ')]);
    } else if (format === 'txt') {
      Exporter.exportTXT(sessions, 'securesurf_sessions', (s) => `Session: ${s.name}\nDate: ${s.date}\nTabs:\n${s.urls.join('\n')}\n\n`);
    }
  });
});

