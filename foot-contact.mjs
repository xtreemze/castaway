import {positionAt,travelDistanceAt,gaitPhaseAt} from './scene-choreography.mjs';
import {supportHeight} from './world-terrain.mjs';

// Time-addressable, distance-driven foot plants. A foot's stance anchor is
// the world-space stage at the beginning of its stride; no sliding with the hip.
// Both swing and support phases share the same gait clock as secondary motion.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=v=>{const x=clamp(v);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const WALK={start:1,end:9,stop:8,stance:.58,lift:.105};
const RUN={start:9,end:22,stance:.53,lift:.17};
const RETURN={start:25,end:30,stance:.58,lift:.105};
// Departure includes two more authored routes before the normal return.
const LAUNCH={start:14,end:22,stance:.58,lift:.105};
const DEPART_RETURN={start:24,end:30,stop:29,stance:.58,lift:.105};
const PIER={...WALK,end:13,stop:13};
const PIER_RETURN={...RETURN,start:26};
const CHASE={...WALK,start:20,end:25.5,stop:25.5};
const NO_TRAVEL=new Set(['idle','dance','crab-handshake','sundial','return-to-sender']);
const ANKLE_HEIGHT=.09;
const HALF_STANCE=.18;

function timeAtDistance(kind,distance,range){
  let low=range.start,high=range.end;
  const startDistance=travelDistanceAt(kind,low);
  const endDistance=travelDistanceAt(kind,high);
  if(distance<=startDistance)return low;
  if(distance>=endDistance)return high;
  for(let i=0;i<20;i++){
    const mid=(low+high)/2;
    if(travelDistanceAt(kind,mid)<distance)low=mid;
    else high=mid;
  }
  return (low+high)/2;
}
function anchor(kind,distance,side,range){
  const stamp=timeAtDistance(kind,distance,range);
  const [x,z]=positionAt(kind,stamp);
  const [bx,bz]=positionAt(kind,Math.max(range.start,stamp-.02));
  const [ax,az]=positionAt(kind,Math.min(range.end,stamp+.02));
  const dx=ax-bx,dz=az-bz,length=Math.hypot(dx,dz);
  const rightX=length>1e-7?dz/length:1;
  const rightZ=length>1e-7?-dx/length:0;
  const px=x+side*HALF_STANCE*rightX,pz=z+side*HALF_STANCE*rightZ;
  return [px,supportHeight(kind,px,pz)+ANKLE_HEIGHT,pz];
}
function plant(kind,t,side,range){
  // One stride advances the alternating support foot by an authored distance.
  const stride=kind==='run'?.34:.27;
  const offset=side>0?.5:0;
  const cyclePhase=gaitPhaseAt(kind,t)/(2*Math.PI)+offset;
  const cycle=Math.floor(cyclePhase),phase=cyclePhase-cycle;
  const from=anchor(kind,(cycle-offset)*2*stride,side,range);
  if(phase<range.stance)return {position:from,planted:true};
  const to=anchor(kind,(cycle+1-offset)*2*stride,side,range);
  const fraction=smooth((phase-range.stance)/(1-range.stance));
  const x=mix(from[0],to[0],fraction),z=mix(from[2],to[2],fraction);
  return {
    position:[x,supportHeight(kind,x,z)+ANKLE_HEIGHT+range.lift*Math.sin(Math.PI*fraction),z],
    planted:false,
  };
}
export function travelWindow(kind,time){
  const t=Number.isFinite(time)?clamp(time,0,30):0;
  const range=kind==='portable-shade'?CHASE:
    kind==='pier-to-nowhere'?(t>=26?PIER_RETURN:t<=13?PIER:null):
    kind==='run'?(t>=RUN.start&&t<=RUN.end?RUN:null):
    NO_TRAVEL.has(kind)?null:
    kind==='depart'&&t>=DEPART_RETURN.start?DEPART_RETURN:
    kind==='depart'&&t>=LAUNCH.start&&t<=LAUNCH.end?LAUNCH:
    t>=RETURN.start?RETURN:t<=WALK.end?WALK:null;
  const weight=range
    ?smooth((t-range.start)/.55)*(1-smooth((t-(range.end-.85))/.85))
    :0;
  return {range,weight};
}
export function sampleFootContacts(kind,time){
  const t=Number.isFinite(time)?clamp(time,0,30):0;
  const {range,weight}=travelWindow(kind,t);
  if(weight<=0)return {weight:0,left:null,right:null};
  return {weight,left:plant(kind,t,-1,range),right:plant(kind,t,1,range)};
}
