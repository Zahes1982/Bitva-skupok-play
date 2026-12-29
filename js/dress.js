// Optical layer only. Invoke between the legacy office builder and scenic batch.
// Summer materials for Quarter. All building, street and terrain positions come from Quarter.
import * as T from '../vendor/three.module.min.js';
const materialCode=`
varying vec3 site;
uniform sampler2D cliff,granite,meadow,contact,fringe;
uniform float kind;
float hashTile(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
float edge9(vec2 p,float w){
 vec2 q=abs(fract(p+.5)-.5);vec2 fw=fwidth(p)+.0001;
 vec2 line=(1.-smoothstep(vec2(w),vec2(w)+fw,q))*min(vec2(1.),vec2(w*2.)/fw);
 return max(line.x,line.y);
}
float inside9(vec2 uv,vec2 halfSize,float blur){
 vec2 d=abs(uv)-halfSize;return 1.-smoothstep(0.,blur,max(d.x,d.y));
}

// Short blades are resolved in material space only. The ray from the visible 
// ground to the eye intersects two periodic stacks with a continuous crossfade.
// Limit the visible relief near walls, banks, roads, roots and the horizon.
uniform sampler2D wildGrass;
vec3 bladesAlong(vec3 base, vec2 cell, vec2 eye, float rise, float hue, float farness, float lod){
 const float pitch=.168;
 float sg=sign(eye.x);
 float start=cell.x/pitch;
 float k=sg>0.?floor(start)+1.:ceil(start)-1.;
 float stepX=pitch/max(abs(eye.x),.02);
 float front=abs(k-start)*stepX;
 vec3 outColor=base;
 #ifdef DETAIL_ROUGH
 const int SAMPLES=6;
 #elif defined(DETAIL_NORMAL)
 const int SAMPLES=4;
 #else
 const int SAMPLES=2;
 #endif
 for(int i=0;i<SAMPLES;i++){
   float t=front+stepX*float(i);
   float h=t*rise;
   if(h>=1.)break;
   float strip=k+sg*float(i);
   float a=fract(52.982*fract(strip*.06711+.19));
   vec2 atlas=vec2((cell.y+t*eye.y)/2.12+a, (floor(4.*a)+.073+h*.84)*.25);
   vec4 texel=textureLod(wildGrass,atlas,lod);
   float bloom=smoothstep(.71,.96,texel.r);
   float flowers=mix(.038,.84,smoothstep(.72,.93,hue));
   float alpha=mix(1.,flowers,bloom)*texel.a*smoothstep(.0,.105,h)*(1.-smoothstep(.72,1.,h))*(1.-smoothstep(float(SAMPLES)-1.4,float(SAMPLES),abs((k-start)+sg*float(i))));
   vec3 tint=mix(vec3(.44,.55,.44),vec3(.99,1.,.84),h);
   vec3 albedo=texel.rgb*tint*(.32+.51*hue);
   outColor=mix(outColor,albedo,alpha*.97);
 }
 return mix(base,outColor,farness);
}
vec3 meadowRelief(vec3 base,vec3 site,float localHeight,float strength,float hue){
 vec3 ray=cameraPosition-site;
 float dist=length(ray), r=length(ray.xz);
 float fade=(1.-smoothstep(6.,16.,dist))*smoothstep(.04,.34,ray.y/max(.1,r))*strength;
 if(fade<.018)return base;
 mat2 alignGrass=mat2(.8,-.6,.6,.8);
 vec2 p=alignGrass*site.xz;
 vec2 v=alignGrass*ray.xz/max(r,.01);
 float rise=max(ray.y,.08)/max(.01,r*localHeight);
 float blend=smoothstep(.49,.84,abs(v.x));
 float mip=clamp(log2(.46*dist),.0,3.8);
 vec3 a=base,b=base;
 if(blend>.005)a=bladesAlong(base,p,v,rise,hue,fade,mip);
 if(blend<.995)b=bladesAlong(base,p.yx,v.yx,rise,hue,fade,mip);
 return mix(b,a,blend);
}


vec3 vista(vec3 v){
 vec2 uv=vec2(.5+atan(v.x,v.z)/6.28318,.47+asin(clamp(v.y,-1.,1.))/3.14159);
 return texture2D(cliff,uv).rgb;
}
`;
const surface=`
#include <map_fragment>
vec2 q=site.xz-vec2(137.,30.);
vec3 dir=normalize(site-cameraPosition);
vec3 planeN=normalize(cross(dFdx(site),dFdy(site)));
vec2 uv9=abs(planeN.y)>.65?site.xz:vec2(abs(planeN.z)>.65?site.x:site.z,site.y);
vec3 stone=texture2D(granite,uv9*.245).rgb;
float fleck=dot(stone,vec3(.25,.64,.11));
float grain=clamp(.44+fleck*1.85,.46,1.36);
float bump9=fleck*.004;
float rough9=.76,metal9=0.;
vec3 col9=diffuseColor.rgb;vec3 grad9=vec3(0.);
if(kind==1.){
 // Same solid upper storeys. Reflect only on recessed panes. 6 structural bays.
 vec2 uv=vec2((abs(planeN.z)>.6?q.x/38.:q.y/27.)*6.,(site.y-4.28)/2.82857);
 vec2 cell=fract(uv);vec2 id=floor(uv);
 float r=fract(sin(dot(id+vec2(1.4,3.2),vec2(21.51,15.49)))*238.7);
 vec2 w=cell-.5;
 float recess=inside9(w,vec2(.428,.414),.007);
 float pane=inside9(w,vec2(.397,.38),.006);
 float rib=edge9(vec2((w.x+.001)*3.75+.5,cell.y+.167),.014);
 float frame=1.-smoothstep(.006,.013,abs(w.y-.208));
 vec2 facade9=uv9/3.;
 vec3 mineral=texture2D(masonryDiffuse,facade9).rgb;
 vec3 rock=vec3(.252,.244,.211)*(.34+2.62*mineral)*(.87+.17*r);
 float strut=edge9(uv*vec2(2.,1.),.006);
 rock*=1.-.46*strut;
 rock*=.42+.58*smoothstep(.02,.085,min(cell.x,1.-cell.x));
 rock*=.54+.46*smoothstep(.0,.166,1.-cell.y);
 rock=mix(rock,vec3(.048,.059,.064)*grain,step(.408,abs(w.y))*step(.084,cell.x)*step(cell.x,.916));
 vec2 faceSize=vec2(abs(planeN.z)>.6?6.3333:4.5,2.82857);
 vec3 refl=reflect(dir,planeN);
 refl.y+=.016*(r-.5)+.003*sin(cell.x*6.28);
 vec3 view9=reflectionAt(site,refl,vista(refl),planeN);
 float incidence=pow(1.-abs(dot(dir,planeN)),3.);
 vec2 off9=vec2(dot(dir,vec3(planeN.z,0.,-planeN.x)),dir.y)*.188/max(.2,abs(dot(planeN,dir)))/faceSize;
 vec2 inner=w+off9;
 float blind=step(.63,r)*smoothstep(.30+.6*hashTile(id+1.4),.83+.15*r,cell.y);
 vec3 glass=paneRoom(inner*faceSize,faceSize*vec2(.397,.38),dir,planeN,r,view9,true);
 float blades=.82+.16*sin(w.y*187.)*(1.-smoothstep(.01,.04,fwidth(w.y)));
 glass=mix(glass,vec3(.27,.235,.185)*blades+.12*view9,blind*.70);
 glass*=.39+.61*smoothstep(.0,.17,.38-inner.y);
 float lateral=1.-smoothstep(.004,.013,abs(abs(inner.x)-.133));
 float horizontal=1.-smoothstep(.003,.013,abs(inner.y-.212));
 vec3 brass=vec3(.26,.138,.059);
 float lower=1.-smoothstep(.009,.016,abs(inner.y+.381));
 float lip=inside9(inner,vec2(.393,.378),.005);
 col9=mix(rock,vec3(.024,.036,.043)*(.7+.59*grain),recess);
 float vision=pane*lip*(1.-max(lateral,horizontal));
 col9=mix(col9,glass,vision);
 col9+=brass*lower*recess;
 col9+=vec3(.19,.163,.133)*inside9(vec2(w.x,w.y+.41),vec2(.431,.008),.005);
 col9*=1.-.42*smoothstep(.36,.417,w.y);
 // Vertical fin shadows follow the scene light on the glazing.
 col9*=mix(vec3(1.),vec3(.57,.68,.79),1.-smoothstep(.05,.158,cell.x));
 rough9=mix(.7,.23,vision);metal9=.13*recess;bump9*=1.-recess;
}else if(kind==2.){
 // Floor. Reflected sky fades into the covered volume.
 float edge=min(19.-abs(q.x),13.5-abs(q.y));
 vec2 paving=uv9/1.2;
 float joints=edge9(paving,.004);
 float tile=hashTile(floor(paving));
 col9=mix(vec3(.282,.246,.195),vec3(.038,.084,.092),1.-smoothstep(2.47,2.5,abs(q.x)));
 col9*=grain*(.74+.31*tile)*(1.-joints*.64);
 col9+=vec3(.28,.155,.058)*(1.-smoothstep(.011,.032,abs(abs(q.x)-2.32)));
 float shadow=texture2D(contact,q/vec2(38.,27.)+.5).r;
 shadow=.21+.79*shadow;
 float window9=1.-smoothstep(1.6,2.2,abs(q.x+2.1));
 float sun9=(1.-smoothstep(.48,1.82,13.5-q.y))*window9;
 col9+=sun9*vec3(.35,.265,.135);
 col9*=shadow*(.58+.29*exp(-edge*.44));
 col9+=vec3(.044,.055,.064)*pow(1.-abs(dir.y),4.)*shadow;
 rough9=.49+tile*.16;bump9-=.003*joints;
}else if(kind==3.){
 vec2 grid=uv9*vec2(.83,1.66);grid.x+=mod(floor(grid.y),2.)*.5;
 float joint=edge9(grid,.008);
 vec2 face=uv9/3.;
 vec3 a=texture2D(masonryDiffuse,face).rgb;
 col9=(vec3(.197,.183,.145)+a*vec3(1.32,1.22,1.11))*(.84+.21*grain);
 col9*=.39+.61*smoothstep(.03,.72,site.y);
 col9*=.48+.52*smoothstep(.02,.79,4.16-site.y);
 #ifdef DETAIL_NORMAL
   vec2 vecN=texture2D(masonrynor_gl,face).xy*2.-1.;
   grad9=(vec3(planeN.z,0.,-planeN.x)*vecN.x+vec3(0.,vecN.y,0.))*.54;
 #endif
 #ifdef DETAIL_ROUGH
   rough9=texture2D(masonryRough,face).r*.48+.42;
 #endif
 bump9+=(a.r-.15)*.012;
}else if(kind==4.){
 float line=uv9.x*112.+2.*sin(uv9.y*1.7+sin(uv9.x*13.));
 float rings=.79+.13*sin(line)+.12*sin(line*.47+sin(uv9.y*.93));
 col9=vec3(.251,.103,.042)*rings*grain*(.48+.52*smoothstep(.0,1.1,4.2-site.y))*(.66+.34*smoothstep(.0,.68,site.y));
 bump9+=.001*rings;rough9=.58;
}else if(kind==5.||kind==6.){
 col9=(kind==5.?vec3(.39,.209,.07):vec3(.041,.064,.068))*(.84+.17*grain);
 metal9=.57;rough9=.38+.22*fleck;bump9*=.11;
 col9+=.15*col9*pow(1.-abs(dot(dir,planeN)),2.);
 if(kind==6.&&site.y>3.18&&site.y<4.3&&abs(q.x)<7.51&&abs(q.y)>13.1){
  float rep=uv9.x*7.7, fw=max(.001,fwidth(rep));
  float slats=(1.-smoothstep(.013,.019+fw,abs(fract(rep)-.5)))*min(1.,.057/fw);
  col9=vec3(.055,.052,.048)*(.86+.23*grain)*(1.-.67*slats);
  if(planeN.y<-.7)col9+=vec3(1.,.716,.387)*step(.82,fract(uv9.y*2.33));
 }
}else if(kind==7.){
 // Continuous paving and tree grates on the existing terrain only.
 float zone=inside9(q,vec2(32.,28.4),2.);
 vec2 coord=site.xz;
 vec3 turf=texture2D(meadow,coord/5.86).rgb;
 vec3 wide=texture2D(meadow,vec2(-coord.y,coord.x)/15.3).rgb;
 vec2 d=abs(q)-vec2(19.,13.5);
 float margin=max(d.x,d.y);
 float path=1.-smoothstep(1.94,1.98,abs(q.x));
 float patio=1.-smoothstep(2.78,2.81,margin);
 float hard=max(path,patio);
 vec2 slab=uv9*vec2(1.16,2.32);
 slab.x+=.5*mod(floor(slab.y),2.);
 float cut=edge9(slab,.008);
 vec3 gravel=vec3(.446,.405,.344)*(.65+.55*grain)*(.89+.17*hashTile(floor(slab)))*(1.-.56*cut);
 float edging=1.-smoothstep(.04,.081,abs(margin-2.73));
 edging=max(edging,(1.-smoothstep(.02,.051,abs(abs(q.x)-1.84)))*step(2.72,margin));
 gravel=mix(gravel,vec3(.069,.083,.09)*grain,edging);
 float border=min(margin-2.8,abs(q.x)-1.97);
 vec2 side9=texture2D(fringe,site.xz/500.+.5).rg;
 vec3 grit=texture2D(granite,site.xz*.94).rgb;
 vec2 fine=coord/2.51;
 vec3 blade=texture2D(swardDiffuse,fine).rgb;
 vec3 chaff=texture2D(swardDiffuse,vec2(-fine.y,fine.x)*.57).rgb;
 vec3 patch9=texture2D(swardDiffuse,coord/31.).rgb;
 float wet=smoothstep(.08,.162,patch9.g+wide.g*.138);
 float micro=texture2D(meadow,coord*.71).g;
 float extent=texture2D(sunField,coord/500.+.5).a;
 float grove=texture2D(granite,(coord+6.2*(wide.gb-.3))*.033).r;
 float tufts=smoothstep(.18,.55,grove*.59+micro*.32+blade.r*.47);
 float granule=(blade.g-.099)*3.+(chaff.r-.10)*1.85+(grit.g-.31)*.35;
 float edgeMask=smoothstep(.02,.81,side9.r+granule*.42+.42*(wide.g-.24));
 edgeMask=max(edgeMask,zone*(1.-smoothstep(.0,.83,border+granule*.58)));
 vec3 lawn=mix(blade,chaff,.29)*mix(vec3(.48,1.36,.56),vec3(1.05,1.77,.65),wet);
 lawn*=vec3(.87,.82,.87)*(.68+.6*wide.g+.57*granule);
 lawn*=mix(vec3(.59,.81,.75),vec3(1.58,1.33,1.13),tufts);
 float worn=smoothstep(.33,.865,extent+granule*.31+(micro-.24)*.74);
 lawn=mix(lawn,vec3(.205,.172,.076)*(.4+micro*1.58),smoothstep(.53,.87,grove+granule*.33)*.54);
 vec3 soil=mix(vec3(.118,.083,.054),vec3(.416,.361,.272),grit.r)*(.56+1.72*turf);
 float bank=1.-smoothstep(-1.28,.08,site.y+granule*.37);
 float waterline=1.-smoothstep(-1.29,-.78,site.y+granule*.22);

 // Regional swathes, gravel breaks and narrow areas of shorter turf around buildings.
 vec2 drift=vec2(.45*coord.x-.89*coord.y,.89*coord.x+.45*coord.y);
 float swath=texture2D(meadow,drift*vec2(.013,.029)+.135*patch9.rg).r;
 float heath=texture2D(swardDiffuse,vec2(coord.x-coord.y,coord.x+coord.y)*.0196).g;
 float moisture=smoothstep(.077,.224,heath*.89+swath*.42);
 float pasture=smoothstep(.13,.5,swath*.88+wide.r*.35+heath*.27);
 float crest=smoothstep(.12,.28,chaff.g+blade.g*.65);
 float meadowSeed=clamp(.19+1.86*patch9.r+swath*.65+grove*.29,0.,1.);
 vec3 hay=mix(vec3(.121,.112,.049),vec3(.215,.204,.080),crest);
 vec3 fresh=mix(vec3(.032,.067,.027),vec3(.099,.162,.046),crest);
 vec3 matGrass=mix(fresh,hay,pasture*(1.-.73*moisture));
 matGrass*=.63+clamp(.39*granule+blade.r*1.14+micro*.83,.0,.87);
 matGrass*=mix(vec3(1.,.94,.76),vec3(.61,.91,.85),moisture);
 lawn=mix(lawn*vec3(.62,.85,.77),matGrass,.77);
 float heather=smoothstep(.16,.34,grove*.6+patch9.r*.52+blade.r*.27);
 lawn*=mix(vec3(.64,.77,.71),vec3(1.33,1.19,1.02),heather);
 float outcrop=smoothstep(.55,.78,grove*.71+patch9.g*.66+micro*.38+swath*.28);
 lawn=mix(lawn,soil,clamp(outcrop*.87,0.,.78));
 float clipping=max(max(worn,edgeMask),max(bank,zone*hard));
 float longGrass=clamp(.13+heather*.5+meadowSeed*.66,.18,1.);
 float borderField=texture2D(meadow,drift*.096+swath*.17).r;
 float flock=smoothstep(.113,.31,borderField*.68+heath*.79+chaff.r*.18);
 float brighter=smoothstep(.038,.19,texture2D(swardDiffuse,drift*.14).r);
 lawn*=mix(vec3(.78,.87,.94),vec3(1.11,1.12,1.),flock)*(.96+.15*brighter);
 lawn=meadowRelief(lawn,site,mix(.053,.229,longGrass)*(.6+.58*flock)*(1.-clipping*.78),1.-max(clipping,outcrop),flock*.84+heather*.12);


 vec3 dry=mix(lawn,soil,max(worn,max(edgeMask,bank)));
 // Fine gravel bar above the water, with a discontinuous edge.
 dry=mix(dry,turf*vec3(.896,.91,.848),bank*min(1.,.65+micro));
 dry*=1.-.29*extent;
 dry=mix(dry,vec3(.056,.042,.03)*(.37+3.9*turf),waterline*.91);
 float pavers=zone*hard;
 col9=mix(dry,gravel*vec3(.86,.947,1.11),pavers);
 col9*=footLight(site)*(.97-.11*side9.g);
 col9*=mix(1.,.39+.61*smoothstep(-.04,.91,margin),zone);
 #ifdef DETAIL_NORMAL
   vec2 leafNormal=texture2D(swardnor_gl,fine).xy*2.-1.;
   grad9=vec3(leafNormal.x,0.,-leafNormal.y)*.64*(1.-pavers)*(1.-bank);
 #endif
 #ifdef DETAIL_ROUGH
   rough9=.53+.45*texture2D(swardRough,fine).r;
 #endif
 bump9=mix(.017*granule+.009*micro,.004*fleck-.004*cut,pavers);
}

diffuseColor.rgb=col9;
`;
function skin(old,maps,grass){
 const m=grass?old.clone():new T.MeshStandardMaterial();
 m.userData.owned=true;
 m.customProgramCacheKey=()=>grass?'annex-footpath-1':'annex-stone-1';
 m.onBeforeCompile=s=>{
  for(const [key,value] of Object.entries(maps))s.uniforms[key]={value};
  s.vertexShader='varying vec3 site;'+(grass?'':'attribute float finish;flat varying float kind;')+'\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=(modelMatrix*vec4(position,1.)).xyz;'+(grass?'':'kind=finish;'));
  s.fragmentShader=extraUniforms(maps,s)+materialCode.replace('uniform float kind;',grass?'const float kind=7.;':'flat varying float kind;')+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',surface)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rough9;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal9;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 a9=dFdx(-vViewPosition),b9=dFdy(-vViewPosition);
    vec3 rx9=cross(b9,normal),ry9=cross(normal,a9);
    float det9=dot(a9,rx9);
    vec3 slope9=(rx9*dFdx(bump9)+ry9*dFdy(bump9))*sign(det9)/max(1.e-8,abs(det9));
    normal=adjustNormal(normalize(normal-slope9/(1.+length(slope9)*2.8)),grad9);`);
 };
 return m;
}
export function dress(root,annex,park,tier,blocks){
 const info=window.__annex={tier,loaded:0,changed:0,trees:0};
 const types={c5d3d5:1,b1ac9c:3,a86841:4,e2aa62:5,'324349':6,'52605e':6};
 const boxes=annex.filter(o=>o.isMesh&&o.geometry.type==='BoxGeometry'&&o.visible);
 if(root.userData.obstacles.length!==624||annex.filter(o=>o.isMesh).length!==524)return;
 const selected=boxes.map(o=>{
   const {width:w,height:h,depth:d}=o.geometry.parameters;
   const k=o.material.emissive?.getHex()?0:types[o.material.color.getHexString()]||(w===38&&d===27&&h===.1?2:0);
   return {o,k,w,h,d};
 }).filter(a=>a.k);
 info.count=selected.length;if(selected.length!==485||!selected.some(a=>a.k===1&&a.w===38&&a.d===27&&a.o.position.x===137&&a.o.position.z===30))return;
 const maps={contact:contacts(selected,tier==="fast")};
 for(const [name,path] of Object.entries({cliff:'sky.webp',granite:'stone.jpg',meadow:'turf.webp'})){
  const map=new T.TextureLoader().load(new URL('art/'+path,import.meta.url).href,()=>info.loaded++,undefined,()=>info.error=path);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=tier==='fast'?1:4;
  maps[name]=map;
 }
 // Bake original vertex positions and normals once, no new footprint.
 const pos=[],normal=[],style=[],ind=[],v=new T.Vector3();
 for(const {o,k} of selected){
   o.updateMatrix();
   const g=o.geometry,base=style.length,n=new T.Matrix3().getNormalMatrix(o.matrix);
   for(let i=0;i<g.attributes.position.count;i++){
    v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrix);pos.push(v.x,v.y,v.z);
    v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n);normal.push(v.x,v.y,v.z);style.push(k);
   }
   for(const i of g.index.array)ind.push(base+i);
 }
 const g=new T.BufferGeometry();
 for(const [name,array,count] of [['position',pos,3],['normal',normal,3],['finish',style,1]])g.setAttribute(name,new T.Float32BufferAttribute(array,count));
 g.setIndex(ind);
 const batch=new T.Mesh(g,skin(null,maps,false));
 batch.name='Annex / existing surfaces';batch.userData.noMerge=true;batch.receiveShadow=batch.castShadow=true;
 info.changed=selected.length;info.vertices=style.length;
 let delta=0;
 for(let i=0;i<pos.length;i++)delta=Math.max(delta,Math.abs(pos[i]-g.attributes.position.array[i]));
 info.maxDeviation=delta;
 for(const {o} of selected)root.remove(o);
 root.add(batch);
 const trees=grove(root,park,tier,info);
 maps.fringe=verge(root,trees,tier,info);
 summerCache(root,annex,blocks,trees,maps,tier,info);
 valley(root,maps,tier,info);
 localPaving(root,maps,info);
 plaque(annex,info);
 enhanceRiver(root,maps,tier,info);
 ridge(root,maps,info);
 const tiles=root.children.filter(o=>o.userData.backgroundSurface&&o.geometry?.parameters?.width===125);
 if(tiles.length===16){
  const lawn=skin(tiles[0].material,maps,true);
  // Replace the old tint and painted occlusion. Avoid multiplying two shadows.
  lawn.vertexColors=false; lawn.aoMapIntensity=.43;
  for(const o of tiles)o.material=lawn;
 }
 info.tiles=tiles.length;
 batch.material.addEventListener('dispose',()=>{
   for(const map of Object.values(maps))map.dispose();
 });
 kerbs(root,maps,info);
 if(blocks) streets(root,blocks,maps,info);
}
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
const radial=(a,r,h)=>V(Math.cos(a)*r,h,Math.sin(a)*r);
function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);}

// Original cutout artwork. Independent PRNG: keep every branch and LOD transform.
function summerSprigs(geometry,fast){
 const c=document.createElement('canvas'); c.width=c.height=512;
 const g=c.getContext('2d'),rand=seed(29801);
 function stroke(a,b,x,y,w,col){
   g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.stroke();
 }
 function leaflet(x,y,dx,dy,width){
   const len=Math.hypot(dx,dy),s=(rand()-.5)*.18*len;
   g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
   const rib=t=>4*t*(1-t)*s;
   const bulge=t=>Math.pow(Math.max(0,Math.sin(Math.PI*t)),.78)*width*(1.1-.24*t);
   stroke(-1,0,len*.21,rib(.21),2.7,'#b1a375');
   g.translate(len*.11,0);
   const L=len*.89;
   const light=rand()>.43?1:-1;
   for(const side of [-1,1]){
     const h=width*side,lit=side===light;
     const grad=g.createLinearGradient(0,0,L*.42,h);
     grad.addColorStop(0,lit?'#a3b06e':'#748071');
     grad.addColorStop(.56,lit?'#f4f9cb':'#b3c39f');
     grad.addColorStop(1,lit?'#ffffed':'#dee5bc');
     g.fillStyle=grad;g.beginPath();g.moveTo(0,0);
     for(let j=1;j<=26;j++){
       const t=j/26;
       g.lineTo(t*L,rib(t)+side*bulge(t)*(j%2?.89:.99+.05*rand()));
     }
     g.quadraticCurveTo(L*.5,s*2-side*1.65,0,0);g.fill();
     for(let j=1;j<=5;j++){
       const t=j*.13,u=t+.19;
       stroke(t*L,rib(t),u*L,rib(u)+side*bulge(u)*.88,.86,'#faffcb88');
     }
   }
   g.lineWidth=1.5;g.strokeStyle='#eff5bad6';g.beginPath();g.moveTo(0,0);
   g.quadraticCurveTo(L*.5,s*2,L,0);g.stroke();g.restore();
 }
 for(let n=0;n<4;n++){
   g.save();g.translate((n%2)*256,128+Math.floor(n/2)*256);
   stroke(0,0,95,0,5,'#c2a46b');stroke(89,0,201,0,3,'#d3bc86');
   for(const side of [-1,1]){
     for(const [x,reach,h,w] of [[22,58,46,14],[54,63,89,20],[91,48,87,21],[127,47,59,16],[163,41,31,12]]){
       leaflet(x+rand()*8,0,reach+rand()*7,side*h*(.94+.14*rand()),w*(1.10+.26*rand()));
     }
   }
   leaflet(167,0,82,rand()*10-5,16);g.restore();
 }
 const uv=new Float32Array(geometry.attributes.position.count*2);
 const pairs=[[0,128],[123,0],[123,128],[123,0],[256,128],[123,128],[0,128],[123,128],[123,256],[123,256],[123,128],[256,128]];
 for(let i=0;i<uv.length;i+=24){
   const n=Math.floor(rand()*4);
   for(let j=0;j<12;j++){
     const [x,y]=pairs[j];uv[i+j*2]=((n%2)*256+x)/512;uv[i+j*2+1]=1-(Math.floor(n/2)*256+y)/512;
   }
 }
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
 const map=branchMap(c,true);map.anisotropy=fast?1:4;
 return map;
}
function furrows(ctx){
 const r=seed(57406);
 ctx.save();ctx.lineJoin='round';
 for(let n=0;n<690;n++){
   const x=r()*384,y=r()*875-105,w=.6+4*r()**2,L=9+96*r()**2;
   ctx.beginPath();ctx.moveTo(x,y);
   for(let i=1;i<=6;i++) ctx.lineTo(x+w*(r()-.5)+2*Math.sin(y+i*.7),y+L*i/6);
   ctx.strokeStyle='#30211465';ctx.lineWidth=w;ctx.stroke();
   ctx.translate(w*.7,0);ctx.lineWidth=w*.39;ctx.strokeStyle='#dfd2bc5c';ctx.stroke();ctx.translate(-w*.7,0);
 }
 ctx.restore();
}
// Preserve nonblack RGB under zero alpha before filtering and mip creation.
// Native canvas textures otherwise interpolate toward transparent black.
function branchMap(c,sprig){
 const w=c.width,h=c.height;
 const raw=c.getContext('2d').getImageData(0,0,w,h).data;
 const pixels=new Uint8Array(raw.length);
 for(let y=0;y<h;y++)pixels.set(raw.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);
 const [r,g,b]=sprig?[206,220,179]:[72,96,47];
 for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]<8){pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;}
 }
 const map=new T.DataTexture(pixels,w,h,T.RGBAFormat);
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
 return map;
}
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
  for(let i=0;i<640;i++){
    const y=r()*768;
    ctx.fillStyle=y>610?'#41462bb0':'#d2cfaa64';
    ctx.fillRect(r()*384,y,r()*6,r()*4);
  }
  furrows(ctx);
  const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;map.anisotropy=fast?1:4;
  const put=(v,u,t,b)=>{P.push(v.x,v.y,v.z);C.push(b,b,b);UV.push(u,t);};
  const trunk=V(x,0,55),S=x===119?1:.88;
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
    for(let j=0;j<(fast?3:5);j++){
      const fork=j<4?knee.clone().lerp(joint,j/4):joint.clone().lerp(apex,(j-4)/3);
      const a=d+(j%2?1:-1)*(.39+1.36*r());
      const bent=fork.clone().add(radial(a,.33+.57*r(),.5*r()));
      const tip=bent.clone().add(radial(a-.27,.2+.31*r(),.58*r()+.06));
      limb([fork,bent,tip],[.029,.013,.003],3);
      const tone=(x===119?['#71883e','#94a54c','#91a65c','#496c36']:['#547949','#728e42','#92ae69','#476238'])[Math.floor(r()*4)];
      for(let k=0;k<(fast?3:detail?6:4);k++){
        const o=bent.clone().lerp(tip,r()),ang=a+k*2.4;
        const end=o.clone().add(radial(ang,(.31+.42*r())*(fast?1.17:1),r()*.83-.42));
        limb([o,end],[.011,.003],3);
        const light=(.3+.074*end.y)*(.57+.54*r())*(1-.2*Math.cos(ang));
        const n=fast?4:detail?6:5;
        for(let m=0;m<n;m++){
          const point=o.clone().lerp(end,m/n);
          const len=(.11+.147*r())*(fast?2.08:1.55);
          blade(point,ang+m*2.4,len,len*(.29+.18*r()),tone,light*(.57+r()*.83));
        }
      }
    }
  }
  for(let i=0;i<64;i++){
    const a=i*2.4,p=trunk.clone().add(radial(a,.33+.73*r(),.081));
    for(let j=0;j<4;j++)blade(p,j*2.4+i,.08+.18*r(),.046,'#758335',.42+r()*.54);
  }
  for(const [points,colours,uv] of [[P,C,UV],[leaves,tints,null]]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
      map:uv?map:summerSprigs(g,fast),alphaTest:uv?0:.14});
    if(!uv){mat.userData.sprigs=true;mat.color.setRGB(1.32,1.34,1.19);}
    mat.userData.owned=true;
    const mesh=new T.Mesh(g,mat);mesh.name=uv?'Кора':'Летняя крона';mesh.userData.noMerge=true;root.add(mesh);
  }
}
// Bake the actual ground-floor support footprints. No gameplay data needed.
function contacts(boxes,fast){
 const size=fast?256:512,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
 ctx.scale(size/38,size/27);ctx.translate(-118,-16.5);
 for(const {o,w,h,d} of boxes){
   const {x,y,z}=o.position;
   if(y-h/2>.19||h<.22||w>30)continue;
   ctx.fillStyle='#302821';
   ctx.shadowBlur=size/96;ctx.shadowColor='rgba(17,10,0,.93)';
   ctx.fillRect(x-w/2,z-d/2,w,d);
   ctx.shadowBlur=size/27;ctx.shadowColor='rgba(17,10,0,.67)';
   ctx.fillRect(x-w/2,z-d/2,w,d);
 }
 const t=new T.CanvasTexture(canvas);t.flipY=false;t.anisotropy=2;
 return t;
}
// Static canopy projections from the same seeded branch and blade mesh.
// No per-frame texture generation. Curved clusters keep depth at mid distance.
function crownSprite(parts,angle){
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d'),brush=new T.Color();
 g.translate(256,508);g.scale(61,-61);g.lineJoin='round';
 for(const part of parts){
  const {position:p,color:k}=part.geometry.attributes;
  for(let i=0;i<p.count;i+=3){
    g.beginPath();
    for(let j=i;j<i+3;j++)g.lineTo(p.getX(j)*Math.cos(angle)+p.getZ(j)*Math.sin(angle),p.getY(j));
    g.closePath();
    brush.fromBufferAttribute(k,i).multiplyScalar(1.34);
    const isBark=!part.material.userData.sprigs;
    if(isBark)brush.multiply(new T.Color('#705847'));
    g.fillStyle=g.strokeStyle=brush.getStyle();
    g.lineWidth=isBark?.016:.052;g.fill();g.stroke();
  }
 }
 return branchMap(c,false);
}
function lobes(n){
 const pts=[],uv=[],tints=[];
 for(let j=0;j<n;j++){
   const angle=j*Math.PI/n;
   for(let row=0;row<(n===2?1:3);row++)for(let col=0;col<2;col++){
    for(const [i,k] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const u=(col+i)/2,v=(row+k)/(n===2?1:3);
      const x=(u-.5)*512/61,z=.54*Math.sin(v*4+j*7)*Math.sin(u*Math.PI);
      pts.push(x*Math.cos(angle)-z*Math.sin(angle),(v*512-4)/61,x*Math.sin(angle)+z*Math.cos(angle));
      uv.push(u,v);tints.push(.95,1,.95);
    }
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(tints,3));return g;
}
function grove(root,park,tier,info){
 const trees=[],original=root.children.slice(),parkSet=new Set(park.map(v=>v.x+','+v.z));
 const bounds=new T.Box3(),r=seed(32591);
 for(let i=0;i<original.length-2;i++){
   const [a,b,c]=original.slice(i,i+3);
   if(!a.userData.scenicBatch||a.geometry.type!=='CylinderGeometry'||a.geometry.parameters.height!==3.8)continue;
   if(!b.userData.scenicBatch||!c.userData.scenicBatch||b.geometry.type!=='IcosahedronGeometry'||c.geometry.type!=='IcosahedronGeometry')continue;
   const {x,z}=a.position;
   if(b.position.x!==x||b.position.z!==z||Math.abs(c.position.x-x)>2||Math.abs(c.position.z-z)>1.5)continue;
   const street=parkSet.has(x+','+z);
   const y=street?.09:a.position.y-1.8*a.scale.y;
   bounds.makeEmpty();
   for(const m of [a,b,c]){
     m.updateMatrix();m.geometry.computeBoundingBox();
     bounds.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix));
   }
   const height=bounds.max.y-y,rad=Math.min(bounds.max.x-x,x-bounds.min.x,bounds.max.z-z,z-bounds.min.z);
   if(rad<.2||height<1)continue;
   trees.push({x,y,z,rad,height,street,angle:r()*6.28,tint:new T.Color().setRGB(.66+r()*.49,.72+r()*.35,.62+r()*.49)});
   root.remove(a,b,c);i+=2;
 }
 info.trees=trees.length;info.street=trees.filter(t=>t.street).length;
 if(!trees.length)return;
 const group=new T.Group();
 maple(group,119,tier==='fast',false);
 let R=0,H=0;
 for(const p of group.children){
   const g=p.geometry;g.translate(-119,0,-55);
   const v=g.attributes.position;
   for(let i=0;i<v.count;i++){
    R=Math.max(R,Math.hypot(v.getX(i),v.getZ(i)));
    H=Math.max(H,v.getY(i));
   }
 }
 const lod=new T.LOD();lod.name='Alleys / distance groups';lod.userData.noMerge=true;
 const batches=[];
 function batch(g,m){
  const b=new T.InstancedMesh(g,m,trees.length);
  b.frustumCulled=false;b.userData.noMerge=true;b.count=0;
  b.instanceMatrix.setUsage(T.DynamicDrawUsage);lod.add(b);batches.push(b);
 }
 for(const p of group.children)batch(p.geometry,p.material);
 for(const n of [4,2]){
  const m=new T.MeshBasicMaterial({map:crownSprite(group.children,n*.81),alphaTest:.49,side:T.DoubleSide,vertexColors:true});
  m.userData.owned=true;batch(lobes(n),m);
 }
 const clip=new T.Frustum(),vp=new T.Matrix4(),eye=V(),a=new T.Object3D(),ball=new T.Sphere();
 const near=tier==='fast'?10:tier==='detail'?25:17,mid=tier==='fast'?39:tier==='detail'?85:60;
 for(const t of trees){
   t.matrices=[0,1].map(j=>{
     a.position.set(t.x,t.y+(j?t.height*4/512:0),t.z);a.rotation.y=t.angle;
     const w=t.rad/(j?4.32:R);a.scale.set(w,t.height/(j?512/61:H),w);a.updateMatrix();return a.matrix.clone();
   });
 }
 lod.update=function(camera){
   clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   eye.setFromMatrixPosition(camera.matrixWorld);
   for(const b of batches)b.count=0;
   function put(idx,t){
    const b=batches[idx],i=b.count++;
    b.setMatrixAt(i,t.matrices[idx>1?1:0]);b.setColorAt(i,t.tint);
   }
   for(const t of trees){
    ball.center.set(t.x,t.y+t.height*.5,t.z);ball.radius=Math.hypot(t.height*.5,t.rad);
    if(!clip.intersectsSphere(ball))continue;
    const distance=eye.distanceTo(ball.center)*6.6/t.height;
    t.level=distance<near?0:distance<mid?1:2;
    if(distance<near){put(0,t);put(1,t);}
    else put(distance<mid?2:3,t);
   }
   for(const b of batches){b.visible=b.count>0;b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;}
   info.nearest=trees.find(t=>t.x===119&&t.z===55)?.level;
   info.lod=[batches[0].count,batches[2].count,batches[3].count];
 };
 info.cost=[batches.slice(0,2).reduce((n,b)=>n+b.geometry.attributes.position.count/3,0),48,8];
 root.add(lod);
 return trees;
}
// Retain all 384 radial samples and the existing perimeter seam. The remote
// ridges only receive a new profile/UVs. No modification of the terrain mesh.
function ridge(root,maps,info){
 const m=root.children.find(o=>o.name==='Хребет'&&o.geometry?.attributes.position.count===3072);
 if(!m)return;
 const g=m.geometry,p=g.attributes.position,tex=[],r=seed(555);
 const crest=[.084,.093,.077,.106,.118,.147,.211,.25,.287,.356,.369,.386,.394,.411,.426,.431,.44,.421,.418,.409,.405,.407,.428,.447,.453,.469,.462,.451,.391,.336,.31,.279];
 const heights=[0,.07,.146,.195,.255,.52,.79,1];
 for(let i=0;i<384;i++){
   const a=i*2*Math.PI/384;
   const u=.135+.81*(1-Math.abs((i/96+.34)%2-1)),j=u*31,l=Math.floor(j);
   const top=T.MathUtils.lerp(crest[l],crest[l+1],j-l)-.048;
   const h=9+top*238+11*Math.sin(7*a)+4*Math.sin(23*a)+3.2*Math.sin(49*a)+3*r();
   const y0=p.getY(i*8);
   for(let k=0;k<8;k++){
     const f=heights[k];
     if(k)p.setY(i*8+k,y0*(1-f)+h*f+Math.sin(Math.PI*f)*(3*Math.sin(a*17+k)+6*Math.cos(a*4+k))+(k===2?10+6*Math.sin(9*a):k===3?-4:0));
     tex.push(u,.115+f*(top-.115),f);
   }
 }
 p.needsUpdate=true;g.computeBoundingSphere();g.computeVertexNormals();
 g.setAttribute('ridgeUV',new T.Float32BufferAttribute(tex,3));
 m.material=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{scarp:{value:maps.scarp},ridgeMap:{value:maps.cliff},land:{value:maps.meadow},face:{value:maps.granite}},
  vertexShader:`attribute vec3 ridgeUV; varying vec3 uv9,W,N;
  void main(){uv9=ridgeUV;W=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D scarp,ridgeMap,land,face;varying vec3 uv9,W,N;
  void main(){

    // Projection on the radial wall. Angular phase repeats across its seam.
    float theta=atan(W.z,W.x)/6.28318530718;
    float h=uv9.z;
    vec2 uv=vec2(theta*17.,W.y*.0079);
    vec3 outcrop=texture2D(scarp,uv+vec2(.05*sin(uv.y*5.),sin(theta*144.513262)*.057)).rgb;
    float groove=texture2D(scarp,vec2(uv.x*3.,uv.y*2.7)+outcrop.rg*.072).g;
    vec3 plate=texture2D(ridgeMap,uv9.xy).rgb;
    float cloud=smoothstep(.26,.46,plate.b);
    plate=mix(plate,vec3(.12,.165,.20),cloud);
    vec3 n=normalize(N); if(dot(n,cameraPosition-W)<0.)n=-n;
    float sun=clamp(dot(n,normalize(vec3(-.69,.99,.43))),0.,1.);
    float lum=dot(plate,vec3(.30,.54,.16));
    float stone=clamp(.02+outcrop.g*.74+groove*.23+lum*.46,.028,.48);
    vec3 cliffColor=mix(vec3(.47,.59,.65),vec3(1.15,1.06,.92),sun)*stone;
    vec2 woodUv=vec2(theta*49.,W.y*.064);
    float spire=texture2D(land,woodUv).g;
    float grove=texture2D(land,vec2(uv.x,uv.y*.8)+outcrop.gb*.4).r;
    float pine=clamp(.46+spire*2.14+groove*.59,.52,1.6);
    vec3 canopy=mix(vec3(.016,.047,.034),vec3(.103,.133,.067),smoothstep(.066,.38,grove+spire*.29))*pine;
    float flank=.41+.098*sin(theta*56.5487)+.043*sin(theta*194.7787)+.19*grove+.074*spire;
    float ravine=clamp((outcrop.r*.44+groove*.43+spire*.67),.0,1.);
    float high= smoothstep(flank-.088,flank+.18,h+.30*ravine-.13);
    vec3 upper=mix(canopy*vec3(.96,1.07,1.09)*(.7+.43*sun),cliffColor,high);
    float shelves=.18+.042*sin(theta*106.81415)+.098*grove+.046*spire;
    float low=1.-smoothstep(shelves-.087,shelves+.09,h+groove*.061);
    vec3 nearer=canopy*vec3(.77,.94,.75)*(.64+.82*sun);
    float haze=.049+.079*smoothstep(220.,640.,distance(cameraPosition,W))+.06*smoothstep(.28,.92,h);
    vec3 sky=vec3(.54,.691,.834);
    vec3 slope=mix(mix(upper*vec3(.71,.82,.92),sky,haze),mix(nearer,sky,.063),low);
    float aerial=.5+.5*sin(theta*18.84955+1.1);
    slope*=vec3(.88,.96,1.)*(.87+.16*aerial);
    slope=mix(slope,sky,.025+.016*(1.-sun));
    gl_FragColor=vec4(slope,1.);

    #include <colorspace_fragment>
  }`
 });
 m.material.userData.owned=true;info.ridge=p.count;
}
// Grass edge and soft tree shadow masks, generated from visible road meshes.
function verge(root,trees,tier,info){
 const c=document.createElement('canvas'),n=tier==='fast'?512:1024;
 c.width=c.height=n;
 const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,n,n);
 ctx.translate(n*.5,n*.5);ctx.scale(n/500,n/500);
 let roads=0;
 for(const o of root.children){
   if(!o.userData.groundDetail||!o.geometry.parameters)continue;
   const {width:w,height:h,depth:d}=o.geometry.parameters;
   if(h!==.24||Math.max(w,d)<100)continue;
   roads++;
   const side=w>d?1.04:.46;
   for(let j=6;j>=0;j--){
     const a=j*.25+side;ctx.fillStyle='rgb('+Math.round(255*(1-j/7))+',0,0)';
     ctx.fillRect(o.position.x-w/2-a,o.position.z-d/2-a,w+2*a,d+2*a);
   }
 }
 info.roads=roads;
 ctx.globalCompositeOperation='lighter';
 for(const {x,y,z,height:h,rad} of trees){
   ctx.save();ctx.translate(x+h*.34,z-h*.21);ctx.rotate(-.59);ctx.scale(rad*1.85,rad*1.07);
   const f=ctx.createRadialGradient(0,0,.2,0,0,1);f.addColorStop(0,'#00fc00');f.addColorStop(.71,'#00b300');f.addColorStop(1,'black');
   ctx.fillStyle=f;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 const map=new T.CanvasTexture(c);map.flipY=false;return map;
}
// Reuse the same kerb volumes. World-aligned expansion joints do not change
// any pavement height, road width, line marking or collision surface.
function kerbs(root,maps,info){
 const bars=root.children.filter(o=>{
   const g=o.geometry?.parameters;
   return o.isMesh&&g?.height===.168&&g?.depth===.72&&o.position.y===.066;
 });
 const slabs=root.children.filter(o=>{
   const g=o.geometry?.parameters;return o.isMesh&&g?.height===.174&&g?.depth===1.63&&o.position.y===.059;
 });
 const all=bars.concat(slabs);
 info.edging=all.length;
 if(!all.length)return;
 const m=new T.MeshStandardMaterial({roughness:.89,color:0xffffff});
 m.userData.owned=true;
 m.onBeforeCompile=s=>{
  s.uniforms.paving={value:maps.granite};
  s.vertexShader='varying vec3 pavement;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    pavement=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`);
  s.fragmentShader=extraUniforms(maps,s)+'varying vec3 pavement; uniform sampler2D paving;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 uv=pavement.xz;
    float grit=texture2D(paving,uv*.48).r;
    float line=abs(fract(uv.x*.74)-.5);
    float aa=max(.002,fwidth(uv.x));
    float seam=(1.-smoothstep(.005,.009+aa,line))*min(1.,.036/aa);
    float wear=.65+.35*smoothstep(.01,.16,pavement.y);
    diffuseColor.rgb=vec3(.324,.307,.261)*(.48+1.66*grit)*(1.-.66*seam)*wear*footLight(pavement);`);
 };
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),m,all.length);
 const t=new T.Object3D();
 all.forEach((o,i)=>{
  const g=o.geometry.parameters;
  t.position.copy(o.position);t.scale.set(g.width,g.height,g.depth);t.updateMatrix();
  mesh.setMatrixAt(i,t.matrix);root.remove(o);
 });
 mesh.name='Мощение';mesh.userData.noMerge=true;mesh.userData.groundDetail=true;root.add(mesh);
}
// Existing opaque building shells only. uv in metres, flat metadata per face.
function streets(root,blocks,maps,info){
 if(blocks.length!==23)return;
 const groups=new Map(),families=[0,0,0,0,0,0];
 let maxDelta=0,surfaces=0;
 const mat=new T.MeshStandardMaterial({roughness:.76,metalness:0});
 mat.userData.owned=true;mat.customProgramCacheKey=()=> 'town-bays-2';
 mat.onBeforeCompile=s=>{
  s.uniforms.stone9={value:maps.granite};s.uniforms.land9={value:maps.cliff};
  s.vertexShader=`attribute vec4 finish9;
  attribute vec2 measure9;
  flat varying vec4 tags9;
  varying vec2 local9; varying vec3 world9;
  `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  local9=measure9; world9=position; tags9=finish9;`);
  s.fragmentShader=extraUniforms(maps,s)+`flat varying vec4 tags9;
  varying vec2 local9; varying vec3 world9; uniform sampler2D stone9,land9;
  float roll9(vec2 p){return fract(sin(dot(p,vec2(7.123,39.441)))*413.31);}
  float stripe9(float x,float w){float d=fwidth(x)+.00001;return (1.-smoothstep(w,w+d,abs(x)))*min(1.,2.*w/d);}
  float seam9(vec2 uv,float width){
    vec2 f=abs(fract(uv+.5)-.5);
    return max(stripe9(f.x,width),stripe9(f.y,width));
  }
  float edgeBox9(vec2 p,vec2 b){vec2 a=abs(p)-b;return 1.-smoothstep(.0,.002+fwidth(p.x)+fwidth(p.y),max(a.x,a.y));}
  `+s.fragmentShader.replace('#include <map_fragment>',`
  float kind9=tags9.x, fam=tags9.y, span=tags9.z, ht=tags9.w;
  vec2 p9=local9;float x9=p9.x,y9=p9.y;
  vec3 ray9=normalize(world9-cameraPosition);
  vec3 n9=normalize(cross(dFdx(world9),dFdy(world9)));
  vec3 reflected9=reflect(ray9,n9);
  vec3 view9=texture2D(land9,vec2(.5+atan(reflected9.x,reflected9.z)/6.283185,.43+asin(clamp(reflected9.y,-1.,1.))/3.14159)).rgb;
  view9=reflectionAt(world9,reflected9,view9,n9);
  vec2 stoneUV=kind9<2.?p9:world9.xz+vec2(.0,world9.y);
  vec3 patina=texture2D(stone9,stoneUV*.31).rgb;
  float sand=dot(patina,vec3(.3,.59,.11));
  float wash=texture2D(stone9,stoneUV*.087).g;
  float grain9=.53+1.06*sand+.32*wash;
  float rough9=.81,metal9=.0,lift=.003*sand;
  vec3 ink9=vec3(.24,.215,.19)*grain9;vec3 nudge9=vec3(0.);
  bool office=fam>3.5;
  vec3 brass9=vec3(.237,.142,.078);
  vec3 trim9=fam==1.?vec3(.134,.164,.161):vec3(.037,.053,.055);
  float planks=sin(x9*86.+sin(2.12*y9+5.*x9)*1.29);
  vec3 oak9=vec3(.281,.127,.058)*(.68+.13*planks+.39*sand+.31*roll9(vec2(floor(x9*6.),fam)));
  if(kind9<=1.){
    float floors=office?max(2.,floor(ht/3.5+.2)):3.;
    float floorH=ht/floors;
    float bays=office?floor(span/3.75+.5):max(3.,floor(span/3.4+.5));
    float width=span/bays;
    vec2 tile=vec2((x9+span*.5)/width,y9/floorH);
    vec2 id=floor(tile);float level=id.y;
    vec2 cell=(fract(tile)-.5)*vec2(width,floorH);
    float r=roll9(id+vec2(span,fam));
    float corner=span*.5-abs(x9);
    float base=1.-smoothstep(.30,.34,y9);
    // Trowelled render, stretcher bond, timber-lined bays, rainscreen.
    vec3 render9=(fam==0.?vec3(.65,.56,.429):fam==1.?vec3(.527,.547,.503):vec3(.545,.428,.287))*grain9;
    vec2 bonded=p9/1.40;
    vec3 brick9=texture2D(bakedClayDiffuse,bonded).rgb*vec3(.95,.848,.724)*(.76+.34*grain9);
    vec3 realStone=texture2D(masonryDiffuse,p9/3.).rgb;
 vec2 sheet=p9*vec2(.69,1.04);
    float cut=seam9(sheet,.009);
    vec3 mineral=vec3(.394,.364,.302)*grain9*(.82+.25*roll9(floor(sheet)))*(1.-.54*cut);
    bool red=fam==2.||(fam==0.&&level<1.);
    bool timber=(fam==3.&&level>1.)||(fam==1.&&mod(id.x,3.)==1.&&level>.5);
    ink9=red?brick9:timber?oak9*(1.-.47*stripe9(fract(x9*6.)-.5,.041)):render9;
    lift+=red?.006*brick9.g:.0;
    #ifdef DETAIL_NORMAL
     vec2 bn=texture2D(bakedClaynor_gl,bonded).xy*2.-1.;
     vec2 mn=texture2D(masonrynor_gl,p9/3.).xy*2.-1.;
     vec2 wNorm=red?bn*.75:level<1.?mn*.61:vec2(.0);
     nudge9=vec3(n9.z,0.,-n9.x)*wNorm.x+vec3(.0,wNorm.y,.0);
    #endif
    #ifdef DETAIL_ROUGH
     float br=texture2D(bakedClayRough,bonded).r;
     rough9=red?.43+.48*br:rough9;
    #endif
    if(!red&&level<.5)ink9=(vec3(.159,.152,.13)+realStone*1.1)*(.8+grain9*.29);
    if(office){
      ink9=fam==4.?mineral:mix(trim9,vec3(.099,.153,.162),.49)*grain9*(1.-.59*cut);
      lift-=.006*cut;
      if(mod(id.x,4.)==.0 && level>.5 && fam==4.)ink9=oak9;
      if(level<.5)ink9=trim9*grain9;
    }
    if(corner<.38)ink9=office?trim9:mineral;
    if(base>.0)ink9=mix(ink9,trim9*grain9,base);
    float edge=1.-smoothstep(.0,.32,floorH*.5-abs(cell.y));
    ink9*=1.-edge*.30;
    float band=stripe9(cell.y+floorH*.5-.094,.064);
    ink9=mix(ink9,fam==2.?render9:trim9,band*.81);
    // Distinct openings, optical recess within the existing facade.
    vec2 half9=vec2(width*(office?.436:fam==0.?.269:fam==1.?.32:.232),floorH*(office?.353:.302));
    vec2 bay=cell-vec2(0.,floorH*.027);
    float doorZone=kind9==0.?edgeBox9(vec2(x9,y9),vec2(office?3.08:1.52,2.67)):0.;
    float outer=edgeBox9(bay,half9+.108)*(1.-doorZone);
    vec2 tangent9=vec2(dot(ray9,vec3(n9.z,0.,-n9.x)),ray9.y);
    vec2 shift9=tangent9*.137/max(.31,abs(dot(n9,ray9)));
    vec2 inset=bay+shift9;
    float open9=edgeBox9(bay,half9)*edgeBox9(inset,half9);
    float pane=edgeBox9(inset,half9-.052)*open9;
    float recess=clamp((inset.y-bay.y)*4.+.5,.12,.88);
    vec3 lining=mix(mineral*.81,trim9,recess);
    ink9=mix(ink9,mix(lining,trim9,open9),outer);
    float stile=stripe9(inset.x+(fam==1.?.21:.0),.026);
    if(office)stile=max(stripe9(abs(inset.x)-half9.x*.38,.033),.0);
    float bar=stripe9(inset.y-half9.y*.52,.027);
    vec3 glass=paneRoom(inset,half9,ray9,n9,r,view9,office);
    float b9=roll9(id.yx+vec2(16.+fam,span));
    float blinds=step(.52,b9)*smoothstep(half9.y*(1.78-2.03*b9),half9.y*(1.78-2.03*b9)+.021,inset.y);
    float slat=.8+.17*sin(93.*inset.y)*(1.-smoothstep(.022,.067,fwidth(inset.y)));
    glass=mix(glass,slat*vec3(.26,.226,.182)+view9*.077,blinds*.63);
    glass*=.49+.51*smoothstep(.0,.27,half9.y-inset.y);
    glass+=vec3(.026,.065,.094)*pow(1.-abs(dot(n9,ray9)),3.);
    float clear9=outer*pane*(1.-max(stile,bar));
    ink9=mix(ink9,glass,clear9);rough9=mix(rough9,.236,clear9);nudge9*=1.-outer;
    lift=mix(lift,.0,outer);
    float sill9=edgeBox9(vec2(bay.x,bay.y+half9.y+.151),vec2(half9.x+.19,.052))*(1.-doorZone);
    ink9=mix(ink9,office?brass9:vec3(.449,.405,.331),sill9);
    if((fam==0.||fam==2.)&&level>.5&&corner>.49){
      float shutter=edgeBox9(vec2(abs(bay.x)-half9.x-.302,bay.y),vec2(.18,half9.y+.079));
      ink9=mix(ink9,(fam==2.?vec3(.06,.112,.093):oak9)*(.86+.12*sin(96.*bay.y)),shutter);
    }
    float stain=(1.-smoothstep(.0,.62,y9))*(.32+wash);
    float eaves=.31+.69*smoothstep(.0,.90,ht-y9);
    float over=1.-smoothstep(.12,.78,floorH*.5-cell.y);
    float break9=smoothstep(0.,.07,corner);
    float shadow9=max(over*.45,.37*(1.-break9));
    ink9*=mix(vec3(1.),vec3(.23,.32,.44),shadow9);
    // Recessed travertine band / shadow of architrave
    if(office){
     float top=1.-smoothstep(.0,.098,abs(bay.y-half9.y-.182));
     ink9=mix(ink9,trim9*grain9,top);
     ink9*=.62+.38*smoothstep(.0,.31,abs(bay.y-half9.y-.185));
    }
    ink9*=eaves*(1.-.55*stain)*(.89+.11*smoothstep(.0,.31,corner));
    if(kind9==0.)ink9*=1.-.56*edgeBox9(vec2(x9-.38,y9-2.34),vec2(office?2.5:1.2,.21));
  }else if(kind9==2.){
    vec2 roof9=world9.xz;
    float rib=stripe9(fract(roof9.y*1.77)-.5,.031);
    vec2 pitch=roof9*vec2(3.9,3.1);
    pitch.y+=.5*mod(floor(pitch.x),2.);
    float joint=seam9(pitch,.036);
    if(fam==0.||fam==3.){
      ink9=(fam==0.?vec3(.208,.077,.049):vec3(.116,.102,.09))*grain9*(.64+.58*roll9(floor(pitch)))*(1.-joint*.56);
      lift-=joint*.007;
    }else{
      metal9=.39;rough9=.56;ink9=trim9*(.6+.33*grain9+rib*.64);lift+=rib*.006;
    }
   if(n9.y<-.1){
      float groove=stripe9(fract(world9.z*6.8)-.5,.035);
      ink9=vec3(.119,.074,.041)*grain9*(.84+.3*wash)*(1.-.52*groove);
      metal9=.0;rough9=.81;
    }
  }else if(kind9==3.){
    vec2 a9=vec2(x9,y9-1.25);
    float joint=max(stripe9(x9,.043),stripe9(a9.y-.69,.039));
    float surround=max(step(span*.5-.106,abs(x9)),step(2.39,y9));
    float trimLine=max(stripe9(abs(x9)-.868,.032),stripe9(y9-.19,.039));
    ink9=mix(view9*.224+vec3(.012,.032,.048),trim9,max(surround,max(joint,trimLine)));
    ink9*=.42+.58*smoothstep(1.68,2.41,2.7-y9+.92);
    ink9+=brass9*.8*stripe9(y9-.116,.023);
    ink9=mix(ink9,brass9,edgeBox9(vec2(abs(x9)-.119,a9.y),vec2(.019,.241)));
    rough9=.33;
  }else{
    ink9=(kind9==4.?trim9:vec3(.334,.307,.245))*grain9;
    if(kind9==4.)metal9=.31;
  }
  diffuseColor.rgb=ink9;
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rough9;')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal9;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 a0=dFdx(-vViewPosition),b0=dFdy(-vViewPosition);
     vec3 a1=cross(b0,normal),b1=cross(normal,a0);
     float det=dot(a0,a1);
     vec3 sl=(dFdx(lift)*a1+dFdy(lift)*b1)*sign(det)/max(.000001,abs(det));
     normal=adjustNormal(normalize(normal-sl/(1.+3.2*length(sl))),nudge9);`);
 };
 blocks.forEach(({x,z,w,d,h,type,nodes},i)=>{
   const home=!type.startsWith('office');
   const family=home?(i+Math.floor(i/4))%4:4+i%2;
   families[family]++;
   const key=Math.floor(x/110)+'/'+Math.floor(z/106);
   if(!groups.has(key))groups.set(key,{P:[],N:[],M:[],F:[],I:[]});
   const {P,N,M,F,I}=groups.get(key);
   const bottom=nodes[0].position.y-h*.5;
   nodes.forEach((o,j)=>{
     const g=o.geometry,dim=g.parameters,v=new T.Vector3(),n=new T.Vector3(),base=P.length/3;
     o.updateMatrix();
     const norm=new T.Matrix3().getNormalMatrix(o.matrix);
     const roof=dim.height===.47||dim.height===.32;
     const entry=(dim.height===2.5&&dim.depth===.1)||(dim.height===2.7&&dim.depth===.12);
     const kind=j<4?(j===0?0:1):roof?2:entry?3:dim.height<.25||o.userData.facadeTrim||dim.height>2.4?4:5;
     for(let k=0;k<g.attributes.position.count;k++){
       v.fromBufferAttribute(g.attributes.position,k);
       const u=v.x;
       v.applyMatrix4(o.matrix);P.push(v.x,v.y,v.z);
       n.fromBufferAttribute(g.attributes.normal,k).applyNormalMatrix(norm);N.push(n.x,n.y,n.z);
       M.push(u,v.y-bottom);F.push(kind,family,dim.width,h);
       maxDelta=Math.max(maxDelta,Math.abs(Math.fround(v.x)-v.x),Math.abs(Math.fround(v.y)-v.y),Math.abs(Math.fround(v.z)-v.z));
     }
     for(const idx of g.index.array)I.push(idx+base);
     surfaces++;root.remove(o);
   });
 });
 for(const {P,N,M,F,I} of groups.values()){
   const geo=new T.BufferGeometry();
   for(const [name,data,size] of [['position',P,3],['normal',N,3],['measure9',M,2],['finish9',F,4]])
     geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
   geo.setIndex(I);
   const m=new T.Mesh(geo,mat);m.name='Quartier';m.userData.noMerge=true;m.castShadow=m.receiveShadow=true;root.add(m);
 }
 info.quarter={families,groups:groups.size,surfaces,maxDelta};
}

