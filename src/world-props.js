import {heightAt} from '../world-terrain.mjs';
import {sampleOriginalPropStage} from '../original-prop-stage.mjs';

const boundedCount=(value,max)=>Number.isFinite(value)?Math.min(max,Math.max(0,Math.trunc(value))):0;

// World presentation is a pure projection of committed narrative consequences.
export function persistentProps(world) {
 const flags=new Set(Array.isArray(world?.original?.flags)?world.original.flags:[]);
 return {
  sundial:flags.has('sundial_built'),
  pierSign:flags.has('pier_inspected'),
  bottle:flags.has('bottle_sent'),
  crab:flags.has('crab_met'),
  crabGlove:flags.has('crab_met'),
  raftLogs:boundedCount(world?.narrative?.raftProgress,4),
  coconuts:boundedCount(world?.narrative?.coconuts,8),
 };
}

// Scene-space ground offsets match the authored mesh dimensions.
const ground=(x,z,offset)=>[x,heightAt(x,z)+offset,z];
const pose=(visible,position,rotation=[0,0,0])=>({visible,position,rotation});

/**
 * Project committed fixtures to world-space poses. Do not construct meshes,
 * mutate the save, or depend on the castaway's current position or frame time.
 * An active event exclusively owns its prop meshes, even when they are hidden
 * in anticipation. This prevents a second copy from appearing on replay.
 * Both crab events own the same crab; in Return to Sender the previously earned
 * glove stays on that active crab, rather than a second persistent crab.
 */
export function persistentOriginalStage(world,activeOriginalId=null) {
 const p=persistentProps(world);
 const sundial=p.sundial&&activeOriginalId!=='sundial';
 const sign=p.pierSign&&activeOriginalId!=='pier-to-nowhere';
 const bottle=p.bottle&&activeOriginalId!=='return-to-sender';
 const crabOwned=activeOriginalId==='crab-handshake'||activeOriginalId==='return-to-sender';
 const crab=p.crab&&!crabOwned;
 const sundialEnd=sampleOriginalPropStage('sundial',30);
 const [px,,pz]=sundialEnd.pebbles.position;
 const signEnd=sampleOriginalPropStage('pier-to-nowhere',30).sign;
 const messageEnd=sampleOriginalPropStage('return-to-sender',30);
 return {
  stick:pose(sundial,sundialEnd.stick.position,sundialEnd.stick.rotation),
  pebbles:Array.from({length:8},(_,i)=>{
   const angle=i*Math.PI/4;
   return pose(sundial,ground(px+Math.cos(angle)*.55,pz+Math.sin(angle)*.55,.055));
  }),
  sign:pose(sign,signEnd.position,signEnd.rotation),
  bottle:pose(bottle,messageEnd.bottle.position,messageEnd.bottle.rotation),
  cork:pose(bottle,messageEnd.cork.position,messageEnd.cork.rotation),
  crab:pose(crab,ground(2.6,-.35,.05)),
  // The renderer attaches the existing glove to the existing right claw socket.
  crabGlove:p.crabGlove&&crab,
  activeCrabGlove:p.crabGlove&&activeOriginalId==='return-to-sender',
 };
}
