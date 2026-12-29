import * as T from '@vendor/three.module.min.js';
import {buildLandscape} from './src/levels/landscape.js';
import {district,groundHeight,sniperObstacles as geometry} from './src/levels/ground.js';
import {createWalkAdapter} from './walk-adapter.mjs';
import {validateSceneGeometry} from './scene-contract.mjs';
const by=id=>document.getElementById(id);
const startTier=new URLSearchParams(location.search).get('tier');
by('graphicsModeSelect').value=['fast','auto','detail'].includes(startTier)?startTier:'auto';
by('graphicsModeSelect').onchange=()=>{const q=new URLSearchParams(location.search);q.set('tier',by('graphicsModeSelect').value);q.set('room',by('district').value);location.search=q.toString();};
const scene=new T.Scene();
scene.background=new T.Color('#b6d3e2');scene.fog=new T.Fog('#b6d3e2',175,700);
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,by('graphicsModeSelect').value==='fast'?1:1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;document.body.appendChild(renderer.domElement);
scene.add(new T.HemisphereLight('#d5e7ff','#827b62',2.2));
const sun=new T.DirectionalLight('#fff0ce',2.6);sun.position.set(-90,125,72);scene.add(sun);
const landscape=buildLandscape();
const contract=validateSceneGeometry(landscape,geometry,{expectedCount:4626,expectedVersion:'V9'});
if(!contract.ok){by('load').textContent='Несовместимая геометрия — остановлено';throw Error(contract.code);}
scene.add(landscape);
const camera=new T.PerspectiveCamera(63,innerWidth/innerHeight,.06,1100);
const adapter=createWalkAdapter(district,{maxSpeed:4.2});
let yaw=0,pitch=0,last=0,drag=null,keys=new Set(),frame=0;
const lab=district.rooms.findIndex(x=>x.x===51&&x.z===30);
const roomNames=district.rooms.map((r,i)=>r.type==='annex'?'Павильон · 7 этажей':i===lab?'Лаборатория · '+(r.levels.length-1)+' этаж.':'Здание '+String(i+1).padStart(2,'0')+' · '+(r.levels.length-1)+' этаж.');
for(const [i,name] of roomNames.entries()){const o=document.createElement('option');o.value=i;o.textContent=name;by('district').append(o);}
function selectRoom(value){const i=Number(value),r=district.rooms[i];if(!r)return;
 const z=r.z+r.depth/2+1.1;adapter.reset({x:r.x,z,y:groundHeight(r.x,z)});
 by('district').value=String(i);yaw=0;pitch=0;render();
}
function render(){
 const p=adapter.position();if(!p)return;
 const c=Math.cos(pitch);
 camera.position.set(p.x,p.y+1.65,p.z);
 camera.lookAt(p.x+Math.sin(yaw)*c,p.y+1.65+Math.sin(pitch),p.z-Math.cos(yaw)*c);
 renderer.render(scene,camera);
 if(++frame%8===0||frame<3){
  const r=district.rooms.find(o=>Math.abs(p.x-o.x)<o.width/2&&Math.abs(p.z-o.z)<o.depth/2);
  const floor=r?Math.max(0,r.levels.slice(0,-1).findLastIndex(y=>y<=p.y+.05))+1:null;
  by('position').textContent=(r?roomNames[district.rooms.indexOf(r)]+' / этаж '+floor:'Улица')+' · высота '+p.y.toFixed(2)+' м';
 }
}
const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
function noInput(e){return ['INPUT','SELECT','BUTTON','TEXTAREA','A'].includes(e.target?.tagName);}
addEventListener('keydown',e=>{if(!allowed.has(e.code)||noInput(e))return;e.preventDefault();keys.add(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()});
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;yaw+=(e.clientX-drag.x)*.003;pitch=Math.max(-1.31,Math.min(1.31,pitch-(e.clientY-drag.y)*.003));drag.x=e.clientX;drag.y=e.clientY;render();});
for(const type of ['pointerup','pointercancel'])renderer.domElement.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null;});
function loop(t){
 if(!last)last=t; const dt=Math.min(.05,(t-last)/1000);last=t;
 if(keys.has('ArrowLeft'))yaw-=dt*1.45;if(keys.has('ArrowRight'))yaw+=dt*1.45;
 const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
 const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));const norm=Math.max(1,Math.hypot(r,f));
 if(f||r)adapter.advance(dt,4.2*(f*Math.sin(yaw)+r*Math.cos(yaw))/norm,4.2*(-f*Math.cos(yaw)+r*Math.sin(yaw))/norm);
 render();requestAnimationFrame(loop);
}
by('entrance').addEventListener('click',()=>{selectRoom(by('district').value);by('entrance').blur()});
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();render()});
let preferred=new URLSearchParams(location.search).get('room');selectRoom(preferred!==null&&district.rooms[Number(preferred)]?Number(preferred):lab);
by('load').hidden=true;
window.architectureStatus=Object.freeze({count:geometry.length,rooms:district.rooms.length,profile:by('graphicsModeSelect').value,get pose(){return {...adapter.position(),yaw,pitch}},get camera(){return camera.position.toArray()},get render(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,gl:renderer.getContext().getError()}}});
requestAnimationFrame(loop);
