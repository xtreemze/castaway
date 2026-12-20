import {test} from 'node:test';
import assert from 'node:assert/strict';
import {caption,fishCue,gullCue} from './src/island-business.js';
import {stories} from './src/episodes.js';
import {EVENTS} from './story-catalog.mjs';
import {sampleActorPerformance} from './actor-performance.mjs';
import {positionAt} from './scene-choreography.mjs';
import {sampleFootContacts} from './foot-contact.mjs';

test('each journal line follows the setup, holds and clears before the cut',()=>{
  const lines=new Set();
  for(const [index,id] of [...stories.map((_,i)=>[i,null]),...EVENTS.map(e=>[-1,e.id])]){
    const cues=Array.from({length:301},(_,i)=>caption(index,id,i/10));
    assert.ok(cues.slice(0,120).every(line=>!line));
    assert.equal(cues.at(-1),'');
    const shown=cues.filter(Boolean);
    assert.ok(shown.length>=17);
    assert.equal(new Set(shown).size,1);
    lines.add(shown[0]);
  }
  assert.equal(lines.size,17);
});

test('the gull is perched for each reaction and departs before the cut',()=>{
  const visits=[[0,14,'head'],[3,22,'finish'],[4,20,'deck'],[5,17,'log'],
    [6,21,'raft'],[8,19,'foot'],[9,20,'raft'],[11,15,'beside']];
  for(const [index,time,target] of visits){
    const pose=gullCue(index,time);
    assert.equal(pose.target,target);
    assert.equal(pose.dy,0);
    assert.equal(pose.flap,0);
    assert.equal(gullCue(index,0),null);
    assert.equal(gullCue(index,30),null);
    for(let i=0;i<1800;i++){
      const frame=gullCue(index,i/60);
      if(!frame)continue;
      for(const field of ['flap','wave','nod','away'])assert.ok(frame[field]>=0&&frame[field]<=1);
      const next=gullCue(index,(i+1)/60);
      if(next)assert.ok(Math.hypot(next.dx-frame.dx,next.dy-frame.dy)<.18);
    }
    assert.deepEqual(gullCue(index,time),pose);
  }
  assert.equal(gullCue(4,20).wave,1);
});
test('the fin precedes the little fish and both leaps fall back under water',()=>{
  assert.equal(fishCue(1,16),null);
  assert.ok(fishCue(10,16).lift<0);
  for(const [index,launch] of [[1,19.6],[10,19.1]]){
    assert.ok(fishCue(index,launch).lift<0);
    assert.ok(fishCue(index,launch+.775).lift>1);
    assert.ok(fishCue(index,launch+1.54).lift<0);
    assert.equal(fishCue(index,launch+1.6),null);
  }
});
test('shade chase completes its circle on planted feet before he sits',()=>{
  const id='portable-shade';
  assert.deepEqual(positionAt(id,20),[0,.2]);
  assert.ok(positionAt(id,22.75)[0]>.7);
  assert.deepEqual(positionAt(id,25.5),[0,.2]);
  for(let t=21;t<24.5;t+=.04){
    const feet=sampleFootContacts(id,t);
    assert.ok(feet.left.planted||feet.right.planted);
  }
  for(const reducedMotion of [true,false]){
    const pose=time=>sampleActorPerformance({time,originalId:id,reducedMotion});
    assert.ok(pose(27).height<-.4);
    assert.ok(Math.abs(pose(30).height)<.001);
  }
});
