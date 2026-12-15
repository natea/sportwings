// The strip: one shot at six moments. Joint positions come from the same 3D frames as the pictures;
// the numbers and sentences are the Shot coach's own result for this clip.
const J = {"ready":{"head":[345,565],"shoulderL":[315,610],"shoulderR":[355,619],"elbowL":[351,733],"elbowR":[321,727],"wristL":[426,743],"wristR":[416,725],"hipL":[288,818],"hipR":[307,827],"kneeL":[316,984],"kneeR":[343,1000],"ankleL":[266,1144],"ankleR":[296,1168]},"dip":{"head":[380,622],"shoulderL":[343,663],"shoulderR":[385,675],"elbowL":[442,744],"elbowR":[413,779],"wristL":[492,697],"wristR":[477,717],"hipL":[286,864],"hipR":[304,874],"kneeL":[368,1006],"kneeR":[395,1022],"ankleL":[269,1143],"ankleR":[298,1167]},"set":{"head":[285,483],"shoulderL":[262,537],"shoulderR":[314,532],"elbowL":[371,470],"elbowR":[447,518],"wristL":[381,394],"wristR":[398,425],"hipL":[291,742],"hipR":[310,749],"kneeL":[329,907],"kneeR":[356,920],"ankleL":[308,1071],"ankleR":[339,1093]},"release":{"head":[245,436],"shoulderL":[229,493],"shoulderR":[282,480],"elbowL":[328,411],"elbowR":[367,375],"wristL":[354,327],"wristR":[396,273],"hipL":[294,690],"hipR":[312,696],"kneeL":[360,846],"kneeR":[385,857],"ankleL":[371,1012],"ankleR":[405,1030]},"follow":{"head":[257,464],"shoulderL":[240,519],"shoulderR":[290,511],"elbowL":[340,438],"elbowR":[375,406],"wristL":[368,355],"wristR":[404,304],"hipL":[293,720],"hipR":[311,726],"kneeL":[358,876],"kneeR":[384,888],"ankleL":[370,1042],"ankleR":[403,1061]},"landing":{"head":[339,589],"shoulderL":[308,635],"shoulderR":[354,643],"elbowL":[414,562],"elbowR":[445,544],"wristL":[443,484],"wristR":[480,444],"hipL":[289,843],"hipR":[307,852],"kneeL":[373,986],"kneeR":[398,1001],"ankleL":[306,1141],"ankleR":[337,1165]}};
const SAY = {
  ready: ['Finds the shot', 'Start the camera whenever you like. It picks the shot out of the clip by itself.'],
  dip: ['Knee 111°', 'Good knee bend: the legs are loading the shot.'],
  set: ['Elbow 67°', 'A clean L at the set point.'],
  release: ['Elbow 149°', 'Nearly full extension. Reach a touch higher through the ball.'],
  follow: ['Held 0.53 s', 'Good hold, but the wrist snap was not clear; fingers should point down to the floor at the finish.'],
  landing: ['On the spot', 'Straight up and down.'],
};
const LINES = [
 [
  "Nice shot.",
  "4fe4a44062cb.mp3"
 ],
 [
  "6 of 8 checkpoints were on target.",
  "628c67ea316c.mp3"
 ],
 [
  "What looked good: legs, and set point.",
  "85683509dc58.mp3"
 ],
 [
  "Work on this: Release.",
  "04dee44af208.mp3"
 ],
 [
  "Nearly full extension. Reach a touch higher through the ball.",
  "81f608d67ba2.mp3"
 ],
 [
  "Reach up and out until the elbow locks, as if putting the ball on a high shelf just above the rim.",
  "43bac8671ce2.mp3"
 ],
 [
  "Here is a drill. One-hand shooting close in: guide hand behind the back, 10 makes each from 3 spots, finishing with the elbow above the eyebrow.",
  "63b1700bbd92.mp3"
 ]
];
const $ = s => document.querySelector(s), strip = $('#strip'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const NAMES = { ready: 'Ready', dip: 'Dip', set: 'Set point', release: 'Release', follow: 'Follow-through', landing: 'Landing' };

Object.entries(J).forEach(([k, j], i) => {
  const f = document.createElement('div'); f.className = 'fig'; f.dataset.p = k; f.style.setProperty('--i', i);
  const d = (...n) => 'M' + n.map(x => j[x].join(' ')).join('L'), path = (p, c = '') => `<path pathLength="1" class="${c}" d="${p}"/>`;
  const dots = ['head', 'shoulderL', 'elbowL', 'wristL', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR'], hot = ['shoulderR', 'elbowR', 'wristR'];
  f.innerHTML = `<img src="site/shot-${k}.webp" alt="" width="680" height="1240"><svg viewBox="0 0 680 1240" aria-hidden="true">${path(d('shoulderL', 'elbowL', 'wristL'))}${path(d('shoulderR', 'hipR', 'kneeR', 'ankleR'))}${path(d('shoulderL', 'hipL', 'kneeL', 'ankleL'))}${path(d('shoulderR', 'elbowR', 'wristR'), 'hot')}${dots.map(n => `<circle cx="${j[n][0]}" cy="${j[n][1]}" r="8"/>`).join('')}${hot.map(n => `<circle class="hot" cx="${j[n][0]}" cy="${j[n][1]}" r="11"/>`).join('')}</svg>`;
  f.onclick = () => { touched = true; pick(k); };
  strip.append(f);
});
let touched = false;
function pick(k) {
  document.querySelectorAll('.fig').forEach(f => f.classList.toggle('is', f.dataset.p === k));
  document.querySelectorAll('#phases button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === k)));
  [$('#rNum').textContent, $('#rSay').textContent] = SAY[k];
}
document.querySelectorAll('#phases button').forEach(b => b.onclick = () => { touched = true; pick(b.dataset.p); });
// once, on arrival: the shot runs through its moments and stops at the one to fix
if (still) pick('release');
else {
  pick('ready');
  ['dip', 'set', 'release'].forEach((k, i) => setTimeout(() => { if (!touched) pick(k); }, 900 + i * 420));
}

// the coach's own recorded sentences
const bq = $('#script'), hear = $('#hear'); let audio = null, at = -1;
LINES.forEach(([t], i) => { const s = document.createElement('span'); s.textContent = (i ? '' : '“') + t + (i === LINES.length - 1 ? '”' : ''); s.onclick = () => play(i); bq.append(s, ' '); });
function stop() { if (audio) audio.pause(); audio = null; at = -1; mark(); }
function mark() { bq.querySelectorAll('span').forEach((s, i) => s.classList.toggle('now', i === at)); hear.setAttribute('aria-pressed', String(at >= 0)); hear.querySelector('span').textContent = at >= 0 ? 'Stop' : 'Hear the coach'; }
function play(i) {
  if (audio) audio.pause();
  if (i >= LINES.length) return stop();
  at = i; mark(); const a = audio = new Audio('voice/' + LINES[i][1]);
  a.onended = () => setTimeout(() => { if (audio === a) play(i + 1); }, 200); a.onerror = stop; a.play().catch(stop);
}
hear.onclick = () => at >= 0 ? stop() : (touched = true, pick('release'), play(0));

// the orbit clip only runs while it is on screen
const orb = $('#orb');
if (!still) new IntersectionObserver(es => es[0].isIntersecting ? orb.play().catch(() => {}) : orb.pause(), { threshold: .2 }).observe(orb); else orb.controls = true;

// "Want a coach for your sport?": sent to the Worker in worker/. On localhost it goes to `wrangler dev`, never the real one.
const form = $('#contact'), note = $('#cNote'), el = form.elements, idle = note.textContent;
const say = (cls, text, field) => { form.className = cls; note.textContent = text; if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); } };
form.oninput = () => { form.querySelectorAll('[aria-invalid]').forEach(f => f.removeAttribute('aria-invalid')); if (form.className) say('', idle); };
form.onsubmit = async ev => {
  ev.preventDefault();
  if (form.className === 'busy') return;
  const d = new FormData(form), sports = d.getAll('sports'), text = k => d.get(k).trim(), btn = form.querySelector('button');
  if (!sports.length && !text('message')) return say('bad', 'Pick a sport, or write a line about what you want.', el.sports[0]);
  if (sports.includes('other') && !text('message')) return say('bad', 'Write which sport you mean.', el.message);
  if (!text('email') || !el.email.checkValidity()) return say('bad', 'Check your email address. I need it to answer you.', el.email);
  say('busy', 'Sending…'); btn.disabled = true;
  try {
    const url = location.hostname === 'localhost' ? 'http://localhost:8787/contact' : form.action;
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sports, name: text('name'), email: text('email'), message: text('message'), extra: text('extra') }) });
    if (!r.ok) throw r.status;
    form.reset(); say('sent', 'Sent. I will answer at the address you gave.');
  } catch (e) { say('bad', e === 429 ? 'That is a lot of messages at once. Wait a minute and try again.' : 'That did not send. Nothing you wrote is lost: try again in a minute.'); }
  btn.disabled = false;
};
