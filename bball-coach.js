// Shot coach: record or choose a clip of a basketball shot, track the body with the MediaPipe
// Pose Landmarker (lib/posevideo.js, all in this page), find each shot in the clip,
// measure the form checkpoints coaches teach, draw the skeleton over the video and
// coach the one or two things worth fixing first. No Claude call: the coaching is
// rule-based, so it gives the same answer every time and works anywhere.
//
// Measures come from 2D image landmarks, so they are estimates. The camera angle
// decides which measures are trustworthy: side-on for legs, arc and timing;
// facing the shooter for elbow alignment and drift.
import { LM, trackVideo, cleanTrack, videoReady } from './lib/posevideo.js';
import { recordMode, recordClip, isPhone } from './lib/recorder.js';
import { voice, spoken } from './lib/coachvoice.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const $ = (s, r = document) => r.querySelector(s);
const deg = r => r * 180 / Math.PI;
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const PREFS = 'sf.bcoach.prefs';
const DEFAULTS = { hand: 'auto', view: 'auto', voice: 'on', model: isPhone ? 'lite' : 'full' };
const loadPrefs = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS) || '{}') }; } catch { return { ...DEFAULTS }; } };

const savePrefs = p => { try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch {} };

const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [15, 19], [16, 20], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30]];
const SIDE = { R: { sh: LM.shoulderR, el: LM.elbowR, wr: LM.wristR, ix: LM.indexR, hip: LM.hipR, kn: LM.kneeR, an: LM.ankleR, o: 'L' }, L: { sh: LM.shoulderL, el: LM.elbowL, wr: LM.wristL, ix: LM.indexL, hip: LM.hipL, kn: LM.kneeL, an: LM.ankleL, o: 'R' } };

// ---------- coaching text: why it matters, the fix, a drill ----------
export const COACH = {
  legs: {
    title: 'Legs: the dip',
    why: 'Power for the shot comes from the legs. Without a knee bend the arms have to throw the ball, and the shot goes flat and short when you get tired.',
    fix: 'Sit into the shot: bend the knees as the ball comes up, then push the floor away and let that push carry the ball up.',
    drill: 'Form shooting one step from the rim, 10 makes: say "dip" out loud on every rep so the knees bend before the ball rises.' },
  set: {
    title: 'Set point: the L',
    why: 'An elbow bent to about a right angle under the ball loads the arm like a spring and lines the ball up with the rim. Too closed and the ball sits behind the head; too open and it becomes a push.',
    fix: 'Bring the ball up to just above the forehead with the shooting elbow under it, forearm straight up, so arm and forearm make an L.',
    drill: 'Wall freeze: stand side-on to a mirror or wall, lift to the set point, freeze for 2 seconds and check the L. 10 reps, then 10 shots from close range.' },
  release: {
    title: 'Release: full extension',
    why: 'Straightening the arm all the way at release adds arc and keeps the ball on line. A short arm stops the push early and leaves the ball flat.',
    fix: 'Reach up and out until the elbow locks, as if putting the ball on a high shelf just above the rim.',
    drill: 'One-hand shooting close in: guide hand behind the back, 10 makes each from 3 spots, finishing with the elbow above the eyebrow.' },
  arc: {
    title: 'Release angle (arc)',
    why: 'A higher arc gives the ball a bigger target: the rim looks wider to a ball dropping in steeply than to one coming in flat.',
    fix: 'Shoot up, not out. Aim to have the arm finish pointing high, roughly at the top of the backboard square from close range.',
    drill: 'Arc ladder: from the block, try to swish the ball over an imaginary line one metre above the rim. 5 makes, then step back.' },
  follow: {
    title: 'Follow-through',
    why: 'Holding the finish (arm up, wrist snapped, fingers to the rim) makes the release the same every time and gives the ball backspin, which softens bounces on the rim.',
    fix: 'Hold your finish until the ball hits the rim: "reach into the cookie jar" with the wrist relaxed and the fingers pointing down.',
    drill: 'Hold-it game: every shot, keep the follow-through frozen until the ball lands. Any shot where you drop the arm early does not count.' },
  timing: {
    title: 'Release timing in the jump',
    why: 'Letting go on the way up, just before the top of the jump, uses the legs\' push and is quicker to get off. Letting go on the way down loses that push and the shot comes up short.',
    fix: 'Start the arms rising with the legs so the ball is already leaving as the feet leave the floor. One motion, no pause at the top.',
    drill: 'Hop and shoot from 2 m: small jump, ball must be gone before the top of the jump. 10 makes, then add distance.' },
  rhythm: {
    title: 'Rhythm: one smooth motion',
    why: 'A pause at the set point breaks the chain from legs to arm, so the arms do all the work and the shot is slower to get off.',
    fix: 'Dip and rise in one count: "down, up and out" without stopping the ball at the top.',
    drill: 'Catch-and-shoot on a count of two: "one" for the catch and dip, "two" for the release. 3 sets of 10.' },
  balance: {
    title: 'Balance: land where you took off',
    why: 'Drifting or fading in the air changes where the ball goes and how far. Landing on the same spot means the jump went straight up.',
    fix: 'Jump straight up, eyes on the rim, and land on both feet in the same place (a few centimetres forward is fine).',
    drill: 'Tape a small X on the floor. Shoot from the X and land on it. Count only shots where you land on the X.' },
  elbow: {
    title: 'Elbow in line',
    why: 'If the elbow flares out ("chicken wing"), the arm pushes the ball sideways and misses go left or right.',
    fix: 'Keep the shooting elbow under the ball and pointing at the rim; hand, elbow and knee on one line.',
    drill: 'Line shooting: stand on a floor line pointing at the rim, ball and elbow above the line, 10 one-hand shots close in.' },
  stance: {
    title: 'Stance',
    why: 'Feet about shoulder-width give a steady base; too narrow and you tip, too wide and the legs cannot push straight up.',
    fix: 'Feet shoulder-width, shooting-side foot slightly ahead, toes toward the rim.',
    drill: 'Before each shot, check the feet: quick glance down, adjust, then shoot. 20 reps until you no longer need to look.' }
};
export const ORDER = ['legs', 'release', 'set', 'elbow', 'timing', 'follow', 'arc', 'balance', 'rhythm', 'stance'];

