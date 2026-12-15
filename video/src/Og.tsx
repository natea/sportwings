import { AbsoluteFill } from 'remotion';
import { Big, C, Mark, Phase, Shooter } from './look';
export const Og = () => <AbsoluteFill style={{ background: C.green, color: '#fff' }}>
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 92, background: C.pink, borderTop: '6px solid #fff' }} />
  {(['dip', 'set', 'release'] as Phase[]).map((p, i) => <Shooter key={p} p={p} h={590} lines={p === 'release' ? 1 : 0} style={{ left: 440 + i * 190, bottom: 70, opacity: p === 'release' ? 1 : 0.42, filter: p === 'release' ? undefined : 'saturate(.5)' }} />)}
  <Big size={84} style={{ position: 'absolute', left: 56, top: 130 }}>Film one shot.<br />Hear what<br />to fix.</Big>
  <div style={{ position: 'absolute', left: 56, top: 46, display: 'flex', gap: 14, alignItems: 'center' }}><Mark size={54} /><Big size={34}>Sportswing</Big></div>
  <Big size={34} style={{ position: 'absolute', left: 56, bottom: 28, color: C.deep }}>sportswing.app</Big>
</AbsoluteFill>;
