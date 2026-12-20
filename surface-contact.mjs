import {heightAt,ISLAND,shoreRadiusAt} from './world-terrain.mjs';

// The sea plane spans 180 units and uses 40 cells per axis. The shader moves
// vertices, so sample the same piecewise-linear surface between grid points.
export const SEA_SIZE=180, SEA_CELLS=40;
const cell=SEA_SIZE/SEA_CELLS;
function wave(value,fn){
  const grid=Math.floor(value/cell)*cell;
  return fn(grid)+(fn(grid+cell)-fn(grid))*(value-grid)/cell;
}
export function seaSurface(x,z,time,tide=ISLAND.baseWaterY){
  return tide+wave(x,v=>.08*Math.sin(v*.4+time*.7))+wave(z,v=>.09*Math.cos(v*.35-time*.6));
}
const shore=shoreRadiusAt(ISLAND.baseWaterY)*ISLAND.radiusZ;
const ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
export function fishingFloat(t,clock){
  const x=1.7+.6*Math.sin((t-20)*2)*ease((t-20)*3)*ease((25-t)*3);
  const z=shore+.42;
  return [x,seaSurface(x,z,clock)+.025,z];
}
export function launch(t,clock){
  const progress=ease((t-14)/5)*(1-ease((t-24)/6));
  const x=1.6+.5*progress,z=1.1+(shore+1.45-1.1)*progress;
  // Follow the highest supporting point across all four log ends and middles.
  let y=seaSurface(x,z,clock)+.07;
  for(const dx of [-.5,-.17,.16,.49])for(const dz of [-.85,0,.85])
    y=Math.max(y,heightAt(x+dx,z+dz)+.16);
  return [x,y,z];
}
export function bottleRoute(t,held,home,clock){
  const throwPhase=ease((t-15)/4),drift=ease((t-19)/4),back=ease((t-23)/5);
  const mix=(a,b,f)=>a+(b-a)*f;
  const x=mix(mix(held[0],1.42+.64*drift,throwPhase),home[0],back);
  const z=mix(mix(held[2],shore+.32+.28*drift,throwPhase),home[2],back);
  const surface=seaSurface(x,z,clock);
  const land=heightAt(x,z)+.185;
  const y=mix(held[1],surface+.07,throwPhase)+.55*Math.sin(Math.PI*throwPhase);
  const lift=.12*Math.sin(Math.PI*back);
  return [x,Math.max(land,mix(y,home[1],back))+lift,z];
}

// Deduplicate by actual support transitions. A pause or a long stance must
// never produce another print. The renderer samples the sole after IK.
export function newFootfalls(contacts,previous){
  const landed=[];
  for(const [i,foot] of [contacts.left,contacts.right].entries()){
    const down=Boolean(foot?.planted&&contacts.weight>=.95);
    if(down&&!previous[i])landed.push(i);
    previous[i]=down;
  }
  return landed;
}
