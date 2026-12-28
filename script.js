/* =====================================================================
   Gait Cycle page: camera + Gender card.
   "Start live" sends camera frames one at a time (POST /api/live/frame); "Upload video" sends one
   clip (POST /api/predict). Both show the Male/Female estimate. Nothing is kept on disk.
   ===================================================================== */
const $ = id => document.getElementById(id);
const video = $('video');
let stream = null;
let cameraId = null; // chosen camera; null = the browser's default
let live = false;
let lastLive = null; // last male/female reply of a live run, saved when it ends
let session = 0; // changes when the popup closes, so old work is dropped

const LIVE_FPS = 12; // most frames sent per second
const CAPTURE_WIDTH = 480;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function setResult(kind, text) {
  const pill = $('genderPill');
  pill.hidden = kind !== 'male' && kind !== 'female';
  pill.className = 'gender-pill ' + kind;
  pill.textContent = kind === 'female' ? 'Female' : 'Male';
  $('conf').textContent = text;
  $('conf').classList.toggle('error', kind === 'error');
}

function saveLive() {
  if (lastLive) addHistory(lastLive);
  lastLive = null;
}

function updateButtons() {
  $('liveBtn').disabled = !stream || !modelReady;
  $('liveBtn').textContent = live ? 'Stop live' : 'Start live';
}

async function start() {
  const run = ++session;
  $('popup').showModal();
  setResult('', modelReady ? '' : 'Cannot reach the server');
  $('status').textContent = 'Opening camera...';
  let media;
  if (!navigator.mediaDevices) {
    $('status').textContent = 'The camera only works on https or http://127.0.0.1';
    return;
  }
  try {
    media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, ...(cameraId && { deviceId: { exact: cameraId } }) }, audio: false });
  } catch (e) {
    cameraId = null; // try the default camera next time
    if (run === session) $('status').textContent = 'Could not open camera: ' + e.message;
    return;
  }
  if (run !== session) { media.getTracks().forEach(t => t.stop()); return; }
  stream = media;
  video.srcObject = stream; video.hidden = false;
  await video.play().catch(() => {});
  if (run !== session) return;
  $('placeholder').style.display = 'none';
  $('liveBadge').classList.add('on');
  $('status').textContent = '';
  // A back camera should not look mirrored.
  video.style.transform = stream.getVideoTracks()[0].getSettings().facingMode === 'environment' ? 'none' : '';
  updateButtons();
  const cameras = await listCameras();
  if (run === session) $('switchBtn').hidden = cameras.length < 2;
}

async function listCameras() {
  return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
}

// Moves to the next camera: front, back, laptop webcam or a phone used as a webcam.
async function switchCamera() {
  const cameras = await listCameras();
  if (!stream || cameras.length < 2) return;
  const current = stream.getVideoTracks()[0].getSettings().deviceId;
  cameraId = cameras[(cameras.findIndex(c => c.deviceId === current) + 1) % cameras.length].deviceId;
  stop();  // also ends a live run, so two views are never mixed
  start();
}

// Runs whenever the popup closes (Stop, ✕ or Esc).
function stop() {
  saveLive();
  session++;
  live = false;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  video.hidden = true; video.srcObject = null;
  if (video.src) { URL.revokeObjectURL(video.src); video.removeAttribute('src'); video.load(); }
  video.classList.remove('uploaded'); video.loop = false;
  $('liveBtn').hidden = false;
  $('switchBtn').hidden = true;
  video.style.transform = '';
  $('placeholder').style.display = 'grid';
  $('liveBadge').classList.remove('on');
  $('resultPanel').hidden = true;
  $('status').textContent = '';
  setResult('', '');
  updateButtons();
}

// Shows the estimate in a server reply; "waiting" is the text when there is none yet.
function showGender(d, waiting) {
  const pct = Math.round(d.confidence * 100) + '%';
  if (!d.gender) setResult('', d.message || waiting);
  else if (d.gender === 'uncertain') setResult('', 'Not sure. Leaning ' + d.leaning + ' (' + pct + ')');
  else setResult(d.gender, 'Confidence ' + pct);
}

