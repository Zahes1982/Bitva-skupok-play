// A segmented zinc reading room above the laboratory, on its existing roof.
// Coordinates are local to the roof, no modification of the district plan.
import * as T from '@vendor/three.module.min.js';
export function rotunda(root,b,tier) {
  const positions=[], colors=[], count=tier==='fast'?32:64;
  const point=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function quad(a,b,c,d,color){
    const rgb=new T.Color(color).toArray();
    for(const v of [a,b,c,a,c,d]){positions.push(...v);colors.push(...rgb);}
  }
  function ring(r,y,R,Y,color){
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count,h=(i+1)*2*Math.PI/count;
      quad(point(r,y,a),point(R,Y,a),point(R,Y,h),point(r,y,h),color);
    }
  }
  ring(4.85,.33,4.85,.92,'#374449');
  ring(4.85,.92,4.48,1.01,'#b8b2a2');
  ring(4.48,1.01,4.48,2.52,'#304d5b');
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    quad(point(4.57,.94,a),point(4.57,2.52,a),point(4.57,2.52,a+.027),point(4.57,.94,a+.027),'#b6b2a4');
  }
  ring(4.78,2.43,4.78,2.68,'#263939');
  ring(4.78,2.68,4.54,2.78,'#b2bbba');
  const n=tier==='fast'?7:13;
  const shell=(j,a,h=0)=>point((4.54+h)*Math.cos(j*Math.PI/(2*n)),2.78+(4.25+h)*Math.sin(j*Math.PI/(2*n)),a);
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count,h=(i+1)*2*Math.PI/count;
    const gap=Math.abs(Math.cos(a+.21))<.17;
    for(let j=0;j<n;j++){
      quad(shell(j,a),shell(j+1,a),shell(j+1,h),shell(j,h),gap?'#283e45':i%4<2?'#c4c9c6':'#cdd1ca');
      if(i%(count/16)===0&&!gap)
        quad(shell(j,a,.018),shell(j+1,a,.018),shell(j+1,a+.023,.05),shell(j,a+.023,.05),'#788484');
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.53});
  m.userData.owned=true;
  const drum=new T.Mesh(g,m);
  drum.position.set(b.x-3.9,b.levels.at(-1),b.z-.9);
  drum.name='Лаборатория / купол';drum.userData.noMerge=true;
  root.add(drum);
}