// A height atlas projected along the client's summer key (-25,36,16).
// No renderer passes. R = buildings, G = broken canopy, B = ground contact.
function summerCache(root,annex,blocks,trees,maps,tier,info){
 const N=tier==='detail'?2048:tier==='auto'?1536:1024,H=N/500;
 const buf=new Uint8Array(N*N*4),xSun=25/36,zSun=16/36;
 const r=seed(34151),edge=n=>Math.min(N,Math.max(0,n));
 function stamp(x,z,w,d,lo,hi){
   const x0=x-w*.5+250,z0=z-d*.5+250;
   const start=edge(Math.floor((x0+lo*xSun)*H)),end=edge(Math.ceil((x0+w+hi*xSun)*H));
   const last=edge(Math.ceil((z0+d-lo*zSun)*H));
   for(let j=edge(Math.floor((z0-hi*zSun)*H));j<last;j++){
    const v=(j+.5)/H;
    const low=Math.max(lo,(z0-v)/zSun),high=Math.min(hi,(z0+d-v)/zSun);
    for(let i=start;i<end;i++){
     const u=(i+.5)/H,k=(j*N+i)*4;
     const y=Math.min(high,(u-x0)/xSun);
     if(y>=Math.max(low,(u-x0-w)/xSun))buf[k]=Math.max(buf[k],Math.min(255,Math.round(y*7)));
    }
   }
 }
 function contact(x,z,w,d,reach,factor){
   const start=edge(Math.floor((x+250-w*.5-reach)*H)),end=edge(Math.ceil((x+250+w*.5+reach)*H));
   const last=edge(Math.ceil((z+250+d*.5+reach)*H));
   for(let j=edge(Math.floor((z+250-d*.5-reach)*H));j<last;j++){
    const b=Math.max(0,Math.abs((j+.5)/H-250-z)-d*.5);
    for(let i=start;i<end;i++){
     const a=Math.max(0,Math.abs((i+.5)/H-250-x)-w*.5),k=4*(j*N+i)+2;
     const occ=Math.max(0,1-Math.sqrt(a*a+b*b)/reach);
     buf[k]=Math.max(buf[k],Math.floor(255*occ*occ*factor));
    }
   }
 }
 for(const {x,z,w,d,h} of blocks){
   stamp(x,z,w,d,.05,h+.3);
   contact(x,z,w,d,2.35,.93);
   stamp(x,z+d*.5+.5,w>24?4.7:2,.98,2.49,2.62);
 }
 for(const o of annex){
   const g=o.geometry?.parameters;if(!g?.depth||o.position.y<.1||g.depth<.08)continue;
   stamp(o.position.x,o.position.z,g.width,g.depth,o.position.y-g.height*.5,o.position.y+g.height*.5);
 }
 // Ground contact near street edges follows actual footprints, not map props.
 for(const o of root.children){
   const g=o.geometry?.parameters;
   if(o.userData.groundDetail&&g?.height===.24&&Math.max(g.width,g.depth)>100)
     contact(o.position.x,o.position.z,g.width,g.depth,1.16,.37);
 }
 // Use spare alpha for areas worn down around trees and walls.
 function margin(x,z,w,d,reach,level){
   const stop=edge(Math.ceil((x+250+w*.5+reach)*H));
   const last=edge(Math.ceil((z+250+d*.5+reach)*H));
   for(let j=edge(Math.floor((z+250-d*.5-reach)*H));j<last;j++){
    const v=Math.max(0,Math.abs((j+.5)/H-250-z)-d*.5);
    for(let i=edge(Math.floor((x+250-w*.5-reach)*H));i<stop;i++){
     const u=Math.max(0,Math.abs((i+.5)/H-250-x)-w*.5),k=(j*N+i)*4+3;
     const power=Math.max(0,1-Math.sqrt(u*u+v*v)/reach);
     buf[k]=Math.max(buf[k],Math.floor(255*level*power));
    }
   }
 }
 for(const {x,z,w,d} of blocks)margin(x,z,w,d,2.65,.94);
 const forest=[];
 for(const o of root.children){
  if(!o.userData.scenicBatch)continue;
  const g=o.geometry?.parameters;
  const x=o.position.x,z=o.position.z;
  if(g?.height===3.8&&o.geometry.type==='CylinderGeometry'){
   forest.push({x,z,height:o.scale.y*6.86,rad:o.scale.y*2.03});
  }else if(o.geometry.type==='IcosahedronGeometry'&&o.scale.y<1){
   contact(x,z,o.scale.x*.74,o.scale.z*.74,o.scale.x+.44,.88);
   margin(x,z,.3,.3,1.82*o.scale.x,.94);
  }
 }
 info.pineShadows=forest.length;
 for(const {x,z,height:h,rad} of [...trees,...forest]){
  margin(x,z,.33,.33,rad*1.38,.96);
  contact(x,z,.25,.25,rad*.67,.87);
  // Irregular projected lobes instead of circular decals.
  for(let j=0;j<37;j++){
   const a=r()*Math.PI*2,L=rad*r()**.55*.81,ht=h*(.44+.47*r())-L*.22;
   const X=(250+x+xSun*ht+Math.sin(a)*L)*H,Z=(250+z-zSun*ht+Math.cos(a)*L)*H;
   const size=Math.max(.6,rad*(.14+r()*.36)*H);
   for(let v=edge(Math.floor(Z-size));v<edge(Math.ceil(Z+size));v++)
    for(let u=edge(Math.floor(X-size));u<edge(Math.ceil(X+size));u++){
     let d=((u+.5-X)**2+(v+.5-Z)**2)/(size*size);
     if(d>1)continue;
     let k=4*(v*N+u)+1;
     buf[k]=Math.min(245,buf[k]+Math.floor(195*(1-d)*(.33+r()*.65)));
    }
  }
 }
 const m=maps.sunField=new T.DataTexture(buf,N,N,T.RGBAFormat);
 m.magFilter=m.minFilter=T.LinearFilter;m.needsUpdate=true;
 info.sun=N;
 const layers=['Diffuse','nor_gl','Rough'].slice(0,tier==='fast'?1:tier==='auto'?2:3);
 info.textureBudget=4+3*layers.length;
 const courtyards=new T.TextureLoader().load(new URL('art/court.jpg',import.meta.url).href,()=>info.loaded++,undefined,()=>info.error='court.jpg');
 courtyards.colorSpace=T.SRGBColorSpace;
 maps.court=courtyards;
 for(const [tag,name] of [['masonry','large_sandstone_blocks'],['bakedClay','red_brick'],['sward','grass_ground']]){
   for(const kind of layers){
    const path=name+'_'+kind+'.jpg';
    const tex=new T.TextureLoader().load(new URL('art/'+path,import.meta.url).href,()=>info.loaded++,undefined,()=>info.error=path);
    if(kind==='Diffuse')tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=tier==='detail'?4:2;
    maps[tag+kind]=tex;
   }
 }
}
function extraUniforms(maps,s){
 for(const [name,tex] of Object.entries(maps))s.uniforms[name]={value:tex};
 return (maps.swardnor_gl?'#define DETAIL_NORMAL\n':'')+(maps.swardRough?'#define DETAIL_ROUGH\n':'')+summerGL;
}
const summerGL=`
uniform sampler2D court,sunField,swardDiffuse,masonryDiffuse,bakedClayDiffuse;
#ifdef DETAIL_NORMAL
uniform sampler2D swardnor_gl,masonrynor_gl,bakedClaynor_gl;
#endif
#ifdef DETAIL_ROUGH
uniform sampler2D swardRough,masonryRough,bakedClayRough;
#endif
vec3 footLight(vec3 w){
 vec2 st=(w.xz+vec2(.694444,-.444444)*w.y)/500.+.5;
 vec3 a=texture2D(sunField,st).rgb;
 float delta=a.r*(255./7.)-w.y;
 float mainOcclusion=smoothstep(.18,1.15,delta)*smoothstep(.02,.068,a.r);
 float plant=a.g*(1.-smoothstep(.4,5.,w.y))* .95;
 float ao=a.b*(1.-smoothstep(.3,1.5,w.y));
 return mix(vec3(1.03,1.025,.99),vec3(.455,.556,.69),max(mainOcclusion,plant))*(1.-.63*ao);
}
vec3 adjustNormal(vec3 viewN,vec3 delta){
 return normalize(viewN+mat3(viewMatrix)*delta);
}
// Static environment probes captured looking outwards from the real street.
vec3 reflectionAt(vec3 P,vec3 R,vec3 sky,vec3 N){
 if(N.z<.9||R.z<.2)return sky;
 vec2 quadrant; float height; vec2 center;
 if(abs(P.z-43.5)<.65 && abs(P.x-137.)<19.1){quadrant=vec2(.0,.5);height=5.4;center=vec2(137.,45.6);}
 else if(abs(P.z-41.)<.32&&abs(P.x-51.)<14.){quadrant=vec2(.5);height=4.7;center=vec2(51.,42.);}
 else if(abs(P.z+59.)<.32&&abs(P.x-38.)<8.7){quadrant=vec2(0.);height=3.6;center=vec2(38.,-58.1);}
 else if(abs(P.z-130.5)<.32&&abs(P.x-138.)<18.){quadrant=vec2(.5,.0);height=6.;center=vec2(138.,131.7);}
 else return sky;
 vec2 dir=R.xy/R.z+vec2((P.x-center.x)*.024,(P.y-height)*.025);
 vec2 uv=.5+vec2(-dir.x,dir.y)*.3124347;
 float fade=1.-smoothstep(.38,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
 vec3 localSky=texture2D(court,quadrant+.5*clamp(uv,.015,.985),.28).rgb;
 return mix(sky,localSky*vec3(.93,.98,1.),fade);
}
// Ray intersects a local interior box behind the glazing. Back wall, side wall,
// floor and ceiling use different finishes. Never creates a visible opening.
vec3 paneRoom(vec2 cell,vec2 size,vec3 ray,vec3 n,float id,vec3 env,bool business){
 vec3 tangent=vec3(n.z,0.,-n.x);
 float incidence=clamp(abs(dot(ray,n)),.01,1.);
 vec2 delta=vec2(dot(ray,tangent),ray.y)/max(.185,incidence);
 vec2 halfRoom=size+vec2(.48,.38);
 vec2 farD=(halfRoom-sign(delta)*cell)/max(abs(delta),vec2(.0001));
 float depth=3.1+1.6*id;
 float t=min(depth,min(farD.x,farD.y));
 vec2 at=cell+t*delta;
 float span=t/depth;
 float side=step(farD.x,farD.y)*step(farD.x,depth);
 float ceilMask=step(farD.y,farD.x)*step(farD.y,depth)*step(.0,delta.y);
 float floorMask=step(farD.y,farD.x)*step(farD.y,depth)*step(delta.y,.0);
 vec3 backing=mix(vec3(.034,.047,.052),vec3(.151,.134,.106),id);
 backing*=.56+.44*smoothstep(.0,.46,halfRoom.x-abs(at.x));
 vec2 art=at-vec2((id-.5)*size.x,.19);
 backing*=1.-.66*step(abs(art.x),.48)*step(abs(art.y),.30);
 backing=mix(backing,vec3(.074,.078,.071)*(.26+.74*span),side);
 backing=mix(backing,vec3(.025,.022,.021),floorMask);
 float u=abs(fract((at.x+id*.14)*.83+.5)-.5);
 float v=abs(fract(t*.68+.21)-.5);
 float lit=business?step(.59,id):step(.91,id);
 float lamp=(1.-smoothstep(.048,.092,u))*(1.-smoothstep(.30,.36,v))*lit;
 vec3 ceiling=vec3(.109,.109,.102)*(.72+.18*span);
 ceiling*=1.-.33*max(step(.49,u),step(.49,v));
 ceiling+=lamp*(business?vec3(.67,.54,.364):vec3(.55,.376,.19));
 backing=mix(backing,ceiling,ceilMask);
 float F=.075+.73*pow(1.-incidence,3.2);
 vec3 sky=env*vec3(.61,.709,.83);
 float fold=sin(cell.x*45.+id*12.);
 float drape=smoothstep(.46+id*.56,.55+id*.56,abs(cell.x/size.x));
 if(!business)backing=mix(backing,vec3(.38,.335,.281)*(.82+.15*fold),drape);
 vec3 color=mix(backing*vec3(.69,.86,.96),sky,min(.87,.26+F));
 return color+vec3(.009,.017,.023);
}
`;
// Use existing batches; add no mesh and no new draw.
function localPaving(root,maps,info){
 info.walkways=0;
 const treat=o=>{
  if(!o?.isMesh||!o.name.startsWith('merged:')||!o.material?.isMeshStandardMaterial)return;
  let road=o.name==='merged:dadfdc',slab=false;
  const pos=o.geometry.attributes.position;
  if(!road){
   for(let j=0;j<pos.count;j++)if(Math.abs(pos.getY(j)-.049)<.0001&&pos.getX(j)>10){slab=true;break;}
  }
  if(!road&&!slab)return;
  const m=o.material.clone();m.userData.owned=true;
  m.customProgramCacheKey=()=>road?'summer-asphalt':'summer-walk';
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 paveXYZ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaveXYZ=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader=extraUniforms(maps,s)+'varying vec3 paveXYZ;uniform sampler2D granite;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=paveXYZ.xz;
   vec3 sand=texture2D(granite,p*.526).rgb;
   float damp=texture2D(granite,p*.089).r;
   ${road?`
    float lane=min(min(abs(p.x-18.),abs(p.x-97.)),min(abs(p.x-181.),abs(p.x-231.)));
    float avenue=min(min(abs(p.y+100.),abs(p.y+14.)),min(abs(p.y-74.),abs(p.y-164.)));
    float track=abs(abs(min(lane,avenue)-2.21)-.75);
    float tire=1.-smoothstep(.13,.41,track+damp*.25);
    diffuseColor.rgb=diffuseColor.rgb*vec3(.69,.69,.693)*(.77+.74*damp+.32*sand.g-.12*tire)*footLight(paveXYZ);
   `:`
   if(abs(paveXYZ.y-.049)<.0005||abs(paveXYZ.y-.09)<.0005){
    vec2 st=p*vec2(.97,1.94);
    st.x+=.5*mod(floor(st.y),2.);
    vec2 h=abs(fract(st+.5)-.5);
    vec2 edge=1.-smoothstep(vec2(.006),vec2(.007)+fwidth(st),h);
    float grout=max(edge.x,edge.y);
    float stain=.85+.22*fract(sin(dot(floor(st),vec2(1.33,17.86)))*219.51);
    vec3 block=vec3(.309,.302,.277)*(.43+1.27*sand.r+.52*damp)*stain;
    diffuseColor.rgb=block*(1.-.36*grout)*footLight(paveXYZ);
   }`}
   `);
  };
  o.material=m;info.walkways++;
 };
 root.addEventListener('childadded',e=>treat(e.child));
}
// Keep the existing canvas panel and repeat the original inscription using
// outlined Cyrillic glyphs; works if headless Chromium has no system fonts.
function plaque(annex,info){
 const p=annex.find(o=>o.geometry?.parameters?.width===7.2&&o.material?.map?.image?.width===1024);
 if(!p)return;
 const tex=p.material.map,c=tex.image,g=c.getContext('2d');
 const glyphs={'О':'10 40 51 56 47 17 06 01 10','Б':'50 00 07 47 56 54 43 03','С':'51 40 10 01 06 17 47 56','Е':'50 00 07 57|03 43','Р':'07 00 40 51 53 44 04','В':'00 07 47 56 54 43 03|00 40 51 52 43','А':'07 20 30 57|15 45','Т':'00 50|2.50 2.57','И':'00 07 50 57','Я':'57 50 10 01 03 14 54|24 07','Ц':'00 07 57 50|57 68','Н':'00 07|03 53|50 57','Л':'07 16 20 50 57','Ю':'00 07|03 23|30 50 61 66 57 37 26 21 30','Д':'08 07 57 58|07 16 20 40 47','Й':'00 07 50 57|19 49','0':'10 40 51 56 47 17 06 01 10','1':'12 30 37'};
 function line(text,x,y,mag,advance,col){
   g.strokeStyle=col;g.lineWidth=mag*.95;g.lineJoin='round';g.lineCap='square';
   for(const ch of text){
    for(const path of (glyphs[ch]||'').split('|')){
     g.beginPath();
     for(const pair of path.split(' '))if(pair){
      const u=Number(pair.slice(0,-1)),v=Number(pair.slice(-1));
      g.lineTo(x+u*mag,y+(v===9?-1.5:v)*mag);
     }
     g.stroke();
    }
    x+=advance;
   }
 }
 g.fillStyle='#122329';g.fillRect(0,0,1024,192);
 g.lineWidth=6;g.strokeStyle='#ebb565';
 for(const r of [0,-.56]){g.beginPath();g.ellipse(91,96,59,r?21:59,r,0,Math.PI*2);g.stroke()}
 g.fillStyle='#fff1cc';g.beginPath();g.arc(142,66,9,0,7);g.fill();
 line('ОБСЕРВАТОРИЯ',202,35,9.5,65,'#fff7e2');
 line('01   ЦЕНТР НАБЛЮДЕНИЙ',205,133,4.24,36,'#edb667');
 tex.anisotropy=4;tex.needsUpdate=true;info.sign=true;
}
// Existing 500 m strip only. No new surface, scene capture, clock or water update.
function enhanceRiver(root,maps,tier,info){
 const mesh=root.userData.water, m=mesh?.material, g=mesh?.geometry;
 const p=g?.attributes.position,uv=g?.attributes.uv;
 if(!m?.isMeshStandardMaterial || !m.map || !maps.cliff || !maps.granite ||
    p?.count!==202 || uv?.count!==202 || g.index?.count!==600)return;
 let sum=0;
 for(let j=0;j<=100;j++){
   const a=j*2,b=a+1;
   if(p.getY(a)!==-1.25 || p.getY(b)!==-1.25 || p.getZ(a)!==j*5-250 ||
      p.getZ(b)!==p.getZ(a) || uv.getX(a)!==0 || uv.getX(b)!==1 ||
      !(p.getX(b)>p.getX(a)))return;
   sum+=p.getX(b)-p.getX(a);
 }
 const center=i=>(p.getX(i*2)+p.getX(i*2+1))*.5;
 const check=info.river={profile:tier,compile:0,width:sum/101,
   eye:[center(24)+4,1.8,-130],target:[center(29),-1,-105]};
 // Preserve the original material + map identity, including the async normalMap.
 const original=m.onBeforeCompile, prior=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>prior+'-observatory-river-1-'+tier;
 m.onBeforeCompile=function(s,renderer){
   original.call(this,s,renderer);
   if(!s.vertexShader.includes('#include <begin_vertex>') ||
      !['map_fragment','normal_fragment_maps','opaque_fragment'].every(k=>s.fragmentShader.includes('#include <'+k+'>'))){
     check.incompatible=true;return;
   }
   s.uniforms.rvHorizon={value:maps.cliff};
   s.uniforms.rvSpan={value:check.width};
   if(tier!=='fast')s.uniforms.rvBed={value:maps.granite};
   const vary='varying vec3 rvSite; varying vec2 rvBank;\n';
   s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    rvSite=(modelMatrix*vec4(position,1.)).xyz;
    rvBank=uv;`);
   s.fragmentShader=vary+`
   uniform sampler2D rvHorizon;
   uniform float rvSpan;
   ${tier==='fast'?'':'uniform sampler2D rvBed;'}
   `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    // Shore colour comes from shallow sediment. The strip extends under dry land.
    vec2 rvP=rvSite.xz;
    vec2 rvCurrent=vec2(0.);
    #ifdef USE_MAP
     rvCurrent=vMapUv-rvBank*vec2(3.,74.);
    #endif
    float rvFleck=dot(diffuseColor.rgb,vec3(.26,.57,.17));
    float rvMargin=min(rvBank.x,1.-rvBank.x)*rvSpan;
    float rvDepth=smoothstep(3.45,10.45,rvMargin+rvFleck*1.9+.43*sin(rvP.y*.71));
    float rvD=length(cameraPosition-rvSite);
    float rvNear=1.-smoothstep(15.,89.,rvD);
    // Paired scales of cross-ripples advect with the live water map offset.
    vec2 rvWave=vec2(sin(dot(rvP,vec2(.86,1.34))+6.283185*rvCurrent.y+1.8*rvFleck),
                     cos(dot(rvP,vec2(-1.81,.93))+6.283185*(rvCurrent.x+rvCurrent.y)));
    ${tier==='detail'?`
     vec2 rvSmall=vec2(sin(dot(rvP,vec2(3.34,6.2))+rvWave.y+12.56637*rvCurrent.y),
                       cos(dot(rvP,vec2(4.58,-4.44))+rvWave.x+6.283185*rvCurrent.x));
     rvWave+=.61*rvSmall*rvNear;`:''}
    vec3 rvSilt=vec3(.126,.146,.079);
    ${tier==='fast'?'':`
     vec3 rvStone=texture2D(rvBed,rvP*.51+.029*rvWave).rgb;
     rvSilt*=.45+1.97*rvStone;`}
    vec3 rvBody=mix(rvSilt,vec3(.009,.064,.071),rvDepth);
    diffuseColor.rgb=rvBody*(.86+.54*rvFleck);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=.196+.091*(1.-rvNear)+.043*rvFleck;`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    metalnessFactor=0.;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 rvUp=mat3(viewMatrix)*vec3(0.,gl_FrontFacing?1.:-1.,0.);
    vec3 rvSlope=mat3(viewMatrix)*vec3(rvWave.x,0.,rvWave.y);
    normal=normalize(mix(rvUp,normal,.20+.45*rvNear)+rvSlope*(.009+.021*rvNear));`)
   .replace('#include <opaque_fragment>',`
    // Fresnel reflection of the same distant sky used by the street's windows.
    vec3 rvNormal=normalize(normal*mat3(viewMatrix));
    vec3 rvI=normalize(rvSite-cameraPosition);
    vec3 rvR=reflect(rvI,rvNormal);
    float rvFacing=clamp(abs(dot(rvNormal,rvI)),0.,1.);
    float rvF=.0204+.9796*pow(1.-rvFacing,5.);
    vec2 rvUV=vec2(.5+atan(rvR.x,rvR.z)/6.283185,.458+asin(clamp(rvR.y,.0,1.))/3.14159);
    vec3 rvEnv=texture2D(rvHorizon,rvUV,.7).rgb;
    rvEnv=mix(rvEnv,vec3(.024,.068,.043),.58*(1.-smoothstep(.0,.086,rvR.y)));
    outgoingLight=mix(outgoingLight,rvEnv*vec3(.82,.934,.98),min(.89,rvF));
    #include <opaque_fragment>`);
   check.compile++;
 };
 m.needsUpdate=true;
}

