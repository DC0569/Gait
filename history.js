// history.js - past results, kept only in this browser. No video is stored.
const HISTORY_KEY = 'gaitHistory';
const HISTORY_MAX = 20;

function readHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (e) { return []; }
}
function writeHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch (e) {}
  renderHistory();
}
function addHistory(d) {
  writeHistory([{ time: Date.now(), gender: d.gender || null, confidence: d.confidence ?? null,
    preview: d.preview || null, gei: d.gei || null }, ...readHistory()].slice(0, HISTORY_MAX));
}
// The server sends one wide strip of square silhouettes: cut it into tiles.
function tiles(src) {
  const box = document.createElement('div');
  box.className = 'tiles'; box.tabIndex = 0; box.setAttribute('aria-label', 'Silhouettes');
  const img = new Image();
  img.onload = () => {
    const n = Math.max(1, Math.round(img.width / img.height));
    for (let i = 0; i < n; i++) {
      const t = box.appendChild(document.createElement('span'));
      t.style.aspectRatio = (img.width / n) + ' / ' + img.height;
      t.style.backgroundImage = 'url("' + src + '")';
      t.style.backgroundSize = (n * 100) + '% 100%';
      t.style.backgroundPosition = (n > 1 ? i / (n - 1) * 100 : 0) + '% 0';
    }
  };
  img.src = src;
  return box;
}
function renderHistory() {
  const box = document.getElementById('historyList');
  if (!box) return; // this page has no history list
  const all = readHistory();
  const filter = document.getElementById('resultFilter').value;
  const rows = all.map((h, i) => [h, i]).filter(([h]) => filter === 'all' || (h.gender || 'none') === filter);
  document.getElementById('clearHistory').disabled = !all.length;
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const name of ['Date and time', 'Silhouettes', 'Gait image', 'Result', 'Confidence', 'Action']) {
    head.appendChild(document.createElement('th')).textContent = name;
  }
  const body = table.createTBody();
  if (!rows.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 6;
    cell.className = 'empty';
    cell.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M7 21l3-6 2-6 4 4 3 1M10 15l4 2 1 4M12 9l-4 2-1 3"/></svg><b></b><small></small>';
    cell.querySelector('b').textContent = all.length ? 'No walks match this filter' : 'Nothing recorded yet';
    cell.querySelector('small').textContent = all.length ? 'Choose another result above.' : 'Upload or record a side-view walk to see it here.';
  }
  const names = { male: 'Male', female: 'Female', uncertain: 'Not sure' };
  rows.forEach(([h, i]) => {
    const row = body.insertRow();
    row.insertCell().textContent = new Date(h.time).toLocaleString();
    for (const [src, alt] of [[h.preview, 'Silhouettes'], [h.gei, 'Gait energy image']]) {
      const cell = row.insertCell();
      if (!src) { cell.textContent = '-'; continue; }
      if (src === h.preview) { cell.appendChild(tiles(src)); continue; }
      const img = cell.appendChild(document.createElement('img'));
      img.src = src; img.alt = alt; img.className = 'gei';
    }
    row.insertCell().textContent = names[h.gender] || 'Silhouettes only';
    row.insertCell().textContent = h.confidence == null ? '-' : Math.round(h.confidence * 100) + '%';
    const del = row.insertCell().appendChild(document.createElement('button'));
    del.type = 'button'; del.className = 'secondary'; del.textContent = 'Delete';
    del.onclick = () => writeHistory(readHistory().filter((_, n) => n !== i));
  });
  box.replaceChildren(table);
}
const filterBox = document.getElementById('resultFilter');
if (filterBox) filterBox.onchange = renderHistory;
const clearButton = document.getElementById('clearHistory');
if (clearButton) clearButton.onclick = () => {
  if (confirm('Delete all history?')) writeHistory([]);
};
renderHistory();
