// One authoritative, renderer-independent actor pose per absolute story time.
// Angles are radians, root station is [x,z], and height is an offset above terrain.
// All animation layers compose before any Three.js transform is written.
import {samplePose} from './animation-director.mjs';
import {positionAt} from './scene-choreography.mjs';
import {secondaryMotion} from './secondary-motion.mjs';
import {comedyPose} from './comedy-acting.mjs';
import {crabBlocking} from './crab-choreography.mjs';
import {expressionAt} from './character-expression.mjs';
import {gripAt} from './hand-rig.mjs';

export const LEGACY_KINDS=Object.freeze([
  'idle','fish','coconut','run','wave','build','raft',
  'dance','sleep','depart','alarm',
]);
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const ease=v=>{const x=clamp(v);return x*x*(3-2*x)};
const window=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const mixAngle=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
const limits={
  torso:[[-.72,.8],[-.55,.55],[-.55,.55]],
  head:[[-.75,.75],[-.6,.6],[-.7,.7]],
  arm:[[-2.65,1.65],[-.65,.65],[-2.9,2.9]],
  leg:[[-1.2,1.2],[-.3,.3],[-.45,.45]],
};
function constrained(values,limit){
  return values.map((value,i)=>clamp(value,...limit[i]));
}
function attenuate(values,scale){for(let i=0;i<values.length;i++)values[i]*=scale;}

/**
 * Snapshot an entire performance. Pose composition precedes bone projection,
 * then the renderer applies optional foot IK followed by hand IK and props.
 * No mutating cached skeleton state, frame-rate-dependent easing, or RNG.
 */