function clearImages() {
  $('silGrid').replaceChildren();
  $('geiImg').hidden = true;
}

// Result of /api/predict (uploaded video).
function showResult(data) {
  $('resultPanel').hidden = !(data.preview || data.gei);
  showGender(data, 'No result');
  $('silGrid').replaceChildren(...(data.preview ? [tiles(data.preview)] : []));
  if (data.gei) { $('geiImg').src = data.gei; $('geiImg').hidden = false; }
  $('status').textContent = '';
}

const MAX_UPLOAD_MB = 64; // same limit as app.py

async function upload(file) {
  const run = ++session;
  $('popup').showModal();
  $('liveBtn').hidden = true;
  $('resultPanel').hidden = true;
  clearImages();
  setResult('', '');
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    setResult('error', 'Video is larger than ' + MAX_UPLOAD_MB + ' MB. Choose a shorter clip.');
    return;
  }
  // Preview only: some formats cannot play in the browser but the server can still read them.
  video.src = URL.createObjectURL(file);
  video.classList.add('uploaded');
  video.loop = true; video.hidden = false;
  video.play().catch(() => {});
  $('placeholder').style.display = 'none';
  $('status').textContent = 'Analysing...';
  try {
    const form = new FormData();
    form.append('video', file, file.name);
    const r = await fetch(API + '/api/predict', { method: 'POST', body: form });
    const data = await r.json().catch(() => ({}));
    if (run !== session) return;
    if (!r.ok) throw new Error(data.error || ('Server error ' + r.status));
    showResult(data);
    if (data.preview) addHistory(data);
  } catch (e) {
    if (run !== session) return;
    setResult('error', e.message);
    $('status').textContent = 'Analysis failed';
  }
}

// Live mode: send one frame, show the reply, send the next.
function showLive(d) {
  if (d.gender) lastLive = d;
  $('status').textContent = d.person ? 'Person found' : 'No full body in view';
  showGender(d, 'Collecting frames: ' + d.count + ' of ' + d.needed);
}

async function toggleLive() {
  if (live) {
    saveLive();
    live = false; updateButtons();
    $('status').textContent = 'Live stopped';
    return;
  }
  const run = session;
  const id = String(Date.now()) + Math.random().toString(16).slice(2);
  const canvas = document.createElement('canvas');
  canvas.width = CAPTURE_WIDTH;
  canvas.height = Math.round(video.videoHeight * CAPTURE_WIDTH / video.videoWidth);
  const ctx = canvas.getContext('2d');
  live = true; updateButtons();
  $('resultPanel').hidden = false;
  clearImages();
  setResult('', 'Walk sideways across the picture');
  let mine = true; // false once this run is stopped, even if a new one starts
  const stopBtnClick = () => { mine = false; };
  $('liveBtn').addEventListener('click', stopBtnClick, { once: true });
  try {
    while (mine && run === session) {
      const t0 = performance.now();
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.85));
      const form = new FormData();
      form.append('id', id);
      form.append('frame', blob, 'frame.jpg');
      const r = await fetch(API + '/api/live/frame', { method: 'POST', body: form });
      const data = await r.json().catch(() => ({}));
      if (!mine || run !== session) break;
      if (!r.ok) throw new Error(data.error || ('Server error ' + r.status));
      showLive(data);
      await sleep(Math.max(0, 1000 / LIVE_FPS - (performance.now() - t0)));
    }
  } catch (e) {
    if (mine && run === session) {
      live = false; updateButtons();
      setResult('error', e.message);
      $('status').textContent = 'Live failed';
    }
  }
}

$('liveBtn').onclick = toggleLive;
$('startBtn').onclick = start;
$('switchBtn').onclick = switchCamera;
$('uploadBtn').onclick = () => $('videoFile').click();
$('videoFile').onchange = e => {
  const file = e.target.files[0];
  e.target.value = ''; // so the same file can be chosen again
  if (file) upload(file);
};
$('stopBtn').onclick = $('closeBtn').onclick = () => $('popup').close();
$('popup').addEventListener('close', stop);

document.addEventListener('serverstatus', updateButtons);
updateButtons();
