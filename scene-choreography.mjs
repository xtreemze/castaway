// Renderer-independent stage blocking. Every episode starts and ends at the
// same neutral station; seeking or changing frame rate never changes the path.
import {STAGE_ANCHORS} from './world-terrain.mjs';

export const STATIONS=STAGE_ANCHORS;
export const ROUTES=Object.freeze({
  idle:'center', fish:'water', coconut:'palm', run:'center',
  wave:'quay', build:'workshop', raft:'workshop', dance:'center',
  sleep:'palm', depart:'water', alarm:'quay',
});
const DURATION=30;
const HZ=60;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const ease=v=>{const x=clamp(v);return x*x*(3-2*x);};

export function positionAt(kind,time){
  const t=clamp(Number.isFinite(time)?time:0,0,DURATION);
  const [dx,dz]=STATIONS[ROUTES[kind]||'center'];
  const approach=ease((t-1)/7),recovery=1-ease((t-25)/5);
  const presence=approach*recovery;
  let x=presence===0?0:dx*presence,z=.2+(dz-.2)*presence;
  if(kind==='portable-shade'){
    if(t<=20||t>=25.5)return [0,.2];
    const chase=2*Math.PI*ease((t-20)/5.5);
    return [.36*(1-Math.cos(chase)),.2+.36*Math.sin(chase)];
  }
  if(kind==='pier-to-nowhere'){
    // Walk to the pier and back; the former absolute x=1.4 assignment
    // caused a visible jump on entry and at the 30-second boundary.
    const march=ease((t-1)/12)*(1-ease((t-26)/4));
    return [4.93*march,.2+.52*ease(march*2)];
  }
  if(kind==='run'){
    // A closed circuit with zero speed at both ends, unlike the former
    // discontinuous trigonometric path at 9 and 22 seconds.
    if(t<=9||t>=22)return [0,.2];
    const theta=Math.PI*2*ease((t-9)/13);
    return [1.35*Math.sin(theta),.2+.92*(1-Math.cos(theta))];
  }
  if(kind==='depart'){
    // The failed launch has an authored return path, not an instantaneous reset.
    x+=.65*ease((t-14)/8)*(1-ease((t-24)/5));
  }
  return [x,z];
}

// Fixed resolution arc-length lookup. The table is built only once per route;
// footsteps and gait remain tied to distance, not rendered frame count.
const cache=new Map();
export function travelDistanceAt(kind,time){
  let distances=cache.get(kind);
  if(!distances){
    distances=new Float64Array(DURATION*HZ+1);
    let previous=positionAt(kind,0);
    for(let i=1;i<distances.length;i++){
      const current=positionAt(kind,i/HZ);
      distances[i]=distances[i-1]+Math.hypot(current[0]-previous[0],current[1]-previous[1]);
      previous=current;
    }
    cache.set(kind,distances);
  }
  const exact=clamp(Number.isFinite(time)?time*HZ:0,0,DURATION*HZ);
  const i=Math.floor(exact),f=exact-i;
  return distances[i]+(distances[Math.min(i+1,distances.length-1)]-distances[i])*f;
}
export function gaitPhaseAt(kind,time){
  const stride=kind==='run'?.34:.27; // metres between alternating footfalls
  return travelDistanceAt(kind,time)*Math.PI/stride;
}
export function raftVisibility(progress,kind){
  return Math.max(0,Math.min(4,progress))>0||['build','raft','depart'].includes(kind);
}
export function plankCount(progress){return Math.max(0,Math.min(4,Math.trunc(progress)));}