export function sampleActorPerformance({
  kind='idle',episode=0,originalId=null,time=0,worldTime=time,reducedMotion=false,
}={}){
  const t=clamp(Number.isFinite(time)?time:0,0,30);
  const clock=Number.isFinite(worldTime)?worldTime:t;
  const route=originalId??kind;
  const [x,z]=positionAt(route,t);
  const [priorX,priorZ]=positionAt(route,Math.max(0,t-1/60));
  const motion=secondaryMotion(route,t,[x,z],[priorX,priorZ]);
  const active=window(t,5,7,23,26);
  const payoff=window(t,19,20,23,25.5);
  const quiet=1-.6*active;
  // Integer harmonics close exactly at each 30-second episode boundary.
  const expressiveScale=reducedMotion?.38:1;
  const body=[0,0,.022*Math.sin(clock*Math.PI*2*5/30)*quiet];
  const face=[0,0,.04*Math.sin(clock*Math.PI*2*3/30)];
  const arms=[[0,0,-.08],[0,0,.08]];
  const legs=[[0,0,0],[0,0,0]];
  const elbows=[[0,0,0],[0,0,0]];
  const root=[0,.11*Math.sin(clock*Math.PI*2*2/30),0];
  let height=.018*Math.sin(clock*Math.PI*2*5/30);

  if(!originalId){
    const track=samplePose(kind,t);
    body[0]+=track[0];
    face[0]+=track[1];
    arms[0][0]+=track[2];
    arms[1][0]+=track[3];
    switch(kind){
      case 'idle':
        face[1]+=.31*Math.sin(t*.57)*active;
        face[0]-=.12*window(t,7,9,12,14);
        break;
      case 'run': {
        const lap=window(t,8,10,21,23);
        body[0]+=.16*lap;
        elbows[0][0]-=.75*lap;
        elbows[1][0]-=.75*lap;
        break;
      }
      case 'fish':
        root[1]=mixAngle(root[1],-.5,active);
        const bite=window(t,19.5,20,20.2,21.4);
        arms[1][0]-=.8*active+.55*bite;
        body[0]-=.34*bite;
        face[0]+=.31*active;
        face[2]+=.16*payoff;
        break;
      case 'coconut':
        arms[1][0]+=-.9*active+.25*Math.sin(t*2)*active;
        face[2]+=.28*window(t,19,19.5,23.5,25);
        break;
      case 'wave':
        // Raise out to the right, with a separate forearm wave.
        arms[1][0]*=1-active;
        arms[1][2]+=(2.18+.21*Math.sin(t*5))*active;
        elbows[1][2]=(.42+.33*Math.sin(t*5-.55))*active;
        face[2]+=.14*active;
        break;
      case 'build':
      case 'raft':
        body[0]+=.23*active;
        arms[0][0]-=.7*active-.18*Math.sin(t*3)*active;
        arms[1][0]-=.7*active+.18*Math.sin(t*3)*active;
        if(kind==='build')body[0]+=.32*payoff;
        break;
      case 'dance':
        body[2]+=.19*Math.sin(t*3.5)*active;
        face[2]-=.16*Math.sin(t*3.5-.3)*active;
        elbows[0][2]-=.45*(1+Math.sin(t*7))*active;
        elbows[1][2]+=.45*(1-Math.sin(t*7))*active;
        arms[0][2]-=2.2*active;
        arms[1][2]+=2.2*active;
        legs[0][0]+=.35*Math.sin(t*7)*active;
        legs[1][0]-=.35*Math.sin(t*7)*active;
        height+=.065*Math.abs(Math.sin(t*7))*active;
        break;
      case 'depart':
        face[1]+=.32*window(t,15,17,22,25);
        elbows[0][0]-=.4*payoff;
        elbows[1][0]-=.4*payoff;
        break;
      case 'alarm':
        height+=.21*window(t,19.3,19.7,19.75,20.18);
        body[2]+=.12*Math.sin(t*8)*payoff;
        arms[0][2]-=1.7*active;
        arms[1][2]+=1.7*active;
        face[2]+=.16*Math.sin(t*4)*active;
        break;
      default:
        break;
    }
  }else{
    const acting=comedyPose(originalId,t);
    body[0]+=acting.lean;
    face[2]+=acting.headRoll;
    face[0]+=acting.lookUp;
    arms[1][0]+=acting.arm;
    root[1]+=acting.bodyTurn;
    if(originalId==='crab-handshake'){
      const crab=crabBlocking(t);
      body[0]+=.42*crab.handBend+.18*crab.bow;
      // The wrist trajectory is resolved by the contact IK in the rig layer;
      // stacking another shoulder lift caused the glove to occlude his eyes.
      face[0]+=.22*crab.recognition;
      face[2]-=.2*crab.recognition;
    }
    if(originalId==='pier-to-nowhere'){
      root[1]=mixAngle(root[1],.7,active);
    }
  }

  // Look first, then move. Hold the reaction long enough to read in silhouette.
  if(!originalId){
    const surprise=window(t,19.5,19.86,20.14,20.8);
    const inspection=window(t,20.8,21.5,23.5,24.8);
    if(kind==='idle'){
      const visitor=episode===11?window(t,8,9.3,25,26):window(t,10.8,11.3,20.9,22);
      face[0]+=(episode===11?.43:-.36)*visitor;
      face[1]+=.46*visitor;
      if(episode===11)body[0]+=.16*window(t,11,11.45,11.65,12.2);
      else height-=.065*window(t,10.7,11,11.15,11.55);
    }
    if(kind==='run'){
      const winded=window(t,21.8,22.5,25,27);
      body[0]+=(.54+.05*Math.sin(t*7))*winded;
      face[1]+=.52*winded;
    }
    if(kind==='wave'){
      const doubleTake=window(t,17.5,17.95,21.6,22.4);
      face[1]+=.58*doubleTake;
      face[0]+=.31*doubleTake;
      arms[1][2]-=.95*doubleTake;
      elbows[1][2]+=.51*window(t,20.4,20.65,21,21.5);
    }
    if(kind==='fish'||kind==='alarm'){
      face[1]+=.51*window(t,20,20.8,21.3,22.3)-.35*window(t,19,19.6,19.8,20.5);
      face[0]-=.33*surprise;
      body[0]+=.28*inspection;
    }
    if(kind==='dance'){
      const drenched=window(t,19,19.5,23,24.8);
      face[0]-=.51*window(t,16,17,18.9,19.3);
      body[0]+=.26*drenched;
      for(const limb of [...arms,...legs,...elbows])attenuate(limb,1-.94*drenched);
      height*=1-drenched;
      body[2]*=1-drenched;
      face[2]*=1-drenched;
    }
    if(['build','raft','depart','coconut'].includes(kind)){
      face[0]+=.32*inspection;
      face[1]+=.42*inspection;
      face[2]-=.2*inspection;
    }
  }else if(originalId==='return-to-sender'){
    face[0]+=.43*window(t,27.7,28.2,28.5,29.3);
  }else if(originalId==='pier-to-nowhere'){
    face[0]+=.4*window(t,20.5,21.3,23.7,25);
    face[1]-=.43*window(t,23.6,24.5,25.9,26.8);
  }

  // Gait is driven by route distance, not time since the preceding frame.
  // Its amplitude naturally approaches zero when the route stops.
  legs[0][0]+=motion.leftLeg;
  legs[1][0]+=motion.rightLeg;
  arms[0][0]+=motion.leftArm;
  arms[1][0]+=motion.rightArm;
  body[0]+=motion.lean;
  face[0]+=motion.lookUp;
  height+=motion.lift;
  if(motion.heading!==null){
    root[1]=mixAngle(root[1],motion.heading,motion.turn);
  }
  // Elbows have their own hinge keys; the IK layer may override them when
  // a hand is holding a prop, but free-arm silhouettes no longer look rigid.
  const rightBend=originalId
    ?Math.min(.4,Math.abs(comedyPose(originalId,t).arm)*.24)
    :['fish','coconut','build','raft','wave'].includes(kind)?.27*active:0;
  elbows[0][0]-=.09*active;
  elbows[1][0]-=rightBend;
  const impactKind=!originalId&&['coconut','depart','alarm'].includes(kind);
  const impact=impactKind?window(t,19.45,19.9,20.4,21.6)
    :originalId==='crab-handshake'?window(t,19.6,20,20.5,22):0;
  const squash=(impactKind?.058:.032)*impact*(reducedMotion?.38:1);
  // Compensating X/Z scale approximates constant volume during a comic impact.
  const scaleY=1-squash;
  const scaleXZ=1/Math.sqrt(scaleY);
  const expression=expressionAt(originalId?'idle':kind,t);
  if(!originalId&&kind==='dance')expression.blink=Math.max(expression.blink,window(t,19.2,19.34,20.1,20.35));
  if(!originalId&&kind==='idle'&&episode===0)expression.gazeY+=.86*window(t,10.7,11,20.95,21.4);
  face[0]-=expression.shock*.18;

  if(reducedMotion){
    // Retain intentional blocking, grips and story contacts, but suppress
    // potentially distracting secondary oscillation and exaggeration.
    for(const part of [body,face,...arms,...legs,...elbows])attenuate(part,expressiveScale);
    height*=expressiveScale;
    root[0]*=expressiveScale;
    root[2]*=expressiveScale;
  }
  // Preserve the support pose even when secondary motion is reduced.
  if(!originalId&&kind==='sleep'){
    // Walk there first. Rest on the side with the lower arm forward.
    const rest=window(t,9,12,22,25);
    root[2]=-Math.PI/2*rest;
    height+=.49*rest;
    arms[1][0]-=1.32*rest;
    arms[1][2]-=.25*rest;
    elbows[1][2]-=.5*rest;
    arms[0][0]-=.6*rest;
    face[2]+=.08*rest;
  }
  if(originalId==='portable-shade'||originalId==='sundial'){
    const nap=originalId==='sundial';
    const sit=window(t,nap?25:25.5,nap?26.6:26.8,28.6,30);
    height-=.47*sit;
    for(const [i,leg] of legs.entries()){
      leg[0]-=1.15*sit;
      leg[2]+=(i===0?-.21:.21)*sit;
      arms[i][2]+=(i===0?-.32:.32)*sit;
    }
    face[0]+=(nap?.41:.1)*sit;
    if(nap)expression.blink=Math.max(expression.blink,sit);
  }
  const grip=gripAt(originalId?'idle':kind,t);
  return {
    station:[x,z],height,root,
    torso:constrained(body,limits.torso),
    head:constrained(face,limits.head),
    arms:arms.map(a=>constrained(a,limits.arm)),
    legs:legs.map(l=>constrained(l,limits.leg)),
    elbows:elbows.map(e=>constrained(e,limits.arm)),
    scale:[scaleXZ,scaleY,scaleXZ],
    expression,
    grip,
    motion,
  };
}
