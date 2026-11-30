// Footfalls are a pure function of travelled arc length, not rendered frames.
import {gaitPhaseAt} from './scene-choreography.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export function groundContact(kind,time,stage,previous){
  const distance=Math.hypot(stage[0]-previous[0],stage[1]-previous[1]);
  const moving=distance>.0001;
  const phase=gaitPhaseAt(kind,time);
  const foot=Math.floor(phase/Math.PI)%2;
  const strike=Math.pow(Math.max(0,Math.cos(phase*2)),12);
  const footprint=moving?clamp(distance*75)*strike:0;
  return {foot,footprint,sandCompression:footprint*.018,waterRipple:stage[1]>1.1?footprint:0};
}
