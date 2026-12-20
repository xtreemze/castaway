import test from 'node:test';
import assert from 'node:assert/strict';
import {stageFitDistance,sampleStageProjection,STAGE_FRAME_POINTS,orbitZoomLimits,resizeOrbitDistance,WIDE_ORBIT_DISTANCE} from './camera-framing.mjs';

const direction=[12,8,17], fov=40;
test('landmarks cover all story-bearing set pieces at every aspect',()=>{
  assert.ok(STAGE_FRAME_POINTS.length>85,'shore and canopy sampled');
  for(const aspect of [390/844,360/800,844/390,1280/720,1920/1080,1024/768]){
    const dist=stageFitDistance(aspect,fov,direction,{minDistance:Math.hypot(...direction)});
    assert.ok(Number.isFinite(dist)&&dist>0);
    const projected=sampleStageProjection(aspect,fov,direction,dist);
    for(const [i,p] of projected.entries()){
      assert.ok(Math.abs(p[0])<.91,'landmark '+i+' horizontally clipped at '+aspect);
      assert.ok(Math.abs(p[1])<.74,'landmark '+i+' vertically clipped at '+aspect);
    }
  }
});
test('narrow portrait requires a longer orbit than desktop',()=>{
  const landscape=stageFitDistance(1280/720,40,direction,{minDistance:22.2});
  const portrait=stageFitDistance(390/844,40,direction,{minDistance:22.2});
  assert.ok(portrait>landscape*1.3,portrait+' is not sufficiently wider than '+landscape);
});
test('rotation-compatible framing and deterministic resize recalculation',()=>{
  for(const direction of [[12,8,17],[-12,9,16],[10,7,-15],[-12,11,-14]]){
    const d=stageFitDistance(.46,40,direction,{minDistance:22.2});
    assert.equal(d,stageFitDistance(.46,40,direction,{minDistance:22.2}));
    assert.ok(sampleStageProjection(.46,40,direction,d).every(x=>Math.abs(x[0])<.91&&Math.abs(x[1])<.74));
  }
});
test('invalid aspect, camera directions and margins are rejected',()=>{
  assert.throws(()=>stageFitDistance(0,40,direction),RangeError);
  assert.throws(()=>stageFitDistance(1,0,direction),RangeError);
  assert.throws(()=>stageFitDistance(1,40,[0,0,0]),RangeError);
  assert.throws(()=>stageFitDistance(1,40,[0,1,0]),RangeError);
  assert.throws(()=>stageFitDistance(1,40,direction,{marginX:2}),RangeError);
});
test('a manually reset wide orbit stays fully framed through rotation and round-trip resize',()=>{
  const landscape=1280/720,portrait=390/844;
  const initial=stageFitDistance(landscape,fov,direction,{minDistance:WIDE_ORBIT_DISTANCE});
  const next=resizeOrbitDistance(initial,landscape,portrait,fov,direction);
  assert.ok(next>initial*1.3);
  assert.ok(sampleStageProjection(portrait,fov,direction,next).every(([x,y])=>Math.abs(x)<.91&&Math.abs(y)<.74));
  assert.ok(Math.abs(resizeOrbitDistance(next,portrait,landscape,fov,direction)-initial)<1e-8);
});
test('manual zoom retains its relative framing around an off-center focus',()=>{
  const focus=[.85,1.1,.45],angle=[-10,7,12],landscape=844/390,portrait=390/844;
  const fit=a=>stageFitDistance(a,fov,angle,{focus,minDistance:WIDE_ORBIT_DISTANCE});
  const zoom=fit(landscape)*.8;
  const resized=resizeOrbitDistance(zoom,landscape,portrait,fov,angle,focus);
  assert.ok(Math.abs(resized/fit(portrait)-.8)<1e-8);
  assert.ok(Math.abs(resizeOrbitDistance(resized,portrait,landscape,fov,angle,focus)-zoom)<1e-8);
});
test('portrait zoom-out ceiling respects the fitted stage distance',()=>{
  const portrait=390/844;
  const distance=stageFitDistance(portrait,fov,direction,{minDistance:WIDE_ORBIT_DISTANCE});
  const limits=orbitZoomLimits(portrait,fov,direction);
  assert.ok(distance>37,'regression fixture exceeds the old hard zoom ceiling');
  assert.ok(limits.max>distance*1.25,'zoom-out cannot force the fitted camera closer');
  assert.equal(orbitZoomLimits(16/9,fov,direction).max,37);
});

// Preserve worker-runtime authored-shot and temporal damping contracts.

import {cameraShot,WIDE_SHOT,CRAB_LANDSCAPE_SHOT,CRAB_PORTRAIT_SHOT,framingEase} from './src/camera-framing.js';
test('worker crab framing responds to landscape and portrait aspect',()=>{
 assert.equal(cameraShot('crab-handshake',16/9),CRAB_LANDSCAPE_SHOT);
 assert.equal(cameraShot('crab-handshake',390/844),CRAB_PORTRAIT_SHOT);
 assert.equal(cameraShot('idle',390/844),WIDE_SHOT);
});
test('worker authored shots contain finite noncoincident camera and target',()=>{
 for(const shot of [WIDE_SHOT,CRAB_LANDSCAPE_SHOT,CRAB_PORTRAIT_SHOT]){
  assert.equal(shot.position.length,3);assert.equal(shot.focus.length,3);
  assert.ok([...shot.position,...shot.focus].every(Number.isFinite));
  assert.ok(Math.hypot(...shot.position.map((v,i)=>v-shot.focus[i]))>4);
 }
});
test('worker damping is monotonic and bounded',()=>{
 assert.equal(framingEase(0),0);
 assert.ok(framingEase(.01)>0);
 assert.ok(framingEase(.05)>framingEase(.01));
 assert.ok(framingEase(1)<1);
});
