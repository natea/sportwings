import { loadFont } from '@remotion/fonts';
import { Easing, Img, interpolate, staticFile } from 'remotion';
import type { CSSProperties, ReactNode } from 'react';
import sprites from './sprites.json';

if (typeof document !== 'undefined') loadFont({ family: 'Archivo', url: staticFile('fonts/archivo.woff2'), weight: '100 900', stretch: '62% 125%' });
export const C = { green: '#0b6b4c', deep: '#0a2e22', pink: '#ff9db6', mint: '#bfe6dc', ball: '#ff7a2f' };
export const out = Easing.bezier(0.16, 1, 0.3, 1);
/** 0 to 1 from frame a, over d frames, easing out */
export const rise = (f: number, a: number, d = 22) => interpolate(f, [a, a + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: out });

export const Big = ({ children, size = 150, style }: { children: ReactNode; size?: number; style?: CSSProperties }) =>
  <div style={{ fontFamily: 'Archivo', fontStretch: '125%', fontWeight: 820, fontSize: size, lineHeight: 0.98, letterSpacing: '-0.03em', ...style }}>{children}</div>;

/** A line of type wiped up from behind an edge. */
export const Wipe = ({ f, at, children }: { f: number; at: number; children: ReactNode }) => {
  const p = rise(f, at, 24);
  return <div style={{ overflow: 'hidden', paddingBottom: 40, marginBottom: -40 }}><div style={{ transform: `translateY(calc(${1 - p} * (100% + 42px)))` }}>{children}</div></div>;
};

export type Phase = keyof typeof sprites;
const S = sprites as Record<Phase, { pts: Record<string, number[]> }>;
/** One frozen moment of the shot, with the joints drawn on as `lines` goes from 0 to 1. Drawn 900 x 1320. */
export const Shooter = ({ p, h, lines = 0, style }: { p: Phase; h: number; lines?: number; style?: CSSProperties }) => {
  const j = (n: string) => `${S[p].pts[n][0] * 900} ${S[p].pts[n][1] * 1320}`, path = (...n: string[]) => 'M' + n.map(j).join('L');
  const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - lines, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return <div style={{ position: 'absolute', width: h * 900 / 1320, height: h, ...style }}>
    <Img src={staticFile(`s-${p}.png`)} style={{ width: '100%', height: '100%' }} />
    {lines > 0 && <svg viewBox="0 0 900 1320" style={{ position: 'absolute', inset: 0 }}>
      {[['shoulderL', 'elbowL', 'wristL'], ['shoulderR', 'hipR', 'kneeR', 'ankleR'], ['shoulderL', 'hipL', 'kneeL', 'ankleL']].map((n, i) => <path key={i} d={path(...n)} {...dash} stroke="#fff" strokeWidth={7} />)}
      <path d={path('shoulderR', 'elbowR', 'wristR')} {...dash} stroke={C.ball} strokeWidth={13} />
    </svg>}
  </div>;
};

export const Mark = ({ size, draw = 1, color = '#fff' }: { size: number; draw?: number; color?: string }) => {
  // the ball runs along the arc as the arc is drawn
  const t = Math.min(1, draw), q = (a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
  return <svg viewBox="0 0 40 28" style={{ width: size, overflow: 'visible' }}>
    <path d="M3 25C8 6 24 1 33 12" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - t} fill="none" stroke={color} strokeWidth={3.4} strokeLinecap="round" opacity={t > 0.01 ? 1 : 0} />
    <circle cx={q(3, 8, 24, 33) + t} cy={q(25, 6, 1, 12) + 5 * t} r={5.4} fill={C.ball} /></svg>;
};
