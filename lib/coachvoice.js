// The coach's voice. Everything the coach can say is put together from a fixed set of
// sentences, so each one was spoken ahead of time with Kokoro (dev/make-voice.mjs) and
// ships as a small sound file in voice/. That sounds far better than a device's own
// speech, starts at once on any phone, works offline and needs no account or key.
//
//   voice.unlock()                        // call from a press: a phone only makes sound after one
//   await voice.say(spoken(shots, words)) // a list of sentences
//
// spoken() and allLines() build their sentences with the same helpers, so a sentence the
// coach can say always has a file. If one is missing (the coaching text was edited and
// the files not made again), the whole message falls back to the device's own speech.

const ONE = n => (n > 10 ? 'more than 10' : String(n));
const say = t => t.replace(/°/g, ' degrees');
const short = title => title.split(':')[0].replace(/ \(.*\)/, '');
const L = {
  intro: n => (n > 1 ? `I saw ${ONE(n)} shots.` : 'Nice shot.'),
  score: (good, judged) => `${good} of ${judged} checkpoints were on target.`,
  share: tenth => (tenth <= 0 ? 'Hardly any of the checkpoints were on target.' : tenth >= 10 ? 'Nearly all of the checkpoints were on target.' : `About ${tenth * 10} percent of the checkpoints were on target.`),
  noLegs: () => 'I could not see your legs, so I only checked your arms.',
  goods: names => `What looked good: ${names.join(', and ')}.`,
  clean: () => 'Everything I could check looks right. Keep the same shot and take a step back.',
  work: name => `Work on this: ${name}.`,
  often: n => `It came up on ${ONE(n)} of them.`,
  drill: t => `Here is a drill. ${t}`,
};

/** What the coach says: short, plain and in the order a player can act on it. Across several shots it names
 *  the fix that came up most often, so one odd shot does not set the plan. */
export function spoken(shots, { COACH, ORDER }, legs = true) {
  const st = (s, k) => (s.checks.find(c => c.k === k) || {}).st;
  const count = k => shots.filter(s => st(s, k) === 'work').length, close = k => shots.filter(s => st(s, k) === 'ok').length;
  const pickBy = f => ORDER.filter(k => f(k) > 0).sort((a, b) => f(b) - f(a) || ORDER.indexOf(a) - ORDER.indexOf(b))[0];
  const k = pickBy(count) || pickBy(close), n = shots.length;
  const judged = shots.reduce((a, s) => a + s.checks.filter(c => c.st !== 'na').length, 0), good = shots.reduce((a, s) => a + s.checks.filter(c => c.st === 'good').length, 0);
  const goods = ORDER.filter(x => shots.every(s => st(s, x) === 'good')).slice(0, 2).map(x => short(COACH[x].title).toLowerCase());
  const out = [L.intro(n)]; if (!legs) out.push(L.noLegs());
  if (judged) out.push(n > 1 ? L.share(Math.round(good / judged * 10)) : L.score(good, judged));
  if (goods.length) out.push(L.goods(goods));
  if (!k) return [...out, L.clean()].map(say);
  const c = COACH[k], want = count(k) ? 'work' : 'ok', ex = shots.map(s => s.checks.find(x => x.k === k)).find(x => x && x.st === want);
  out.push(L.work(short(c.title))); if (count(k) > 1) out.push(L.often(count(k)));
  if (ex) out.push(ex.say);
  out.push(c.fix, L.drill(c.drill));
  return out.map(say);
}

/** Every sentence spoken() can produce. says: the findings a check can report (its "say" texts). */
export function allLines({ COACH, ORDER }, says) {
  const out = [L.clean(), L.noLegs()], names = ORDER.map(k => short(COACH[k].title).toLowerCase());
  for (let n = 1; n <= 11; n++) { out.push(L.intro(n)); if (n > 1) out.push(L.often(n)); }
  for (let j = 1; j <= ORDER.length; j++) for (let g = 0; g <= j; g++) out.push(L.score(g, j));
  for (let p = 0; p <= 10; p++) out.push(L.share(p));
  names.forEach((a, i) => { out.push(L.goods([a])); names.slice(i + 1).forEach(b => out.push(L.goods([a, b]))); });
  ORDER.forEach(k => out.push(L.work(short(COACH[k].title)), COACH[k].fix, L.drill(COACH[k].drill)));
  return [...new Set([...out, ...says].map(say))];
}

const dir = new URL('../voice/', import.meta.url);
const GAP = 0.22; // seconds between sentences
let ctx = null, index = null, playing = [], turn = 0;
const synth = () => globalThis.speechSynthesis;

async function clips(lines) {
  if (!index) { const r = await fetch(new URL('lines.json', dir)); if (!r.ok) throw new Error('no voice files'); index = await r.json(); }
  const missing = lines.find(t => !index[t]); if (missing) throw new Error('no voice file for: ' + missing);
  return Promise.all(lines.map(async t => { const r = await fetch(new URL(index[t], dir)); if (!r.ok) throw new Error('voice file missing'); return ctx.decodeAudioData(await r.arrayBuffer()); }));
}
function device(text) {
  const s = synth(); if (!s) return;
  s.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.lang = 'en-US'; s.speak(u);
}

export const voice = {
  unlock() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: heard even with the silent switch on
      ctx = ctx || new AudioContext(); ctx.resume();
    } catch { ctx = null; }
    if (synth()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth().speak(u); } // so the fallback may speak later too
  },
  async say(lines) {
    this.stop(); const mine = turn;
    try {
      if (!ctx) throw new Error('no audio');
      const bufs = await clips(lines);
      if (mine !== turn) return; // stopped, or asked again, while loading
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((_, no) => setTimeout(no, 1000, new Error('audio is held by the device')))]);
      if (mine !== turn) return;
      let t = ctx.currentTime + 0.05;
      playing = bufs.map(b => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(t); t += b.duration + GAP; return s; });
    } catch (e) { if (mine !== turn) return; console.warn('coach voice: using the device\'s own speech.', e); device(lines.join(' ')); }
  },
  stop() { turn++; playing.forEach(s => { try { s.stop(); } catch { /* not started */ } }); playing = []; if (synth()) synth().cancel(); },
};
