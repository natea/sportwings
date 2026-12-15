// Video -> 3D pose track, all in the browser. Runs the MediaPipe Pose
// Landmarker on every frame of an uploaded clip and returns, per frame, the 33
// image landmarks (normalised x,y in the frame) and the 33 world landmarks
// (metres, origin at the hip centre). Nothing leaves the page.
//
// The model and runtime are self-hosted next to the page (artifact sandboxes
// block CDN fetches at runtime): lib/vendor/mediapipe/vision_bundle.mjs,
// wasm/vision_wasm_internal.{js,wasm}, models/pose_landmarker_{lite,full}.b64.txt
// (base64 because artifacts only serve web file types). Lite is smaller and faster,
// for phones; full places the joints more precisely and is the default.
//
//   const track = await trackVideo(videoEl, {fps: 30, model: 'full', onProgress, signal})
//   track = {fps, w, h, duration, frames: [{t, img: [[x,y,z,vis]x33] | null, world: [[x,y,z,vis]x33] | null}]}

export const LM = {
  nose: 0, earL: 7, earR: 8, shoulderL: 11, shoulderR: 12, elbowL: 13, elbowR: 14, wristL: 15, wristR: 16,
  pinkyL: 17, pinkyR: 18, indexL: 19, indexR: 20, hipL: 23, hipR: 24, kneeL: 25, kneeR: 26,
  ankleL: 27, ankleR: 28, heelL: 29, heelR: 30, toeL: 31, toeR: 32
};
// MediaPipe "left" is the person's left. Mirroring a clip swaps these pairs.
export const LR_PAIRS = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];

const base = new URL('./vendor/mediapipe/', import.meta.url);
const MB = { lite: 19, full: 24 }; // runtime and model together, as downloaded
let loading = null, loadedModel = null, cpuOnly = false, running = 0;

