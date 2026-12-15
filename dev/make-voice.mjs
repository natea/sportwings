// Makes the coach's voice files in voice/ with Kokoro, on this computer. Run it again after changing any
// coaching text in bball-coach.js or lib/coachvoice.js; only new sentences are made. Needs bun and ffmpeg.
//
//   bun dev/make-voice.mjs            make what is missing, remove what is no longer said
//   bun dev/make-voice.mjs am_michael use another Kokoro voice (makes every file again)
//
// The first run downloads the model (about 330 MB) from Hugging Face.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { COACH, ORDER } from '../bball-coach.js';
import { allLines } from '../lib/coachvoice.js';

const VOICE = process.argv[2] || 'af_heart', root = join(import.meta.dirname, '..'), out = join(root, 'voice');
// the findings that can be read out: the plain-text sentences of every check that is not simply good or not judged
const src = readFileSync(join(root, 'bball-coach.js'), 'utf8').split('\n').filter(l => /\badd\('/.test(l) && /'(work|ok)'/.test(l));
const says = src.flatMap(l => [...l.matchAll(/'((?:[^'\\]|\\.)*\.)'/g)].map(m => m[1].replace(/\\'/g, "'")));
const lines = allLines({ COACH, ORDER }, says);
const index = Object.fromEntries(lines.map(t => [t, createHash('sha1').update(VOICE + '|' + t).digest('hex').slice(0, 12) + '.mp3']));

mkdirSync(out, { recursive: true });
const keep = new Set([...Object.values(index), 'lines.json']);
const todo = lines.filter(t => !existsSync(join(out, index[t])));
console.log(`${lines.length} sentences, ${todo.length} to make with ${VOICE}`);
if (todo.length) {
  // Kokoro is installed outside the app's folder: it is only needed here
  const lib = join(homedir(), '.cache', 'sportifacts-voice'); mkdirSync(lib, { recursive: true });
  if (!existsSync(join(lib, 'package.json'))) writeFileSync(join(lib, 'package.json'), '{"private":true}');
  execFileSync('bun', ['add', '--exact', 'kokoro-js@1.2.1'], { cwd: lib, stdio: 'ignore' });
  const { KokoroTTS } = await import(createRequire(join(lib, 'package.json')).resolve('kokoro-js'));
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
  const wav = join(tmpdir(), `coach-voice-${process.pid}.wav`);
  for (const [i, t] of todo.entries()) {
    await (await tts.generate(t, { voice: VOICE })).save(wav);
    // trim the silence at both ends, so the gaps between sentences are the player's
    const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03,areverse';
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', `${trim},${trim}`, '-ac', '1', '-b:a', '48k', join(out, index[t])]);
    if (i % 20 === 19) console.log(`${i + 1} of ${todo.length}`);
  }
  rmSync(wav, { force: true });
}
readdirSync(out).filter(f => !keep.has(f)).forEach(f => rmSync(join(out, f)));
writeFileSync(join(out, 'lines.json'), JSON.stringify(index, null, 1));
console.log('done');
