import * as T from '@vendor/three.module.min.js';
import { remember } from '../network/offline.js';

function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function surface(kind) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const draw = canvas.getContext('2d');
  const noise = randomFrom(274);
  draw.fillStyle = kind === 'yard' ? '#777f85' : kind === 'floor' ? '#626667' : '#848887';
  draw.fillRect(0, 0, size, size);
  for (let i = 0; i < 22000; i++) {
    draw.fillStyle = noise() > 0.54 ? '#dbd8cb0e' : '#170f0b22';
    draw.fillRect(noise() * size, noise() * size, 1 + noise() * 5, 1 + noise() * 3);
  }
  for (let i = 0; i < 65; i++) {
    const x = noise() * size,
      y = noise() * size,
      r = 3 + noise() * 80;
    const stain = draw.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, kind === 'floor' ? '#292d303b' : '#39342b28');
    stain.addColorStop(1, '#28282000');
    draw.fillStyle = stain;
    draw.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (kind === 'yard') {
    for (let i = 0; i < 34; i++) {
      const x = noise() * size,
        y = noise() * size,
        r = 10 + noise() * 90;
      const frost = draw.createRadialGradient(x, y, 0, x, y, r);
      frost.addColorStop(0, '#e3effad4');
      frost.addColorStop(0.52, '#d7e4ea6b');
      frost.addColorStop(1, '#c7deed00');
      draw.fillStyle = frost;
      draw.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 14; i++) {
      draw.beginPath();
      const x = noise() * size,
        y = noise() * size;
      draw.moveTo(x, y);
      let xx = x,
        yy = y;
      for (let j = 0; j < 7; j++) {
        xx += noise() * 15 - 4;
        yy += noise() * 10 - 4;
        draw.lineTo(xx, yy);
      }
      draw.strokeStyle = '#35383b75';
      draw.lineWidth = 0.85 + noise();
      draw.stroke();
    }
  }
  draw.strokeStyle = kind === 'wall' ? '#525654' : '#292e33';
  draw.lineWidth = kind === 'floor' ? 3 : 2;
  draw.strokeRect(0, 0, size, size);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function industrialMaterial(kind, repeatX, repeatY) {
  const map = surface(kind);
  map.repeat.set(repeatX, repeatY);
  const material = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: kind === 'yard' ? 0.043 : kind === 'floor' ? 0.027 : 0.034,
    color: kind === 'floor' ? '#bcbfc3' : '#a9b5b8',
    roughness: kind === 'floor' ? 0.73 : 0.88,
    metalness: 0.08,
  });
  material.userData.owned = true;
  return material;
}

function installEnvironment(renderer, scene) {
  const studio = new T.Scene();
  studio.background = new T.Color('#647786');
  function panel(color, strength, width, height, x, y, z) {
    const mat = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), side: T.DoubleSide });
    const plate = new T.Mesh(new T.PlaneGeometry(width, height), mat);
    plate.position.set(x, y, z);
    plate.lookAt(0, 0, 0);
    studio.add(plate);
  }
  panel('#d9eeff', 5, 15, 2, -3, 8, 2);
  panel('#cce8ff', 3.6, 9, 3.4, -7, 4, -6);
  panel('#fff1db', 2.1, 8, 3.2, 7, 5, 5);
  panel('#abe4ff', 2, 10, 4, 3, 7, -9);
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.04, 0.1, 50).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  studio.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
}

const shadowMaps = new WeakMap();
function shadowMap(parent) {
  if (shadowMaps.has(parent)) return shadowMaps.get(parent);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const shadow = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  shadow.addColorStop(0, 'rgba(0, 0, 0, .95)');
  shadow.addColorStop(0.55, 'rgba(0, 0, 0, .62)');
  shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 128, 128);
  if (parent.userData.arenaKind === 'auto') {
    // Размытая тень днища и четыре более плотных пятна контакта в той же карте.
    for (const x of [37, 91])
      for (const y of [38, 90]) {
        const wheel = ctx.createRadialGradient(x, y, 3, x, y, 15);
        wheel.addColorStop(0, '#000e');
        wheel.addColorStop(1, '#0000');
        ctx.fillStyle = wheel;
        ctx.fillRect(x - 15, y - 15, 30, 30);
      }
  }
  const map = new T.CanvasTexture(canvas);
  shadowMaps.set(parent, map);
  return map;
}

