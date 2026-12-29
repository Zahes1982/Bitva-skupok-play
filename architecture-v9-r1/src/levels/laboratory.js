// The laboratory's public astronomy exhibition. All additions are above head
// height, on existing counters or flush with the solid parts of the shell.
import * as T from '@vendor/three.module.min.js';
export function exhibit(root,b,add,local,panels,fast){
  const {x,z,levels:L}=b;
  const walnut='#74533d', bronze='#a38251',steel='#343f40',light='#ffe1a8';
  const y=L[0];
  // Portal: ventilated limestone on the west, patinated metal on the east.
  for(const k of [-1,1]){
    const u=x+3.62*k;
    add(u,1.27,41.07,1.64,2.51,.132,k<0?'#8f785d':'#384e50',k<0?11:7);
    for(let j=0;j<6;j++){
      const cx=u+(j-2.5)*.263;
      if(k<0)add(u,.31+j*.384,41.151,1.61,.018,.048,'#493d31');
      else add(cx,1.27,41.214,.065,2.51,.21,bronze,7);
    }
    add(u,.11,41.16,1.69,.21,.24,steel);
    add(u,2.54,41.17,1.79,.082,.26,steel);
    // Dark channel for the façade wash on the masonry.
    add(x+k*3.03,2.61,41.59,1.24,.14,1.2,steel,7);
    add(x+k*3.03,2.53,41.71,.78,.023,.12,light,4);
    for(let f=1;f<L.length-1;f++){
      const h=L[f+1]-L[f],cx=x+k*3.69;
      add(cx,L[f]+h*.5,41.09,1.43,h-.15,.16,k<0?'#b9a48a':'#394d51',k<0?11:7);
      if(k>0)for(let j=-2;j<=2;j++)
        add(cx+j*.264,L[f]+h*.5,41.29,.079,h-.18,.32,bronze,7);
    }
    // Fitted exhibits on the opaque rear wall, either side of the exit.
    const rear=x+k*3.05;
    add(rear,y+1.5,19.31,2.93,2.97,.052,walnut,5);
    add(rear,y+1.46,19.361,2.65,2.09,.06,steel);
    panels.push([rear,y+1.47,19.4,2.48,1.89,k<0?11:12,0]);
    add(rear,y+2.55,19.41,2.65,.054,.21,light,4);
    add(rear,y+.29,19.39,2.9,.19,.16,steel);
    add(x+k*1.39,y+1.17,19.34,.17,2.35,.11,steel);
    add(x+k*1.39,y+1.17,19.403,.044,2.1,.018,bronze,7);
    // Low perforated convector housings beneath the glazing.
    for(const wall of [19.36,40.64]){
      add(x+k*7.38,y+.41,wall,4.93,.58,.085,'#4f5b5b',12);
      add(x+k*7.38,y+.723,wall,5.02,.054,.16,walnut,5);
    }
  }
  add(x,y+2.44,19.36,2.97,.157,.12,steel);
  add(x,y+2.426,19.454,1.79,.048,.07,light,4);
  // Gallery trim along the existing stair wall.
  const u=b.sx+1.1;
  for(const k of [-1,1]){
    add(u+.006,1.47,z+k*2.36,.054,2.8,1.01,walnut,5);
    add(u+.045,1.47,z+k*1.86,.049,2.78,.04,light,4);
  }
  add(u+.04,2.57,z,.083,.084,5.92,bronze,7);
  add(u+.04,.19,z,.089,.14,5.92,bronze,7);
  const desk=b.parts.find(o=>o.role==='desk');
  const top=desk.baseY+desk.height;
  // Bench globe display, archive folders and bound notebooks.
  for(const k of [-1,1]){
    const p=desk.x+k*1.39;
    for(let i=0;i<4;i++){
      add(p,top+.026+.052*i,desk.z+.021*i,.32,.047,.416,i%2?walnut:steel);
      local(p,top+.026+.052*i,desk.z+.217+.021*i,.30,.029,.007,'#e4d9bd');
    }
    for(let i=0;i<8;i++)local(desk.x+k*1.622,.149+i*.064,desk.z,.027,.022,.874,'#524031');
  }
  const pos=[],norm=[],colors=[];
  function part(g,p,rot,color){
    const m=new T.Matrix4().makeRotationFromEuler(rot);m.setPosition(p);
    g.applyMatrix4(m);
    const rgb=new T.Color(color),a=g.attributes.position,n=g.attributes.normal;
    for(let j=0;j<(g.index?.count||a.count);j++){
      const i=g.index?g.index.getX(j):j;
      pos.push(a.getX(i),a.getY(i),a.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(rgb.r,rgb.g,rgb.b);
    }
    g.dispose();
  }
  const E=(x=0,y=0,z=0)=>new T.Euler(x,y,z),V=(...a)=>new T.Vector3(...a);
  // Armillary sculpture, in front of the stone drum.
  const mount=V(x,6.18,z+12.93);
  part(new T.CylinderGeometry(.21,.23,1.22,12),V(x,6.18,z+12.29),E(1.5708),steel);
  for(let i=0;i<5;i++){
    const rot=E(.23*i,.19*(i-2),i*.32);
    part(new T.TorusGeometry(1.95-i*.17,i===0?.083:.043,8,64),mount,rot,i%2?'#ffdaa0':'#bf894f');
  }
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    part(new T.BoxGeometry(.047,i%3?.146:.36,.11),V(x+2.1*Math.sin(a),6.18+2.1*Math.cos(a),z+11.86),E(0,0,-a),'#deb474');
  }
  part(new T.SphereGeometry(.57,32,20),mount,E(),'#f8b75d');
  part(new T.CylinderGeometry(.061,.061,4.5,10),mount,E(0,0,-.51),'#d5a35a');
  // Suspended orrery. Lowest point >2.34 m; nothing on the floor.
  const origin=V(x-1.1,2.669,z+.43);
  for(let j=0;j<4;j++){
    const r=.49+j*.36,rot=E(1.52+j*.048,.13*j,.048*(j-1));
    part(new T.TorusGeometry(r,.014,5,fast?28:52),origin,rot,bronze);
    for(let k=0;k<2;k++){
      const a=j*2.41+k*2.94;
      const q=V(r*Math.cos(a),r*Math.sin(a),0).applyEuler(rot).add(origin);
      part(new T.SphereGeometry(.069+.019*j,12,8),q,E(),['#878f90','#cb9161','#46838d','#b37349'][j]);
    }
  }
  part(new T.SphereGeometry(.22,24,14),origin,E(),'#ffce76');
  for(const k of [-1,0,1])part(new T.CylinderGeometry(.009,.009,.54,5),V(origin.x+k*.91,2.94,origin.z),E(),steel);
  // Small brass globe on the reception desk.
  const globe=V(desk.x,top+.375,desk.z-.18);
  part(new T.CylinderGeometry(.14,.16,.05,16),V(globe.x,top+.025,globe.z),E(),steel);
  part(new T.CylinderGeometry(.022,.048,.16,8),V(globe.x,top+.119,globe.z),E(),bronze);
  part(new T.SphereGeometry(.163,16,12),globe,E(),'#37737a');
  for(const r of [E(.4,.15,.12),E(1.47,.46,.32),E(.2,1.56,.13)])
    part(new T.TorusGeometry(.188,.009,5,28),globe,r,bronze);
  const g=new T.BufferGeometry();
  for(const [key,v] of [['position',pos],['normal',norm],['color',colors]])
    g.setAttribute(key,new T.Float32BufferAttribute(v,3));
  const mat=new T.MeshStandardMaterial({roughness:.43,metalness:.22,vertexColors:true});
  mat.userData.owned=true;
  const model=new T.Mesh(g,mat);
  model.userData.noMerge=true;model.name='Модель планетной системы';root.add(model);
}
// Original scientific prints for the two display bays.
export function printChart(g,i){
  g.fillStyle=i===11?'#1a333b':'#21333d';g.fillRect(0,0,1024,144);
  g.save();g.scale(5.4,1);
  g.strokeStyle='#62787a';g.lineWidth=.32;
  for(let a=8;a<188;a+=11){g.beginPath();g.moveTo(a,27);g.lineTo(a,138);g.stroke();}
  for(let a=27;a<139;a+=11){g.beginPath();g.moveTo(8,a);g.lineTo(182,a);g.stroke();}
  for(let j=0;j<100;j++){
    g.fillStyle=j%3?'#eee0ca':'#d1caa3';g.beginPath();
    g.arc(11+Math.abs(Math.sin(j*7.7))*167,32+((j*53)%101),.33+j%7*.072,0,6.284);g.fill();
  }
  g.lineWidth=.6;g.strokeStyle='#c6a678';
  if(i===11){
    for(let j=0;j<7;j++){g.beginPath();g.ellipse(94,83,14+j*11,6+j*6,-.21,0,6.284);g.stroke();}
    g.fillStyle='#f5b965';g.beginPath();g.arc(94,83,6.5,0,6.284);g.fill();
  }else{
    for(let j=0;j<5;j++){
      g.fillStyle=['#d4c6a7','#d6ad7e','#83a09c','#b78967','#ccb08c'][j];
      g.beginPath();g.arc(29+32*j,76,5+2*j,0,6.284);g.fill();
      g.fillStyle='#0c242c';g.beginPath();g.arc(31+32*j,75,4+2*j,0,6.284);g.fill();
    }
  }
  g.fillStyle='#f1dabb';g.font='bold 10px sans-serif';
  g.fillText(i===11?'01   ОРБИТЫ':'02   ФАЗЫ',9,17);g.restore();
}
