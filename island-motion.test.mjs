import test from 'node:test';
import assert from 'node:assert/strict';
import {stories,legacyIndex} from './src/episodes.js';
import {EVENTS} from './story-catalog.mjs';
import {actionShot,WIDE_SHOT} from './src/camera-framing.js';
import {positionAt} from './scene-choreography.mjs';
import {supportHeight,DECK_Y} from './world-terrain.mjs';
import {sampleFootContacts} from './foot-contact.mjs';
import {sampleActorPerformance} from './actor-performance.mjs';
import {SUNDIAL_CENTER} from './original-prop-stage.mjs';

test('each preview has a unique address and valid camera throughout playback',()=>{
  const keys=stories.map((_,i)=>'episode-'+i);
  keys.forEach((id,i)=>assert.equal(legacyIndex(id),i));
  assert.equal(legacyIndex('episode-12'),-1);
  assert.equal(new Set([...keys,...EVENTS.map(e=>e.id)]).size,17);
  for(const id of [...stories.map(s=>s[2]),...EVENTS.map(e=>e.id)]){
    for(const aspect of [320/568,390/844,844/390,16/9]){
      let previous;
      for(let frame=0;frame<=900;frame++){
        const shot=actionShot(id,frame/30,aspect,WIDE_SHOT);
        assert.ok([...shot.position,...shot.focus].every(Number.isFinite));
        if(previous)assert.ok(Math.hypot(...shot.position.map((v,i)=>v-previous[i]))<.23,id);
        previous=shot.position;
      }
    }
  }
});
test('the pier march traverses the gangway and plants on the deck in both directions',()=>{
  const id='pier-to-nowhere';
  let last=0,arrivals=0,returns=0;
  for(let i=0;i<=1800;i++){
    const t=i/60;
    const [x,z]=positionAt(id,t);
    const y=supportHeight(id,x,z);
    if(i>0)assert.ok(Math.abs(y-last)<.025,'jump at '+t);
    last=y;
    const goals=sampleFootContacts(id,t);
    for(const foot of [goals.left,goals.right]){
      if(!foot?.planted||foot.position[0]<2.85)continue;
      assert.ok(Math.abs(foot.position[1]-DECK_Y-.09)<1e-6);
      if(t<13)arrivals++;else returns++;
    }
  }
  assert.ok(arrivals&&returns);
  assert.ok(positionAt(id,19)[0]>4.9);
  assert.deepEqual(positionAt(id,30),[0,.2]);
});
test('the sundial ring clears the neutral stance and dance poses do not drift',()=>{
  assert.ok(Math.hypot(SUNDIAL_CENTER[0],SUNDIAL_CENTER[1]-.2)>.9);
  for(const t of [0,7,12,20,25,30]){
    const pose=sampleActorPerformance({kind:'dance',time:t});
    assert.deepEqual(pose.station,[0,.2]);
    assert.deepEqual(pose,sampleActorPerformance({kind:'dance',time:t}));
  }
});