function contactShadow(parent, x, y, z, width, depth, opacity) {
  const mat = new T.MeshBasicMaterial({
    map: shadowMap(parent),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  mat.userData.owned = true;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.userData.contactShadow = true;
  parent.add(mesh);
  return mesh;
}

// Locally available CC0 photo textures, shared by every prop of a material family.
// Neutralize the source metal color to retain each original painted container color.
const arenaPropCache = new Map(),
  arenaPropMaps = new Map();
const localPhotos = new Map();
function localPhoto(path) {
  // Разные повторения и оттенки используют один декодированный снимок.
  if (!localPhotos.has(path)) {
    const controlled = navigator.serviceWorker?.controller;
    const request = new T.TextureLoader().loadAsync(path).catch((error) => {
      localPhotos.delete(path);
      throw error;
    });
    if (!controlled) request.then(() => remember(path), () => {});
    localPhotos.set(path, request);
  }
  return localPhotos.get(path).then((texture) => texture.clone());
}
function propMaps(kind) {
  if (arenaPropMaps.has(kind)) return arenaPropMaps.get(kind);
  const paths =
    kind === 'wood'
      ? ['./assets/terminal/wood_diff.jpg', './assets/terminal/wood_bump.jpg', './assets/terminal/wood_rough.jpg']
      : kind === 'concrete'
        ? [
            './assets/derby/dirty_concrete_diff_1k.jpg',
            './assets/derby/dirty_concrete_nor_gl_1k.jpg',
            './assets/derby/dirty_concrete_rough_1k.jpg',
          ]
        : [
            './assets/derby/rusty_metal_02_diff_1k.jpg',
            './assets/derby/rusty_metal_02_nor_gl_1k.jpg',
            './assets/derby/rusty_metal_02_rough_1k.jpg',
          ];
  const p = Promise.all(paths.map(localPhoto)).then(([diff, relief, rough]) => {
    diff.colorSpace = T.SRGBColorSpace;
    if (kind === 'metal') {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.drawImage(diff.image, 0, 0, 512, 512);
      const im = ctx.getImageData(0, 0, 512, 512);
      for (let i = 0; i < im.data.length; i += 4) {
        const lum = im.data[i] * 0.32 + im.data[i + 1] * 0.55 + im.data[i + 2] * 0.13;
        const v = 94 + lum * 0.66;
        im.data[i] = v;
        im.data[i + 1] = Math.min(255, v * 0.98);
        im.data[i + 2] = Math.min(255, v * 0.94);
      }
      ctx.putImageData(im, 0, 0);
      diff.dispose();
      diff = new T.CanvasTexture(c);
      diff.colorSpace = T.SRGBColorSpace;
    }
    for (const t of [diff, relief, rough]) {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
    }
    return { diff, relief, rough };
  });
  arenaPropMaps.set(kind, p);
  return p;
}
function arenaPropFinish(kind, color) {
  const key = kind + '|' + color;
  if (arenaPropCache.has(key)) return arenaPropCache.get(key);
  const m = new T.MeshStandardMaterial({
    color,
    roughness: kind === 'metal' ? 0.78 : 0.93,
    metalness: kind === 'metal' ? 0.47 : 0.015,
  });
  m.userData.owned = true;
  m.userData.arenaProp = kind;
  m.userData.pbrLoaded = false;
  arenaPropCache.set(key, m);
  // World-position weathering differentiates identically painted props.
  m.userData.worldWeathering = true;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 arenaPropWorld;')
      .replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  vec4 propPosition=vec4(position,1.0);
  #ifdef USE_INSTANCING
   propPosition=instanceMatrix*propPosition;
  #endif
  arenaPropWorld=(modelMatrix*propPosition).xyz;
  `
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
  #include <common>
  varying vec3 arenaPropWorld;
  float propWeatherHash(vec2 p){return fract(sin(dot(p,vec2(89.213,157.41)))*43758.5453);}
  float propWeatherNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(propWeatherHash(i),propWeatherHash(i+vec2(1.,0.)),f.x),mix(propWeatherHash(i+vec2(0.,1.)),propWeatherHash(i+vec2(1.,1.)),f.x),f.y);
  }
  `
      )
      .replace(
        '#include <map_fragment>',
        `
  #include <map_fragment>
  vec2 propPos=arenaPropWorld.xz;
  float baseTone=propWeatherNoise(propPos*.09);
  float weather=propWeatherNoise(propPos*1.6+arenaPropWorld.y*.3);
  float streak=propWeatherNoise(vec2(propPos.x*4.+propPos.y*3.,arenaPropWorld.y*.39));
  float grime=(1.-smoothstep(.15,1.3,arenaPropWorld.y))*(.20+.40*weather);
  diffuseColor.rgb*=mix(.72,1.18,baseTone)*(1.-grime*.36);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.70,.60,.48),smoothstep(.58,.93,streak)*(.18+.19*weather));
  `
      );
  };
  m.customProgramCacheKey = () => 'arena-prop-world-weather-v1';

  propMaps(kind)
    .then(({ diff, relief, rough }) => {
      m.map = diff;
      m.roughnessMap = rough;
      if (kind === 'wood') {
        m.bumpMap = relief;
        m.bumpScale = 0.035;
      } else {
        m.normalMap = relief;
        m.normalScale.set(0.66, 0.66);
      }
      m.roughness = 1;
      m.needsUpdate = true;
      m.userData.pbrLoaded = true;
    })
    .catch((e) => console.warn('[Yastrix] prop photo fallback', kind, e?.message || 'offline'));
  return m;
}

export { localPhoto, industrialMaterial, installEnvironment, contactShadow, arenaPropFinish };
