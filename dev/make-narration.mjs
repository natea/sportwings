// Speaks the explainer video's script with Kokoro into video/public/vo/, and writes how long each line is.
//   bun dev/make-narration.mjs      (needs bun and ffmpeg; uses the same Kokoro install as make-voice.mjs)
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const LINES = [
  ['alone', 'You miss a shot. Then another one. And there is nobody there to tell you why.'],
  ['meet', 'This is Sport swing. A jump shot coach that runs in your browser.'],
  ['record', 'Prop up your phone or laptop, press record, and take your shot.'],
  ['track', 'It finds the shot by itself, and follows your body through every frame.'],
  ['phases', 'It marks the dip, the set point, the release, and the landing.'],
  ['measure', 'Then it measures what coaches look for. Knee bend, elbow, timing, balance.'],
  ['one', 'And it tells you, out loud, the one thing to work on first.'],
  ['orbit', 'Want to see the whole motion? Walk around a jump shot in 3D, as slow as you like.'],
  ['private', 'Your video stays on your device. No account. Nothing to install.'],
  ['go', 'Sport swing dot app. Go take a shot.'],
];
const out = join(import.meta.dirname, '../video/public/vo'); mkdirSync(out, { recursive: true });
const { KokoroTTS } = await import(createRequire(join(homedir(), '.cache/sportifacts-voice/package.json')).resolve('kokoro-js'));
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const wav = join(tmpdir(), `narration-${process.pid}.wav`), secs = {};
for (const [id, text] of LINES) {
  await (await tts.generate(text, { voice: 'af_heart' })).save(wav);
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03,areverse', f = join(out, id + '.mp3');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', `${trim},${trim}`, '-ac', '1', '-b:a', '96k', f]);
  secs[id] = { text, sec: +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString() };
}
rmSync(wav, { force: true }); writeFileSync(join(out, '../../src/vo.json'), JSON.stringify(secs, null, 1)); console.log(secs);
