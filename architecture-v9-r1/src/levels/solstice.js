// Local orthographic sun bake. Each texel stores the highest intersection
// with a static architectural box along the sky light (-25,36,16).
import * as T from '@vendor/three.module.min.js';
export function solar(groups,fast){
  const N=fast?512:1024,px=36/N,a=25/36,b=16/36;
  const h=new Uint8Array(N*N);
  for(const parts of groups.values())for(const [x,y,z,w,H,d,,owner,kind] of parts){
    if(owner[0]!==51||kind[0]===4||y<.06)continue;
    const lo=y-H/2,hi=y+H/2,X=x-35-w/2,Z=z-14-d/2;
    const start=Math.max(0,Math.floor((X+a*lo)/px)),end=Math.min(N,Math.ceil((X+w+a*hi)/px));
    for(let j=Math.max(0,Math.floor((Z-b*hi)/px));j<Math.min(N,Math.ceil((Z+d-b*lo)/px));j++){
      const v=(j+.5)*px;
      const floor=Math.max(lo,(Z-v)/b),cap=Math.min(hi,(Z+d-v)/b);
      for(let i=start;i<end;i++){
        const u=(i+.5)*px;
        const top=Math.min(cap,(u-X)/a);
        if(top>=Math.max(floor,(u-X-w)/a))h[j*N+i]=Math.max(h[j*N+i],Math.min(255,Math.round(top*16)));
      }
    }
  }
  const tex=new T.DataTexture(h,N,N,T.RedFormat);
  tex.needsUpdate=true;return tex;
}
export function arcade(add,x,z,fast){
  const steel='#202e34', brass='#937451',oak='#976644';
  // Cantilevered colonnade, suspended over the existing paved apron.
  for(const k of [-1,1]){
    const c=x+8.26*k;
    add(c,3.29,z+2.78,9.82,.205,.39,'#344441',7);
    for(const offset of [.61,2.73]){
      add(c,3.09,z+offset,10.01,.28,.14,steel,7);
      add(c,3.166,z+offset+.084,10.01,.039,.037,brass,7);
    }
    for(let i=0;i<32;i++){
      const u=c+(i-15.5)*.31;
      add(u,3.1,z+1.66,.105,.22,2.64,i%3===1?'#72503a':oak,5);
      if(!fast)add(u,3.215,z+1.66,.12,.021,2.65,steel,7);
    }
    for(let i=0;i<4;i++){
      const u=c+k*(i-1.5)*3.16;
      add(u,2.91,z+1.52,.117,.126,2.68,steel,7);
      add(u,2.833,z+1.65,.05,.018,1.93,'#ffe5bd',4);
    }
    // Stone end piers, recessed vertical bronze joints, folded returns.
    for(let j=0;j<9;j++){
      const u=x+k*12.28;
      add(u,j*1.12+.56,z+.39,1.87,1.105,.27,j%3?'#cabda3':'#ac9e87',11);
      add(u-k*.99,j*1.12+.56,z+.41,.084,1.12,.36,steel,7);
    }
  }
  // Floating copper header and timber soffit above the central entrance.
  add(x,3.36,z+2.95,6.8,.44,.21,steel,7);
  add(x,3.39,z+3.064,6.74,.29,.027,brass,7);
  for(let i=-13;i<=13;i++)add(x+.245*i,3.285,z+2.49,.209,.083,.84,oak,5);
  for(const k of [-1,1]){
    add(x+k*3.28,3.36,z+1.55,.19,.46,2.92,steel,7);
    // Deep exhibition cases on the back wall, without extending into circulation.
    for(let j=0;j<6;j++){
      const u=x+k*(4.61+j*.12);
      add(u,1.55,z-21.48,.076,3.01,.15,oak,5);
    }
  }
  // Continuous folded acoustic baffles along the visitor gallery.
  // Keep the central suspension and visitor headroom free.
  for(const k of [-1,1])for(let i=0;i<19;i++){
    const v=z-1.99-i*.99;
    const height=.11+.30*(.5+.5*Math.sin(i*.59+k*.85));
    add(x+k*4.07,3.18-height*.5,v,3.91,height,.105,i%4?'#9d724c':'#785135',5);
    if(i%3===0)add(x+k*4.07,3.161-height,v,3.73,.026,.059,'#ffe0a5',4);
  }
}
