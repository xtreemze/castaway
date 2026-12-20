// A single low-poly frond: every paired leaflet shares the curved rachis.
// Local +X is the outward direction; the crown rotates each frond radially.
export function palmFrondGeometry(T){
  const vertices=[],indices=[];
  const add=point=>{vertices.push(...point);return vertices.length/3-1};
  const center=t=>[3.35*t,.82*Math.sin(Math.PI*t)-1.18*t*t,0];
  const point=(t,z=0,dy=0)=>{const [x,y]=center(t);return [x,y+dy,z]};
  // Continuous, visibly tapered spine, with two facets on either side of its ridge.
  for(let i=0;i<=12;i++){
    const t=i/12,w=.055*(1-t)+.008;
    add(point(t,-w));add(point(t,0,.035*(1-t)));add(point(t,w));
    if(i>0){const a=(i-1)*3,b=i*3;indices.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2)}
  }
  // Seven attached pairs form the familiar feathered silhouette. Their
  // asymmetric diamond cross-sections catch directional light like folded leaves.
  for(let i=0;i<7;i++){
    const t=.08+i*.115,span=.66*Math.sin(Math.PI*(t+.12))+.12;
    for(const side of [-1,1]){
      const end=Math.min(1,t+.22),mid=(t+end)*.5;
      const base=add(point(t,0,.005));
      const leading=add(point(Math.min(1,t+.065),side*span*.58,-.06));
      const tip=add(point(end,side*span,-.19-.08*t));
      const trailing=add(point(Math.min(1,t+.19),side*span*.49,-.045));
      const ridge=add(point(mid,side*span*.43,.045));
      indices.push(base,leading,ridge,leading,tip,ridge,tip,trailing,ridge,trailing,base,ridge);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
