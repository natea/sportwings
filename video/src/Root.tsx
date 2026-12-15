import { Composition, Still } from 'remotion';
import { Explainer, TOTAL } from './Explainer';
import { Og } from './Og';
export const Root = () => <>
  <Composition id="Explainer" component={Explainer} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
  <Still id="Og" component={Og} width={1200} height={630} />
</>;
