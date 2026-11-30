import test from 'node:test';
import assert from 'node:assert/strict';
import {crabBlocking,crabReachGoal} from './crab-choreography.mjs';
test('blocking is deterministic and finite over the full vignette',()=>{
 for(let t=0;t<=30;t+=.25){const a=crabBlocking(t);assert.deepEqual(a,crabBlocking(t));assert.ok(Object.values(a).every(Number.isFinite))}
});
test('glove transfer is smooth and crab escapes after contact',()=>{
 const before=crabBlocking(18.6),after=crabBlocking(19.8);
 assert.equal(before.contact,0);assert.equal(after.contact,1);
 assert.ok(crabBlocking(25).crabX>crabBlocking(19).crabX);
 for(let t=18;t<21;t+=.02){const a=crabBlocking(t),b=crabBlocking(t+.02);assert.ok(Math.hypot(a.gloveX-b.gloveX,a.gloveY-b.gloveY,a.gloveZ-b.gloveZ)<.12)}
});
test('crab enters and exits without abrupt scale jumps',()=>{
 assert.equal(crabBlocking(0).crabScale,0);
 assert.equal(crabBlocking(30).crabScale,0);
 assert.ok(crabBlocking(12).crabScale>.99);
});

test('crab greeting has a deterministic and visibly lowered wrist contact',()=>{
 assert.equal(crabReachGoal(0),null);
 assert.equal(crabReachGoal(24),null);
 const goal=crabReachGoal(15,[0,.1,.2]);
 assert.ok(goal.weight>.99);
 assert.deepEqual(goal.position,[.46,1.06,.52]);
 assert.ok(goal.position[1]<1.2,'glove must stay below the character face');
 for(const time of [11,12,15,18,20,22,23,29]){
  const a=crabReachGoal(time,[.2,.1,.4]);
  assert.deepEqual(a,crabReachGoal(time,[.2,.1,.4]));
  if(a){
   assert.ok(a.weight>0&&a.weight<=1);
   assert.ok(a.position.every(Number.isFinite));
  }
 }
});
