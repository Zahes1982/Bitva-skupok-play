import {Jb as THREE} from './chunk-Q4EAEEFD.js';

// Scenic installation only. One screen at the central Base shutter, no collision changes.
export function installBaseScreen(root, x, z) {
  const width=3.96, height=width*9/16, centerY=2.14, frontZ=z+.238;
  const panel=new THREE.Group(); panel.name='Base • Derby cinema';
  panel.userData.noMerge=true;
  const frame=new THREE.Mesh(new THREE.BoxGeometry(width+.14,height+.14,.12),new THREE.MeshStandardMaterial({color:0x151b20,metalness:.65,roughness:.43}));
  frame.position.set(x,centerY,frontZ);frame.name='Derby screen frame';frame.userData.noMerge=true;frame.userData.backgroundSurface=true;panel.add(frame);
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
  const ctx=canvas.getContext('2d');
  if(ctx){const gradient=ctx.createLinearGradient(0,0,640,360);gradient.addColorStop(0,'#1a2631');gradient.addColorStop(1,'#080e13');ctx.fillStyle=gradient;ctx.fillRect(0,0,640,360);ctx.strokeStyle='#e3a258';ctx.lineWidth=2;ctx.strokeRect(17,17,606,326);ctx.fillStyle='#ffbd78';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('БИТВА СКУПОК',320,160);ctx.font='24px sans-serif';ctx.fillStyle='#e7e4dc';ctx.fillText('ДЕРБИ • ЛУЧШИЕ МОМЕНТЫ',320,213)}
  const placeholder=new THREE.CanvasTexture(canvas);placeholder.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:placeholder,color:0xffffff,toneMapped:false});
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(width,height),mat);screen.name='Derby highlights • video surface';screen.position.set(x,centerY,frontZ+.064);screen.userData.noMerge=true;screen.userData.backgroundSurface=true;panel.add(screen);root.add(panel);
  let poster=placeholder,videoTexture=null,failed=false,pending=false,blocked=false;
  const status=screen.userData.baseScreen={state:'poster',muted:true,loop:true};
  new THREE.TextureLoader().load(new URL('../assets/base/derby-reel-040e2653114cb99f.jpg',import.meta.url).href, tex=>{
    tex.colorSpace=THREE.SRGBColorSpace;poster=tex;
    if(mat.map===placeholder){mat.map=tex;mat.needsUpdate=true;placeholder.dispose()}
  },undefined,()=>{});
  const video=document.createElement('video');video.muted=true;video.defaultMuted=true;video.volume=0;video.playsInline=true;video.loop=true;video.preload='metadata';video.disablePictureInPicture=true;
  video.setAttribute('muted','');video.setAttribute('playsinline','');
  // H.264 and VP9 alternatives contain no audio track. Prefer hardware-decoded H.264 if supported.
  const sources=[['../assets/base/derby-reel-0205c62308c05e9b.mp4','video/mp4'],['../assets/base/derby-reel-dfb57c3c42412bb2.webm','video/webm; codecs="vp9"']];
  for(const [path,type] of sources){const source=document.createElement('source');source.src=new URL(path,import.meta.url).href;source.type=type;video.append(source)}
  const active=()=>Boolean(root.parent&&root.visible&&!document.hidden);
  const fallback=()=>{mat.map=poster;mat.needsUpdate=true;status.state='poster'};
  const update=()=>{
    if(!active()){if(!video.paused)video.pause();if(status.state==='playing')status.state='paused';return}
    if(failed||pending||blocked||!video.paused)return;
    pending=true;video.play().then(()=>{pending=false;if(!active())video.pause()}).catch(()=>{pending=false;blocked=true;fallback()});
  };
  video.addEventListener('playing',()=>{
    if(!active()){video.pause();return}
    if(!videoTexture){videoTexture=new THREE.VideoTexture(video);videoTexture.colorSpace=THREE.SRGBColorSpace;videoTexture.generateMipmaps=false;videoTexture.minFilter=THREE.LinearFilter;videoTexture.magFilter=THREE.LinearFilter}
    mat.map=videoTexture;mat.needsUpdate=true;status.state='playing';
  });
  video.addEventListener('error',()=>{failed=true;pending=false;video.pause();fallback();videoTexture?.dispose();videoTexture=null});
  // No animation loop: only a low-frequency lifecycle check while the Base is in memory.
  setInterval(update,250);
  document.addEventListener('visibilitychange',update);
  document.addEventListener('pointerdown',()=>{if(blocked&&active()&&!failed){blocked=false;update()}},{passive:true});
  update();
}
