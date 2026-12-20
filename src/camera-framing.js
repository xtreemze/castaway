// Camera blocking is authored in world-space and shared by worker and fallback.
export const WIDE_SHOT=Object.freeze({position:[12,9,17],focus:[0,1,0]});
export const CRAB_LANDSCAPE_SHOT=Object.freeze({position:[4.8,3.6,7.1],focus:[.85,1.1,.45]});
export const CRAB_PORTRAIT_SHOT=Object.freeze({position:[6.8,4.4,11.5],focus:[1.05,1,.55]});
export function cameraShot(sceneId,aspectRatio){
 if(sceneId!=='crab-handshake')return WIDE_SHOT;
 return Number.isFinite(aspectRatio)&&aspectRatio<.75?CRAB_PORTRAIT_SHOT:CRAB_LANDSCAPE_SHOT;
}
export function framingEase(dt){
 return 1-Math.exp(-Math.max(0,Math.min(.05,dt))*1.8);
}

// Frame the action and its destination together. Keep the whole island for
// establishing shots, a manual reset and the quiet closing beat.
const shots={
 idle:[0,1.42,.25,9.4],
 fish:[1.4,.49,2.4,10.6], coconut:[-1.25,1.9,-.15,10.8],
 run:[0,1.05,1.05,10], wave:[2.75,1,.75,8.8], alarm:[2.55,.59,1.95,10.6],
 build:[1.25,1,.6,8.8], raft:[1.4,1,.9,9], dance:[0,1.45,.2,9.5],
 sleep:[-.9,.95,-.35,8.6], depart:[1.7,.48,2.7,13.2],
 'portable-shade':[0,1.28,.2,8.4],sundial:[.1,1,.35,8.7],
 'return-to-sender':[.75,.52,1.85,12.4],'pier-to-nowhere':[3.7,.95,.8,11]
};
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
export function actionShot(id,time,aspect,wide){
  if(id==='crab-handshake')return cameraShot(id,aspect);
  if(!shots[id])return wide;
  const [x,y,z,range]=shots[id];
  const fraction=ease((time-1)/7)*(1-ease((time-26)/4));
  const focus=wide.focus.map((v,i)=>v+([x,y,z][i]-v)*fraction);
  const direction=wide.position.map((v,i)=>v-wide.focus[i]);
  const distance=Math.hypot(...direction);
  const close=range*Math.max(1,(id==='pier-to-nowhere'?.82:.61)/aspect);
  const position=direction.map((v,i)=>focus[i]+v*(1+(close/distance-1)*fraction));
  return {position,focus};
}
