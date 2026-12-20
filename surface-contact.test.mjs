import test from 'node:test';
import assert from 'node:assert/strict';
import {seaSurface,launch,fishingFloat,newFootfalls} from './surface-contact.mjs';
import {heightAt} from './world-terrain.mjs';
import {sampleFootContacts} from './foot-contact.mjs';
import {sampleOriginalPropStage} from './original-prop-stage.mjs';
test('bobber and launched raft reach water across wave phases',()=>{
 for(let clock=0;clock<60;clock+=.25){
  for(const [x,y,z] of [fishingFloat(21,clock),launch(21,clock)]){
   const water=seaSurface(x,z,clock);
   assert.ok(heightAt(x,z)<water&&y>water&&y-water<.1);
  }
 }
 assert.deepEqual(launch(0,0),launch(30,30));
});
test('bottle clears sand, floats in the sea and keeps its cork seated',()=>{
 for(let i=0;i<=900;i++){
  const t=15+i/60,clock=t+17;
  const {bottle,cork}=sampleOriginalPropStage('return-to-sender',t,[0,.15,.2],clock);
  const [x,y,z]=bottle.position;
  assert.ok(y>=heightAt(x,z)+.185-1e-8);
  if(t>=19&&t<=23)assert.ok(Math.abs(y-seaSurface(x,z,clock)-.07)<1e-8);
  assert.ok(Math.abs(Math.hypot(...cork.position.map((v,j)=>v-bottle.position[j]))-.215)<1e-8);
 }
});
test('only new, weighted support contacts make prints across render rates',()=>{
 for(const kind of ['run','fish','depart','idle']){
  const counts=[30,60,120].map(hz=>{
   let count=0;const state=[false,false];
   for(let i=0;i<30*hz;i++){
    const c=sampleFootContacts(kind,i/hz);
    count+=newFootfalls(c,state).length;
    assert.deepEqual(newFootfalls(c,state),[]);
   }
   return count;
  });
  assert.equal(new Set(counts).size,1,kind+' '+counts);
  assert.ok(kind==='idle'?counts[0]===0:counts[0]>2);
 }
});
