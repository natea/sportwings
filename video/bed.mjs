// Makes the quiet sound bed (a ball being dribbled, rim hits, a swish) and the captions, from the same timings as the video.
//   bun bed.mjs
import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import { TOTAL, starts, SCENES, CUES } from './src/Explainer';
const R = 48000, N = Math.ceil(TOTAL / 30 * R), b = new Float32Array(N); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
const at = id => starts[SCENES.findIndex(s => s.id === id)] / 30;
const bounce = (t, g) => { let ph = 0; for (let i = 0, o = Math.round(t * R); i < R * 0.3 && o + i < N; i++) { const s = i / R; ph += 2 * Math.PI * (62 + 120 * Math.exp(-s * 45)) / R; b[o + i] += g * (Math.sin(ph) * Math.exp(-s * 17) + 0.22 * rnd() * Math.exp(-s * 160)); } };
const rim = (t, g) => { for (let i = 0, o = Math.round(t * R); i < R * 0.7 && o + i < N; i++) { const s = i / R; b[o + i] += g * [412, 655, 1130, 1790].reduce((a, h, k) => a + Math.sin(2 * Math.PI * h * s) * Math.exp(-s * (6 + k * 5)) / (k + 1.4), 0); } };
const swish = (t, g) => { let l = 0, h = 0; for (let i = 0, o = Math.round(t * R); i < R * 0.45 && o + i < N; i++) { const s = i / R, n = rnd(); l += 0.35 * (n - l); h += 0.06 * (l - h); b[o + i] += g * (l - h) * Math.sin(Math.PI * Math.min(1, s / 0.45)) ** 2 * 1.6; } };
rim(26 / 30, 0.17); rim(60 / 30, 0.17); bounce(1.6, .2); bounce(2.75, .2);
// dribble: long-short, easing off under the coach's own words
const stop = at('one') + 3.9, again = at('orbit'), beat = 60 / 94;
for (let t = at('meet'), k = 0; t < TOTAL / 30 - 2.6; t += beat / 2, k++) { const p = k % 8; if (![0, 3, 4, 6].includes(p)) continue; if (t > stop && t < again) continue; bounce(t, p === 0 ? 0.17 : 0.1); }
swish(at('meet') + 2.62, 0.5); swish(at('go') + 1.1, 0.6);
const raw = Buffer.from(b.buffer); mkdirSync('public', { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', '-af', 'alimiter=limit=0.6', '-b:a', '128k', 'public/bed.mp3'], { input: raw, maxBuffer: 1e9 });
const ts = f => { const s = f / 30; return `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`; };
writeFileSync('../media/explainer.vtt', 'WEBVTT\n\n' + CUES.map(c => `${ts(c.from)} --> ${ts(c.from + c.len + 6)}\n${c.text}\n`).join('\n')); console.log('seconds', TOTAL / 30);
