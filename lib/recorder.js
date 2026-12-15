// Record a clip with this device's camera, inside the page: a laptop webcam, or
// the front or back camera of a phone. A countdown gives a player who films alone
// time to walk into the frame, and recording stops by itself. The finished clip is
// handed over as a File, so it goes the same way as a chosen video. No sound is
// recorded and nothing leaves the page.
//
//   if (recordMode()) recordClip({ title: 'Record your shot', tip, useLabel: 'Check this shot', onClip: file => … })
//
// Browsers only offer the camera to a page on https:// or localhost. On a phone
// where that is not so, the phone's own camera app is opened instead.
import { videoReady } from './posevideo.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };

/** A phone or tablet (an iPad calls itself a Mac, but has a touch screen). */
export const isPhone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** How this device can record: 'page' (in the page), 'app' (the phone's camera app) or null (not at all). */
export function recordMode() {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) return 'page';
  return isPhone ? 'app' : null;
}

const KEY = 'sf.recorder.prefs';
const WAITS = [3, 5, 10], LENGTHS = [10, 30, 60];
const prefs = (() => {
  let p = {}; try { p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* blocked or damaged: defaults */ }
  return { wait: WAITS.includes(p.wait) ? p.wait : 5, len: LENGTHS.includes(p.len) ? p.len : 10, cam: p.cam && typeof p.cam.id === 'string' ? p.cam : null };
})();
const savePrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* for this visit only */ } };

// MP4 first: it plays everywhere and carries its own length. WebM for browsers that cannot write MP4.
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'];
const pickType = () => TYPES.find(t => MediaRecorder.isTypeSupported(t)) || '';

const WHY = {
  NotAllowedError: 'The camera is blocked for this page. Allow it in the browser\'s site settings, then press Try again.',
  NotFoundError: 'No camera was found on this device.',
  OverconstrainedError: 'No camera was found on this device.', // what Safari says when there is none
  NotReadableError: 'The camera is in use by another app. Close that app, then press Try again.',
};

/** Open the phone's own camera app and hand back what it filmed. */
function cameraApp(onClip) {
  const i = el('input'); i.type = 'file'; i.accept = 'video/*'; i.setAttribute('capture', 'environment'); i.hidden = true;
  i.onchange = () => { const f = i.files[0]; i.remove(); if (f) onClip(f); };
  i.addEventListener('cancel', () => i.remove());
  document.body.append(i); i.click();
}

