// Authored 30-second acting for Castaway's five original physical-comedy gags.
// [seconds, lean, headRoll, lookUp, rightArm, bodyTurn] in radians.
// Repeated keys deliberately create readable anticipations and reaction holds.
// Sampling is pure: no elapsed-frame blending and no pose accumulation.
const CHANNELS=['lean','headRoll','lookUp','arm','bodyTurn'];
const KEYFRAMES=Object.freeze({
  'portable-shade':[
    [0,0,0,0,0,0], [4,0,0,.1,0,0], [6,.1,0,.1,-.35,0],
    [9,.18,-.08,-.12,-1.25,0], [12,.12,0,-.25,-1.65,0],
    [15,-.12,0,.1,-.4,0], [19,-.12,0,.1,-.4,0],
    [21,.22,.52,-.23,-.2,.65], [23,.28,.45,-.3,-.1,.98],
    [25,.26,-.2,.2,.1,.35], [27,.13,-.25,.25,0,0],
    [30,0,0,0,0,0],
  ],
  'crab-handshake':[
    [0,0,0,0,0,0], [4,.08,.08,.14,0,0],
    [7,.32,0,-.2,-.25,0], [10,.35,-.1,-.2,-.8,0],
    [13,.12,0,.12,-1.55,0], [18,.12,0,.12,-1.7,0],
    [20,0,-.12,.15,-1.55,0], [22,-.08,-.45,.3,-1.3,0],
    [24,-.08,-.45,.3,-1.3,0], [27,.33,.15,-.25,-.2,0],
    [30,0,0,0,0,0],
  ],
  'sundial':[
    [0,0,0,0,0,0], [4,.14,0,-.22,-.1,0],
    [7,.47,.03,-.35,-.75,0], [11,.52,.06,-.3,-1.15,0],
    [13,.15,-.1,.1,-.25,0], [17,-.12,-.1,.2,0,0],
    [19,-.12,-.1,.2,0,0], [21,.05,.4,-.23,.14,0],
    [23,.28,.42,-.3,.04,0], [26,.3,-.22,.05,-.2,0],
    [30,0,0,0,0,0],
  ],
  'return-to-sender':[
    [0,0,0,0,0,0], [4,.2,.05,-.2,-.5,0],
    [7,.34,.06,-.3,-1.2,0], [11,.36,-.03,-.35,-1.45,0],
    [14,.26,0,-.16,-1.4,0], [17,-.25,0,.12,.8,0],
    [19,-.15,0,.3,.2,0], [21,-.15,0,.3,.2,0],
    [23,.28,.45,-.25,-.3,0], [26,.3,-.26,.15,-.7,0],
    [28,.1,-.15,.12,0,0], [30,0,0,0,0,0],
  ],
  'pier-to-nowhere':[
    [0,0,0,0,0,0], [4,.2,0,-.2,-.5,0],
    [7,.43,.08,-.3,-1.3,0], [11,.26,0,-.25,-.6,0],
    [14,-.16,0,.1,0,0], [18,-.16,0,.1,0,0],
    [21,.12,-.35,-.18,.2,0], [23,.22,-.38,-.2,-.1,0],
    [25,.45,.2,-.24,-1.05,0], [27,.14,.3,.25,-.3,0],
    [30,0,0,0,0,0],
  ],
});
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
export function comedyPose(id,time){
  const frames=KEYFRAMES[id];
  if(!frames)return Object.fromEntries(CHANNELS.map(key=>[key,0]));
  const t=Number.isFinite(time)?Math.max(0,Math.min(30,time)):0;
  let previous=frames[0],next=frames.at(-1);
  for(let i=1;i<frames.length;i++){
    if(t<=frames[i][0]){next=frames[i];break}
    previous=frames[i];
  }
  const span=next[0]-previous[0];
  const blend=span>0?ease((t-previous[0])/span):0;
  return Object.fromEntries(CHANNELS.map((key,i)=>[
    key,previous[i+1]+(next[i+1]-previous[i+1])*blend,
  ]));
}
export function comedySound(id,beat){
  if(beat!==2&&beat!==3&&beat!==4)return null;
  const base={
    'portable-shade':280,'crab-handshake':410,'sundial':330,
    'return-to-sender':480,'pier-to-nowhere':220,
  }[id];
  return base?base*(beat===3?.65:beat===4?.45:1):null;
}
