import {describe,it,expect} from 'vite-plus/test';
import {persistentOriginalStage,persistentProps} from './world-props.js';
import {heightAt} from '../world-terrain.mjs';
import {sampleOriginalPropStage} from '../original-prop-stage.mjs';
describe('persistent scenery',()=>{
 it('starts without acquired story props',()=> {
  const p=persistentProps({original:{flags:[]},narrative:{raftProgress:0,coconuts:0}});
  expect(p.sundial).toBe(false);expect(p.pierSign).toBe(false);expect(p.crabGlove).toBe(false);
 });
 it('reconstructs consequences entirely from saved flags and inventory',()=>{
  const snapshot={original:{flags:['crab_met','sundial_built','pier_inspected','bottle_sent']},narrative:{raftProgress:3,coconuts:5}};
  expect(persistentProps(JSON.parse(JSON.stringify(snapshot)))).toEqual(persistentProps(snapshot));
  const p=persistentProps(snapshot);
  expect(p).toMatchObject({crab:true,crabGlove:true,sundial:true,pierSign:true,bottle:true,raftLogs:3,coconuts:5});
 });
 it('constrains visual inventory to available models',()=>{
  const p=persistentProps({original:{flags:[]},narrative:{raftProgress:200,coconuts:200}});
  expect(p.raftLogs).toBe(4);expect(p.coconuts).toBe(8);
 });
});

// The actual fixture poses use the same authored mesh dimensions and stage
// endpoints and remain stable across a JSON snapshot round trip or event replay.
const committed={original:{flags:['crab_met','sundial_built','pier_inspected','bottle_sent']},narrative:{raftProgress:3,coconuts:5}};

describe('committed original fixture poses',()=>{
 it('never draws unearned fixtures and remains read-only and deterministic',()=>{
  const empty=persistentOriginalStage({original:{flags:[]}});
  expect([empty.stick,empty.sign,empty.bottle,empty.cork,empty.crab,...empty.pebbles].every(prop=>!prop.visible)).toBe(true);
  expect(empty.crabGlove).toBe(false);
  const json=JSON.stringify(committed);
  const projection=persistentOriginalStage(committed);
  expect(persistentOriginalStage(JSON.parse(json))).toEqual(projection);
  expect(JSON.stringify(committed)).toBe(json);
  expect([projection.stick,projection.sign,projection.bottle,projection.cork,projection.crab,...projection.pebbles].every(prop=>prop.visible)).toBe(true);
  expect(projection.crabGlove).toBe(true);
 });
 it('grounds props on terrain and on the quay deck, seals the returned bottle and places eight unique pebbles',()=>{
  const p=persistentOriginalStage(committed);
  for(const [prop,offset] of [[p.stick,.4],[p.bottle,.185],[p.crab,.05],...p.pebbles.map(pebble=>[pebble,.055])]){
   const [x,y,z]=prop.position;
   expect(y).toBeCloseTo(heightAt(x,z)+offset);
  }
  expect(new Set(p.pebbles.map(pebble=>pebble.position.join(','))).size).toBe(8);
  expect(p.sign.position[1]).toBeCloseTo(.255);
  expect(p.cork.position[1]-p.bottle.position[1]).toBeCloseTo(.215);
 });
 it('uses the exact completed active-stage poses, avoiding any transition pop',()=>{
  const p=persistentOriginalStage(committed);
  for(const [event,prop] of [['sundial','stick'],['pier-to-nowhere','sign'],['return-to-sender','bottle'],['return-to-sender','cork']]){
   const active=sampleOriginalPropStage(event,30)[prop];
   expect(p[prop].position).toEqual(active.position);
   expect(p[prop].rotation).toEqual(active.rotation);
  }
 });
 it('suppresses only fixtures owned by the active event, then restores them',()=>{
  const active=persistentOriginalStage(committed,'sundial');
  expect(active.stick.visible).toBe(false);
  expect(active.pebbles.every(prop=>!prop.visible)).toBe(true);
  expect(active.sign.visible&&active.bottle.visible&&active.crab.visible).toBe(true);
  expect(persistentOriginalStage(committed,'pier-to-nowhere').sign.visible).toBe(false);
  const handshake=persistentOriginalStage(committed,'crab-handshake');
  expect(handshake.crab.visible||handshake.crabGlove||handshake.activeCrabGlove).toBe(false);
  const returning=persistentOriginalStage(committed,'return-to-sender');
  expect(returning.bottle.visible||returning.cork.visible||returning.crab.visible||returning.crabGlove).toBe(false);
  expect(returning.activeCrabGlove).toBe(true);
  expect(persistentOriginalStage(committed).bottle.visible).toBe(true);
 });
 it('bounds invalid or fractional inventory without creating phantom geometry',()=>{
  const malformed=persistentProps({original:{flags:1},narrative:{raftProgress:NaN,coconuts:Infinity}});
  expect(malformed.raftLogs).toBe(0);expect(malformed.coconuts).toBe(0);
  const fractional=persistentProps({narrative:{raftProgress:2.9,coconuts:4.7}});
  expect(fractional.raftLogs).toBe(2);expect(fractional.coconuts).toBe(4);
 });
});
