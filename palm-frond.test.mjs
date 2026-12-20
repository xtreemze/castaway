import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {palmFrondGeometry} from './palm-frond.mjs';

test('frond has a continuous tapering spine and fourteen connected leaflets',()=>{
 const geometry=palmFrondGeometry(T),{position,normal}=geometry.attributes;
 assert.equal(position.count,39+14*5);
 assert.equal(normal.count,position.count);
 assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
 // The first point of each leaflet sits on the same curved spine centerline.
 for(let i=0;i<14;i++){
  const t=.08+Math.floor(i/2)*.115,index=39+i*5;
  assert.ok(Math.abs(position.getX(index)-3.35*t)<1e-6);
  assert.ok(Math.abs(position.getY(index)-(.82*Math.sin(Math.PI*t)-1.18*t*t+.005))<1e-6);
  assert.equal(position.getZ(index),0);
 }
 geometry.computeBoundingBox();
 assert.ok(geometry.boundingBox.max.x<=3.35+1e-6);
 assert.ok(geometry.boundingBox.min.z<-.6&&geometry.boundingBox.max.z>.6);
 assert.ok(geometry.index.array.every(i=>i<position.count));
});
