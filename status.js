// Server address, status badge and server link box. Every page loads this file.
const serverField = document.getElementById('serverUrl');
let modelReady = false; // true once the server has answered

// The saved link; under Live Server, port 5000 on the same computer; otherwise this page's own server.
function serverAddress() {
  let saved = '';
  try { saved = localStorage.getItem('server') || ''; } catch (e) {}
  return saved || (location.port === '5500' ? location.protocol + '//' + location.hostname + ':5000' : '');
}
let API = serverAddress();
serverField.value = API;

function setBadge(state, text) {
  document.getElementById('modelBadge').className = 'pills ' + state;
  document.getElementById('modelText').textContent = text;
}

async function loadStatus() {
  try {
    const r = await fetch(API + '/api/status');
    if (!r.ok) throw new Error();
    const s = await r.json();
    modelReady = true;
    setBadge(s.model_loaded ? 'ready' : 'waiting', s.model_loaded ? 'Model ready' : 'No model yet');
  } catch (e) {
    modelReady = false;
    setBadge('offline', 'Server offline');
  }
  document.dispatchEvent(new Event('serverstatus'));
}

document.getElementById('serverForm').onsubmit = e => {
  e.preventDefault();
  try { localStorage.setItem('server', serverField.value.trim().replace(/\/+$/, '')); } catch (err) {}
  API = serverAddress();
  setBadge('waiting', 'Connecting…');
  loadStatus();
};
loadStatus();