export function initCoach() {
  const root = $('#coachRoot');
  root.innerHTML = `
  <div class="imm">
    <div class="leftcol">
      <div class="drop" id="bcDrop">
        <div class="bcwrap" id="bcWrap" hidden><video id="bcVid" controls muted playsinline webkit-playsinline preload="auto"></video><canvas id="bcCv" aria-hidden="true"></canvas></div>
        <div class="hint" id="bcHint">Record a shot with this device's camera, or choose a video you already have. It stays on this device: the pose model runs inside this page.</div>
        <div class="btnrow" style="justify-content:center"><button class="btn cta" id="bcRec" type="button"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg><span class="lbl">Record a shot</span></button><label class="btn filebtn" id="bcChoose"><svg class="i" viewBox="0 0 24 24"><path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/></svg><span class="lbl">Choose a video</span><input type="file" id="bcFile" accept="video/*"></label></div>
        <div class="filename" id="bcName"></div>
      </div>
      <div class="bcbar" id="bcBar" hidden>
        <div class="chips" id="bcPhases" role="group" aria-label="Jump to a moment"></div>
        <div class="chips" id="bcSpeed" role="group" aria-label="Speed"></div>
        <label class="bcskel"><input type="checkbox" id="bcSkel" checked> Skeleton</label>
      </div>

    </div>
    <div class="panel" id="bcPanel">
      <div><h2>Shot coach</h2></div>
      <p class="lede">Film a shot, and the pose model marks the dip, set point, release and landing, measures the form coaches teach, and picks the one thing to work on next.</p>
      <div class="group"><h3>Shooting hand</h3><div class="chips" id="bcHand" role="group" aria-label="Shooting hand"></div></div>
      <div class="group"><h3>Camera</h3><div class="chips" id="bcView" role="group" aria-label="Camera"></div></div>
      <div class="group"><h3>Pose model</h3><div class="chips" id="bcModel" role="group" aria-label="Pose model"></div><p class="note">Lite is faster and is the usual choice on a phone. Full places the joints more precisely but takes longer.</p></div>
      <div class="group"><h3>Coach's voice</h3><div class="chips" id="bcVoice" role="group" aria-label="Coach's voice"></div><p class="note">Reads the result out loud when the check is done, so the player can hear it from the court. Turn the phone's volume up, or use a Bluetooth speaker.</p></div>
      <div class="btnrow"><button class="btn cta" id="bcGo" type="button" disabled>Check my shot</button><button class="btn ghost" id="bcStop" type="button" hidden>Stop</button><button class="btn" id="bcSay" type="button" hidden>Say it again</button></div>
      <progress id="bcProg" max="1" value="0" hidden></progress>
      <div class="status" id="bcStatus" aria-live="polite"></div>
      <div id="bcOut" class="shot"></div>
      <p class="kbd">Pose tracking by <a href="https://github.com/google-ai-edge/mediapipe" target="_blank" rel="noopener">MediaPipe Pose Landmarker</a> © Google LLC, Apache License 2.0. Measures come from a flat video, so treat them as estimates; the camera angle changes what can be judged.</p>
    </div>
    <div class="panel">
        <h3>Filming tips</h3>
        <ul class="tips">
          <li>Side-on (camera level with the hips, about 4 m away, to the shooting-hand side) shows legs, arc, timing and follow-through best.</li>
          <li>Facing the shooter shows elbow alignment, stance and drift.</li>
          <li>Whole body in frame from feet to fingertips at the top of the release. Phone still, normal speed (not slow-motion).</li>
          <li>Several shots in one clip is fine: each one is found and checked. Clips up to 90 seconds.</li>
        </ul>
      </div>
  </div>`;

  const vid = $('#bcVid'), cv = $('#bcCv'), ctx = cv.getContext('2d');
  const prefs = loadPrefs();
  let file = null, url = null, ctl = null, R = null, shotIx = 0, skel = true, drawing = false;

  const chips = (box, opts, cur, on) => { box.textContent = ''; opts.forEach(([id, name]) => { const b = el('button', 'chip', name); b.type = 'button'; b.setAttribute('aria-pressed', String(id === cur)); b.onclick = () => on(id); box.append(b); }); };
  const drawPrefs = () => {
    chips($('#bcHand'), [['auto', 'Work it out'], ['R', 'Right'], ['L', 'Left']], prefs.hand, v => { prefs.hand = v; savePrefs(prefs); drawPrefs(); if (R) reanalyse(); });
    chips($('#bcVoice'), [['on', 'Read it aloud'], ['off', 'Silent']], prefs.voice, v => { prefs.voice = v; savePrefs(prefs); drawPrefs(); if (v === 'off') voice.stop(); });
    chips($('#bcModel'), [['lite', 'Lite'], ['full', 'Full']], prefs.model, v => { prefs.model = v; savePrefs(prefs); drawPrefs(); });
    chips($('#bcView'), [['auto', 'Work it out'], ['side', 'Side-on'], ['front', 'Facing the shooter']], prefs.view, v => { prefs.view = v; savePrefs(prefs); drawPrefs(); if (R) reanalyse(); });
  };
  drawPrefs();
  chips($('#bcSpeed'), [[1, '1×'], [0.5, '½×'], [0.25, '¼×']], 1, function set(v) { vid.playbackRate = v; chips($('#bcSpeed'), [[1, '1×'], [0.5, '½×'], [0.25, '¼×']], v, set); });
  $('#bcSkel').onchange = e => { skel = e.target.checked; paint(); };

  // ---------- picking a clip ----------
  const pick = f => {
    if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|webm|m4v)$/i.test(f.name)) { status('That file is not a video. Choose an MP4, MOV or WebM clip.', true); return; }
    file = f; R = null; $('#bcSay').hidden = true; $('#bcOut').textContent = ''; $('#bcBar').hidden = true;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f); vid.src = url; vid.playbackRate = 1; vid.load();
    $('#bcWrap').hidden = false; $('#bcHint').hidden = true;
    $('#bcRec').classList.remove('cta'); $('#bcRec .lbl').textContent = 'Record another'; $('#bcChoose').classList.remove('cta'); $('#bcChoose .lbl').textContent = 'Choose a different video';
    $('#bcName').textContent = `${f.name} · ${(f.size / 1e6).toFixed(1)} MB`;
    $('#bcGo').disabled = false; status('Video ready. Press Check my shot.');
    videoReady(vid).then(fit, e => status(e.message, true));
  };
  $('#bcFile').onchange = e => pick(e.target.files[0]);
  if (!recordMode()) { $('#bcRec').hidden = true; $('#bcChoose').classList.add('cta'); } // no camera for this page: choosing a video is the way in
  $('#bcRec').onclick = () => {
    if (ctl) return; // a clip is being checked
    vid.pause(); voice.stop();
    recordClip({ title: 'Record your shot', tip: 'Best with your whole body in frame, feet to raised fingertips; without the legs only the arms are judged. Side-on at hip height, about 4 m away, shows the most. 10 seconds gives the finest detail.', useLabel: 'Check this shot',
      onClip: f => { pick(f); if (file === f) $('#bcGo').click(); } }); // still inside the press, so the check can start and speak
  };
  const drop = $('#bcDrop');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); });

  function status(t, err) { const s = $('#bcStatus'); s.className = 'status' + (err ? ' err' : ''); s.textContent = t; }
  function fit() {
    const w = vid.videoWidth, h = vid.videoHeight; if (!w) return;
    const wrap = $('#bcWrap'); wrap.style.aspectRatio = `${w} / ${h}`; wrap.style.width = `min(100%, calc(62vh * ${w / h}))`;
    cv.width = Math.min(1280, w); cv.height = Math.round(cv.width * h / w); paint();
  }

  // ---------- tracking ----------
  $('#bcGo').onclick = async () => {
    if (!file) return;
    // inside the tap: iOS Safari only decodes frames for seeking, and only lets the page speak later, once both started from a tap
    if (prefs.voice === 'on') voice.unlock();
    const pr = vid.play(); if (pr) pr.then(() => vid.pause(), () => {});
    ctl = new AbortController(); $('#bcGo').disabled = true; $('#bcStop').hidden = false; $('#bcProg').hidden = false; $('#bcProg').value = 0; $('#bcOut').textContent = '';
    try {
      await videoReady(vid);
      if (vid.duration > 91) throw new Error('This clip is longer than 90 seconds. Trim it to the shots and try again.');
      const fps = vid.duration <= 10.5 ? 30 : vid.duration <= 31 ? 15 : 10; // fewer frames on long clips: phones track about 5 to 20 frames a second
      const look = async (o, pre = '') => {
        const raw = await trackVideo(vid, { fps, signal: ctl.signal, ...o, onProgress: (t, p) => { status(pre + t); if (p != null) $('#bcProg').value = p; } });
        let track = null; try { track = cleanTrack(raw, { win: 1 }); analyse(track, prefs); return { raw, track }; } catch (error) { return { raw, track, error }; }
      };
      let r = await look({ model: prefs.model });
      const seen = r.raw.frames.filter(f => f.img);
      // nothing found with the quick model, or the player was lost for much of the clip: look once more with the full model, zoomed in on the player
      if (r.error && (prefs.model !== 'full' || seen.length < 0.7 * r.raw.frames.length)) {
        const again = await look({ model: 'full', crop: around(seen, vid.videoWidth, vid.videoHeight) }, 'Taking a closer look. ');
        if (!again.error || again.track || !r.track) r = again;
      }
      if (!r.track) throw r.error;
      R = { track: r.track }; reanalyse(); if (R.shots && prefs.voice === 'on') speakResult();
    } catch (e) {
      console.error(e); status(e.code === 'cancelled' ? 'Stopped.' : e.message || 'Something went wrong reading the video.', e.code !== 'cancelled');
    } finally { $('#bcGo').disabled = !file; $('#bcStop').hidden = true; $('#bcProg').hidden = true; ctl = null; }
  };
  $('#bcStop').onclick = () => ctl && ctl.abort();
  $('#bcSay').onclick = () => { voice.unlock(); speakResult(); };
  function speakResult() { if (!R || !R.shots) return; $('#bcSay').hidden = false; voice.say(spoken(R.shots, { COACH, ORDER }, R.legs)); }

  function reanalyse() {
    try { Object.assign(R, analyse(R.track, prefs)); shotIx = 0; renderResults(); vid.currentTime = R.shots[0].t.dip; paint(); }
    catch (e) { console.error(e); R.shots = null; status(e.message, true); $('#bcOut').textContent = ''; $('#bcBar').hidden = true; $('#bcSay').hidden = true; if (e.code === 'noshot') showMiss(e); }
  }
  /** No shot: show the moment the hand was highest with the skeleton on it, so it is plain whether the player or the tracking was the problem. */
  function showMiss(e) {
    seek(e.at); paint();
    const out = $('#bcOut'), box = el('div', 'sec');
    box.append(el('p', 'lead', 'The video is stopped where the tracker saw a hand highest, with what it saw drawn on top.'),
      el('p', 'fline', e.above ? 'A hand was above your head there, but it did not look like a shot: the arm has to push the ball up and open at the elbow.' : 'It never saw a hand clearly above your eyes.'),
      el('p', 'fline', 'If the lines do not sit on your arms, the tracker lost you. More light, a plainer background and only one person in view help most.'));
    if (url && file) { const a = el('a', 'btn', 'Save this clip'); a.href = url; a.download = file.name; box.append(a); }
    out.append(box);
  }
  /** The part of the frame to zoom in on: where the player was seen, or the middle of a wide picture if nobody was. */
  function around(seen, w, h) {
    if (!seen.length) return w > h ? { x: (1 - h / w) / 2, y: 0, w: h / w, h: 1 } : null;
    const at = (c, q) => { const v = seen.flatMap(f => f.img.map(p => p[c])).sort((a, b) => a - b); return Math.max(0, Math.min(1, v[Math.floor(q * (v.length - 1))])); };
    const x0 = at(0, 0.02), x1 = at(0, 0.98), y0 = at(1, 0.02), y1 = at(1, 0.98), px = Math.max((x1 - x0) * 0.5, 0.08), py = (y1 - y0) * 0.3; // room for raised arms
    const x = Math.max(0, x0 - px), y = Math.max(0, y0 - py);
    return { x, y, w: Math.min(1, x1 + px) - x, h: Math.min(1, y1 + py * 0.5) - y };
  }

  // ---------- results ----------
  function renderResults() {
    const out = $('#bcOut'); out.textContent = '';
    const shots = R.shots, s = shots[shotIx];
    status(`${shots.length} shot${shots.length > 1 ? 's' : ''} found · ${s.side === 'R' ? 'right' : 'left'} hand · ${R.view === 'side' ? 'side-on' : 'facing the shooter'} camera${R.viewGuess ? ' (worked out)' : ''}.${R.legs ? '' : ' Your legs were not in the frame, so only the arms were judged. Include your feet to check the legs, jump and balance.'}`);
    if (shots.length > 1) {
      const g = el('div', 'group'); g.append(el('h3', null, 'Shot'));
      const box = el('div', 'chips'); chips(box, shots.map((_, i) => [i, 'Shot ' + (i + 1)]), shotIx, i => { shotIx = i; renderResults(); seek(shots[i].t.dip); }); g.append(box); out.append(g);
    }
    const judged = s.checks.filter(c => c.st !== 'na');
    const good = judged.filter(c => c.st === 'good').length;
    const big = el('div', 'big');
    [[`${good}/${judged.length}`, 'checkpoints on target'], [s.m.knee != null ? Math.round(s.m.knee) + '°' : '—', 'knee angle at the dip'], [s.m.relElbow != null ? Math.round(s.m.relElbow) + '°' : '—', 'elbow at release'], [s.m.dipToRel != null ? s.m.dipToRel.toFixed(2) + ' s' : '—', 'dip to release']]
      .forEach(([v, l]) => { const d = el('div'); d.append(el('b', null, v), el('span', null, l)); big.append(d); });
    out.append(big);

    const work = ORDER.map(k => s.checks.find(c => c.k === k)).filter(c => c && c.st === 'work');
    const first = work[0] || ORDER.map(k => s.checks.find(c => c.k === k)).find(c => c && c.st === 'ok');
    const sec = el('div', 'sec');
    if (first) {
      sec.append(el('span', 'lab', 'Work on this first'));
      sec.append(card(first, 0, true));
    } else sec.append(el('p', 'lead', 'Every checkpoint we could judge is on target. Keep the same shot and add distance.'));
    out.append(sec);

    const list = el('div', 'faults');
    ORDER.map(k => s.checks.find(c => c.k === k)).filter(c => c && c !== first).sort((x, y) => (x.st === 'na') - (y.st === 'na')).forEach((c, i) => list.append(card(c, i + 1, false)));
    const sec2 = el('div', 'sec'); sec2.append(el('span', 'lab', 'Every checkpoint'), list); out.append(sec2);

    if (shots.length > 1) out.append(consistency(shots));
    const copy = el('button', 'btn', 'Copy these notes'); copy.type = 'button';
    copy.onclick = () => navigator.clipboard.writeText(notes(s)).then(() => { copy.textContent = 'Copied'; setTimeout(() => copy.textContent = 'Copy these notes', 1500); }, () => { copy.textContent = 'Copy is not allowed here'; });
    out.append(copy);

    const ph = $('#bcPhases'); ph.textContent = '';
    [['dip', 'Dip'], ['set', 'Set point'], ['rel', 'Release'], ['fin', 'Follow-through'], ['land', 'Landing']].forEach(([k, n]) => {
      if (s.t[k] == null) return; const b = el('button', 'chip', n); b.type = 'button'; b.onclick = () => seek(s.t[k]); ph.append(b);
    });
    $('#bcBar').hidden = false;
  }
  function card(c, n, lead) {
    const info = COACH[c.k];
    const d = el('div', 'fault ' + (c.st === 'work' ? 'major' : c.st === 'ok' ? 'minor' : 'okay'));
    const h = el('div', 'fhead'); h.append(el('span', 'fnum', c.st === 'good' ? '✓' : c.st === 'na' ? '–' : String(n || '!')), el('h3', null, info.title));
    h.append(el('span', 'pill ' + (c.st === 'good' ? 'good' : c.st === 'work' ? 'bad' : 'warn'), c.st === 'good' ? 'On target' : c.st === 'work' ? 'Work on it' : c.st === 'na' ? 'Not judged' : 'Close'));
    d.append(h);
    if (c.val) d.append(el('p', 'fnums', c.val));
    d.append(el('p', 'fline', c.say));
    if (c.st !== 'good' && c.st !== 'na' || lead) {
      [['Why it matters', info.why], ['Fix', info.fix], ['Drill', info.drill]].forEach(([k, v]) => { const p = el('p', 'fline'); p.append(el('b', null, k + ' '), document.createTextNode(v)); d.append(p); });
    }
    if (c.at != null) { const b = el('button', 'mbtn', 'Show me'); b.type = 'button'; b.onclick = () => seek(c.at); d.append(b); }
    return d;
  }
  function consistency(shots) {
    const sec = el('div', 'sec'); sec.append(el('span', 'lab', 'Shot to shot'));
    const t = el('table', 'nums'); const rows = [['Knee at dip', 'knee', '°'], ['Elbow at set point', 'setElbow', '°'], ['Elbow at release', 'relElbow', '°'], ['Arm angle at release', 'armAng', '°'], ['Dip to release', 'dipToRel', ' s']];
    t.innerHTML = '<thead><tr><th>Measure</th>' + shots.map((_, i) => `<th>${i + 1}</th>`).join('') + '<th>Spread</th></tr></thead>';
    const tb = el('tbody');
    rows.forEach(([name, k, u]) => {
      const v = shots.map(s => s.m[k]); const ok = v.filter(x => x != null);
      const tr = el('tr'); tr.append(el('td', null, name));
      v.forEach(x => tr.append(el('td', null, x == null ? '—' : (u === ' s' ? x.toFixed(2) : Math.round(x)) + u)));
      const spread = ok.length > 1 ? Math.max(...ok) - Math.min(...ok) : null;
      tr.append(el('td', null, spread == null ? '—' : (u === ' s' ? spread.toFixed(2) : Math.round(spread)) + u)); tb.append(tr);
    });
    t.append(tb); sec.append(t, el('p', 'note', 'Good shooters repeat the same motion: a small spread matters more than any single number.'));
    return sec;
  }
  const notes = s => ORDER.map(k => s.checks.find(c => c.k === k)).filter(Boolean).map(c => `${COACH[c.k].title}: ${c.st === 'good' ? 'on target' : c.st === 'work' ? 'work on it' : c.st === 'na' ? 'not judged' : 'close'}${c.val ? ' (' + c.val + ')' : ''}. ${c.say}${c.st === 'work' ? ' Drill: ' + COACH[c.k].drill : ''}`).join('\n');

  // ---------- overlay ----------
  function seek(t) { vid.pause(); vid.currentTime = Math.max(0, t); }
  function frameAt(t) { const tr = R && R.track; if (!tr) return -1; return Math.max(0, Math.min(tr.frames.length - 1, Math.round((t - (tr.t0 || 0)) * tr.fps))); }
  function paint() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!R || !R.track || !skel) return;
    const i = frameAt(vid.currentTime), f = R.track.frames[i]; if (!f) return;
    const s = R.shots && (R.shots.find(x => i >= x.f.a && i <= x.f.b) || R.shots[shotIx]);
    const W = cv.width, H = cv.height, P = j => [f.img[j][0] * W, f.img[j][1] * H];
    const lw = Math.max(2, W / 320);
    // wrist path through this shot so far
    if (s && i >= s.f.dip && i <= s.f.b) {
      ctx.setLineDash([lw * 2, lw * 2]); ctx.strokeStyle = 'rgba(79,213,52,.8)'; ctx.lineWidth = lw; ctx.beginPath();
      for (let k = s.f.dip; k <= i; k++) { const q = R.track.frames[k].img[SIDE[s.side].wr]; k === s.f.dip ? ctx.moveTo(q[0] * W, q[1] * H) : ctx.lineTo(q[0] * W, q[1] * H); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    const arm = s ? [SIDE[s.side].sh, SIDE[s.side].el, SIDE[s.side].wr, SIDE[s.side].ix] : [];
    BONES.forEach(([a, b]) => {
      const hot = arm.includes(a) && arm.includes(b);
      ctx.strokeStyle = hot ? '#4FD534' : 'rgba(255,255,255,.85)'; ctx.lineWidth = hot ? lw * 2.2 : lw * 1.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(...P(a)); ctx.lineTo(...P(b)); ctx.stroke();
    });
    [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(j => { ctx.fillStyle = arm.includes(j) ? '#4FD534' : '#fff'; ctx.beginPath(); ctx.arc(...P(j), lw * 1.8, 0, 7); ctx.fill(); });
    if (!s) return;
    const S = SIDE[s.side], fs = Math.max(13, W / 55);
    ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    const tag = (txt, [x, y]) => { const w = ctx.measureText(txt).width + fs * .7; ctx.fillStyle = 'rgba(13,14,13,.78)'; ctx.fillRect(x + fs * .6, y - fs * .8, w, fs * 1.4); ctx.fillStyle = '#fff'; ctx.fillText(txt, x + fs * .95, y + fs * .35); };
    tag(Math.round(ang(f.img, S.sh, S.el, S.wr, W, H)) + '°', P(S.el));
    if (R.legs) tag(Math.round(kneeAng(f.img, W, H)) + '°', P(S.kn));
    const names = [['dip', 'Dip'], ['set', 'Set point'], ['rel', 'Release'], ['fin', 'Follow-through'], ['land', 'Landing']];
    const near = names.find(([k]) => s.f[k] != null && Math.abs(i - s.f[k]) <= 1);
    if (near) { ctx.font = `700 ${fs * 1.4}px Inter, system-ui, sans-serif`; const w = ctx.measureText(near[1]).width + fs * 1.4; ctx.fillStyle = '#4FD534'; ctx.fillRect(fs, fs, w, fs * 2.2); ctx.fillStyle = '#071803'; ctx.fillText(near[1], fs * 1.7, fs * 2.55); }
  }
  const loop = () => { if (!drawing) return; paint(); vid.requestVideoFrameCallback ? vid.requestVideoFrameCallback(loop) : requestAnimationFrame(loop); };
  vid.addEventListener('play', () => { if (!drawing) { drawing = true; loop(); } });
  vid.addEventListener('pause', () => { drawing = false; paint(); });
  vid.addEventListener('seeked', paint);
  vid.addEventListener('loadedmetadata', fit);
  addEventListener('resize', () => { if (vid.videoWidth) fit(); });

  return { show() { drawPrefs(); }, leave() { vid.pause(); voice.stop(); if (ctl) ctl.abort(); } };
}

// ---------- geometry ----------
function ang(img, a, b, c, W = 1, H = 1) {
  const ax = img[a][0] * W - img[b][0] * W, ay = img[a][1] * H - img[b][1] * H, cx = img[c][0] * W - img[b][0] * W, cy = img[c][1] * H - img[b][1] * H;
  const d = Math.hypot(ax, ay) * Math.hypot(cx, cy); return d ? deg(Math.acos(Math.max(-1, Math.min(1, (ax * cx + ay * cy) / d)))) : 180;
}
// the more bent knee: in a dip both bend; this keeps one hidden leg from hiding the bend
function kneeAng(img, W, H) { return Math.min(ang(img, LM.hipL, LM.kneeL, LM.ankleL, W, H), ang(img, LM.hipR, LM.kneeR, LM.ankleR, W, H)); }

// ---------- analysis ----------
export function analyse(track, prefs = {}) {
  const F = track.frames, n = F.length, fps = track.fps, W = track.w, H = track.h, t0 = track.t0 || 0;
  const X = (f, j) => F[f].img[j][0] * W, Y = (f, j) => F[f].img[j][1] * H, vis = (f, j) => F[f].img[j][3];
  const tOf = f => t0 + f / fps;
  // Sizes are taken around one moment, not over the whole clip: a player who walks up to the camera to stop it gets much bigger in the picture.
  const near = (f, s, fn) => { const v = []; for (let k = Math.max(0, f - Math.round(s * fps)); k <= Math.min(n - 1, f + Math.round(s * fps)); k++) v.push(fn(k)); return v; };
  const torsos = F.map((_, f) => Math.abs((Y(f, LM.hipL) + Y(f, LM.hipR)) / 2 - (Y(f, LM.shoulderL) + Y(f, LM.shoulderR)) / 2));
  const torsoAt = F.map((_, f) => median(near(f, 0.6, k => torsos[k])));
  if (!(median(torsos) > 8)) throw new Error('The upper body was not clear enough to follow. Film from the waist or lower to above the raised hands.');
  // The model also guesses joints that are outside the picture. Legs count as seen only when a foot is really in the frame most of the time.
  const footIn = f => [LM.ankleL, LM.ankleR].some(j => F[f].img[j][1] < 0.99 && vis(f, j) >= 0.5);

  // shots, at least 1.2 s apart. Either a hand that comes up from the chest or lower to above the eyes with the arm opening,
  // or a push from the head: the ball is already up there and the elbow snaps open, with the hand barely passing the eyes.
  // Measured against the torso, which is in nearly every clip. A fast arm blurs, and a blurred hand is placed too low,
  // so the height asked for is small and the upward move does the rest.
  const top = f => Math.min(Y(f, LM.wristL), Y(f, LM.wristR));
  const isShot = f => {
    const s = Y(f, LM.wristR) <= Y(f, LM.wristL) ? SIDE.R : SIDE.L, torso = torsoAt[f], over = Y(f, LM.nose) - Y(f, s.wr);
    if (over < -0.05 * torso) return false;
    const E = k => ang(F[k].img, s.sh, s.el, s.wr, W, H), up = k => Y(k, s.sh) - Y(k, s.wr); // up: the hand above its own shoulder
    let shut = f, after = 0;
    for (let k = Math.max(0, f - Math.round(0.6 * fps)); k <= f; k++) if (E(k) < E(shut)) shut = k;
    for (let k = f; k <= Math.min(n - 1, f + Math.round(0.2 * fps)); k++) after = Math.max(after, E(k));
    if (after > 80 && after - E(shut) > 50 && up(f) > 0.2 * torso && up(f) - up(shut) > 0.12 * torso && Y(shut, LM.nose) - Y(shut, s.wr) > -0.6 * torso) return true;
    if (over < 0.12 * torso) return false;
    let low = -Infinity, open = 0;
    for (let k = Math.max(0, f - Math.round(1.5 * fps)); k <= f; k++) low = Math.max(low, Y(k, s.wr));
    for (let k = Math.max(0, f - Math.round(0.4 * fps)); k <= Math.min(n - 1, f + Math.round(0.4 * fps)); k++) open = Math.max(open, E(k));
    return low - Y(f, s.wr) > 0.7 * torso && open > 110;
  };
  const winP = Math.round(0.5 * fps), cand = [];
  for (let f = 1; f < n - 1; f++) {
    if (!isShot(f)) continue;
    let peak = true; for (let k = Math.max(0, f - winP); k <= Math.min(n - 1, f + winP); k++) if (top(k) < top(f)) { peak = false; break; }
    if (peak) cand.push(f);
  }
  const peaks = [];
  cand.forEach(f => { const last = peaks[peaks.length - 1]; if (last != null && f - last < 1.2 * fps) { if (top(f) < top(last)) peaks[peaks.length - 1] = f; } else peaks.push(f); });
  if (!peaks.length) {
    let hi = 0; for (let f = 1; f < n; f++) if (Y(f, LM.nose) - top(f) > Y(hi, LM.nose) - top(hi)) hi = f;
    throw Object.assign(new Error('No shot was found.'), { code: 'noshot', at: tOf(hi), above: Y(hi, LM.nose) - top(hi) > 0.12 * torsoAt[hi] });
  }
  const shW = median(peaks.flatMap(p => near(p, 0.6, k => Math.abs(X(k, LM.shoulderL) - X(k, LM.shoulderR)))));
  let view = prefs.view, viewGuess = false;
  if (!view || view === 'auto') { view = shW / median(peaks.map(p => torsoAt[p])) > 0.42 ? 'front' : 'side'; viewGuess = true; }

  const shots = peaks.map(p => {
    const side = prefs.hand === 'R' || prefs.hand === 'L' ? prefs.hand : (Y(p, LM.wristR) <= Y(p, LM.wristL) ? 'R' : 'L');
    const S = SIDE[side];
    const a = Math.max(0, p - Math.round(1.6 * fps)), b = Math.min(n - 1, p + Math.round(1.2 * fps));
    const seen = near(p, 1, footIn), legs = seen.filter(Boolean).length >= 0.7 * seen.length;
    // body height in pixels: nose to the lower ankle, plus a little for the top of the head; worked out from the torso when the legs are not in the frame
    const bodyH = legs ? median(near(p, 1, f => (Math.max(Y(f, LM.ankleL), Y(f, LM.ankleR)) - Y(f, LM.nose)) * 1.12)) : torsoAt[p] * 3.2;
    const E = f => ang(F[f].img, S.sh, S.el, S.wr, W, H), K = f => kneeAng(F[f].img, W, H);
    // dip: the deepest knee bend before the hand peaks (in the last 1.2 s)
    // without the legs in the frame: the ball's own dip, where the shooting hand is lowest
    const from = Math.max(a, p - Math.round(1.2 * fps)), deeper = legs ? (f, g) => K(f) < K(g) : (f, g) => Y(f, S.wr) > Y(g, S.wr);
    let dip = from; for (let f = from; f <= p; f++) if (deeper(f, dip)) dip = f;
    // release: arm close to straight and hand close to its highest point
    let eMax = 0; for (let f = dip; f <= p; f++) eMax = Math.max(eMax, E(f));
    let rel = p; for (let f = dip; f <= p; f++) if (E(f) >= eMax - 12 && Y(f, S.wr) <= Y(p, S.wr) + 0.06 * bodyH) { rel = f; break; }
    // set point: the hand first reaches eye level on the way up; else the most bent elbow with the hand above the shoulder
    let set = null; for (let f = dip; f <= rel; f++) if (Y(f, S.wr) <= Y(f, LM.nose)) { set = f; break; }
    if (set == null || set >= rel) { set = null; for (let f = dip; f < rel; f++) if (Y(f, S.wr) < Y(f, S.sh) && (set == null || E(f) < E(set))) set = f; }
    // the floor and the jump, from the lower ankle
    const foot = f => Math.max(Y(f, LM.ankleL), Y(f, LM.ankleR));
    const floor = median(Array.from({ length: Math.max(1, dip - a + 1) }, (_, k) => foot(a + k)));
    let off = null, land = null, apex = null, lift = 0;
    for (let f = dip; f <= b; f++) { const up = floor - foot(f); lift = Math.max(lift, up); if (off == null && up > 0.03 * bodyH) off = f; if (off != null && f > off + 2 && up < 0.015 * bodyH) { land = f; break; } }
    const jumped = legs && off != null && lift > 0.04 * bodyH;
    if (!legs) off = land = null;
    const hipY = f => (Y(f, LM.hipL) + Y(f, LM.hipR)) / 2, hipX = f => (X(f, LM.hipL) + X(f, LM.hipR)) / 2;
    if (jumped) { apex = off; for (let f = off; f <= (land ?? b); f++) if (hipY(f) < hipY(apex)) apex = f; }
    // follow-through: frames after release with the hand still above the head and the arm still long
    let hold = 0; for (let f = rel; f <= b; f++) { if (Y(f, S.wr) < Y(f, LM.nose) && E(f) > 140) hold++; else break; }
    const fin = Math.min(b, rel + Math.max(1, Math.round(Math.min(hold, 0.3 * fps))));
    let snap = false; for (let f = rel; f <= Math.min(b, rel + Math.round(0.4 * fps)); f++) if (Y(f, S.ix) > Y(f, S.wr) + 0.004 * bodyH) { snap = true; break; }
    // hitch: the hand nearly still for a while between the set point and the release
    let still = 0, maxStill = 0; for (let f = (set ?? dip) + 1; f <= rel; f++) { const v = Math.abs(Y(f, S.wr) - Y(f - 1, S.wr)) * fps / bodyH; still = v < 0.25 ? still + 1 : 0; maxStill = Math.max(maxStill, still); }
    const armVis = Math.min(vis(rel, S.sh), vis(rel, S.el), vis(rel, S.wr));
    const fwd = Math.sign(X(rel, S.wr) - X(rel, S.sh)) || 1;
    const landF = land ?? Math.min(b, rel + Math.round(0.6 * fps));
    const drift = (hipX(landF) - hipX(off ?? dip)) / bodyH;
    const m = {
      knee: legs ? K(dip) : null, setElbow: set != null ? E(set) : null, relElbow: Math.max(...[0, 1, 2, 3].map(k => rel + k <= b ? E(rel + k) : 0)),
      armAng: deg(Math.atan2(Y(rel, S.sh) - Y(rel, S.wr), Math.abs(X(rel, S.wr) - X(rel, S.sh)))),
      dipToRel: (rel - dip) / fps, hold: hold / fps, relVsApex: jumped ? (rel - apex) / fps : null, relVsOff: jumped ? (rel - off) / fps : null, drift, pause: maxStill / fps, armVis,
      elbowOut: set != null ? ((X(set, S.el) - X(set, S.wr)) * Math.sign(X(set, S.sh) - X(set, SIDE[S.o].sh))) / Math.max(1, shW) : null,
      stance: Math.abs(X(dip, LM.ankleL) - X(dip, LM.ankleR)) / Math.max(1, shW)
    };
    const checks = judge(m, { view, legs, jumped, snap, fwd, set, dip, rel, fin, tOf, unclear: armVis < 0.45 });
    return { side, legs, m, checks, f: { a, b, dip, set, rel, fin, land, off, apex }, t: { dip: tOf(dip), set: set != null ? tOf(set) : null, rel: tOf(rel), fin: tOf(fin), land: land != null ? tOf(land) : null } };
  });
  return { shots, view, viewGuess, legs: shots.every(s => s.legs) };
}

function judge(m, o) {
  const r = Math.round, C = [], side = o.view === 'side', front = !side;
  const add = (k, st, val, say, at) => C.push({ k, st, val, say, at });
  // legs (best side-on; facing the camera the knee angle still reads, a bit less exactly)
  const kb = 180 - m.knee, unseen = 'Your legs were not in the frame, so this was not judged. Move the camera back to include your feet.';
  if (!o.legs) add('legs', 'na', null, unseen);
  else if (m.knee > 155) add('legs', 'work', `knee ${r(m.knee)}°, about ${r(kb)}° of bend`, 'Almost no knee bend: the shot is coming from the arms.', o.tOf(o.dip));
  else if (m.knee > 145) add('legs', 'ok', `knee ${r(m.knee)}°, about ${r(kb)}° of bend`, 'A small dip. A little more bend will add range without more arm.', o.tOf(o.dip));
  else if (m.knee < 90) add('legs', 'ok', `knee ${r(m.knee)}°, about ${r(kb)}° of bend`, 'A very deep dip. It works, but it slows the shot; a slightly shallower dip is quicker to get off.', o.tOf(o.dip));
  else add('legs', 'good', `knee ${r(m.knee)}°, about ${r(kb)}° of bend`, 'Good knee bend: the legs are loading the shot.', o.tOf(o.dip));
  // set point elbow
  if (m.setElbow == null) add('set', 'na', null, 'The hand did not come clearly above the shoulder before the release, so the set point could not be measured.');
  else if (front && m.setElbow < 40) add('set', 'na', null, 'The forearm points at the camera here, so the elbow angle cannot be read. Film side-on to check the L.');
  else if (side && (m.setElbow < 55 || m.setElbow > 115)) add('set', m.setElbow < 45 || m.setElbow > 125 ? 'work' : 'ok', `elbow ${r(m.setElbow)}° (target about 70 to 100°)`, m.setElbow < 70 ? 'The elbow is closed tight: the ball sits low or behind the head, so the shot has a longer way to travel.' : 'The elbow is open wide at the set point, which turns the shot into a push from the chest.', o.tOf(o.set));
  else add('set', side ? 'good' : 'ok', `elbow ${r(m.setElbow)}°${side ? '' : ' (read from the front, so rough)'}`, side ? 'A clean L at the set point.' : 'The set point looks reasonable; film side-on to check the L properly.', o.tOf(o.set));
  // release extension
  if (o.unclear) add('release', 'na', null, 'The shooting arm was hard to see at the release (too fast, blurred or out of frame).');
  else if (m.relElbow < 140) add('release', 'work', `elbow ${r(m.relElbow)}° (target 160° or more)`, 'The arm stops well short of straight at the release.', o.tOf(o.rel));
  else if (m.relElbow < 158) add('release', 'ok', `elbow ${r(m.relElbow)}° (target 160° or more)`, 'Nearly full extension. Reach a touch higher through the ball.', o.tOf(o.rel));
  else add('release', 'good', `elbow ${r(m.relElbow)}°`, 'Full extension at the release.', o.tOf(o.rel));
  // arc (side-on only)
  if (!side) add('arc', 'na', null, 'Arc needs a side-on video.');
  else if (m.armAng < 45) add('arc', 'work', `arm ${r(m.armAng)}° above level (aim for about 55 to 80°)`, 'The arm finishes low and forward: a flat shot.', o.tOf(o.rel));
  else if (m.armAng < 55) add('arc', 'ok', `arm ${r(m.armAng)}° above level (aim for about 55 to 80°)`, 'Arc is a little flat. Finish higher.', o.tOf(o.rel));
  else add('arc', 'good', `arm ${r(m.armAng)}° above level`, 'The arm finishes high: good arc.', o.tOf(o.rel));
  // follow-through
  if (m.hold < 0.15) add('follow', 'work', `held ${m.hold.toFixed(2)} s`, 'The arm comes down right after the release.', o.tOf(o.fin));
  else if (m.hold < 0.3 || (side && !o.snap)) add('follow', 'ok', `held ${m.hold.toFixed(2)} s${side ? (o.snap ? ', wrist snapped' : ', wrist snap not seen') : ''}`, m.hold < 0.3 ? 'A short follow-through. Hold it until the ball reaches the rim.' : 'Good hold, but the wrist snap was not clear; fingers should point down to the floor at the finish.', o.tOf(o.fin));
  else add('follow', 'good', `held ${m.hold.toFixed(2)} s${side ? ', wrist snapped' : ''}`, 'A held follow-through.', o.tOf(o.fin));
  // release timing in the jump
  if (!o.legs) add('timing', 'na', null, unseen);
  else if (m.relVsApex == null) add('timing', 'na', null, 'No jump was seen, so this is a set shot. That is fine at shorter range and for younger players.');
  else if (m.relVsApex > 0.07) add('timing', 'work', `released ${m.relVsApex.toFixed(2)} s after the top of the jump`, 'The ball leaves on the way down, so the legs\' push is lost.', o.tOf(o.rel));
  else if (m.relVsApex > 0.02) add('timing', 'ok', `released at the top of the jump`, 'Released at the very top. A fraction earlier uses more of the legs.', o.tOf(o.rel));
  else add('timing', 'good', `released ${Math.abs(m.relVsApex).toFixed(2)} s before the top`, 'Released on the way up, before the top of the jump.', o.tOf(o.rel));
  // rhythm
  if (!o.legs) add('rhythm', 'na', null, unseen);
  else if (m.knee > 155) add('rhythm', 'na', null, 'There was no real knee dip to time the shot from.');
  else if (m.dipToRel > 0.9) add('rhythm', 'work', `dip to release ${m.dipToRel.toFixed(2)} s`, 'A slow build-up from the dip to the release.', o.tOf(o.dip));
  else if (m.pause >= 0.15) add('rhythm', 'ok', `pause of ${m.pause.toFixed(2)} s near the set point`, 'The ball stops at the top before the release (a two-motion shot). Fine from long range, but a one-motion shot is quicker.', o.tOf(o.set ?? o.dip));
  else add('rhythm', 'good', `dip to release ${m.dipToRel.toFixed(2)} s`, 'One smooth motion from the dip to the release.', o.tOf(o.dip));
  // balance
  const dr = m.drift * (side ? o.fwd : 1);
  if (!o.legs) add('balance', 'na', null, unseen);
  else if (side) {
    if (dr < -0.1) add('balance', 'work', `landed ${Math.round(-dr * 100)}% of your height behind the take-off`, 'Fading back in the air.', o.tOf(o.fin));
    else if (dr > 0.22) add('balance', 'ok', `landed ${Math.round(dr * 100)}% of your height in front`, 'Drifting forward. A small forward landing is normal; this much changes the distance.', o.tOf(o.fin));
    else add('balance', 'good', 'landed near the take-off spot', 'Straight up and down.', o.tOf(o.fin));
  } else {
    const d = Math.abs(m.drift);
    if (d > 0.12) add('balance', 'work', `landed ${Math.round(d * 100)}% of your height to the side`, 'Drifting sideways in the air.', o.tOf(o.fin));
    else add('balance', 'good', 'landed near the take-off spot', 'No sideways drift.', o.tOf(o.fin));
  }
  // elbow alignment and stance (facing the shooter only)
  if (side) { add('elbow', 'na', null, 'Elbow alignment needs a video facing the shooter.'); add('stance', 'na', null, 'Stance width needs a video facing the shooter.'); }
  else {
    if (m.elbowOut == null) add('elbow', 'na', null, 'The set point was not clear enough to check the elbow.');
    else if (m.elbowOut > 0.4) add('elbow', 'work', `elbow ${Math.round(m.elbowOut * 100)}% of shoulder width outside the hand`, 'The shooting elbow flares out to the side.', o.tOf(o.set));
    else if (m.elbowOut > 0.22) add('elbow', 'ok', `elbow ${Math.round(m.elbowOut * 100)}% of shoulder width outside the hand`, 'The elbow is a little out. Tuck it under the ball.', o.tOf(o.set));
    else add('elbow', 'good', 'elbow under the ball', 'Hand and elbow are in line.', o.tOf(o.set));
    if (!o.legs) add('stance', 'na', null, unseen);
    else if (m.stance < 0.6) add('stance', 'ok', `feet ${m.stance.toFixed(1)}× shoulder width`, 'Narrow stance. Widen to about shoulder-width.', o.tOf(o.dip));
    else if (m.stance > 1.7) add('stance', 'ok', `feet ${m.stance.toFixed(1)}× shoulder width`, 'Wide stance. Bring the feet in to about shoulder-width.', o.tOf(o.dip));
    else add('stance', 'good', `feet ${m.stance.toFixed(1)}× shoulder width`, 'Steady, shoulder-width base.', o.tOf(o.dip));
  }
  return C;
}
