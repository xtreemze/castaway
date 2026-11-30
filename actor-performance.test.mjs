import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleActorPerformance,LEGACY_KINDS} from './actor-performance.mjs';
import {EVENTS} from './story-catalog.mjs';

function numericPose(p){
  return [p.station,p.root,p.torso,p.head,p.scale,...p.arms,...p.legs,...p.elbows].flat();
}
test('all original and legacy scenes produce finite bounded poses over each beat',()=>{
  const ids=[...LEGACY_KINDS.map(kind=>({kind})),...EVENTS.map(e=>({originalId:e.id}))];
  for(const id of ids)for(const t of [0,1,5,8,12,19,20,22,25,27,29.99,30]){
    const p=sampleActorPerformance({...id,time:t,worldTime:t});
    assert.ok(numericPose(p).every(Number.isFinite),JSON.stringify({id,t}));
    assert.ok(p.arms.every(a=>a.every(v=>Math.abs(v)<3)));
    assert.ok(p.legs.every(a=>a.every(v=>Math.abs(v)<1.3)));
    assert.ok(p.grip.closure>=0 && p.grip.closure<=1);
  }
});
test('absolute-time replay and arbitrary seeking are idempotent',()=>{
  const args={originalId:'crab-handshake',time:18.5,worldTime:18.5};
  const reference=sampleActorPerformance(args);
  for(const t of [27,0,10,30,18.5,5,18.5])sampleActorPerformance({originalId:'crab-handshake',time:t,worldTime:t});
  assert.deepEqual(sampleActorPerformance(args),reference);
});
test('idle is grounded, with no phantom locomotion',()=>{
  const p=sampleActorPerformance({kind:'idle',time:14});
  assert.equal(p.motion.weight,0);
  assert.deepEqual(p.legs,[[0,0,0],[0,0,0]]);
});
test('all actors travel between the same neutral start/end station',()=>{
  for(const kind of LEGACY_KINDS){
    assert.deepEqual(sampleActorPerformance({kind,time:0}).station,[0,.2]);
    assert.deepEqual(sampleActorPerformance({kind,time:30}).station,[0,.2]);
  }
  for(const originalId of EVENTS.map(e=>e.id)){
    assert.deepEqual(sampleActorPerformance({originalId,time:0}).station,[0,.2]);
    assert.deepEqual(sampleActorPerformance({originalId,time:30}).station,[0,.2]);
  }
});
test('reduced motion dampens gestures without changing positions or contact',()=>{
  const a=sampleActorPerformance({kind:'wave',time:15});
  const b=sampleActorPerformance({kind:'wave',time:15,reducedMotion:true});
  assert.deepEqual(a.station,b.station);
  assert.ok(Math.abs(b.arms[1][2])<Math.abs(a.arms[1][2])*.5);
  const held=sampleActorPerformance({kind:'coconut',time:15,reducedMotion:true});
  assert.equal(held.grip.closure,1);
});
test('run and pier beats no longer jump during timeline boundaries',()=>{
  for(const id of [{kind:'run',edge:9},{kind:'run',edge:22},{originalId:'pier-to-nowhere',edge:25}]){
    const a=sampleActorPerformance({...id,time:id.edge-.001}).station;
    const b=sampleActorPerformance({...id,time:id.edge+.001}).station;
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01);
  }
});

test('impacts preserve positive approximate body volume and settle',()=>{
  const hit=sampleActorPerformance({kind:'coconut',time:20.1});
  assert.ok(hit.scale[1]<1&&hit.scale[0]>1);
  assert.ok(Math.abs(hit.scale[0]*hit.scale[1]*hit.scale[2]-1)<.00001);
  assert.deepEqual(sampleActorPerformance({kind:'coconut',time:30}).scale,[1,1,1]);
});
test('authored elbow hinges articulate free acting and stay within limits',()=>{
  const pose=sampleActorPerformance({kind:'fish',time:14});
  assert.ok(Math.abs(pose.elbows[1][0])>.15);
  assert.ok(pose.elbows.every(angles=>angles.every(v=>Number.isFinite(v)&&Math.abs(v)<1)));
});
