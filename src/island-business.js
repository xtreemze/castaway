// Each cue is attached to story time so scrubbing cannot strand an extra on stage.
const ease=n=>{const u=Math.max(0,Math.min(1,n));return u*u*(3-2*u)};
export const beat=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const visits={
  // destination, approach, feet down, takeoff, exit
  0:['head',6,11,21,25],
  3:['finish',10,14,24,28],
  4:['deck',12,17,23,26],
  5:['log',13,16,18.3,19.5],
  6:['raft',14,18,23,26],
  8:['foot',13,16,21,23],
  9:['raft',7,11,23,27],
  11:['beside',4,9,26,30],
};
export function gullCue(index,t){
  const visit=visits[index];
  if(!visit)return null;
  const [target,a,b,c,d]=visit;
  if(t<=a||t>=d)return null;
  const leave=ease((t-c)/(d-c)),arrive=ease((t-a)/(b-a));
  const away=1-arrive+leave;
  return {target,away,dx:5*(arrive-1+leave),dy:away*3.1+.62*Math.sin(Math.PI*away),
    dz:away*.85,flap:beat(t,a,a+.3,b,b+.34)+beat(t,c-.35,c,d-.3,d),
    wave:index===4?beat(t,17.4,18,22,22.5):0,
    nod:beat(t,b+.5,b+.8,b+1.1,b+1.5)+beat(t,b+2,b+2.25,b+2.4,b+2.8)};
}
export function fishCue(index,t){
  const alarm=index===10;
  if(index!==1&&!alarm)return null;
  const start=alarm?19.1:19.6;
  if(alarm&&t>13&&t<start){
    const glide=ease((t-13)/(start-13));
    return {x:.45+1.7*glide,z:3.72-.4*glide,lift:-.46+.23*ease((t-13)/1.5),pitch:0};
  }
  const u=(t-start)/1.55;
  if(u<0||u>1)return null;
  return {x:(alarm?3.35:1.75)+2.4*(u-.5),z:alarm?3.32:3.85,
    lift:4*u*(1-u)*(alarm?1.32:1.58)-.23,pitch:Math.atan2(1.7*(1-2*u),1)*beat(u,0,.14,.86,1)};
}

// Leave room for the audience to see the mistake before the journal records it.
const entries=[
  [12.4,'Population revised to two.'],
  [21.8,'The fish enjoyed the outing.'],
  [21.6,'Lunch has made a break for it.'],
  [22.8,'Second place. A personal best.'],
  [19.9,'A reply from the harbourmaster.'],
  [17.5,'The perch passes inspection.'],
  [19.7,'First class is fully booked.'],
  [21.4,'A very local shower.'],
  [17.6,'One vacancy on the lower bunk.'],
  [21,'One successful evacuation.'],
  [21.5,'The sea monster was equally startled.'],
  [13,'Neither is in a hurry.'],
];
const journal={
  'portable-shade':[26.5,'The tree had thought of it first.'],
  'crab-handshake':[23.2,'Relations remain cordial.'],
  sundial:[25.2,'Both clocks agree on a nap.'],
  'return-to-sender':[28,'Excellent service.'],
  'pier-to-nowhere':[26.2,'The harbour will try again tomorrow.']
};
export function caption(index,id,t){
  const [when,line]=id?journal[id]:entries[index];
  return t>=when&&t<Math.min(29.8,when+5)?line:'';
}
