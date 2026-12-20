// Deterministic additive locomotion: no frame delta, integrators or mutable phase.
import {travelWindow} from './foot-contact.mjs';
import {positionAt,gaitPhaseAt} from './scene-choreography.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
export function secondaryMotion(kind,time,position,previousPosition){
  const t=Math.max(0,Number.isFinite(time)?time:0);
  const dx=position[0]-previousPosition[0],dz=position[1]-previousPosition[1];
  // The caller supplies stage samples separated by exactly 1/60 story second.
  const speed=Math.hypot(dx,dz)*60;
  const weight=ease(speed/(kind==='run'?1.5:.85));
  // Face the path even at walking speed. Keep full tangent alignment through
  // the back of the lap, where the signed yaw wraps from -pi to pi.
  const {range,weight:turn}=travelWindow(kind,t);
  let heading=null;
  if(turn>0){
    const sample=Math.min(t,(range.stop??range.end)-.04);
    const [x,z]=positionAt(kind,sample);
    const [nextX,nextZ]=positionAt(kind,sample+.04);
    heading=Math.atan2(nextX-x,nextZ-z);
  }
  const phase=gaitPhaseAt(kind,t);
  const stride=Math.sin(phase)*weight;
  const impact=(kind==='coconut'||kind==='depart')
    ?ease((t-19)/.7)*(1-ease((t-22)/2)):0;
  return {
    leftLeg:stride*.43,rightLeg:-stride*.43,
    leftArm:-stride*.19,rightArm:stride*.19,
    lift:Math.abs(Math.sin(phase))*.048*weight,lean:impact*.26,
    lookUp:kind==='coconut'?-.25*ease((t-6)/2)*(1-ease((t-11)/1.5)):0,
    impact,weight,speed,heading,turn,
  };
}
