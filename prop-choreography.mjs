// Absolute-time prop blocking for repeatable 30-second vignettes.
import {heightAt} from './world-terrain.mjs';
import {handContact} from './hand-rig.mjs';

export function propPose(kind,time,actorX,actorZ,actorY=0){
const t=Math.max(0,Math.min(30,time));
if(kind==='coconut'){
  // Drop from the canopy into the closing hand. The same contact point
  // starts the throw, so neither handoff needs the previous rendered frame.
  const [hx,hy,hz]=handContact(kind,t,[actorX,actorY,actorZ]).position;
  if(t<12.6){
    const u=Math.max(0,(t-11.8)/.8);
    return {mode:u===0?'canopy':'fall',x:-1.12+(hx+1.12)*u,
      y:4.45+(hy-4.45)*u*u,z:-.46+(hz+.46)*u};
  }
  if(t<19)return {mode:'carried',x:hx,y:hy,z:hz};
  const d=t-19,u=Math.min(1,d/.62);
  const x=hx+.56*(1-Math.exp(-d*1.6)),z=hz+.43*(1-Math.exp(-d*1.6));
  const floor=heightAt(x,z)+.22;
  const bounce=Math.max(0,d-.62);
  const y=floor+(hy-floor)*(1-u)+1.85*u*(1-u)
    +.42*Math.abs(Math.sin(bounce*5))*Math.exp(-bounce*1.45);
  return {mode:t<25?'bounce':'stored',x,y,z};
}
if(kind==='build'||kind==='raft')return{mode:t>=12&&t<20?'carried':'staged',x:actorX+.35,y:t>=12&&t<20?1.1:.12,z:actorZ+.2};
return{mode:'hidden',x:0,y:0,z:0}}
export function applyInventory(state,kind){const next={...state};if(kind==='coconut')next.coconuts=Math.min(8,Math.max(0,state.coconuts||0)+1);if(kind==='build')next.raftProgress=Math.min(4,Math.max(0,state.raftProgress||0)+1);if(kind==='depart')next.raftProgress=0;return next}