/** Film a clip. Call it from a press. onClip(file) runs inside the press of the "use" button. */
export function recordClip({ title = 'Record a video', tip = '', useLabel = 'Use this clip', onClip }) {
  if (recordMode() === 'app') { cameraApp(onClip); return; }

  const dlg = el('dialog', 'recdlg'); dlg.setAttribute('aria-label', title);
  const live = el('video'); live.muted = true; live.playsInline = true; live.autoplay = true;
  const review = el('video'); review.muted = true; review.playsInline = true; review.controls = true; review.loop = true;
  const count = el('div', 'reccount'), rec = el('div', 'rectime'), msg = el('div', 'recmsg'); msg.setAttribute('role', 'status');
  const stage = el('div', 'recstage'); stage.append(live, review, count, rec, msg);
  const cam = el('select'); cam.setAttribute('aria-label', 'Camera');
  const group = (name, vals, key) => {
    const g = el('div', 'recset'), box = el('div', 'chips'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
    const draw = () => { box.textContent = ''; vals.forEach(v => { const b = btn('chip', v + ' s', () => { prefs[key] = v; savePrefs(); draw(); }); b.setAttribute('aria-pressed', String(prefs[key] === v)); box.append(b); }); };
    draw(); g.append(el('span', null, name), box); return g;
  };
  const camSet = el('label', 'recset reccam'); camSet.append(el('span', null, 'Camera'), cam);
  const sets = el('div', 'recsets'); sets.append(group('Countdown', WAITS, 'wait'), group('Stops after', LENGTHS, 'len'));
  const bGo = btn('btn cta', 'Start recording', () => countdown()), bStop = btn('btn cta', 'Stop', () => (state === 'count' ? set('ready') : stopRec()));
  const bUse = btn('btn cta', useLabel, () => { const f = file; close(); onClip(f); }), bAgain = btn('btn', 'Record again', () => set('ready'));
  const bRetry = btn('btn cta', 'Try again', () => openCam()), bApp = btn('btn', 'Use the Camera app', () => { close(); cameraApp(onClip); });
  const bClose = btn('btn ghost', 'Cancel', () => close());
  const row = el('div', 'btnrow'); row.append(bGo, bStop, bUse, bAgain, bRetry, bApp, bClose);
  dlg.append(el('h2', null, title), el('p', 'note', tip), camSet, stage, sets, row);

  let state = '', stream = null, mr = null, file = null, url = null, timer = 0, asked = 0, cams = [], audio = null, wake = null, closed = false;

  function set(s, text = '') {
    state = s; clearInterval(timer);
    const on = (e, v) => { e.hidden = !v; };
    on(live, s !== 'review' && s !== 'error'); on(review, s === 'review'); on(count, s === 'count'); on(rec, s === 'rec'); on(msg, !!text); msg.textContent = text;
    on(camSet, cams.length > 0 && (s === 'ready' || s === 'wait' || s === 'error'));
    on(sets, s === 'ready' || s === 'wait'); on(bGo, s === 'ready' || s === 'wait'); bGo.disabled = s !== 'ready';
    on(bStop, s === 'count' || s === 'rec'); bStop.textContent = s === 'count' ? 'Stop the countdown' : 'Stop recording';
    on(bUse, s === 'review'); on(bAgain, s === 'review'); on(bRetry, s === 'error'); on(bApp, s === 'error' && isPhone);
    if (s !== 'review') { review.pause(); review.removeAttribute('src'); review.load(); if (url) URL.revokeObjectURL(url); url = file = null; }
  }

  // ---------- the camera ----------
  const stopCam = () => { if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; };
  /** Fill the camera menu. Names are only given out once the camera is allowed. */
  async function listCams(current) {
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    cams = all.filter(d => d.kind === 'videoinput' && d.deviceId);
    cam.textContent = ''; cams.forEach((d, i) => { const o = el('option', null, d.label || `Camera ${i + 1}`); o.value = d.deviceId; o.selected = d.deviceId === current; cam.append(o); });
  }
  /** Open the camera chosen last time, or the device's usual one when there is no choice yet or that camera is not plugged in. */
  async function openCam(deviceId = prefs.cam && prefs.cam.id) {
    const ask = ++asked; stopCam(); set('wait', 'Starting the camera…'); // a phone gives out one camera at a time: let go of the old one first
    const size = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }; // 60 a second: less blur on a fast arm
    try {
      const open = video => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...video, ...size } }), usual = { facingMode: isPhone ? 'environment' : 'user' };
      const s = await (deviceId ? open({ deviceId: { exact: deviceId } }).catch(e => { if (!/Overconstrained|NotFound/.test(e.name)) throw e; return open(usual); }) : open(usual));
      if (closed || ask !== asked) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; live.srcObject = s; live.play().catch(() => {});
      const track = s.getVideoTracks()[0], now = track.getSettings();
      track.onended = () => { if (state === 'rec') stopRec(); else if (state !== 'review') set('error', 'The camera was disconnected.'); };
      // the preview works like a mirror when the camera faces the viewer; the recording itself is never mirrored, so left stays left
      live.classList.toggle('mirror', now.facingMode ? now.facingMode === 'user' : !isPhone);
      await listCams(now.deviceId);
      if (closed || ask !== asked) return;
      // some browsers give a camera a new id on each visit: find the chosen one again by its name
      const same = prefs.cam && prefs.cam.id !== now.deviceId && cams.find(d => d.label && d.label === prefs.cam.label && d.deviceId !== now.deviceId);
      if (same && same.deviceId !== deviceId) { keepCam(same); openCam(); return; }
      set('ready');
    } catch (e) { if (closed || ask !== asked) return; console.warn('camera', e); stopCam(); await listCams(deviceId); if (closed || ask !== asked) return; set('error', WHY[e.name] || 'The camera could not be started.'); }
  }
  const keepCam = d => { prefs.cam = { id: d.deviceId, label: d.label }; savePrefs(); };
  cam.onchange = () => { const d = cams.find(x => x.deviceId === cam.value); if (d) keepCam(d); openCam(cam.value); };
  // a webcam plugged in or pulled out while this is open
  const onDevices = async () => { if (closed || state === 'wait') return; await listCams(cam.value); if (!closed) camSet.hidden = !cams.length || !(state === 'ready' || state === 'error'); };
  if (navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', onDevices);

  // ---------- countdown and recording ----------
  function beep(hz, s = 0.12) {
    if (!audio) return; const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz; g.gain.value = 0.25; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + s);
  }
  function countdown() {
    // inside the press: a phone only lets a page make sound once it started from one
    try { audio = audio || new AudioContext(); audio.resume(); } catch { audio = null; }
    if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { if (closed) w.release(); else wake = w; }, () => {});
    let n = prefs.wait; set('count'); count.textContent = n; if (n <= 3) beep(660);
    timer = setInterval(() => { n--; if (n <= 0) { beep(990, 0.35); startRec(); return; } count.textContent = n; if (n <= 3) beep(660); }, 1000);
  }
  function startRec() {
    const type = pickType(), chunks = [];
    try { mr = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 8e6 }); }
    catch (e) { console.warn(e); set('error', 'This browser could not record from the camera.'); return; }
    const me = mr; let failed = false;
    me.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    me.onerror = e => { console.warn('recorder', e); failed = true; if (me.state !== 'inactive') me.stop(); };
    me.onstop = () => {
      if (closed) return;
      if (failed || !chunks.length) { set('error', 'The recording did not work.'); return; }
      const kind = (me.mimeType || type || 'video/mp4').split(';')[0], d = new Date(), p2 = n => String(n).padStart(2, '0');
      set('review');
      file = new File(chunks, `Recorded ${p2(d.getHours())}.${p2(d.getMinutes())}.${p2(d.getSeconds())}.${kind.includes('webm') ? 'webm' : 'mp4'}`, { type: kind });
      url = URL.createObjectURL(file); review.src = url;
      videoReady(review).then(() => review.play()).catch(() => {});
    };
    me.start(); set('rec');
    const t0 = performance.now(), show = () => { const s = (performance.now() - t0) / 1000; rec.textContent = `${Math.min(prefs.len, Math.floor(s))} / ${prefs.len} s`; if (s >= prefs.len) { beep(440, 0.35); stopRec(); } };
    show(); timer = setInterval(show, 100);
  }
  function stopRec() { clearInterval(timer); if (mr && mr.state !== 'inactive') mr.stop(); }

  // ---------- closing ----------
  // a page in the background loses the camera: keep what was filmed so far
  const onHide = () => { if (document.hidden) { if (state === 'rec') stopRec(); else if (state === 'count') set('ready'); } };
  const close = () => { if (dlg.open) dlg.close(); };
  document.addEventListener('visibilitychange', onHide);
  addEventListener('hashchange', close);
  dlg.addEventListener('close', () => {
    closed = true; clearInterval(timer); stopRec(); stopCam(); live.srcObject = null;
    if (navigator.mediaDevices.removeEventListener) navigator.mediaDevices.removeEventListener('devicechange', onDevices);
    document.removeEventListener('visibilitychange', onHide); removeEventListener('hashchange', close);
    if (url) URL.revokeObjectURL(url); if (audio) audio.close(); if (wake) wake.release().catch(() => {});
    dlg.remove();
  });
  document.body.append(dlg); dlg.showModal(); openCam();
}