/** Load (once) the pose model. GPU first, CPU if the GPU delegate fails (or if cpu is asked for: some iPhones build a GPU model that then throws on every frame). */
export function loadPoseModel(onStatus = () => {}, { cpu = false, model = 'full' } = {}) {
  if (cpu && !cpuOnly) { cpuOnly = true; loading = null; }
  if (loading && loadedModel !== model) {
    if (running <= 1) loading.then(lm => lm.close()).catch(() => {}); // a phone has no room for two; left alone only while another clip is still using it
    loading = null;
  }
  if (loading) return loading;
  loadedModel = model;
  loading = (async () => {
    onStatus(`Loading the pose model (about ${MB[model]} MB, first time only)…`);
    const { PoseLandmarker } = await import(new URL('vision_bundle.mjs', base).href);
    const fileset = { wasmLoaderPath: new URL('wasm/vision_wasm_internal.js', base).href, wasmBinaryPath: new URL('wasm/vision_wasm_internal.wasm', base).href };
    const res = await fetch(new URL(`models/pose_landmarker_${model}.b64.txt`, base));
    if (!res.ok) throw new Error('pose model download failed: ' + res.status);
    const b64 = await res.text();
    const bin = atob(b64.trim()), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const opts = d => ({ baseOptions: { modelAssetBuffer: buf, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
    if (cpuOnly) return await PoseLandmarker.createFromOptions(fileset, opts('CPU'));
    try { return await PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
    catch (e) { console.warn('GPU delegate failed, using CPU', e); return await PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
  })();
  // a failed download is not the video's fault: say so, and let the next press try again
  loading = loading.catch(e => { loading = null; console.error(e); throw Object.assign(new Error('The pose model could not be loaded. Check your connection, then try again.'), { code: 'model' }); });
  return loading;
}

function seek(video, t) {
  return new Promise((res, rej) => {
    if (Math.abs(video.currentTime - t) < 1e-4 && video.readyState >= 2) { res(); return; }
    const done = () => { video.removeEventListener('seeked', done); video.removeEventListener('error', fail); res(); };
    const fail = () => { video.removeEventListener('seeked', done); rej(new Error('The video could not be read.')); };
    video.addEventListener('seeked', done); video.addEventListener('error', fail);
    video.currentTime = t;
  });
}

/** Wait until a <video> has metadata, a first frame and a length. */
export async function videoReady(video) {
  await firstFrame(video);
  if (video.duration !== Infinity) return;
  // a clip recorded in the browser can come without its length: jumping past the end makes the browser work it out
  if (!measuring.has(video)) measuring.set(video, measure(video).finally(() => measuring.delete(video)));
  await measuring.get(video);
}
const measuring = new WeakMap(); // two callers at once share one measurement
async function measure(video) {
  await new Promise(res => {
    const done = () => { if (video.duration === Infinity) return; clearTimeout(to); video.removeEventListener('durationchange', done); res(); };
    const to = setTimeout(() => { video.removeEventListener('durationchange', done); res(); }, 5000);
    video.addEventListener('durationchange', done); video.currentTime = 1e7;
  });
  await seek(video, 0);
}
function firstFrame(video) {
  return new Promise((res, rej) => {
    if (video.readyState >= 2 && video.videoWidth) { res(); return; }
    const ok = () => { cleanup(); res(); }, bad = () => { cleanup(); rej(Object.assign(new Error('This video format is not supported by the browser. Try an MP4 (H.264) or WebM file.'), { code: 'format' })); };
    const cleanup = () => { video.removeEventListener('loadeddata', ok); video.removeEventListener('error', bad); };
    video.addEventListener('loadeddata', ok); video.addEventListener('error', bad);
  });
}

const r4 = n => Math.round(n * 1e4) / 1e4;
const pack = (lms, c) => lms ? lms.map(p => [r4(c ? c.x + p.x * c.w : p.x), r4(c ? c.y + p.y * c.h : p.y), r4(c ? p.z * c.w : p.z), Math.round((p.visibility ?? 1) * 100) / 100]) : null;

/** Track every frame of [t0, t1] at `fps`. Seeks frame by frame, so it is exact and repeatable.
 *  crop {x, y, w, h} (parts of the frame, 0 to 1) looks at that part only, which finds a person who is small
 *  in the picture; the landmarks still come back in whole-frame terms. */
export async function trackVideo(video, opts = {}) {
  running++;
  try { return await track(video, opts); } finally { running--; }
}
async function track(video, { fps = 30, t0 = 0, t1 = null, model = 'full', crop = null, onProgress = () => {}, signal } = {}) {
  await videoReady(video);
  let lm = await loadPoseModel(onProgress, { model }), errs = 0;
  const end = Math.min(t1 ?? video.duration, video.duration - 1e-3);
  const n = Math.max(1, Math.floor((end - t0) * fps) + 1);
  const frames = [];
  video.pause();
  // Copy each decoded frame to a canvas first: some browsers hand the GPU a stale
  // texture for a paused, seeked <video>, but a 2D canvas always holds the new frame.
  const c = crop || { x: 0, y: 0, w: 1, h: 1 }, sw = video.videoWidth * c.w, sh = video.videoHeight * c.h;
  const sc = Math.min(1, 960 / Math.max(sw, sh));
  const cv = document.createElement('canvas'); cv.width = Math.round(sw * sc); cv.height = Math.round(sh * sc);
  const ctx = cv.getContext('2d', { willReadFrequently: false });
  let ts = (performance.now() | 0) + 1; // VIDEO mode needs strictly increasing timestamps
  for (let i = 0; i < n; i++) {
    if (signal && signal.aborted) throw Object.assign(new Error('Stopped.'), { code: 'cancelled' });
    const t = t0 + i / fps;
    await seek(video, t);
    let res = null;
    ctx.drawImage(video, video.videoWidth * c.x, video.videoHeight * c.y, sw, sh, 0, 0, cv.width, cv.height);
    try { res = lm.detectForVideo(cv, ts); } catch (e) { console.warn(e); errs++; }
    // the GPU model failed on every one of the first frames: switch to the CPU model and start again
    if (errs === 4 && i === 3 && !cpuOnly) { onProgress('Switching the pose model to this device\'s processor…'); lm = await loadPoseModel(onProgress, { cpu: true, model }); frames.length = 0; i = -1; errs = 0; ts += 1000; continue; }
    ts += Math.round(1000 / fps);
    frames.push({ t: r4(t - t0), img: pack(res?.landmarks?.[0], crop), world: pack(res?.worldLandmarks?.[0]) });
    if (i % 3 === 0 || i === n - 1) onProgress(`Tracking your body: frame ${i + 1} of ${n}`, (i + 1) / n);
    if (i % 6 === 5) await new Promise(r => setTimeout(r, 0)); // let the page paint
  }
  return { v: 1, fps, w: video.videoWidth, h: video.videoHeight, t0, duration: (n - 1) / fps, frames };
}

/** Fill gaps (no detection) by linear interpolation and smooth with a centred window. */
export function cleanTrack(track, { win = 2 } = {}) {
  const F = track.frames, n = F.length;
  const ok = F.map(f => !!(f.img && f.world));
  const good = ok.filter(Boolean).length;
  if (good < Math.max(8, n * 0.4)) throw new Error(`Only ${good} of ${n} frames found a person. Film the whole body, side-on light, and keep the camera still.`);
  const fill = key => {
    const out = F.map(f => f[key] && f[key].map(p => p.slice()));
    let last = -1;
    for (let i = 0; i < n; i++) {
      if (!ok[i]) continue;
      if (last < 0) for (let k = 0; k < i; k++) out[k] = out[i].map(p => p.slice());
      else if (i - last > 1) for (let k = last + 1; k < i; k++) { const f = (k - last) / (i - last); out[k] = out[last].map((p, j) => p.map((v, c) => v + (out[i][j][c] - v) * f)); }
      last = i;
    }
    for (let k = last + 1; k < n; k++) out[k] = out[last].map(p => p.slice());
    // smoothing (visibility left alone)
    const sm = out.map((fr, i) => fr.map((p, j) => {
      const o = p.slice();
      for (let c = 0; c < 3; c++) { let s = 0, w = 0; for (let k = -win; k <= win; k++) { const q = out[i + k]; if (!q) continue; const wt = win + 1 - Math.abs(k); s += q[j][c] * wt; w += wt; } o[c] = s / w; }
      return o;
    }));
    return sm;
  };
  const img = fill('img'), world = fill('world');
  return { ...track, found: good, frames: F.map((f, i) => ({ t: f.t, img: img[i], world: world[i], detected: ok[i] })) };
}
