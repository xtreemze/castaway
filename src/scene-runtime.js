import {createExtras} from './island-extras.js';
import {caption,beat as envelope} from './island-business.js';
import {stories,legacyIndex} from './episodes.js';
import {fishingFloat,launch,newFootfalls,seaSurface} from '../surface-contact.mjs';

import * as T from 'three';import{createCrab}from'./crab-geometry.js';import{actionShot,framingEase,WIDE_SHOT}from'./camera-framing.js';import{EVENTS}from'../story-catalog.mjs';import{crabBlocking,crabReachGoal}from'../crab-choreography.mjs';import{comedySound}from'../comedy-acting.mjs';import{chooseStoryEvent,beatForTime}from'../story-director.mjs';import{sampleActorPerformance}from'../actor-performance.mjs';import{positionAt,raftVisibility,plankCount}from'../scene-choreography.mjs';import{propPose}from'../prop-choreography.mjs';import{handContact}from'../hand-rig.mjs';import{groundContact}from'../ground-contact.mjs';
import { chooseNextScene } from './narrative.js';
import {normalizeWorld,interruptEpisode} from './world-state.js';
import {persistentOriginalStage,persistentProps} from './world-props.js';
import {completeLegacyScene,completeOriginalScene} from './episode-outcomes.js';
import { createFrameScheduler } from './frame-scheduler.js';
import { shouldFollowStoryCamera } from './motion-policy.js';
import {createWorld,updateShorelineFoam} from '../world-geometry.mjs';
import {heightAt,waterHeightAt,supportHeight} from '../world-terrain.mjs';
import {stageFitDistance,STAGE_FRAME_POINTS,orbitZoomLimits,resizeOrbitDistance} from '../camera-framing.mjs';
import {createCastawayRig} from '../castaway-rig.mjs';
import {sampleFootContacts} from '../foot-contact.mjs';
import {sampleOriginalPropStage} from '../original-prop-stage.mjs';
import {sampleOriginalHandContact} from '../original-hand-contact.mjs';
import {createSupplementaryOriginalMeshes} from '../original-prop-meshes.mjs';
export function startScene({ canvas, emit, initialWorldState, preview, reducedMotion: initialReducedMotion = false, width, height, pixelRatio = 1 }) {
const scene=new T.Scene();scene.background=new T.Color('#94cfdf');scene.fog=new T.Fog('#94cfdf',26,95);const camera=new T.PerspectiveCamera(40,width/height,.1,180);camera.position.set(12,9,17);
const renderer=new T.WebGLRenderer({antialias:true,canvas});renderer.setPixelRatio(Math.min(pixelRatio,2));renderer.setSize(width,height,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
const target = new T.Vector3(0,1,0);
let radius=Math.hypot(12,8,17),theta=Math.atan2(12,17),phi=Math.acos(8/radius);
let displayedRadius=radius,displayedTheta=theta,displayedPhi=phi,automaticFraming=true;
let reducedMotion=Boolean(initialReducedMotion),followNext=false;
const lookAtShot=new T.Vector3();
const pointers=new Map();
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function orbitDirection(azimuth,polar){
  return [Math.sin(polar)*Math.sin(azimuth),Math.cos(polar),Math.sin(polar)*Math.cos(azimuth)];
}
function setZoom(next){
  const {min,max}=orbitZoomLimits(camera.aspect,camera.fov,orbitDirection(theta,phi),target.toArray());
  radius=clamp(next,min,max);
}
function updateCamera(immediate=false){
  const factor=immediate?1:.18;
  displayedRadius+=(radius-displayedRadius)*factor;
  displayedTheta+=(theta-displayedTheta)*factor;
  displayedPhi+=(phi-displayedPhi)*factor;
  const sin=Math.sin(displayedPhi);
  camera.position.set(target.x+displayedRadius*sin*Math.sin(displayedTheta),target.y+displayedRadius*Math.cos(displayedPhi),target.z+displayedRadius*sin*Math.cos(displayedTheta));
  camera.lookAt(target);
  // The farther portrait camera should reveal the same crisp miniature;
  // retain atmospheric fog beyond the stage rather than fogging the subject.
  scene.fog.near=Math.max(26,displayedRadius+4);
  scene.fog.far=scene.fog.near+69;
}
function snapShot(shot){
 const eye=shot.position,focus=shot.focus;
 target.set(...focus);
 const dx=eye[0]-focus[0],dy=eye[1]-focus[1],dz=eye[2]-focus[2];
 radius=Math.hypot(dx,dy,dz);theta=Math.atan2(dx,dz);phi=Math.acos(clamp(dy/radius,-1,1));
 updateCamera(true);
}
let fittedAspect,cachedWide;
function fittedWideShot(){
 if(fittedAspect===camera.aspect)return cachedWide;
 const focus=WIDE_SHOT.focus;
 const direction=WIDE_SHOT.position.map((x,i)=>x-focus[i]);
 const nominalDistance=Math.hypot(...direction);
 const distance=stageFitDistance(camera.aspect,camera.fov,direction,{minDistance:nominalDistance});
 fittedAspect=camera.aspect;
 cachedWide={focus,position:direction.map((x,i)=>focus[i]+x*distance/nominalDistance)};
 return cachedWide;
}
function activeCameraShot(){
  return actionShot(originalEvent?.id??stories[index][2],seconds,camera.aspect,fittedWideShot());
}
function animateShot(dt){
 // Keep the camera stable when the user requests reduced motion; acting continues.
 if(paused||!shouldFollowStoryCamera({automaticFraming,reducedMotion}))return;
 const shot=activeCameraShot(),alpha=framingEase(dt);
 lookAtShot.set(...shot.focus);target.lerp(lookAtShot,alpha);
 const dx=shot.position[0]-shot.focus[0],dy=shot.position[1]-shot.focus[1],dz=shot.position[2]-shot.focus[2];
 const desiredRadius=Math.hypot(dx,dy,dz);
 radius+=(desiredRadius-radius)*alpha;
 theta+=(Math.atan2(dx,dz)-theta)*alpha;
 phi+=(Math.acos(clamp(dy/desiredRadius,-1,1))-phi)*alpha;
}
function handlePointer({action,id,x,y}){
  if(action==='down'){pointers.set(id,{x,y});return}
  if(action==='up'){pointers.delete(id);return}
  const old=pointers.get(id);
  if(!old)return;
  automaticFraming=false;followNext=false;
  if(pointers.size===1){
    theta-=((x-old.x)/Math.max(width,1))*Math.PI*2;
    phi=clamp(phi-((y-old.y)/Math.max(height,1))*Math.PI,0.03,1.48);
  }else if(pointers.size===2){
    const other=[...pointers.entries()].find(([key])=>key!==id)?.[1];
    if(other){
      const before=Math.hypot(old.x-other.x,old.y-other.y);
      const after=Math.hypot(x-other.x,y-other.y);
      if(before>0&&after>0)setZoom(radius*before/after);
    }
  }
  pointers.set(id,{x,y});updateCamera();
}
snapShot(fittedWideShot());
const sky=new T.HemisphereLight('#e2f7ff','#77734c',1.72);scene.add(sky);const sun=new T.DirectionalLight('#fff1c9',3.1);sun.position.set(-7,12,9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-14;scene.add(sun);
const m=c=>new T.MeshStandardMaterial({color:c,roughness:1,flatShading:true}),sand=m('#efd49a'),wood=m('#805a3b'),bark=m('#967354'),leaf=m('#438551'),leaf2=m('#65a461'),skin=m('#d49d74'),hair=m('#53402e'),shirt=m('#eddfc0'),shorts=m('#987359'),white=m('#fff8e8');
function obj(g,mt,x=0,y=0,z=0,p=scene){const o=new T.Mesh(g,mt);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function ball(r,mt,x,y,z,p=scene){return obj(new T.IcosahedronGeometry(r,1),mt,x,y,z,p)}
function rod(a,b,r,mt,p=scene){const d=new T.Vector3(...b).sub(new T.Vector3(...a)),o=obj(new T.CylinderGeometry(r*.9,r,d.length(),7),mt,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,p);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
const {seaMat,sea,foam,crown,fronds,dock}=createWorld({T,scene,obj,ball,rod,m,sand,wood,bark,leaf,leaf2});const waveUniform={value:0};
seaMat.onBeforeCompile=(shader)=>{
  shader.uniforms.castawayWaveTime=waveUniform;
  shader.vertexShader=shader.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float waveX=position.x*.4+castawayWaveTime*.7;
      float waveZ=position.z*.35-castawayWaveTime*.6;
      objectNormal=normalize(vec3(-.032*cos(waveX),1.0,.0315*sin(waveZ)));`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y+=.08*sin(position.x*.4+castawayWaveTime*.7)+.09*cos(position.z*.35-castawayWaveTime*.6);`);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea=position.xz;');
  shader.fragmentShader='varying vec2 vSea;\nuniform float castawayWaveTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float r=length(vSea/vec2(5.15,3.15));
    float swell=sin(vSea.x*.78+cos(vSea.y*.93)+castawayWaveTime*.43);
    float a=sin(dot(vSea,vec2(1.7,5.1))+castawayWaveTime*1.1+swell*2.7);
    float b=sin(dot(vSea,vec2(-2.2,8.7))-castawayWaveTime*1.5+a+2.*sin(vSea.y*1.81+swell));
    float shallows=1.-smoothstep(1.04,2.35,r+.04*a);
    diffuseColor.rgb*=mix(vec3(.77,.83,.94),vec3(.82,2.1,1.42),shallows);
    diffuseColor.rgb*=1.+.045*a+.035*b;
    diffuseColor.rgb+=vec3(.16,.28,.23)*smoothstep(1.86,2.,a+b)*diffuseColor.g*smoothstep(-.4,.9,swell)*(1.-smoothstep(3.,6.,r));
  `);
  shader.vertexShader='varying vec2 vSea;\nuniform float castawayWaveTime;\n'+shader.vertexShader;
};
seaMat.customProgramCacheKey=()=> 'castaway-ocean-wave-v1';
const {actor,torso,head,eyes,pupils,brows,arms,hands,legs,elbows,knees,ankles,applyHandIK,applyFootIK,secondaryRigMotion}=createCastawayRig({T,scene,obj,ball,rod,m,skin,hair,shirt,shorts,white});
const footprints=Array.from({length:12},()=>{const o=obj(new T.CircleGeometry(.11,12),new T.MeshBasicMaterial({color:'#c39c68',transparent:true,opacity:0,depthWrite:false}),0,-.017,0);o.rotation.x=-Math.PI/2;return o});let footprintHead=0,footSupport=[false,false];const prop=new T.Group();scene.add(prop);const supplies=new T.Group();scene.add(supplies);const storedCoconuts=Array.from({length:8},(_,i)=>{const a=i*2.399,r=.34*Math.sqrt(i);const x=-2.48+Math.cos(a)*r,z=.93+Math.sin(a)*r;return ball(.16,wood,x,heightAt(x,z)+.16,z,supplies)});const coconut=ball(.22,wood,.7,.23,.65,prop);const pole=new T.Group();prop.add(pole);
rod([0,-.16,0],[0,1.55,0],.028,wood,pole);
rod([0,-.18,0],[0,.14,0],.05,bark,pole);
const cord=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(9),3)),new T.LineBasicMaterial({color:'#fff3ce',transparent:true,opacity:.8}));
cord.frustumCulled=false;prop.add(cord);
const tip=new T.Vector3();
const float=ball(.09,white,1.7,-.45,1.1,prop);
ball(.073,m('#df5034'),0,.052,0,float);
const splash=new T.Group();scene.add(splash);splash.visible=false;for(let i=0;i<7;i++){const drop=ball(.045,m('#b9ecf5'),0,0,0,splash);drop.userData.angle=i*Math.PI*2/7}
const carriedLog=obj(new T.CylinderGeometry(.11,.11,1.14,7),bark,0,0,0);carriedLog.rotation.z=Math.PI/2;carriedLog.visible=false;const raft=new T.Group();raft.position.set(1.6,.05,1.1);scene.add(raft);for(let i=0;i<4;i++){const log=obj(new T.CylinderGeometry(.16,.16,1.7,7),bark,i*.33-.5,0,0,raft);log.rotation.x=Math.PI/2;
  for(const end of [-1,1]){
    obj(new T.CylinderGeometry(.125,.125,.012,7),wood,0,.851*end,0,log);
    obj(new T.CylinderGeometry(.17,.17,.055,8),shirt,0,.56*end,0,log);
  }
}
const paintExtras=createExtras({T,scene,obj,ball,rod,m,white,head,ankles,raft,carriedLog});
// The world snapshot owns both narrative families; meshes only project its state.
let world=normalizeWorld(initialWorldState);
let narrative=world.narrative,storyState=world.original;
const readOnly=Boolean(preview?.id);
function applyWorld(next){
  world=normalizeWorld(next);
  narrative=world.narrative;
  storyState=world.original;
}
let originalEvent=null,previousOriginalBeat=-1,previewOnly=false;
const comedyProps=new T.Group();comedyProps.visible=false;scene.add(comedyProps);
const shade=new T.Group();comedyProps.add(shade);
const blade=ball(.73,leaf,0,0,0,shade);
blade.scale.set(1,.08,.56);
rod([-.72,.025,0],[.7,.025,0],.024,leaf2,shade);
for(const side of [-1,1])for(let n=-2;n<=2;n++){
  rod([n*.2,.055,0],[n*.2+.13,.03,side*(.36-.04*Math.abs(n))],.012,leaf2,shade);
}
const stick=obj(new T.CylinderGeometry(.035,.045,.8,6),bark,0,.5,0,comedyProps);
const pebbleMeshes=Array.from({length:8},(_,i)=>ball(.065,wood,Math.cos(i*Math.PI/4)*.55,.04,Math.sin(i*Math.PI/4)*.55,comedyProps));
const {crab,claws:crabClaws,walk:walkCrab}=createCrab({T,ball,rod,material:m});
comedyProps.add(crab);crab.position.set(.8,.12,.7);
const glove=new T.Group();comedyProps.add(glove);
obj(new T.BoxGeometry(.3,.075,.25),m('#45b163'),0,0,0,glove);
obj(new T.BoxGeometry(.12,.075,.15),leaf2,.15,0,.10,glove);
const hatSocket=new T.Vector3(),gloveHandSocket=new T.Vector3(),gloveCrabSocket=new T.Vector3();
const bottle=new T.Group();comedyProps.add(bottle);
const glass=new T.MeshStandardMaterial({color:'#59b8ac',transparent:true,opacity:.82,roughness:.22});
obj(new T.CylinderGeometry(.095,.106,.25,9),glass,0,-.06,0,bottle);
obj(new T.CylinderGeometry(.048,.095,.065,9),glass,0,.0975,0,bottle);
obj(new T.CylinderGeometry(.05,.048,.055,9),glass,0,.1575,0,bottle);
obj(new T.CylinderGeometry(.06,.06,.025,9),glass,0,.1725,0,bottle);

const supplementalProps=createSupplementaryOriginalMeshes({T,obj,m,white,wood,bark,leaf,comedyProps});
const originalMeshes={shade,stick,bottle,...supplementalProps};
const finalPlank=dock.getObjectByName('quay-plank-5');
let fixtureWorld,fixtureEvent,fixtureStage,inventory;
function paintOriginalEvent(time){
  // Active vignettes own their props; every other earned fixture remains in the world.
  comedyProps.visible=true;
  const plankLift=originalEvent?.id==='pier-to-nowhere'?1-smooth((time-8)/1.2):0;
  finalPlank.position.y=-.06+.23*plankLift;
  finalPlank.rotation.z=.51*plankLift;
  if(!originalEvent){
    stick.scale.y=1;
    for(const mesh of Object.values(originalMeshes))mesh.visible=false;
    pebbleMeshes.forEach(mesh=>{mesh.visible=false;mesh.scale.setScalar(1)});
    crab.visible=glove.visible=false;
    return;
  }
  const id=originalEvent.id;
  const staged=sampleOriginalPropStage(id,time,actor.position.toArray(),previewOnly?time:total);
  for(const [name,mesh] of Object.entries(originalMeshes)){
    const state=staged[name];
    mesh.visible=state.visible;
    if(state.visible){mesh.position.set(...state.position);mesh.rotation.set(...state.rotation)}
  }
  if(id==='sundial'){
    const plant=smooth((time-6)/1.2);
    stick.scale.y=plant;
    stick.position.y-=.40*(1-plant);
  }else stick.scale.y=1;
  if(id==='portable-shade'){
    const hat=supplementalProps.hat;
    hat.position.copy(head.localToWorld(hatSocket.set(0,.27,-.015)));
    head.getWorldQuaternion(hat.quaternion);
    if(shade.visible){
      const onHat=smooth((time-9)/3);
      shade.position.lerp(hat.localToWorld(hatSocket.set(.04,.31,0)),onHat*(1-smooth((time-19)/3)));
      // The gust steals the canopy. It spirals down beside the seated inventor.
      const chase=envelope(time,19.5,21,24,25.5);
      shade.position.lerp(actor.localToWorld(hatSocket.set(.09,2.1,-.72)),chase);
      const settle=smooth((time-24.5)/2);
      shade.position.lerp(hatSocket.set(-1.15,heightAt(-1.15,.22)+.058,.22),settle);
      shade.rotation.z*=1-settle;
      shade.rotation.x*=1-settle;
      shade.rotation.y+=settle*Math.PI;
      shade.scale.setScalar(smooth((time-7)/.5)*(1-smooth((time-29)/1)));
    }
  }
  pebbleMeshes.forEach((item,i)=>{
    item.visible=staged.pebbles.visible;
    item.scale.setScalar(id==='sundial'?smooth((time-8-i*.44)/.42):1);
    if(item.visible){const [x,y,z]=staged.pebbles.position;
      const px=x+Math.cos(i*Math.PI/4)*.55,pz=z+Math.sin(i*Math.PI/4)*.55;
      item.position.set(px,heightAt(px,pz)+.055,pz)}
  });
  crab.visible=id==='crab-handshake'||id==='return-to-sender';
  glove.visible=id==='crab-handshake';
  const crossing=(start,end)=>smooth((time-start)/.6)*(1-smooth((time-end+.6)/.6));
  const scuttle=id==='crab-handshake'?crossing(12,18)+crossing(20,25):id==='return-to-sender'?crossing(19,30):0;
  walkCrab(time,scuttle*(reducedMotion?.35:1));
  if(id!=='crab-handshake'){
    glove.position.set(0,.2,0);glove.scale.setScalar(1);
    crab.position.set(.8,heightAt(.8,.7)+.07,.7);
    if(id==='return-to-sender'&&time>=19){
      const [x,,z]=staged.bottle.position;
      const travel=smooth((time-19)/4)*(1-smooth((time-28)/2));
      const cx=.8+(x-.8)*travel,cz=.7+(z-.18-.7)*travel;
      crab.position.set(cx,Math.max(heightAt(cx,cz)+.07,seaSurface(cx,cz,previewOnly?time:total)-.08),cz);
    }
  }
  let crabPose=null;
  if(id==='crab-handshake'){
    const b=crabPose=crabBlocking(time);
    crab.position.set(b.crabX,heightAt(b.crabX,b.crabZ)+.05,b.crabZ);crab.scale.setScalar(b.crabScale);
    crab.rotation.y=.5*b.contact;
    crabClaws[0].rotation.z=.12*Math.sin(time*7)*b.crabScale;
    crabClaws[1].rotation.z=-.18*b.contact+.10*Math.sin(time*7)*b.crabScale;
    glove.rotation.set(0,0,b.gloveAngle);
  }else{crab.scale.setScalar(1);crab.rotation.y=0;crabClaws.forEach(claw=>claw.rotation.z=0)}
  // Absolute assignment: never accumulate crown tilt when paused or seeking.
  if(id==='sundial')crown.rotation.z+=.24*smooth((time-18)/2)*(1-smooth((time-25)/4));
  if(crabPose){
    // Reach a low, visible stage target before projecting the glove from the
    // articulated wrist. The IK handoff happens before socket sampling.
    const reach=crabReachGoal(time,actor.position.toArray());
    if(reach)applyHandIK('original',time,reach.position,reach.weight);
    actor.updateMatrixWorld(true);crab.updateMatrixWorld(true);
    const hand=hands[1].localToWorld(gloveHandSocket.set(0,-.075,.09));
    const claw=crabClaws[1].localToWorld(gloveCrabSocket.set(.28,.13,.10));
    glove.position.copy(hand).lerp(claw,crabPose.contact);
    glove.scale.setScalar(1-crabPose.contact+crabPose.contact*crabPose.crabScale);
  }
  const grip=sampleOriginalHandContact(id,time,actor.position.toArray(),staged);
  if(grip){
    applyHandIK('original',time,grip.position,grip.weight);
    hands[1].children.forEach(part=>{if(part.userData.finger)part.rotation.x=grip.weight*.9});
  }
}
function paintPersistentFixtures(){
  const id=originalEvent?.id??null;
  if(fixtureWorld!==world||fixtureEvent!==id){
    fixtureWorld=world;fixtureEvent=id;fixtureStage=persistentOriginalStage(world,id);inventory=persistentProps(world);
  }
  const apply=(mesh,pose)=>{if(pose.visible){mesh.visible=true;mesh.position.set(...pose.position);mesh.rotation.set(...pose.rotation)}};
  for(const name of ['stick','sign','bottle','cork'])apply(originalMeshes[name],fixtureStage[name]);
  pebbleMeshes.forEach((mesh,i)=>apply(mesh,fixtureStage.pebbles[i]));
  if(fixtureStage.crab.visible){
    walkCrab(0,0);apply(crab,fixtureStage.crab);crab.scale.setScalar(1);crabClaws.forEach(claw=>claw.rotation.set(0,0,0));
  }
  if(fixtureStage.crabGlove||fixtureStage.activeCrabGlove){
    crab.updateMatrixWorld(true);glove.visible=true;glove.rotation.set(0,0,0);glove.scale.setScalar(1);
    glove.position.copy(crabClaws[1].localToWorld(gloveCrabSocket.set(.28,.13,.10)));
  }
  // Inventory is committed once, after episode completion, and remains across both scene families.
  const kind=originalEvent?null:stories[index][2];
  const count=inventory.coconuts+(kind==='coconut'&&seconds>=25?1:0);
  storedCoconuts.forEach((mesh,i)=>mesh.visible=i<count);
  const activeRaft=kind==='raft'||kind==='depart';
  const logs=previewOnly&&kind==='depart'?4:
    previewOnly&&kind==='raft'?3:activeRaft?Math.max(1,inventory.raftLogs):inventory.raftLogs;
  raft.visible=logs>0;raft.children.forEach((mesh,i)=>mesh.visible=i<logs);
  if(!activeRaft){raft.position.set(1.6,heightAt(1.6,1.1)+.16,1.1);raft.scale.setScalar(1);raft.rotation.set(0,0,0)}
}
function startOriginalEvent(){
  const selected=chooseStoryEvent(storyState);
  if(!selected)return false;
  if(followNext){automaticFraming=true;followNext=false}
  originalEvent=selected;previewOnly=false;
  seconds=0;previousBeat=-1;previousOriginalBeat=-1;
  world.current={family:'original',id:selected.id,elapsed:0};
  checkpoint();
  ui('name','Day '+narrative.day+' · '+selected.title);
  ui('desc',selected.phases[0]);

  return true;
}
function finishOriginalEvent(){
  if(!originalEvent)return;
  if(!previewOnly&&!readOnly){
    world.current.elapsed=duration;
    applyWorld(completeOriginalScene(world,originalEvent.id));
    checkpoint();
  }
  originalEvent=null;previewOnly=false;comedyProps.visible=false;
  updateShorelineFoam(foam,waterHeightAt(null,0),total);
}
const beats=[{start:0,end:5,label:'Anticipation'},{start:5,end:12,label:'Preparation'},{start:12,end:20,label:'Action'},{start:20,end:25,label:'Comic payoff'},{start:25,end:30,label:'Recovery'}];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
let index=0,seconds=0,total=0,previousBeat=-1,paused=false,dark=false,visible=true,lastCheckpoint=-Infinity;const duration=30;
function checkpoint(){
  if(readOnly)return;
  if(world.current.family)world.current.elapsed=Math.max(0,Math.min(duration,seconds));
  emit({type:'persist',world:normalizeWorld(world)});
  lastCheckpoint=total;
}
const uiCache=new Map();
const ui=(id,value)=>{if(uiCache.get(id)===value)return;uiCache.set(id,value);emit({type:'ui',id,value})};
function cue(freq=440){emit({type:'cue',freq})}
function foley(kind,beat){const tones={coconut:[230,170],fish:[540,350],wave:[670,280],build:[220,310],raft:[260,210],depart:[420,115],alarm:[850,570]};const f=tones[kind]||[360,220];if(beat===2)cue(f[0]);if(beat===3){cue(f[1]);if(kind==='depart'||kind==='coconut')cue(f[1]*.73)}}
// Prop transforms are projections of scene time. This function never edits bones.
function playConsequences(k,t,worldClock){
  const carrying=propPose(k,t,actor.position.x,actor.position.z,actor.position.y);
  carriedLog.visible=(k==='build'||k==='raft')&&carrying.mode==='carried';
  if(carriedLog.visible){
    hands[1].getWorldPosition(carriedLog.position);
    carriedLog.rotation.set(0,.46+.09*Math.sin(t*2),Math.PI/2+.045*Math.sin(t*3));
    carriedLog.scale.setScalar(smooth((t-12)/.5)*(1-smooth((t-19.5)/.5)));
  }
  const recover=smooth((t-23)/2);
  splash.visible=k==='depart'&&t>=19&&t<20.6;
  if(splash.visible){
    const [x,,z]=launch(t,worldClock);
    splash.position.set(x,seaSurface(x,z,worldClock),z);
    for(const drop of splash.children){
      const angle=drop.userData.angle;
      const flight=clamp((t-19-.1*Math.sin(angle)**2)/(1.1+.25*Math.cos(angle)),0,1);
      const r=.18+flight*.9;
      drop.position.set(Math.cos(angle)*r,2.4*flight*(1-flight),Math.sin(angle)*r);
      drop.scale.setScalar(Math.sin(Math.PI*flight));
    }
  }
  if(k==='coconut'){
    coconut.visible=carrying.mode!=='stored';
    coconut.position.set(carrying.x,carrying.y,carrying.z);
    coconut.rotation.z=carrying.mode==='bounce'?(t-19)*5:0;
  }
  if(k==='raft'||k==='depart'){
    raft.scale.setScalar(1);
    raft.children.forEach((log,i)=>{
      log.visible=i<Math.max(1,plankCount(narrative.raftProgress));
    });
    raft.rotation.z=k==='depart'&&t>19?Math.sin((t-19)*3)*.25*(1-recover):0;
  }
  if(k==='fish'){
    float.position.set(...fishingFloat(t,worldClock));
    hands[1].getWorldPosition(pole.position);
    const cast=smooth((t-7)/2)*(1-smooth((t-23)/2));
    const tug=smooth((t-19.5)/.5)*(1-smooth((t-20)/1.4));
    pole.rotation.set(.16+cast*.76-.55*tug,-.18,-.16);
    pole.localToWorld(tip.set(0,1.55,0));
    const points=cord.geometry.attributes.position;
    points.setXYZ(0,tip.x,tip.y,tip.z);
    points.setXYZ(1,(tip.x+float.position.x)/2,(tip.y+float.position.y)/2-.18*(1-tug),(tip.z+float.position.z)/2);
    points.setXYZ(2,...float.position.toArray());
    points.needsUpdate=true;
    float.scale.setScalar(1+.22*tug);
  }
  if(k==='depart')raft.position.set(...launch(t,worldClock));
  else raft.position.set(1.6,heightAt(1.6,1.1)+.16,1.1);
}
function chooseNext(){return chooseNextScene(stories,narrative,index)}
function resolveEvent(){
  if(readOnly)return;
  world.current.elapsed=duration;
  applyWorld(completeLegacyScene(world,index,stories));
  checkpoint();
}
function event(n,resuming=false){
  if(followNext){automaticFraming=true;followNext=false}
  if(originalEvent){originalEvent=null;comedyProps.visible=false;updateShorelineFoam(foam,waterHeightAt(null,0),total)}
  footSupport.fill(false);previousBeat=-1;
  index=(n+stories.length)%stories.length;
  if(!resuming){
    seconds=0;
    world.current={family:'legacy',id:String(index),elapsed:0};
    checkpoint();
  }
  const [name,desc,kind]=stories[index];
  storedCoconuts.forEach((o,i)=>o.visible=i<Math.min(8,narrative.coconuts));
  ui('name','Day '+narrative.day+' · '+name);
  ui('desc',desc);
  coconut.visible=kind==='coconut';pole.visible=float.visible=kind==='fish';
  raft.visible=raftVisibility(narrative.raftProgress,kind);cue(460+index*25);
}
const restored=world.current;
const resumedOriginal=!readOnly&&restored.family==='original'&&EVENTS.find(e=>e.id===restored.id);
const resumedLegacy=!readOnly&&restored.family==='legacy'&&/^\d+$/.test(restored.id??'')&&Number(restored.id)<stories.length;
if(resumedOriginal){
  event(0,true);
  originalEvent=resumedOriginal;seconds=restored.elapsed;
  ui('name','Day '+narrative.day+' · '+originalEvent.title);
  ui('desc',originalEvent.phases[beatForTime(seconds)]);
}else if(resumedLegacy){
  event(Number(restored.id),true);seconds=restored.elapsed;
}else event(0);
// Read-only QA previews are resolved in the worker, not from window.location.
const previewScene=EVENTS.find(item=>item.id===preview?.id);
const previewIndex=legacyIndex(preview?.id);
if(previewScene||previewIndex>=0){
  if(previewScene)originalEvent=previewScene;
  else event(previewIndex,true);
  previewOnly=true;
  const previewTime=Number(preview.time);
  seconds=Number.isFinite(previewTime)?Math.max(0,Math.min(duration-.001,previewTime)):0;
  paused=true;
  snapShot(activeCameraShot());
  ui('pause','Resume');ui('name','Preview · '+(previewScene?.title??stories[index][0]));

}
function next(){
  previewOnly=false;
  if(!readOnly){applyWorld(interruptEpisode(world));checkpoint()}
  if(originalEvent){originalEvent=null;previewOnly=false;comedyProps.visible=false;updateShorelineFoam(foam,waterHeightAt(null,0),total);event(index+1)}
  else if(!startOriginalEvent())event(index+1);
}
const pendingInspections=[];
let invalidated=true;
function handle(message){
 invalidated=true;
 switch(message.type){
  case 'inspect':pendingInspections.push(message.id);break;
  case 'pointer':handlePointer(message);break;
  case 'wheel':automaticFraming=false;followNext=false;setZoom(radius*Math.exp(message.delta*.001));updateCamera();break;
  case 'resize':{
   const oldAspect=camera.aspect;
   width=Math.max(1,message.width);height=Math.max(1,message.height);
   camera.aspect=width/height;camera.updateProjectionMatrix();
   if(camera.aspect!==oldAspect){
     if(shouldFollowStoryCamera({automaticFraming,reducedMotion}))snapShot(activeCameraShot());
     else{
       const focus=target.toArray();
       radius=resizeOrbitDistance(radius,oldAspect,camera.aspect,camera.fov,orbitDirection(theta,phi),focus);
       displayedRadius=resizeOrbitDistance(displayedRadius,oldAspect,camera.aspect,camera.fov,orbitDirection(displayedTheta,displayedPhi),focus);
       updateCamera();
     }
   }
   renderer.setPixelRatio(Math.min(message.pixelRatio||1,2));renderer.setSize(width,height,false);break;
  }
  case 'next':next();break;
  case 'pause':clock.getDelta();paused=!paused;ui('pause',paused?'Resume':'Pause');checkpoint();break;
  case 'checkpoint':checkpoint();break;
  case 'reset':automaticFraming=false;followNext=true;snapShot(fittedWideShot());break;
  case 'preview-seek':
   if(!previewOnly)break;
   {const time=Number(message.time);
    seconds=Number.isFinite(time)?clamp(time,0,duration-.001):0;
    if(automaticFraming&&!reducedMotion)snapShot(activeCameraShot());
    paused=true;ui('pause','Resume');previousOriginalBeat=-1;lastProgressSent=-1;}
   break;
  case 'night':
   dark=!dark;scene.background.set(dark?'#0d2244':'#94cfdf');scene.fog.color.copy(scene.background);
   sky.intensity=dark?.82:1.72;sky.color.set(dark?'#98bfea':'#e2f7ff');
   sun.intensity=dark?.65:3.1;sun.color.set(dark?'#a6bce8':'#fff1c9');
   seaMat.color.set(dark?'#153f67':'#207fa7');ui('night',dark?'Day':'Night');
   emit({type:'ambience',time:total,dark});break;
  case 'visibility':visible=Boolean(message.visible);if(!visible)checkpoint();scheduler.setVisible(visible);break;
  case 'motion-preference':
   if(!reducedMotion&&message.reducedMotion&&automaticFraming){
     // Freeze an in-progress automated transition at its rendered position.
     radius=displayedRadius;theta=displayedTheta;phi=displayedPhi;
   }
   reducedMotion=Boolean(message.reducedMotion);break;
 }
}
let lastProgressSent=-1,lastAmbienceSent=-1,firstFrameSent=false;
const clock=new T.Clock();let bird=0,lastRenderTime=0;
const raf=typeof requestAnimationFrame==='function'?requestAnimationFrame:(callback)=>setTimeout(()=>callback(performance.now()),16);
const cancel=typeof cancelAnimationFrame==='function'?cancelAnimationFrame:clearTimeout;
function frame(timestamp=performance.now()){
  if(!visible||timestamp-lastRenderTime<1000/60-1)return;
  // Paused previews need no GPU work until input, inspection or camera damping.
  if(paused&&!invalidated&&Math.abs(radius-displayedRadius)+Math.abs(theta-displayedTheta)+Math.abs(phi-displayedPhi)<1e-5)return;
  invalidated=false;
  lastRenderTime=timestamp;
  const dt=Math.min(clock.getDelta(),.05);
  if(!paused){
    total+=dt;
    seconds+=dt;
    if(seconds>=duration){
      if(previewOnly)total=duration;
      seconds=duration;previewOnly=false;
      if(originalEvent){finishOriginalEvent();event(chooseNext());}
      else{resolveEvent();if(!startOriginalEvent())event(chooseNext());}
    }
    if(total-lastCheckpoint>=2)checkpoint();
  }
  const k=originalEvent?'idle':stories[index][2];
  const t=previewOnly?seconds:total;
  const beat=beats.findIndex(b=>seconds>=b.start&&seconds<b.end);
  const pose=sampleActorPerformance({
    kind:k,episode:index,originalId:originalEvent?.id??null,
    time:seconds,worldTime:seconds,reducedMotion,
  });
  const stage=pose.station;
  const priorStage=positionAt(originalEvent?.id??k,Math.max(0,seconds-1/60));
  const contactGround=groundContact(originalEvent?.id??k,seconds,stage,priorStage);
  const tideY=waterHeightAt(originalEvent?.id,seconds);
  sea.position.y=tideY;
  waveUniform.value=t;
  updateShorelineFoam(foam,tideY,t);
  // The shadow of the canopy crosses the sundial after his last calibration.
  const eclipse=originalEvent?.id==='sundial'?envelope(seconds,17.8,20.2,27.5,30):
    originalEvent?.id==='portable-shade'?envelope(seconds,22,25.5,28,30):0;
  sun.position.set(-7+5.25*eclipse,12,9-12.5*eclipse);
  const breeze=reducedMotion?.22:1;
  crown.rotation.z=.04*Math.sin(t)*breeze;
  for(const frond of fronds){
    const {restTilt,azimuth}=frond.userData;
    frond.rotation.z=restTilt+breeze*(.032*Math.sin(t*1.35+azimuth)+.014*Math.sin(t*2.7-azimuth));
  }

  footprints.forEach(mark=>{
    mark.material.opacity=Math.max(0,.4-(total-(mark.userData.born??-100))*.014);
  });
  // Complete FK snapshot: overwrite every joint exactly once per frame.
  actor.position.set(stage[0],
    supportHeight(originalEvent?.id??k,...stage)-.03+pose.height-contactGround.sandCompression,
    stage[1]);
  actor.rotation.set(...pose.root);
  actor.scale.set(...pose.scale);
  torso.rotation.set(...pose.torso);
  head.rotation.set(...pose.head);
  arms.forEach((arm,i)=>arm.rotation.set(...pose.arms[i]));
  legs.forEach((leg,i)=>leg.rotation.set(...pose.legs[i]));
  elbows.forEach((joint,i)=>joint.rotation.set(...pose.elbows[i]));
  knees.forEach(joint=>joint.rotation.set(0,0,0));
  ankles.forEach(joint=>joint.rotation.set(0,0,0));

  const expression=pose.expression;
  hands.forEach((hand,i)=>{
    hand.rotation.x=(i===pose.grip.hand?-1:1)*pose.grip.closure*.8;
    hand.children.forEach(child=>{
      if(child.userData.finger)child.rotation.x=pose.grip.closure*.95;
    });
  });
  eyes.forEach((eye,i)=>{
    eye.scale.y=Math.max(.09,1-expression.blink*.92);
    pupils[i].scale.y=eye.scale.y;
    pupils[i].position.x=(i===0?-.13:.13)+expression.gazeX*.025;
    pupils[i].position.y=.04+expression.gazeY*.03;
    brows[i].position.y=.145+expression.shock*.085-expression.focus*.025;
    brows[i].rotation.z=(i===0?-1:1)*(expression.shock*.36-expression.focus*.2);
  });
  secondaryRigMotion(seconds,reducedMotion?expression.shock*.38:expression.shock);
  // Foot planting changes the pelvis; apply it before computing wrist targets.
  const contacts=sampleFootContacts(originalEvent?.id??k,seconds);
  applyFootIK(contacts);
  if(!readOnly&&!paused){
    for(const i of newFootfalls(contacts,footSupport)){
      const ankle=ankles[i];
      const sole=ankle.localToWorld(new T.Vector3(0,-.09,.13));
      const ground=heightAt(sole.x,sole.z);
      if(supportHeight(originalEvent?.id,sole.x,sole.z)>ground+.01||ground<=tideY||Math.abs(sole.y-ground)>.09)continue;
      const mark=footprints[footprintHead++%footprints.length];
      mark.position.set(sole.x,ground+.011,sole.z);
      const forward=ankle.getWorldDirection(new T.Vector3());
      mark.rotation.set(-Math.PI/2,0,Math.atan2(forward.x,forward.z),'YXZ');
      mark.scale.set(.78,1.38,1);
      mark.material.opacity=.4;mark.userData.born=total;
      mark.castShadow=false;
    }
  }

  if(beat!==previousBeat){
    if(!paused&&!originalEvent)foley(k,beat);
    previousBeat=beat;
  }
  if(originalEvent){
    const originalBeat=beatForTime(seconds);
    if(originalBeat!==previousOriginalBeat){
      const pitch=comedySound(originalEvent.id,originalBeat);
      if(pitch&&!paused)cue(pitch);
      previousOriginalBeat=originalBeat;
    }
  }
  if(originalEvent){
    carriedLog.visible=false;
    splash.visible=false;
    pole.visible=false;
    float.visible=false;
    coconut.visible=false;
    paintOriginalEvent(seconds);
    const phase=originalEvent.id==='pier-to-nowhere'&&seconds>=25.9?5:
      ['portable-shade','sundial'].includes(originalEvent.id)&&seconds>=26.4?5:beatForTime(seconds);
    ui('desc',originalEvent.phases[phase]);
  }else{
    paintOriginalEvent(seconds);

    if(pose.grip.closure>0){
      const hold=handContact(k,seconds,actor.position.toArray());
      applyHandIK(k,seconds,hold.position);
    }
    playConsequences(k,seconds,t);
  }
  cord.visible=pole.visible;
  paintPersistentFixtures();
  const episode=originalEvent?-1:index;
  paintExtras(episode,seconds,t,reducedMotion);
  ui('sub',caption(index,originalEvent?.id,seconds));
  if(!paused&&t-lastAmbienceSent>=.1){
    lastAmbienceSent=t;
    emit({type:'ambience',time:t,dark});
    if(!dark&&t-bird>9&&!originalEvent&&seconds<17){bird=t;cue(1200);}
  }
  const progress=seconds/duration;
  // Progress follows episode time, including paused storyboard seeks and transitions.
  if(Math.abs(progress-lastProgressSent)>=1/300||Math.floor(progress*6)!==Math.floor(lastProgressSent*6)){
    lastProgressSent=progress;
    emit({type:'progress',ratio:progress});
  }
  animateShot(dt);
  updateCamera();
  renderer.render(scene,camera);
  if(pendingInspections.length){
    const projected=STAGE_FRAME_POINTS.map(point=>new T.Vector3(...point).project(camera));
    const state={
      camera:{aspect:camera.aspect,position:camera.position.toArray(),target:target.toArray(),radius,displayedRadius,automaticFraming,reducedMotion,
        maxX:Math.max(...projected.map(point=>Math.abs(point.x))),maxY:Math.max(...projected.map(point=>Math.abs(point.y)))},
      originalId:originalEvent?.id??null,seconds,progress,
      bottlePosition:bottle.position.toArray(),waterAtBottle:seaSurface(bottle.position.x,bottle.position.z,t),
      footprintCount:footprintHead,
      fixtures:{stick:stick.visible,pebbles:pebbleMeshes.filter(mesh=>mesh.visible).length,sign:supplementalProps.sign.visible,
        bottle:bottle.visible,cork:supplementalProps.cork.visible,crab:crab.visible,glove:glove.visible,
        raftLogs:raft.visible?raft.children.filter(mesh=>mesh.visible).length:0,coconuts:storedCoconuts.filter(mesh=>mesh.visible).length},
    };
    for(const id of pendingInspections.splice(0))emit({type:'inspection',id,state});
  }
  if(!firstFrameSent){firstFrameSent=true;emit({type:'frame-ready'});}
}
const scheduler=createFrameScheduler({request:raf,cancel,render:frame,onResume:()=>{clock.getDelta();lastRenderTime=0}});
scheduler.start();return {handle,dispose(){scheduler.dispose();renderer.dispose()}};
}
