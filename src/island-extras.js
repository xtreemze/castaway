import {beat,gullCue,fishCue} from './island-business.js';
import {seaSurface} from '../surface-contact.mjs';
import {heightAt} from '../world-terrain.mjs';

export function createExtras({T,scene,obj,ball,rod,m,white,head,ankles,raft,carriedLog}){
  const orange=m('#f59932'),charcoal=m('#25343e'),silver=m('#b5c8cb');
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  };
  const oval=(parent,material,x,y,z,w,h,d)=>{
    const mesh=ball(1,material,x,y,z,parent);mesh.scale.set(w,h,d);return mesh;
  };
  const gull=group(scene),neck=group(gull,0,.39,.17);
  oval(gull,white,0,.24,0,.21,.17,.34);
  oval(gull,silver,0,.28,-.25,.17,.075,.27);
  oval(neck,white,0,.06,0,.176,.18,.17);
  const bill=oval(neck,orange,0,.015,.205,.082,.048,.14);
  const wings=[];
  for(const s of [-1,1]){
    oval(neck,charcoal,.104*s,.09,.13,.032,.036,.032);
    rod([s*.09,.02,0],[s*.09,.15,0],.024,orange,gull);
    oval(gull,orange,s*.09,.022,.038,.06,.021,.088);
    const pivot=group(gull,s*.14,.31,.05);
    oval(pivot,silver,s*.21,0,-.045,.26,.066,.14);
    oval(pivot,charcoal,s*.48,0,-.12,.16,.047,.09);
    wings.push({pivot,s});
  }
  const fish=group(scene),tail=group(fish,-.23,0,0);
  oval(fish,orange,0,0,0,.32,.19,.139);
  oval(fish,white,.04,-.083,0,.23,.112,.128);
  for(const s of [-1,1]){
    oval(fish,white,.19,.045,.099*s,.073,.073,.045);
    oval(fish,charcoal,.21,.05,.135*s,.033,.039,.023);
    oval(tail,orange,-.12,s*.072,0,.14,.065,.038).rotation.z=-s*.55;
  }
  const fin=obj(new T.ConeGeometry(.15,.26,4),charcoal,-.04,.22,0,fish);
  fin.rotation.z=.45;
  const cloud=group(scene),grey=m('#9cb7cb'),mist=m('#dce5eb'),rain=new T.MeshBasicMaterial({color:'#a9edff'});
  for(const [x,y,r] of [[-.48,0,.3],[.44,0,.34],[-.12,.17,.4],[.18,.13,.29],[0,-.05,.43]]){
    oval(cloud,y>0?mist:grey,x,y,0,r,r*.79,r*.78);
  }
  const drops=Array.from({length:27},(_,i)=>oval(cloud,rain,.49*Math.sin(2.4*i),0,.32*Math.cos(1.6*i),.018,.10,.018));
  const ship=group(scene);
  const hull=m('#9f4633');
  oval(ship,hull,0,.05,0,1.4,.31,.48);
  obj(new T.BoxGeometry(1.36,.42,.71),white,-.11,.45,0,ship);
  obj(new T.BoxGeometry(.78,.32,.61),white,.1,.79,0,ship);
  obj(new T.CylinderGeometry(.13,.15,.61,8),charcoal,-.51,.91,0,ship);
  for(const z of [-.36,.36])for(const x of [-.51,-.14,.23])oval(ship,charcoal,x,.47,z,.087,.087,.03);
  const point=new T.Vector3();
  return function paint(index,t,clock,reduced){
    ship.visible=index===4;
    if(ship.visible){
      const x=-19+t*1.35;
      ship.position.set(x,seaSurface(x,-7.55,clock),-7.55);
      ship.rotation.z=.035*Math.sin(t*2);
    }
    const cue=gullCue(index,t);
    gull.visible=!!cue;
    if(cue){
      const {target,away,dx,dy,dz,flap,wave,nod}=cue;
      if(target==='head')head.localToWorld(point.set(0,.448,-.06));
      if(target==='foot')ankles[0].localToWorld(point.set(-.102,0,.26));
      if(target==='log')carriedLog.localToWorld(point.set(.113,-.46,0));
      if(target==='raft')raft.localToWorld(point.set(-.5,.16,.47));
      if(target==='deck')point.set(3.54,.255,1.08);
      if(target==='finish')point.set(.93,heightAt(.93,.22),.22);
      if(target==='beside')point.set(.93,heightAt(.93,.45),.45);
      gull.position.set(point.x+dx,point.y+dy,point.z+dz);
      gull.scale.setScalar((1-beat(away,.85,1,1.1,1.2))*(target==='log'?.77:1));
      gull.rotation.y=(target==='head'?.55:target==='foot'?.35:-.82)*(1-away)+away*1.5;
      neck.rotation.set(nod*.49,.22*Math.sin(t*1.6),-.24*nod);
      bill.rotation.x=-.16*nod;
      for(const {pivot,s} of wings){
        const open=Math.max(flap,s===1?wave:0);
        pivot.rotation.y=s*1.33*(1-open);
        pivot.rotation.z=s*(-.23*(1-open)+flap*(.22+(reduced?.14:.74)*Math.sin(t*12))
          +(s===1?wave*(1.14+(reduced?.07:.31)*Math.sin(t*6)):0));
      }
    }
    const jump=fishCue(index,t);
    fish.visible=!!jump;
    if(jump){
      fish.position.set(jump.x,seaSurface(jump.x,jump.z,clock)+jump.lift,jump.z);
      fish.rotation.z=jump.pitch;
      tail.rotation.y=.6*Math.sin(t*14);
    }
    const size=index===7?beat(t,12,16,23,25):0;
    cloud.visible=size>0;
    if(size){
      cloud.position.set(.13,2.95,.16);
      cloud.scale.setScalar(size);
      for(const [i,drop] of drops.entries()){
        const fall=(t*(reduced?1.05:2.1)+i*.618)%1;
        drop.position.y=-.23-fall*(i%3===0?2.45:.61);
        drop.scale.y=.128*Math.sin(Math.PI*fall)*beat(t,19,19.4,22,22.35);
        drop.visible=drop.scale.y>.002;
      }
    }
  };
}
