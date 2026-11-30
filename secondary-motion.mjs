// Deterministic additive locomotion: no frame delta, integrators or mutable phase.
import {gaitPhaseAt} from './scene-choreography.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
export function secondaryMotion(kind,time,position,previousPosition){
  const t=Math.max(0,Number.isFinite(time)?time:0);
  const dx=position[0]-previousPosition[0],dz=position[1]-previousPosition[1];
  // The caller supplies stage samples separated by exactly 1/60 story second.
  const speed=Math.hypot(dx,dz)*60;
  const weight=ease(speed/(kind==='run'?1.5:.85));
  const phase=gaitPhaseAt(kind,t);
  const stride=Math.sin(phase)*weight;
  const impact=(kind==='coconut'||kind==='depart')
    ?ease((t-19)/.7)*(1-ease((t-22)/2)):0;
  return {
    leftLeg:stride*.43,rightLeg:-stride*.43,
    leftArm:-stride*.19,rightArm:stride*.19,
    lift:Math.abs(Math.sin(phase))*.048*weight,lean:impact*.26,
    lookUp:kind==='coconut'&&t<12?-.25:0,
    impact,weight,speed,heading:weight>.02?Math.atan2(dx,dz):null,
  };
}