// Listen only during the synchronous landscape build, after the client combines scenic batches.
// Material-only finish. No changes to geometry, depth, normals or transforms stored in the mesh.
function groveFinish(root,info,maps,tier){
 let twigMap;
 root.traverse(o=>{if(o.material?.userData.sprigs)twigMap=o.material.map;});
 const active=new Set(); info.forestGroups=0;
 const onBatch=({child:o})=>{
  const m=o.material;
  if(o.name!=='Группа растительности'||!o.isMesh||!m?.vertexColors||!o.geometry.attributes.color)return;
  info.forestGroups++;
  if(active.has(m))return;
  active.add(m);
  m.customProgramCacheKey=()=> 'vale-bark-3';
  m.onBeforeCompile=s=>{
   s.uniforms.chip={value:maps.scarp};
   s.uniforms.moss={value:maps.swardDiffuse};
   s.uniforms.twigs={value:twigMap||maps.wildGrass};
   s.vertexShader='varying vec3 groveSite;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroveSite=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader='varying vec3 groveSite; uniform sampler2D chip,moss,twigs;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 tint=vColor.rgb;
   vec3 local=groveSite;
   vec3 projN=normalize(cross(dFdx(local),dFdy(local)));
   vec3 weights=abs(projN);
   weights*=weights;weights/=max(.001,weights.x+weights.y+weights.z);
   vec2 wood=vec2(local.x+.73*local.z,local.y*.21);
   float rind=texture2D(chip,wood*2.85).g;
   float grain=texture2D(chip,vec2(local.z-.73*local.x,local.y*.18)*1.31).g;
   vec3 rock=texture2D(chip,local.yz*.55).rgb*weights.x+texture2D(chip,local.xz*.55).rgb*weights.y+texture2D(chip,local.xy*.55).rgb*weights.z;
   vec3 speckle=texture2D(moss,local.xz*1.04+local.y*.71).rgb;
   float grainL=dot(rock,vec3(.35,.52,.13));
   float isBark=step(1.38*tint.g,tint.r);
   float isLeaf=step(tint.b*1.51,tint.g)*(1.-isBark);
   vec3 bark=mix(vec3(.037,.021,.014),vec3(.238,.168,.11),smoothstep(.085,.315,.56*rind+.44*grain));
   bark*=.66+grainL*1.75+speckle.r*.67;
   vec3 slab=mix(rock,vec3(grainL*.94,grainL,grainL*1.04),.81)*(.73+.64*speckle.r);
   slab=mix(slab,speckle*vec3(.52,.75,.49),smoothstep(.16,.33,speckle.g+.071*projN.y)*.65);
   // Their tint ratios survive the client's scalar ambient factor.
   vec2 chroma=tint.rb/max(.0001,tint.g);
   bool needle=isLeaf>.5 && chroma.y>.40 && (chroma.x>.38||chroma.y>.50);
   vec2 brushUv=vec2(local.x+local.z*.54,local.y+.23*local.z);
   vec4 stems=texture2D(twigs,fract(brushUv*vec2(.82,.93)));
   vec4 leaves=texture2D(twigs,fract(vec2(local.z-.27*local.x,local.y+.064*local.x)*1.69));
   vec4 sprig=mix(stems,leaves,leaves.a*.66);
   float contour=abs(dot(projN,normalize(cameraPosition-local)));
   float leafAlpha=stems.a*.52+leaves.a*.48;
   // Solid core in the middle of bushes, cutouts only on the edge.
   if(isLeaf>.5&&!needle&&contour<.47&&leafAlpha<.17&&speckle.g<.143)discard;
   vec3 bush=tint*(.53+1.65*speckle.g+.88*grainL)*(.84+.27*projN.y);
   bush=mix(bush,vec3(.118,.222,.069)*sprig.rgb,sprig.a*.82);
   if(needle){
      if(contour<.37 && leafAlpha+.33*speckle.g<.23)discard;
      bush=mix(vec3(.028,.081,.043),vec3(.114,.205,.083),clamp(.17+leafAlpha*speckle.g*4.,.0,1.))*(.63+sprig.g*.63);
   }
   diffuseColor.rgb=mix(mix(slab,bark,isBark),bush,isLeaf);
   `);
  };
 };
 root.addEventListener('childadded',onBatch);
 queueMicrotask(()=>root.removeEventListener('childadded',onBatch));
}
function valley(root,maps,tier,info){
 for(const [id,file] of [['wildGrass','meadow.webp'],['scarp','face.jpg']]){
  info.textureBudget++;
  const tex=maps[id]=new T.TextureLoader().load(new URL('art/'+file,import.meta.url).href,()=>info.loaded++,undefined,()=>info.error=file);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
 }
 alpineFir(root,info,tier);
 groveFinish(root,info,maps,tier);
}

// Original Norway spruce atlas. Reuse the client's 3 inclined planes per tree.
// No edits to vertex data, batching, instance matrices, growth envelopes or ground.
function alpineFir(root,info,tier){
 const n=info.pineShadows;
 const candidates=root.children.filter(m=>{
   const g=m.geometry?.parameters,t=m.material?.map?.image;
   return m.isInstancedMesh&&m.count===3*n&&g?.width===1&&g.height===1&&
     g.widthSegments===2&&g.heightSegments===1&&t?.width===384&&t.height===512&&
     m.material.isMeshStandardMaterial&&m.material.alphaTest===.47;
 });
 if(!n||candidates.length!==1){info.fir={matched:candidates.length};return}
 const mesh=candidates[0],mat=mesh.material,map=mat.map;
 const M=new T.Matrix4(),forest=[];
 for(let i=0;i<mesh.count;i+=3){
   mesh.getMatrixAt(i,M);
   const v=M.elements;
   forest.push([v[12],v[13],v[14],Math.hypot(v[0],v[1],v[2])/6.45]);
 }
 const tree=forest.sort((a,b)=>Math.hypot(a[0]+22,a[2]+117)-Math.hypot(b[0]+22,b[2]+117))[0];
 const [x,y,z,k]=tree;
 const fast=tier==='fast',N=640;
 info.fir={trees:n,planes:mesh.count,tiles:4,side:N*2,compile:0,
   eye:[x-8.5*k,y-2.55*k,z-6.5*k],target:[x,y-.45*k,z]};
 info.textureBudget++;
 new T.TextureLoader().load(new URL('art/conifers.webp',import.meta.url).href,atlas=>{
   atlas.colorSpace=map.colorSpace;atlas.anisotropy=fast?1:2;
   mat.map=atlas;map.dispose();info.loaded++;
   finishFir();
 },undefined,()=>{info.error='conifers.webp'});
 function finishFir(){
 mat.alphaTest=.31;mat.transparent=false;mat.roughness=.97;
 const stats=info.fir;
 mat.customProgramCacheKey=()=> 'spruce-atlas-v1';
 mat.onBeforeCompile=shader=>{
   const vars='varying vec3 firTint; varying vec3 firBough; varying float firFront;';
   shader.vertexShader=vars+'\n'+shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vec3 firPlace=instanceMatrix[3].xyz;
    float firSeed=fract(dot(firPlace.xz,vec2(.43761,.32972)));
    float firIndex=floor(4.*firSeed);
    vec2 firUV=vMapUv;
    if(fract(firSeed*37.)>.5)firUV.x=1.-firUV.x;
    vMapUv=(firUV+vec2(mod(firIndex,2.),floor(firIndex*.5)))*.5;
    firTint=mix(vec3(.74,.84,.93),vec3(1.16,1.12,.88),fract(9.*firSeed))*(.74+.4*firUV.y);
    firFront=abs(dot(normalize(instanceMatrix[2].xz),normalize(cameraPosition.xz-firPlace.xz+vec2(.0001))));
    firBough=mat3(viewMatrix)*vec3(instanceMatrix[0].x*position.x,.98+firUV.y,instanceMatrix[0].z*position.x);
   `);
   shader.fragmentShader=vars+'\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
     diffuseColor.a*=smoothstep(.064,.30,firFront);diffuseColor.rgb*=firTint*vec3(.72,.80,.69);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     normal=normalize(normal*.22+normalize(firBough));`);
   stats.compile++;
 };
 mat.needsUpdate=true;
}
}
