// Laboratory forecourt. Original seeded botanical meshes in metres, visual only.
import * as T from '@vendor/three.module.min.js';
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
const radial=(a,r,h)=>V(Math.cos(a)*r,h,Math.sin(a)*r);
function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);}
function foliage(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const g=canvas.getContext('2d'),fade=g.createLinearGradient(0,112,112,16);
  fade.addColorStop(0,'#888');fade.addColorStop(.58,'#eee');fade.addColorStop(1,'#fff');
  g.beginPath();g.moveTo(4,64);g.bezierCurveTo(24,2,70,3,126,59);
  g.bezierCurveTo(88,103,42,135,4,64);g.fillStyle=fade;g.fill();
  g.strokeStyle='#fff9';g.lineWidth=2;g.beginPath();g.moveTo(0,64);
  g.quadraticCurveTo(72,71,121,60);g.stroke();g.lineWidth=1;
  for(let i=14;i<96;i+=12){
    g.beginPath();g.moveTo(i,65);g.lineTo(i+21,65-33*Math.sin(i*.029));
    g.moveTo(i,65);g.lineTo(i+22,65+29*Math.sin(i*.029));g.stroke();
  }
  g.fillStyle='#fff';g.fillRect(0,0,9,9);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}
function cluster(root,name,map){
  const p=[],c=[],uv=[],rgb=new T.Color();
  function tri(a,b,d,col,t=1){
    uv.push(.03,.97,.03,.97,.03,.97);rgb.set(col).multiplyScalar(t);
    for(const q of [a,b,d]){p.push(q.x,q.y,q.z);c.push(rgb.r,rgb.g,rgb.b);}
  }
  function stem(a,b,r,s,col,n=4){
    const axis=b.clone().sub(a).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.95?V(1,0,0):up).normalize();
    const v=axis.clone().cross(u);
    const offset=(i)=>u.clone().multiplyScalar(Math.cos(i*6.283185/n)).addScaledVector(v,Math.sin(i*6.283185/n));
    for(let i=0;i<n;i++){
      const left=offset(i),right=offset(i+1);
      const A=a.clone().addScaledVector(left,r),B=a.clone().addScaledVector(right,r);
      const C=b.clone().addScaledVector(right,s),D=b.clone().addScaledVector(left,s);
      const shade=.56+.42*Math.max(0,-left.x+.5*left.z);
      tri(A,B,C,col,shade);tri(C,D,A,col,shade);
    }
  }
  function leaf(start,angle,len,rise,width,tone,light){
    const end=start.clone().add(radial(angle,len,rise));
    const across=radial(angle+1.57,width,width*Math.sin(angle*3));
    const a=start.clone().sub(across),b=start.clone().add(across);
    const d=end.clone().add(across),e=end.clone().sub(across);
    tri(a,b,d,tone,light);tri(a,d,e,tone,light);
    uv.splice(uv.length-12,12,0,.1,0,.9,1,.9,0,.1,1,.9,1,.1);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    const mat=new T.MeshBasicMaterial({map,alphaTest:.39,vertexColors:true,side:T.DoubleSide});
    mat.userData.owned=true;
    const m=new T.Mesh(g,mat);m.name=name;m.userData.noMerge=true;root.add(m);
    return m;
  }
  return {tri,leaf,stem,finish};
}
export const labTree=(x,z)=>z===55&&(x===31||x===71);
export function garden(root,tier){
  const fast=tier==='fast',detail=tier==='detail';
  const rand=seed(652),leafMap=foliage();
  for(const x of [31,71])maple(root,x,fast,detail);
  // Disturbed soil tapers into the lawn instead of cutting through the kerb.
  const c=document.createElement('canvas');c.width=fast?512:1024;c.height=c.width/4;
  const g=c.getContext('2d'),u=c.width/28;
  g.scale(u,u);g.translate(-37,-44);
  function stain(x,z,r,h,col){
    g.save();g.translate(x,z);g.scale(r,h);
    const f=g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,col);f.addColorStop(1,'#271f1000');g.fillStyle=f;
    g.fillRect(-1,-1,2,2);g.restore();
  }
  const {stem,leaf,tri,finish}=cluster(root,'Сад / бордюрные посадки',leafMap);
  for(const side of [-1,1]){
    for(let i=0;i<92;i++){
      const x=51+side*(2.44+rand()*10.35),z=44.75+rand()*(1.2+.43*Math.sin(x*1.57));
      stain(x,z,.66+rand()*.52,.66,'#5b4934b4');
      if(i%3===0){
        const start=V(x,.027,z),h=.24+.32*rand();
        stain(x+.15,z-.05,.68,.33,'#19190cfa');
        for(let j=0;j<7;j++){
          const a=j*2.4+i,top=start.clone().add(radial(a,.14+rand()*.24,h*(.46+rand()*.68)));
          stem(start,top,.008,.004,'#67532c',3);
          for(let k=0;k<(fast?4:9);k++)
            leaf(start.clone().lerp(top,.22+.095*k),k*2.4+a,.115+rand()*.09,.09*rand(),.046,j%2?'#6a833e':'#829c54',.42+.063*k);
          if(i%2===0)for(let k=0;k<5;k++)leaf(top,k*1.257,.038,.017,.017,i%4?'#ceac79':'#ad95c8',1);
        }
      }
    }
    for(let j=0;j<(fast?230:530);j++){
      const x=51+side*(1.96+rand()*11.51),z=44.34+rand()*(1.95+.85*Math.cos(x*2.6));
      const root=V(x,.016,z),h=.065+rand()*.24;
      stain(x,z,.24,.1,'#25220f91');
      for(let k=0;k<6;k++){
        const a=k*2.39+j,L=h*(.54+rand()*.83);
        const A=root.clone().add(radial(a,.058,0)),B=A.clone().add(radial(a+.47,.015,0));
        const C=A.clone().add(radial(a,L*.64,L));
        tri(A,B,C,k%2?'#afb16b':'#667c34',.58+.42*rand());
      }
    }
    for(let j=0;j<176;j++){
      const x=51+side*(2.1+rand()*11),z=44.28+rand()*1.32;
      const r=.015+rand()*.088;stain(x+.035,z,2*r,r,'#211b15cb');
      const p=V(x,.012,z),tip=V(x+.3*r,.019+.68*r,z);
      for(let k=0;k<5;k++)tri(p.clone().add(radial(k*1.257,r,0)),p.clone().add(radial((k+1)*1.257,r,0)),tip,j%2?'#80715f':'#a49a83',.72+.23*Math.cos(k));
    }
  }
  // Irregular grasses extending out of the planting strip, with cool shadows at roots.
  for(const side of [-1,1])for(let i=0;i<(fast?120:390);i++){
    const x=51+side*(2.21+rand()*11.44),v=44.51+rand()*(5.1+1.15*Math.sin(.87*x));
    const h=.054+.106*rand()+.055*Math.cos(x*1.44+v);
    stain(x,v,.38,.17,'#28290d9f');
    for(let j=0;j<7;j++){
      const foot=V(x+rand()*.35,.016,v+.3*rand());
      const a=j*2.4+i,tip=foot.clone().add(radial(a,.087,h*(.59+.6*rand())));
      tri(foot,foot.clone().add(radial(a+1.57,.021,.002)),tip,j%2?'#838d49':'#6b7c37',.46+.55*rand());
    }
  }
  // Hanging garden kept over the outer cornice only.
  for(const side of [-1,1]){
    for(let i=0;i<90;i++){
      const x=51+side*(3.56+.102*i),v=43.92+.09*rand();
      const mass=.5+.21*Math.sin(i*.31)+.18*Math.cos(i*.12)+rand()*.15;
      const top=V(x,3.37+mass*.24,v);
      const bottom=V(x+.13*rand(),3.31-.65*mass*rand(),v+.14);
      stem(top,bottom,.007,.004,'#3c4a21',3);
      const n=fast?7:14;
      for(let k=0;k<n;k++){
        const anchor=top.clone().lerp(bottom,k/n);
        const a=k*2.4+i*.68;
        leaf(anchor,a,.11+rand()*.13,(.43-k/n)*.28,.065,k%2?'#557738':'#9aaf55',.98-.51*k/n);
      }
    }
  }
  finish();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  mat.userData.owned=true;
  const bed=new T.Mesh(new T.PlaneGeometry(28,7),mat);
  bed.rotation.x=-Math.PI/2;bed.position.set(51,.011,47.5);bed.userData.noMerge=true;
  root.add(bed);
}
// Wind-pruned mountain maples. Tapered irregular sections with a continuous
// bark coordinate. Crown is made of folded, lobed leaf fans on secondary shoots.
function maple(root,x,fast,detail){
  const r=seed(751+x), P=[],C=[],UV=[],color=new T.Color();
  const tex=document.createElement('canvas');tex.width=384;tex.height=768;
  const ctx=tex.getContext('2d');ctx.fillStyle='#746455';ctx.fillRect(0,0,384,768);
  for(let i=0;i<6300;i++){
    const X=r()*384,Y=r()*768,L=r()**3*141+3;
    ctx.strokeStyle=['#261c1677','#25191650','#c9b89752','#443e327c','#e5e1ce55'][i%5];
    ctx.lineWidth=.38+r()**3*5;ctx.beginPath();ctx.moveTo(X,Y);
    ctx.bezierCurveTo(X-2,Y+L*.28,X+6,Y+.72*L,X+1,Y+L);ctx.stroke();
  }
  for(let i=0;i<1600;i++){
    const y=r()*768;
    ctx.fillStyle=y>610?'#41462bb0':'#d2cfaa64';
    ctx.fillRect(r()*384,y,r()*6,r()*4);
  }
  const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;
  const put=(v,u,t,b)=>{P.push(v.x,v.y,v.z);C.push(b,b,b);UV.push(u,t);};
  const trunk=V(x,0,55),S=x===31?1:.88;
  function limb(points,radii,n){
    let prev,side=V(1,0,0);
    points.forEach((p,i)=>{
      const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const other=axis.clone().cross(side).normalize();side=other.clone().cross(axis);
      const row=[];
      for(let j=0;j<=n;j++){
        const a=j*2*Math.PI/n;
        const normal=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a));
        const h=radii[i]*(1+.09*Math.cos(5*a+i*.34)+.044*Math.sin(a*3-i));
        const pt=p.clone().addScaledVector(normal,h);
        row.push([pt,j/n,i/(points.length-1),(.35+.86*Math.max(.0,normal.dot(V(-.65,.6,.45))))*Math.min(1,.39+pt.y*.7)]);
        if(prev&&j){
          for(const q of [prev[j-1],prev[j],row[j],prev[j-1],row[j],row[j-1]])put(...q);
        }
      }
      prev=row;
    });
  }
  const knots=[0,.16,.54,1.4,2.1,2.77,3.65,4.62,5.52,6.54,7.11].map((h,i)=>trunk.clone().add(V(.105*Math.sin(.96*i),h*S,.13*Math.sin(.63*i))));
  limb(knots,[.39,.27,.214,.184,.161,.134,.125,.091,.071,.043,.012],12);
  for(let j=0;j<7;j++)limb([knots[2],trunk.clone().add(radial(j*.9,.26,.123)),trunk.clone().add(radial(j*.9,.72,.052))],[.106,.098,.017],5);
  const leaves=[],tints=[];
  function blade(a,d,l,w,tone,bright){
    const tip=a.clone().add(radial(d,l,l*(r()-.57)));
    const spine=a.clone().lerp(tip,.48);spine.y+=w*.56;
    const offset=radial(d+1.57,w,w*(r()-.5));
    const b=spine.clone().add(offset),c=spine.clone().sub(offset);
    color.set(tone).multiplyScalar(bright);
    for(const [v,f] of [[a,.38],[b,.77],[spine,.94],[b,.77],[tip,1.18],[spine,.94],[a,.38],[spine,.94],[c,.58],[c,.58],[spine,.94],[tip,1.18]]){
      leaves.push(v.x,v.y,v.z);tints.push(color.r*f,color.g*f,color.b*f);
    }
  }
  for(let i=0;i<15;i++){
    const d=2.4*i+r()*.4,idx=4+Math.floor(i/2.42),base=knots[idx];
    const length=(3.1-.13*i)*S*(.8+.34*r());
    const knee=base.clone().add(radial(d,length*.33,.45+r()*.51));
    const joint=knee.clone().add(radial(d-.25,length*.38,.09+.36*r()));
    const apex=joint.clone().add(radial(d+.19,length*.35,.41+.42*r()));
    limb([base,knee,joint,apex],[.094-i*.004,.047,.028,.009],6);
    for(let j=0;j<(fast?5:8);j++){
      const fork=j<4?knee.clone().lerp(joint,j/4):joint.clone().lerp(apex,(j-4)/3);
      const a=d+(j%2?1:-1)*(.39+1.36*r());
      const bent=fork.clone().add(radial(a,.33+.57*r(),.5*r()));
      const tip=bent.clone().add(radial(a-.27,.2+.31*r(),.58*r()+.06));
      limb([fork,bent,tip],[.029,.013,.003],3);
      const tone=(x===31?['#71883e','#94a54c','#91a65c','#496c36']:['#547949','#728e42','#92ae69','#476238'])[Math.floor(r()*4)];
      for(let k=0;k<(fast?4:detail?8:6);k++){
        const o=bent.clone().lerp(tip,r()),ang=a+k*2.4;
        const end=o.clone().add(radial(ang,(.31+.42*r())*(fast?1.17:1),r()*.83-.42));
        limb([o,end],[.011,.003],3);
        const light=(.3+.074*end.y)*(.57+.54*r())*(1-.2*Math.cos(ang));
        const n=fast?4:detail?7:5;
        for(let m=0;m<n;m++){
          const point=o.clone().lerp(end,m/n);
          const len=(.11+.147*r())*(fast?1.65:1.21);
          blade(point,ang+m*2.4,len,len*(.29+.18*r()),tone,light*(.57+r()*.83));
        }
      }
    }
  }
  for(let i=0;i<160;i++){
    const a=i*2.4,p=trunk.clone().add(radial(a,.33+.73*r(),.081));
    for(let j=0;j<4;j++)blade(p,j*2.4+i,.08+.18*r(),.046,'#758335',.42+r()*.54);
  }
  for(const [points,colours,uv] of [[P,C,UV],[leaves,tints,null]]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:uv?map:null});
    mat.userData.owned=true;
    const mesh=new T.Mesh(g,mat);mesh.name=uv?'Кора':'Летняя крона';mesh.userData.noMerge=true;root.add(mesh);
  }
}
