import { AbsoluteFill, Audio, Easing, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import type { FC } from 'react';
import { Big, C, Mark, out, Phase, rise, Shooter, Wipe } from './look';
import vo from './vo.json';
import track from './track.json';

const FPS = 30, S = (sec: number) => Math.round(sec * FPS), LEAD = 8;
const COACH = [{ f: 'coach3', sec: 1.346, text: 'Work on this: Release.' }, { f: 'coach4', sec: 3.216, text: 'Nearly full extension. Reach a touch higher through the ball.' }, { f: 'coach5', sec: 5.802, text: 'Reach up and out until the elbow locks, as if putting the ball on a high shelf just above the rim.' }];
const ONE = S(vo.one.sec) + LEAD + 14, coachAt = COACH.map((_, i) => ONE + COACH.slice(0, i).reduce((a, c) => a + S(c.sec) + 7, 0));

const full = { width: '100%', height: '100%', objectFit: 'cover' as const }, pad = 110;
const at = (id: keyof typeof vo, share: number) => LEAD + S(vo[id].sec * share); // when a word is spoken, as a share of its line

// ---------- 1. two misses ----------
const Alone: FC = () => {
  const f = useCurrentFrame(), rim = { x: 1290, y: 520 };
  // each ball drops in on an arc, hits the rim and bounces away
  const Ball = ({ a, side }: { a: number; side: number }) => {
    const t = (f - a) / 22; if (t < -1 || t > 3) return null;
    const hit = rim.x + side * 150, x = t < 0 ? hit + t * 620 * (side > 0 ? 1 : 1) : hit + side * t * 300, y = t < 0 ? rim.y - 62 - 470 * (1 - (2 * (t + 1) - 1) ** 2) * 1 + (-t) * 260 * (t + 1) : rim.y - 62 - 520 * t + 620 * t * t;
    return <circle cx={x} cy={y} r={62} fill={C.ball} />;
  };
  const shake = (a: number) => f >= a ? Math.sin((f - a) * 1.5) * 9 * Math.exp(-(f - a) / 7) : 0, d = shake(26) + shake(60);
  return <AbsoluteFill style={{ background: C.green, color: '#fff' }}>
    <svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
      <g transform={`rotate(${d * 0.12} 1700 ${rim.y})`}>
        <rect x={1640} y={170} width={22} height={430} fill="#fff" />
        {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${rim.x - 150 + i * 60} ${rim.y}L${rim.x - 88 + i * 35} ${rim.y + 210}`} stroke="#fff" strokeWidth={6} opacity={0.75} />)}
        {[60, 130, 205].map(y => <path key={y} d={`M${rim.x - 150 + y * 0.29} ${rim.y + y}H${rim.x + 150 - y * 0.29}`} stroke="#fff" strokeWidth={6} opacity={0.75} />)}
        <path d={`M${rim.x - 160} ${rim.y}H1640`} stroke={C.pink} strokeWidth={20} strokeLinecap="round" />
      </g>
      <Ball a={26} side={-1} /><Ball a={60} side={1} />
    </svg>
    <Big size={200} style={{ position: 'absolute', left: pad, top: 300 }}><Wipe f={f} at={24}>Miss.</Wipe><Wipe f={f} at={58}>Miss.</Wipe><div style={{ color: C.pink }}><Wipe f={f} at={88}>Why?</Wipe></div></Big>
  </AbsoluteFill>;
};

// ---------- 2. the name ----------
const Meet: FC = () => { const f = useCurrentFrame();
  return <AbsoluteFill><OffthreadVideo src={staticFile('opener.mp4')} muted style={full} />
    <div style={{ position: 'absolute', left: pad, top: 96, color: C.deep }}>
      <Wipe f={f} at={4}><Big size={128}>Sportswing</Big></Wipe>
      <div style={{ fontFamily: 'Archivo', fontWeight: 620, fontSize: 44, marginTop: 12, opacity: rise(f, 42) }}>A jump shot coach in your browser</div>
    </div></AbsoluteFill>; };

// ---------- 3. record ----------
const Record: FC = () => { const f = useCurrentFrame(), go = 60, n = 3 - Math.floor(f / 20), rec = f >= go, p = rise(f, 0, 26);
  const pop = interpolate(f % 20, [0, 7], [1.25, 1], { extrapolateRight: 'clamp', easing: out });
  return <AbsoluteFill style={{ background: C.pink, color: C.deep }}>
    <div style={{ position: 'absolute', left: pad, top: 300, whiteSpace: 'nowrap' }}><Big size={88} style={{ lineHeight: 1.12 }}><Wipe f={f} at={4}>Prop it up.</Wipe><Wipe f={f} at={40}>Press record.</Wipe><Wipe f={f} at={78}>Shoot.</Wipe></Big></div>
    {/* a laptop, its camera at the top of the screen */}
    <div style={{ position: 'absolute', right: 90, top: 170, width: 1010, transform: `translateY(${(1 - p) * 120}px)`, opacity: p }}>
      <div style={{ background: C.deep, borderRadius: 30, padding: '40px 24px 24px', position: 'relative' }}>
        <div style={{ position: 'absolute', top: 15, left: '50%', width: 12, height: 12, marginLeft: -6, borderRadius: 9, background: rec ? C.ball : C.mint }} />
        <div style={{ position: 'relative', height: 541, overflow: 'hidden', borderRadius: 8 }}>
          <Sequence from={go} layout="none"><OffthreadVideo src={staticFile('side.mp4')} muted style={full} /></Sequence>
          {!rec && <OffthreadVideo src={staticFile('side.mp4')} muted playbackRate={0.02} style={full} />}
          {!rec && <Big size={330} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: C.deep, transform: `scale(${pop})` }}>{n}</Big>}
          {rec && <div style={{ position: 'absolute', left: 26, top: 24, display: 'flex', alignItems: 'center', gap: 14, background: C.deep, color: '#fff', borderRadius: 99, padding: '10px 24px', font: '700 30px Archivo', fontVariantNumeric: 'tabular-nums' }}><i style={{ width: 20, height: 20, borderRadius: 20, background: C.ball }} />0:0{Math.floor((f - go) / 30)}</div>}
        </div>
      </div>
      <div style={{ height: 30, margin: '0 -56px', background: C.deep, borderRadius: '4px 4px 40px 40px' }} />
    </div>
  </AbsoluteFill>; };

// ---------- 4 and 6. the coach's own tracking, drawn over the same clip in slow motion ----------
const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]], ARM = [[12, 14], [14, 16], [16, 20]];
const Tracked: FC<{ from: number; rate: number; draw?: number; zoom: number; shift: [number, number]; focus?: 'knee' | 'elbow' | null; still?: number }> = ({ from, rate, draw = 1, zoom, shift, focus, still }) => {
  const f = useCurrentFrame(), src = still ?? Math.min(299, from + f * rate), k = Math.min(track.frames.length - 1.001, 17.5 + src * 0.2), i = Math.floor(k), u = k - i; // slow.mp4 runs at a fifth of the filmed clip's speed
  const q = (n: number) => [0, 1].map(c => ((1 - u) * track.frames[i][n][c] + u * track.frames[i + 1][n][c]) * (c ? 1080 : 1920));
  const L = ([a, b]: number[], s: string, w: number, n: number) => { const A = q(a), B = q(b), d = Math.max(0, Math.min(1, draw * 2 - n / 14)); return <path key={n + s} d={`M${A}L${A[0] + (B[0] - A[0]) * d} ${A[1] + (B[1] - A[1]) * d}`} stroke={s} strokeWidth={w} strokeLinecap="round" opacity={d ? 1 : 0} />; };
  const ring = focus && q(focus === 'knee' ? 26 : 14);
  return <AbsoluteFill style={{ overflow: 'hidden', background: C.mint }}><div style={{ position: 'absolute', inset: 0, transform: `translate(${shift[0]}px,${shift[1]}px) scale(${zoom})`, transformOrigin: '50% 60%' }}>
    {still == null ? <OffthreadVideo src={staticFile('slow.mp4')} trimBefore={from} playbackRate={rate} muted style={full} /> : <Freeze frame={still}><OffthreadVideo src={staticFile('slow.mp4')} muted style={full} /></Freeze>}
    <svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>{BONES.map((b, n) => L(b, '#fff', 5, n))}{ARM.map((b, n) => L(b, C.ball, 9, n + 3))}
      {draw > 0.9 && [11, 13, 15, 23, 24, 25, 26, 27, 28].map(n => <circle key={n} cx={q(n)[0]} cy={q(n)[1]} r={5.5} fill="#fff" />)}
      {ring && <circle cx={ring[0]} cy={ring[1]} r={34} fill="none" stroke={C.ball} strokeWidth={7} />}</svg>
  </div></AbsoluteFill>; };
const Track: FC = () => { const f = useCurrentFrame();
  return <AbsoluteFill><Tracked from={40} rate={1} zoom={1.45} shift={[420, 30]} draw={interpolate(f, [16, 62], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
    <Big size={100} style={{ position: 'absolute', left: pad, top: 110, color: C.deep }}><Wipe f={f} at={8}>Finds the shot.</Wipe><Wipe f={f} at={54}>Follows you.</Wipe></Big></AbsoluteFill>; };

// ---------- 5. the moments ----------
const PH: [Phase, string, number][] = [['ready', '', -1], ['dip', 'Dip', 0.2], ['set', 'Set point', 0.36], ['release', 'Release', 0.6], ['follow', '', 0.72], ['landing', 'Landing', 0.84]];
const Phases: FC = () => { const f = useCurrentFrame(), h = 900, w = h * 900 / 1320;
  return <AbsoluteFill style={{ background: C.green }}>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 210, background: C.pink, borderTop: '9px solid #fff' }} />
    {PH.map(([p, name, t], i) => { const a = t < 0 ? 0 : at('phases', t), on = rise(f, a, 12), next = PH.slice(i + 1).find(x => x[1]), live = name && f >= a && (!next || f < at('phases', next[2])), x = -70 + i * ((1920 + 140 - w) / 5);
      return <div key={p}><Shooter p={p} h={h} lines={name ? rise(f, a, 16) : 0} style={{ left: x, bottom: 190, opacity: on * (live || f > at('phases', 1) + 8 && name ? 1 : 0.42), filter: name ? undefined : 'saturate(.5)' }} />
        {name && <Big size={44} style={{ position: 'absolute', left: x, width: w, bottom: 74, textAlign: 'center', color: C.deep, opacity: rise(f, a, 10) }}>{name}</Big>}</div>; })}
  </AbsoluteFill>; };

// ---------- 6. the numbers (the coach's result for this clip) ----------
const NUM: [string, string, number][] = [['111°', 'knee bend at the dip', 0.55], ['149°', 'elbow at release', 0.68], ['0.07 s', 'before the top of the jump', 0.78], ['On the spot', 'where you land', 0.88]];
const Measure: FC = () => { const f = useCurrentFrame(), k = at('measure', 0.55), e = at('measure', 0.68), t = at('measure', 0.78), b = at('measure', 0.88);
  // the clip moves on to the very frame each number was measured from: tracked frames 30 (dip), 41 (release), 43 (top), 54 (landing)
  const go = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) } as const, still = Math.round(interpolate(f, [0, k - 4, e - 12, e - 2, t - 8, t - 1, b - 9, b], [4, 62, 62, 118, 118, 128, 128, 182], go));
  return <AbsoluteFill><Tracked still={still} from={0} rate={1} zoom={1.45} shift={[-430, 30]} focus={f >= k && f < e ? 'knee' : f >= e && f < t ? 'elbow' : null} />
    <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 900, background: C.pink, borderLeft: '9px solid #fff', color: C.deep, padding: '0 80px', display: 'grid', alignContent: 'center', gap: 34, transform: `translateX(${(1 - rise(f, 0, 26)) * 100}%)` }}>
      {NUM.map(([v, l, s]) => { const a = at('measure', s) - 3; return <div key={l} style={{ opacity: 0.16 + 0.84 * rise(f, a, 8) }}><Big size={98} style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v}</Big><div style={{ font: '620 40px Archivo', marginTop: 4 }}>{l}</div></div>; })}
    </div></AbsoluteFill>; };

// ---------- 7. the coach speaks ----------
const One: FC = () => { const f = useCurrentFrame(), talk = f >= coachAt[0] - 6, i = coachAt.filter(a => f >= a).length - 1;
  return <AbsoluteFill style={{ background: C.mint, color: C.deep }}>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: C.green, borderTop: '9px solid #fff' }} />
    <Shooter p="release" h={960} lines={rise(f, 10, 26)} style={{ left: 0, bottom: 108 }} />
    <div style={{ position: 'absolute', left: 760, right: 90, top: 0, bottom: 150, display: 'grid', alignContent: 'center' }}>
      {!talk ? <Big size={170}><Wipe f={f} at={6}>One thing</Wipe><Wipe f={f} at={30}>to fix first.</Wipe></Big>
        : <div style={{ font: '680 70px/1.16 Archivo', fontStretch: '110%', letterSpacing: '-.02em', display: 'grid', gap: 26 }}>{COACH.map((c, n) => <div key={n} style={{ opacity: f < coachAt[n] - 3 ? 0 : n === i ? 1 : 0.42 }}>{n === i ? <span style={{ background: C.pink, boxShadow: `.16em 0 0 ${C.pink}, -.16em 0 0 ${C.pink}`, WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone' }}>{c.text}</span> : c.text}</div>)}</div>}
    </div>
  </AbsoluteFill>; };

// ---------- 8. in 3D ----------
const Orbit: FC = () => { const f = useCurrentFrame();
  return <AbsoluteFill><OffthreadVideo src={staticFile('orbit.mp4')} playbackRate={1.5} muted style={full} /><Big size={108} style={{ position: 'absolute', left: pad, top: 90, color: C.deep }}><Wipe f={f} at={6}>Every angle.</Wipe></Big></AbsoluteFill>; };

// ---------- 9. it stays with you ----------
const Private: FC = () => { const f = useCurrentFrame();
  return <AbsoluteFill style={{ background: C.green, color: '#fff' }}><Big size={172} style={{ position: 'absolute', left: pad, top: 210 }}>
    <Wipe f={f} at={6}>Your video</Wipe><Wipe f={f} at={14}>stays with you.</Wipe></Big>
    <Big size={84} style={{ position: 'absolute', left: pad, top: 690, color: C.pink, lineHeight: 1.12 }}><Wipe f={f} at={at('private', 0.5)}>No account.</Wipe><Wipe f={f} at={at('private', 0.72)}>Nothing to install.</Wipe></Big></AbsoluteFill>; };

// ---------- 10. go ----------
const Go: FC = () => { const f = useCurrentFrame(), p = interpolate(f, [2, 34], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) });
  return <AbsoluteFill style={{ background: C.pink, color: C.deep, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 40 }}>
    <Mark size={430} draw={p} color={C.deep} /><Big size={172}><Wipe f={f} at={10}>sportswing.app</Wipe></Big>
    <div style={{ font: '640 56px Archivo', opacity: rise(f, at('go', 0.6)) }}>Go take a shot.</div></AbsoluteFill>; };

const d = (id: keyof typeof vo, tail = 12) => LEAD + S(vo[id].sec) + tail;
export const SCENES: { id: string; C: FC; len: number }[] = [
  { id: 'alone', C: Alone, len: d('alone', 10) }, { id: 'meet', C: Meet, len: Math.min(120, d('meet', 6)) }, { id: 'record', C: Record, len: d('record', 8) }, { id: 'track', C: Track, len: d('track', 6) },
  { id: 'phases', C: Phases, len: d('phases', 22) }, { id: 'measure', C: Measure, len: d('measure', 22) }, { id: 'one', C: One, len: coachAt[2] + S(COACH[2].sec) + 18 }, { id: 'orbit', C: Orbit, len: d('orbit', 8) },
  { id: 'private', C: Private, len: d('private', 12) }, { id: 'go', C: Go, len: d('go', 60) } ];
export const starts = SCENES.map((_, i) => SCENES.slice(0, i).reduce((a, s) => a + s.len, 0));
export const TOTAL = SCENES.reduce((a, s) => a + s.len, 0);
export const CUES = SCENES.flatMap((s, i) => [{ from: starts[i] + LEAD, len: S(vo[s.id as keyof typeof vo].sec), text: vo[s.id as keyof typeof vo].text.replace(/Sport swing dot app/, 'sportswing.app').replace(/Sport swing/, 'Sportswing') }, ...(s.id === 'one' ? COACH.map((c, n) => ({ from: starts[i] + coachAt[n], len: S(c.sec), text: 'Coach: ' + c.text })) : [])]);

export const Explainer: FC = () => <AbsoluteFill style={{ background: C.green }}>
  {SCENES.map((s, i) => <Sequence key={s.id} from={starts[i]} durationInFrames={s.len} name={s.id}><s.C />
    <Sequence from={LEAD} layout="none"><Audio src={staticFile(`vo/${s.id}.mp3`)} /></Sequence>
    {s.id === 'one' && COACH.map((c, n) => <Sequence key={n} from={coachAt[n]} layout="none"><Audio src={staticFile(`vo/${c.f}.mp3`)} volume={1} /></Sequence>)}
  </Sequence>)}
  <Audio src={staticFile('bed.mp3')} />
</AbsoluteFill>;
