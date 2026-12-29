import { garden as labGarden, labTree } from './courtyard.js';
import {valleyKit} from './valley.js';
import {architecture} from './architecture.js';
import * as T from '@vendor/three.module.min.js';
import { box, cylinder, material, sign } from '../render/models.js';
import { arenaPropFinish, localPhoto } from '../render/surfaces.js';

import {
  avenues,
  benches,
  bridge,
  bridgeRails,
  buildings,
  covers,
  crossStreets,
  forest,
  forestRoad,
  groundHeight,
  lamps,
  landscapeHeight,
  parkTrees,
  planters,
  random,
  rangeLights,
  riverHalf,
  riverX,
  sniperObstacles,
  station,
  groundColumns,
  groundRows,
} from './ground.js';
import { ridgeline, pineBoughs } from './horizon.js';
import { buildLobby } from './lobby.js';

const valley=valleyKit(T);

// The same local CC0 maps are cached by the terminal and derby. Leave the
// procedural layer in place when a newly visited sector is offline.
function addPhoto(paint, slot, path, repeatX, repeatY) {
  localPhoto('./assets/' + path)
    .then((t) => {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
      t.anisotropy = 4;
      if (slot === 'map') t.colorSpace = T.SRGBColorSpace;
      paint[slot]?.dispose();
      paint[slot] = t;
      paint.needsUpdate = true;
    })
    .catch(() => {});
}
function tex(type) {
  const size = type === 'grass' ? 512 : 256,
    c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'),
    r = random(type === 'grass' ? 31 : type === 'water' ? 64 : 92);
  g.fillStyle = type === 'grass' ? '#e5e3c9' : type === 'water' ? '#4f8991' : '#686761';
  g.fillRect(0, 0, size, size);
  // Three spatial scales prevent a uniformly noisy or tiled appearance.
  for (let i = 0; i < 160; i++) {
    const x = r() * size,
      y = r() * size,
      rad = 3 + r() * 27;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(
      0,
      type === 'grass'
        ? r() < 0.5
          ? '#8a995c65'
          : '#c79b6a6b'
        : type === 'water'
          ? '#abc5be55'
          : '#3d393722'
    );
    grad.addColorStop(1, '#00000000');
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < (type === 'grass' ? 26000 : 10000); i++) {
    const v = 45 + Math.floor(r() * 120),
      alpha = 0.07 + r() * 0.25;
    g.fillStyle =
      type === 'grass'
        ? 'rgba(' + v + ',' + (v + 12) + ',' + (v - 15) + ',' + alpha + ')'
        : 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')';
    g.fillRect(r() * size, r() * size, 1 + r() * 3, 1 + r() * 2);
  }
  if (type === 'water') {
    for (let i = 0; i < 280; i++) {
      const x = r() * size,
        y = r() * size,
        w = 4 + r() * 24;
      g.strokeStyle = i % 3 ? '#d7e8d521' : '#243b4c43';
      g.lineWidth = 0.5 + r() * 1.1;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + w * 0.6, y + 2, x + w, y);
      g.stroke();
    }
  } else if (type === 'grass') {
    for (let i = 0; i < 13000; i++) {
      const x = r() * size,
        y = r() * size;
      g.strokeStyle = ['#50603b77', '#a8bb7299', '#fdf9ddaa', '#7d884188'][i % 4];
      g.lineWidth = 0.5 + r() * 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y + 2 + r() * 4);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (type === 'water') t.repeat.set(3, 74);
  t.anisotropy = 4;
  return t;
}

function sceneryTier(){
  return document.getElementById('graphicsModeSelect')?.value || 'auto';
}
function serviceFacades(root) {
  const steel=material('#354858',.16), trim=material('#bec6bc',.12);
  const unit=station;
  const roofY=unit.baseY+1;
  for(const side of [-1,1]){
    const z=unit.z+side*unit.depth/2;
    for(let k=-6;k<=6;k+=2){
      if(side<0 || k===-6 || k===6) box(root,unit.x+k,roofY+1.29,z,.11,3.09,.27,steel);
      box(root,unit.x+side*unit.width/2,roofY+1.29,unit.z+k,.27,3.09,.11,steel);
    }
    box(root,unit.x,roofY+3.82,z,unit.width+.35,.17,.48,trim);
    box(root,unit.x+side*unit.width/2,roofY+3.82,unit.z,.48,.17,unit.depth+.35,trim);
  }
  for(const dx of [-1.6,1.6]){
    const x=-145+dx;
    for(const y of [.44,.68,1.55]) box(root,x,landscapeHeight(x,0)+y,0,.135,.105,.155,trim);
  }
}

function terrainColor(x, z) {
  const d = Math.abs(x - riverX(z)) - riverHalf(z);
  const c = new T.Color('#8da064').lerp(
    new T.Color('#b1a66e'),
    0.5 + 0.24 * (Math.sin(x * 0.071 + Math.cos(z * 0.036) * 2) + Math.cos(z * 0.09 - x * 0.05))
  );
  c.lerp(new T.Color('#66854c'), T.MathUtils.smoothstep(-x, 72, 195) * 0.8);
  if (x < -82 && x > -186)
    c.lerp(new T.Color('#c5a77e'), 1 - T.MathUtils.smoothstep(Math.abs(z - forestRoad(x)), 3.6, 6.6));
  c.lerp(new T.Color('#cbb593'), 1 - T.MathUtils.smoothstep(d, 4, 10));
  c.lerp(new T.Color('#705c46'), 1 - T.MathUtils.smoothstep(d, 2.4, 5));
  const path=Math.min(Math.abs(z-forestRoad(x)),Math.abs(d-4));
  const green=x>0?.86:T.MathUtils.smoothstep(path,1,5);
  const mottling=.87+.17*Math.sin(x*.29+Math.cos(z*.21)*2)+.12*Math.cos(z*.37+x*.18);
  c.r*=(1.26-.41*green)*mottling;c.g*=(1.44+.12*green)*mottling;c.b*=1.62*mottling;
  return c;
}

// A low-resolution occlusion map grounds objects even on phones without shadow maps.
// It follows the world, not the repeating grass UVs.
function occlusion() {
  const c = document.createElement('canvas');
  c.width = c.height = (sceneryTier()==="fast"?512:1024);
  const g = c.getContext('2d');
  g.fillStyle = 'white';
  g.fillRect(0, 0, c.width, c.height);
  g.scale(c.width / 500, c.height / 500);
  g.translate(250, 250);
  for (const t of forest) {
    const s = t.height / 3.8;
    const gradient = g.createRadialGradient(t.x, t.z, 0, t.x, t.z, 3 * s);
    gradient.addColorStop(0, '#000000ad');
    gradient.addColorStop(1, '#00000000');
    g.fillStyle = gradient;
    g.fillRect(t.x - 3 * s, t.z - 3 * s, 6 * s, 6 * s);
  }
  g.fillStyle = '#00000044';
  for (const [b] of [...buildings, ...covers]) {
    const { x, z, width: w, depth: d, height: h } = b;
    g.fillRect(x - w / 2 - 0.4, z - d / 2 - 0.4, w + 0.8, d + 0.8);
    const dx = h * 0.69,
      dz = -h * 0.44;
    g.beginPath();
    for (const [px, pz] of [
      [-w / 2, -d / 2],
      [-w / 2 + dx, -d / 2 + dz],
      [w / 2 + dx, -d / 2 + dz],
      [w / 2 + dx, d / 2 + dz],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ])
      g.lineTo(x + px, z + pz);
    g.fill();
  }
  g.save();
  for(const [b] of buildings){
    if(b.z<-135)continue;
    const start=b.z+b.depth/2, end=b.z>180?start+11:b.z>90?142:b.z>0?55:-53;
    if(end<=start)continue;
    g.strokeStyle='#513b2852';g.lineWidth=2.8;g.beginPath();g.moveTo(b.x,start);g.lineTo(b.x,end);g.stroke();
  }
  g.restore();
  valley.shade(g,forest.concat(parkTrees.map(({x,z})=>({x,z,height:5}))),buildings,station);
  for(const {x,z} of parkTrees){
    for(const [dx,dz,r,a] of [[0,0,2.8,.78],[2,-1.7,3.7,.44]]){
      const h=g.createRadialGradient(x+dx,z+dz,0,x+dx,z+dz,r);
      h.addColorStop(0,'rgba(19,32,27,'+a+')');h.addColorStop(1,'#22343700');
      g.fillStyle=h;g.fillRect(x+dx-r,z+dz-r,2*r,2*r);
    }
  }
  for(const [b] of buildings) {
    if(b.z < -138) continue;
    const v=b.z+b.depth/2+4;
    const fade=g.createLinearGradient(0,v-1.2,0,v+1.2);
    fade.addColorStop(0,'#21160100');fade.addColorStop(.5,'#211601bb');fade.addColorStop(1,'#21160100');
    g.fillStyle=fade;
    for(const k of [-1,1])g.fillRect(b.x+k*2.1,v-1.2,k*(b.width/2-2.1),2.4);
  }
  // Blend the gardens into disturbed earth; darken contact with the foundations.
  for(const [b] of buildings){
    const {x,z,width:w,depth:d}=b;
    for(const [reach,alpha] of [[2.1,.07],[1.14,.15],[.58,.29]]){
      g.fillStyle='rgba(43,33,20,'+alpha+')';
      g.fillRect(x-w/2-reach,z-d/2-reach,w+2*reach,d+2*reach);
    }
  }
  const ao = new T.CanvasTexture(c);
  ao.channel = 1;
  return ao;
}

function makeTerrain(root) {
  const terrainMat = new T.MeshStandardMaterial({
    map: tex('grass'),
    aoMap: occlusion(),
    aoMapIntensity: 1.55,
    vertexColors: true,
    roughness: 0.98,
  });
  terrainMat.userData.owned = true;
  valley.turf(terrainMat);
  // Keep the sun cast in the direct component as well as ambient.
  terrainMat.aoMapIntensity=.72;
  terrainMat.color.setRGB(1.04,1.15,1.16);
  terrainMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_AOMAP
       float exposure=texture2D(aoMap,vAoMapUv).r;
       diffuseColor.rgb*=mix(vec3(.18,.26,.32),vec3(1.),pow(exposure,2.4));
      #endif
    `);
  };
  // River banks need much finer samples than the eastern plateau. Keep colour
  // and occlusion attributes out of the renderer's position/normal/UV merger.
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) {
      const ox = -187.5 + col * 125,
        oz = -187.5 + row * 125;
      const geom = new T.PlaneGeometry(125, 125, groundColumns[col], groundRows);
      geom.rotateX(-Math.PI / 2);
      const { position: p, uv } = geom.attributes,
        colors = [],
        shades = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + ox,
          z = p.getZ(i) + oz;
        p.setY(i, landscapeHeight(x, z));
        uv.setXY(i, x / 7 + 0.29 * Math.sin(z * 0.09), z / 7 + 0.23 * Math.cos(x * 0.084));
        shades.push(0.5 + x / 500, 0.5 - z / 500);
        const c = terrainColor(x, z);
        colors.push(c.r, c.g, c.b);
      }
      geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geom.setAttribute('uv1', new T.Float32BufferAttribute(shades, 2));
      geom.computeVertexNormals();
      const m = new T.Mesh(geom, terrainMat);
      m.position.set(ox, 0, oz);
      Object.assign(m.userData, { backgroundSurface: true, noMerge: true });
      m.receiveShadow = true;
      root.add(m);
    }
}

// Shared irregular crown silhouettes: staggered branch tiers instead of uniform cones.
function coniferGeometry(seed) {
  const r = random(seed),
    sides = 5,
    pts = [],
    index = [];
  const profile = [
    [0, 0.22],
    [.16,1.14],[.31,.58],[.43,.95],[.65,.55],
    [1, 0.04],
  ];
  for (let i = 0; i < profile.length; i++)
    for (let j = 0; j < sides; j++) {
      const [y, rad] = profile[i],
        a = (j * 2 * Math.PI) / sides + (i % 2) * 0.24;
      const uneven = rad * (0.82 + r() * 0.35),
        height = y + (r() - 0.5) * 0.045;
      pts.push(Math.cos(a) * uneven, height, Math.sin(a) * uneven);
      if (i > 0) {
        const prev = (i - 1) * sides + j,
          next = (i - 1) * sides + ((j + 1) % sides),
          cur = i * sides + j,
          ncur = i * sides + ((j + 1) % sides);
        index.push(prev, cur, next, next, cur, ncur);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function environmentalMesh(root, geom, paint, x, y, z, sx = 1, sy = sx, sz = sx, rotation = 0) {
  const m = new T.Mesh(geom, paint);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = rotation;
  m.userData.scenicBatch = true;
  root.add(m);
  return m;
}
// Batch static vegetation by material and small geographic cells. This keeps
// the number of GPU draw calls down, and the same ordinary mesh works in 2D fallback.
function batchScenicMeshes(root) {
  const groups = new Map();
  for (const m of root.children) {
    if (!m.userData.scenicBatch) continue;
    const k = Math.floor(m.position.x / 125) + ':' + Math.floor(m.position.z / 125);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  const pos = new T.Vector3(),
    normal = new T.Vector3(),
    normalMatrix = new T.Matrix3();
  const canopy = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  canopy.userData.owned = true;
  for (const group of groups.values()) {
    if (group.length < 3) continue;
    const colors = [],
      vertices = [],
      normals = [],
      indices = [];
    let offset = 0;
    for (const m of group) {
      m.updateMatrix();
      normalMatrix.getNormalMatrix(m.matrix);
      const g = m.geometry,
        p = g.getAttribute('position'),
        n = g.getAttribute('normal'),
        ix = g.getIndex();
      for (let i = 0; i < p.count; i++) {
        const tint = m.material.color;
        const light = 0.9 + 0.21 * T.MathUtils.clamp(p.getY(i), -0.9, 1);
        colors.push(tint.r*light,tint.g*light,tint.b*light);
        pos.fromBufferAttribute(p, i).applyMatrix4(m.matrix);
        vertices.push(pos.x, pos.y, pos.z);
        normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
        normals.push(normal.x, normal.y, normal.z);
      }
      if (ix) for (let i = 0; i < ix.count; i++) indices.push(offset + ix.getX(i));
      else for (let i = 0; i < p.count; i++) indices.push(offset + i);
      offset += p.count;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, canopy);
    m.userData.noMerge = true;
    m.castShadow = true;
    m.name = 'Группа растительности';
    root.add(m);
    for (const original of group) root.remove(original);
  }
}
function treeAt(root, x, z, scale, kind, r, trees) {
  const y = landscapeHeight(x, z),
    rot = r() * Math.PI * 2;
  const bark = trees.barks[kind === 'broad' ? 1 : 0];
  const trunk = environmentalMesh(
    root,
    trees.trunk,
    bark,
    x,
    y + 1.8 * scale,
    z,
    0.86 * scale,
    scale,
    scale,
    rot
  );
  trunk.rotation.z = (r() - 0.5) * 0.09;
  if (kind === 'broad') {
    trees.foliage.push([x,y,z,scale,rot]);
    // Keep the deterministic species and trunk distribution.
    r(); r();
  } else {
    trees.boughs.push([x, y, z, scale, rot]);
    const color = trees.pines[Math.floor(r() * trees.pines.length)],
      variant = trees.conifers[Math.floor(r() * trees.conifers.length)];
    environmentalMesh(
      root,
      variant,
      color,
      x,
      y + 1.65 * scale,
      z,
      0.18 * scale,
      (4.85 + r()) * scale,
      0.18 * scale,
      rot
    );
  }
}
const concrete = material('#8b9189', 0.04);
const coping = material('#bbc0ac', 0.06);
const darkSteel = material('#35434a', 0.17);
const warning = material('#d5a160', 0.17);

const steel = material('#54747c', 0.18);
const seams = material('#5c655c', 0.06);
const optics = material('#c19b67', 0.28, 1.12);

function arenaCover(root, { x, z, width, depth, baseY, height }, style, plate) {
  const draw = (dx, y, dz, w, h, d, paint) => box(root, x + dx, baseY + y, z + dz, w, h, d, paint);
  if (style === 'container') {
    draw(0, height / 2, 0, width, height, depth, steel);
    for (let i = 1; i < width / 0.39; i++) {
      const dx = -width / 2 + i * 0.39;
      draw(dx, height / 2, depth / 2, 0.055, height - 0.24, 0.08, darkSteel);
      draw(dx, height / 2, -depth / 2, 0.055, height - 0.24, 0.08, darkSteel);
    }
    for (const direction of [-1, 1]) {
      const side = direction * (depth * 0.5 + 0.061);
      const band = box(
        root,
        x - width * 0.22,
        baseY + height * 0.56,
        z + side,
        width * 0.4,
        0.65,
        0.045,
        plate
      );
      band.rotation.y = direction === 1 ? 0 : Math.PI;
      for (const dx of [0.33, 0.38]) {
        draw(width * dx, height * 0.5, side, 0.053, height - 0.28, 0.069, coping);
        draw(width * dx, height * 0.43, side, 0.21, 0.076, 0.098, warning);
      }
      draw(0, height - 0.1, (direction * depth) / 2, width, 0.17, 0.13, darkSteel);
      draw(0, 0.14, (direction * depth) / 2, width, 0.17, 0.13, darkSteel);
      for (const end of [-1, 1])
        draw(end * (width / 2 - 0.08), height / 2, (direction * depth) / 2, 0.16, height, 0.13, warning);
    }
    return;
  }
  if (x < -80) draw(0, -0.15, 0, width - 0.05, 0.38, depth - 0.05, darkSteel);
  draw(
    0,
    height / 2,
    0,
    width,
    height,
    depth,
    style === 'wood' ? arenaPropFinish('wood', '#998b78') : concrete
  );
  draw(0, height - 0.07, 0, width + 0.1, 0.14, depth + 0.1, style === 'wood' ? darkSteel : coping);
  if (style === 'wood') {
    for (const dir of [-1, 1]) {
      const dz = (dir * depth) / 2;
      for (let y = 0.28; y < height - 0.18; y += 0.28) draw(0, y, dz, width, 0.018, 0.036, seams);
      for (const side of [-1, 1])
        draw(side * (width / 2 - 0.17), height / 2, dz, 0.12, height, 0.09, darkSteel);
      for(const side of [-1,1]){
        draw(width*side*.29,height/2,dz,.07,height,.09,coping);
        draw(width*side*.29,height*.74,dz,.14,.22,.13,darkSteel);
      }
      draw(-width*.135,height*.57,dz,width*.21,.31,.085,coping);
      draw(-width*.135,height*.61,dz,width*.18,.052,.098,darkSteel);
    }
  } else {
    for (const dir of [-1, 1])
      for (let dx = -width * 0.5 + 0.35; dx < width * 0.5; dx += 0.55) {
        draw(dx, height * 0.68, dir * depth * 0.5, 0.21, 0.23, 0.05, warning).rotation.z = -0.42;
      }
  }
}

function identification() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#213440';
  g.fillRect(0, 0, 384, 128);
  g.fillStyle = '#dc9849';
  g.fillRect(0, 0, 103, 128);
  g.fillStyle = '#1f3031';
  g.font = 'bold 62px system-ui';
  g.fillText('07', 7, 84);
  g.fillStyle = '#fcf1d2';
  g.font = 'bold 46px system-ui';
  g.fillText('ЯСТРИКС', 119, 65, 247);
  for (let i = 0; i < 55; i++) g.fillRect(120 + i * 4.4, 79, i % 4 ? 1 : 3.6, 22);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const paint = new T.MeshStandardMaterial({ map, roughness: 0.6 });
  paint.userData.owned = true;
  return paint;
}

function detailRange(root) {
  const pad = material('#666d68', 0.02);
  const lane = material('#ada28b', 0.06);
  box(root, 72, 0.064, -120.5, 48, 0.152, 31, pad).userData.groundDetail = true;
  for (let x = 50; x < 97; x += 4) box(root, x, 0.146, -120.5, 0.035, 0.01, 31, seams);
  for (let z = -134; z < -104; z += 4) box(root, 72, 0.146, z, 47, 0.01, 0.035, seams);
  for (const z of [-134, -105]) box(root, 72, 0.151, z, 47, 0.01, 0.1, lane);
  const plate = identification();
  for (const [block, style] of covers) arenaCover(root, block, style, plate);
  for (const { x, z } of rangeLights) {
    cylinder(root, x, 2.5, z, 0.085, 0.14, 5, darkSteel, 8);
    box(root, x, 4.91, z, 0.52, 0.18, 0.48, darkSteel);
    box(root, x, 4.8, z, 0.39, 0.07, 0.35, optics);
  }
  observatory(root);
  sign(root, 70, 2, -128.6, 'ПОЛИГОН', 'ОБСЕРВАТОРИЯ', '#d2ba92', 0.8);
}

function observatory(root) {
  const { x, z, width: w, depth: d } = station,
    y = station.baseY + 1;
  const panelFinish=new T.MeshStandardMaterial({color:'#cedce8',roughness:.46,metalness:.21});
  const foundation=new T.MeshStandardMaterial({color:'#b3babc',roughness:.95});
  for(const [paint,key,rx,ry] of [[panelFinish,'metal_plate',3,1],[foundation,'dirty_concrete',3,1]]){
    paint.userData.owned=true;
    if(paint===panelFinish) paint.emissive.set('#1f2932');
    if(paint===panelFinish) paint.map=valley.dome();
    else addPhoto(paint,'map','derby/'+key+'_diff_1k.jpg',rx,ry);
    if(sceneryTier()!=='fast'){
      addPhoto(paint,'normalMap','derby/'+key+'_nor_gl_1k.jpg',rx,ry);
      paint.normalScale.setScalar(paint===panelFinish ? 0.085 : 0.42);
    }
  }
  box(root,x,y+1.35,z,w,5.3,d,foundation);
  box(root, x, y + 3.99, z, w + 0.5, 0.25, d + 0.5, darkSteel);
  for (const s of [-1, 1]) {
    box(root, x, y + 3.25, z + (s * d) / 2, w, 0.92, 0.16, steel);
    box(root, x + (s * w) / 2, y + 3.25, z, 0.16, 0.92, d, steel);
    for (let i = -6; i <= 6; i += 2) {
      box(root, x + i, y + 3.25, z + (s * d) / 2, 0.12, 1, 0.24, darkSteel);
      box(root, x + (s * w) / 2, y + 3.25, z + i, 0.24, 1, 0.12, darkSteel);
    }
    box(root, x + s * 1.25, y + 1.45, z + d / 2, 0.19, 2.9, 0.26, warning);
  }
  box(root, x, y + 1.35, z + d / 2, 2.4, 2.7, 0.21, darkSteel);
  box(root, x, y + 2.72, z + d / 2 + 0.24, 3.8, 0.12, 0.76, coping);
  box(root, x, y + 2.61, z + d / 2 + 0.44, 1.58, 0.08, 0.08, optics);
  sign(root, x + 3.58, y + 1.94, z + d / 2 + 0.1, 'КУПОЛ', 'СТАНЦИЯ 01', '#ffce7e', 0.72);

  // The slot between the shutters exposes a dark inner dome and the telescope.
  cylinder(root, x, y + 4.16, z, 6.85, 6.85, 0.29, darkSteel, 36);
  cylinder(root,x,y+4.39,z,6.74,6.74,.16,warning,36);
  for(const dir of [-1,1]) {
    box(root,x+dir*6.8,y+1.23,z+d/2, .45,3.1,.28,warning);
    box(root,x+dir*w/2,y+1.17,z, .21,.47,d,darkSteel);
    for(let f=-5;f<6;f+=2) box(root,x+dir*w/2,y+1.18,z+f,.26,.51,.14,warning);
  }
  const pivot = y + 4.23,
    pi = Math.PI;
  const dome = new T.Mesh(new T.SphereGeometry(6.48, 24, 10, 0, pi * 2, 0, pi / 2), darkSteel);
  dome.position.set(x, pivot, z);
  root.add(dome);
  for (const s of [0, 1]) {
    const shutter = new T.Mesh(
      new T.SphereGeometry(6.62, 18, 12, (s + 0.57) * pi, 0.86 * pi, 0, pi / 2),
      panelFinish
    );
    shutter.position.copy(dome.position);
    shutter.castShadow = true;
    root.add(shutter);
  }
  for (const a of [-0.43, -0.21, 0, 0.21, 0.43]) {
    const rib = new T.Mesh(new T.TorusGeometry(6.64, 0.075, 5, 21, pi), Math.abs(a) > 0.4 ? warning : steel);
    rib.position.copy(dome.position);
    rib.rotation.y = a * pi;
    root.add(rib);
  }
  for (const [t, length, radius, paint] of [
    [6.65, 2.95, 0.94, steel],
    [7.26, 0.19, 1, warning],
    [8.02, 0.37, 1.03, darkSteel],
    [8.22, 0.06, 0.86, coping],
    [8.26, 0.04, 0.79, darkSteel],
    [8.293, 0.03, 0.46, steel],
  ]) {
    const lens = cylinder(root, x, pivot + t * 0.58, z + t * 0.815, radius, radius, length, paint, 24);
    lens.rotation.x = Math.atan2(0.815, 0.58);
  }
}

function roads(root) {
  const asphalt = new T.MeshStandardMaterial({ map: tex('asphalt'), roughness: 0.89, color: '#b2b4b0' });
  asphalt.userData.owned = true;
  addPhoto(asphalt, 'map', 'derby/asphalt_02_diff_1k.jpg', 1, 1);
  if(sceneryTier()!=='fast'){
    addPhoto(asphalt,'normalMap','derby/asphalt_02_nor_gl_1k.jpg',1,1);
    asphalt.normalScale.setScalar(.32);
  }
  asphalt.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        float grit=texture2D(map,vMapUv*.28+vec2(.23,.17)).g;
        diffuseColor.rgb*=vec3(.80,.84,.88)*(.84+grit*.91);
      #endif
    `);
  };
  const line = material('#b6b5a1', 0),
    paving = material('#9e9c90', 0);
  function stripe(x, y, z, w, d, paint = line) {
    const m = box(root, x, y, z, w, 0.008, d, paint);
    m.userData.groundDetail = true;
    return m;
  }
  function pave(x, z, w, d, top) {
    const m = box(root, x, top - 0.12, z, w, 0.24, d, asphalt);
    m.userData.groundDetail = true;
    const { position, uv } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 6, position.getZ(i) / 6);
  }
  for (const z of crossStreets) {
    pave(121.5, z, 245, 10, 0.08);
    // Keep the crossing mouths open instead of running a raised curb through them.
    let prev = -1;
    for (const edge of [...avenues.map((x) => x - 4.5), 244]) {
      const x = (prev + edge) / 2,
        w = edge - prev;
      for (const dir of [-1, 1]) {
        stripe(x, 0.089, z + dir * 4.62, w, 0.11);
        box(root, x, 0.066, z + dir * 5.36, w, 0.168, 0.72, paving).userData.groundDetail = true;
      }
      box(root, x, 0.059, z - 6.53, w, 0.174, 1.63, paving).userData.groundDetail = true;
      prev = edge + 9;
    }
    for (let x = 3; x < 242; x += 9)
      if (avenues.every((a) => Math.abs(a - x) > 7)) stripe(x, 0.089, z, 4.4, 0.13);
  }
  for (const x of avenues) {
    pave(x, 0, 9, 500, 0.1);
    for (const dir of [-1, 1]) {
      let prev = -250;
      for (const edge of [...crossStreets.map((z) => z - 5), 250]) {
        stripe(x + dir * 4.2, 0.11, (prev + edge) / 2, 0.1, edge - prev);
        const len=edge-prev;
        if(len>0){
          box(root,x+dir*4.69,.069,(prev+edge)/2,.36,.144,len,paving).userData.groundDetail=true;
          box(root,x+dir*5.77,.035,(prev+edge)/2,1.78,.07,len,material('#948b7a',0)).userData.groundDetail=true;
          for(let v=prev+3;v<edge;v+=3)stripe(x+dir*5.77,.073,v,1.78,.025,darkSteel);
        }
        prev = edge + 10;
      }
    }
    for (let z = -244; z < 246; z += 10)
      if (crossStreets.every((a) => Math.abs(a - z) > 11)) stripe(x, 0.11, z, 0.13, 4.7);
    for (const z of crossStreets)
      for (let i = -3; i <= 3; i++) stripe(x + i * 0.98, 0.113, z + 7.6, 0.45, 2.6);
  }
  pave(bridge.x, bridge.z, bridge.width, bridge.depth, 0.1);
  for (let x = -81; x < -3; x += 9) stripe(x, 0.115, bridge.z, 4.4, 0.15, warning);
  for (const rail of bridgeRails) {
    const { x, z, width, depth, baseY, height } = rail;
    const side = Math.sign(z - bridge.z);
    box(root, x, baseY - 0.41, z - side * 2.47, width, 0.68, 5.06, concrete);
    box(root, x, baseY + 0.25, z, width, 0.5, depth, coping);
    box(root, x, baseY + height - 0.06, z, width, 0.12, depth, darkSteel);
    box(root, x, 0.85, z, width, 0.063, 0.12, steel);
    stripe(x, 0.115, z - side * 0.54, width, 0.12);
    for (let i = -41; i <= 41; i += 2) {
      box(root, x + i, 0.84, z, 0.1, 0.6, 0.11, darkSteel);
      if ((i + 41) % 6 === 0) box(root, x + i, 1.18, z, 0.35, 0.08, 0.23, warning);
    }
    for (let i = -3; i <= 3; i++) box(root, x + i * 11, -1.62, z - side, 0.98, 2.4, 1.6, concrete);
  }
}

// Follow the hills and river mouth continuously. Warm reflectors and the top
// rail keep the play limit visible even when looking straight down a road.
function perimeter(root) {
  const pos = [],
    uv = [],
    indices = [];
  for (const side of [-1, 1])
    for (const turn of [false, true]) {
      for (let t = -250; t <= 250; t += 5) {
        const x = turn ? t : side * 249.9,
          z = turn ? side * 249.9 : t;
        const y = Math.max(-1.25, groundHeight(x, z));
        const i = pos.length / 3;
        pos.push(x, -5, z, x, y + 0.94, z);
        uv.push(t / 5, 0, t / 5, 1);
        if (t > -250) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
        if (t % 10 === 0) {
          box(root, x, y + 0.57, z, 0.19, 1.16, 0.19, darkSteel);
          box(root, x, y + 1.1, z, 0.23, 0.17, 0.23, warning);
        }
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#626558';
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#353f40';
  g.fillRect(0, 0, 128, 17);
  g.fillStyle = '#edb055';
  g.fillRect(0, 3, 128, 7);
  g.fillStyle = '#f8edd0';
  g.fillRect(13, 3, 25, 7);
  const texture = new T.CanvasTexture(c);
  texture.wrapS = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  const wall = new T.MeshStandardMaterial({ map: texture, side: T.DoubleSide });
  wall.userData.owned = true;
  root.add(new T.Mesh(geo, wall));
}

function surveyMark(root) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'),
    r = random(173);
  g.fillStyle = '#777b75';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 13000; i++) {
    g.fillStyle = r() < 0.5 ? '#20262930' : '#f9e9cc42';
    g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
  }
  g.translate(256, 256);
  for (const [radius, thickness, color] of [
    [250, 10, '#444947'],
    [218, 4, '#e3d3aa'],
    [142, 9, '#d7a250'],
    [73, 3, '#e3d3aa'],
  ]) {
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.strokeStyle = color;
    g.lineWidth = thickness;
    g.stroke();
  }
  for (let i = 0; i < 72; i++) {
    const major = i % 6 === 0;
    g.fillStyle = major ? '#ecb652' : '#eddfc0';
    g.fillRect(223, major ? -4 : -1, major ? 21 : 10, major ? 8 : 2);
    if (i % 18 === 0) g.fillRect(85, -6, 42, 12);
    g.rotate(Math.PI / 36);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const paint = new T.MeshStandardMaterial({
    map,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  paint.userData.owned = true;
  const disc = new T.Mesh(new T.CircleGeometry(4, 64), paint);
  disc.rotation.x = -Math.PI * 0.5;
  disc.position.y = 0.006;
  disc.userData.groundDetail = true;
  root.add(disc);
}

function buildLandscape() {
  const root = new T.Group();
  root.userData.obstacles = sniperObstacles;
  const r = random(876);
  makeTerrain(root);
  ridgeline(root);
  surveyMark(root);
  const rp = [],
    indices = [],
    uv = [];
  for (let i = 0; i <= 100; i++) {
    const z = -250 + i * 5,
      x = riverX(z),
      w = riverHalf(z) + 5.5;
    rp.push(x - w, -1.25, z, x + w, -1.25, z);
    uv.push(0, i / 100, 1, i / 100);
    if (i < 100) {
      const j = i * 2;
      indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }
  const rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
  rg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  rg.setIndex(indices);
  rg.computeVertexNormals();
  const waterTex = tex('water');
  const waterMat = new T.MeshStandardMaterial({
    color: '#e1faff',
    map: waterTex,
    roughness: 0.34,
    metalness: 0.18,
    side: T.DoubleSide,
  });
  waterMat.userData.owned = true;
  waterMat.normalScale.set(0.27, 0.27);
  addPhoto(waterMat, 'normalMap', 'terminal/water_nor.jpg', 3, 49);
  const water = new T.Mesh(rg, waterMat);
  water.userData.softwareColor = '#557d84';
  root.add(water);
  root.userData.water = water;
  // Varied species with deliberately limited shared low-poly meshes for mobile.
  const trees = {
    trunk: new T.CylinderGeometry(0.13, 0.25, 3.8, 7),
    boughs: [], foliage: [],
    conifers: [coniferGeometry(21), coniferGeometry(61), coniferGeometry(91)],

    barks: ['#614b38', '#a6a393'].map((c) => material(c, 0)),
    pines: ['#294a36', '#3c5a3d', '#36523b', '#486849', '#4b5e3d'].map((c) => material(c, 0)),
    leaves: ['#436329','#5d7831','#395b26','#779146','#576f2d'].map((c) => material(c, 0)),
  };
  const trunk = trees.trunk,
    bark = trees.barks[0];
  for (const { x, z, height } of forest)
    treeAt(root, x, z, height / 3.8, r() < 0.25 ? 'broad' : 'pine', r, trees);
  pineBoughs(root, trees.boughs);
  deciduous(root, trees.foliage.concat(parkTrees.filter(({x,z})=>!labTree(x,z)).map(({x,z})=>[x,0,z,1.11,x*.41])));
  // Bank vegetation and small stones, all part of the landscape dressing.
  const scrub = new T.DodecahedronGeometry(1, 0),
    stoneGeo = new T.IcosahedronGeometry(1, 0);
  const stones = ['#777c70', '#8a8477', '#686e61'].map((c) => material(c, 0));
  for (let i = 0; i < 76; i++) {
    const z = -235 + r() * 470,
      side = i % 2 ? 1 : -1,
      x = riverX(z) + side * (riverHalf(z) + 8 + r() * 5);
    if (Math.abs(z + 14) < 14 || x > -13) continue;
    const y = landscapeHeight(x, z),
      scale = 0.4 + r() * 1;
    environmentalMesh(
      root,
      scrub,
      trees.leaves[i % 5],
      x,
      y + scale * 0.38,
      z,
      scale,
      scale * 0.52,
      scale * 0.8,
      r() * 7
    );
    if (i % 4 === 0)
      environmentalMesh(
        root,
        stoneGeo,
        stones[i % 3],
        x - side * 2.7,
        y - 0.25,
        z + 2,
        scale * 0.8,
        scale * 0.42,
        scale * 0.65,
        r() * 8
      );
  }
  for (let i = 0; i < 115; i++) {
    const x = -229 + r() * 135,
      z = -237 + r() * 474,
      y = landscapeHeight(x, z);
    if (Math.abs(z - 8) < 7) continue;
    const scale = 0.22 + r() * 0.82;
    environmentalMesh(
      root,
      i % 4 ? scrub : stoneGeo,
      i % 4 ? trees.leaves[i % 5] : stones[i % 3],
      x,
      y + scale * 0.29,
      z,
      scale,
      scale * 0.48,
      scale * 0.8,
      r() * 7
    );
  }
  // Keep plantings on borders, clear of thresholds, courtyards and street crossings.
  const garden=random(350);
  const clusters=[];
  for(const [b] of buildings){
    if(b.z<-138)continue;
    for(const side of [-1,1]){
      for(let j=0;j<12;j++){
        const u=b.x+side*(2.32+garden()*(b.width*.5-2.45));
        const v=b.z+b.depth*.5+3.55+garden()*.93;
        const size=.30+garden()*.44;
        if(crossStreets.every(t=>Math.abs(v-t)>9)&&avenues.every(t=>Math.abs(u-t)>7.75))
          clusters.push([u,v+.48,size]);
      }
    }
  }
  for(const {x,z} of parkTrees)if(!labTree(x,z))for(let j=0;j<10;j++){
    const t=j*2.4,a=.58+garden()*.64;
    clusters.push([x+a*Math.sin(t),z+a*Math.cos(t),.25+garden()*.42])
  }
  gardens(root,clusters.filter(([x,z])=>
    !(x>36 && x<66 && z>43 && z<48) &&
    Math.abs(x)<248 && Math.abs(z)<248 &&
    buildings.every(([b])=> Math.abs(x-b.x)>b.width/2+1.1 ||
      z < b.z-b.depth/2-1.15 || (z>b.z+b.depth/2+3.75 && Math.abs(x-b.x)>2.24))));
  roads(root);
  perimeter(root);
  const line=material('#d9d4b8',0);
  architecture(root,sceneryTier());
  buildLobby(root);
  const metal = material('#57605c', 0.16),
    wood = material('#9a7652', 0),
    planter = material('#989b87', 0);
  for (const { x, z, width, depth } of planters) {
    box(root, x, 0.25, z, width, 0.5, depth, planter);
    environmentalMesh(root, scrub, trees.leaves[Math.floor(x) % 5], x, 0.67, z, 0.88, 0.42, 0.46, 0);
  }
  for (const { x, z } of benches) {
    box(root, x, 0.51, z, 1.65, 0.13, 0.43, wood);
    box(root, x, 0.79, z + 0.18, 1.65, 0.35, 0.08, wood);
    for (const dir of [-1, 1]) box(root, x + dir * 0.6, 0.22, z, 0.075, 0.49, 0.33, metal);
  }
  for (const { x, z } of parkTrees) {
    box(root,x,.03,z,2.32,.06,2.32,material('#554634',0));
    for(const k of [-1,1]){
      box(root,x+k*1.19,.047,z,.12,.094,2.5,planter);
      box(root,x,.047,z+k*1.19,2.32,.094,.12,planter);
    }
    if(!labTree(x,z))environmentalMesh(root, trunk, bark, x, 1.6, z, 0.9, 0.95, 0.9);
    r(); r();
  }
  for (const { x, z } of lamps) {
    cylinder(root, x, 2.25, z, 0.085, 0.12, 4.5, metal, 6);
    box(root, x, 4.5, z - 0.3, 0.5, 0.13, 0.8, optics);
  }
  for (const [x, z] of [
    [137, 55],
    [50, 145],
    [137, 145],
  ]) {
    box(root, x, 0.005, z, 17, 0.102, 5.8, material('#777c77', 0)).userData.groundDetail = true;
    for (let i = 0; i < 5; i++) {
      box(root, x - 7 + i * 3, 0.068, z, 0.1, 0.015, 4, line);
    }
  }
  sign(root, -145, landscapeHeight(-145, 0) + 2.25, 0, 'ЛЕС', 'ЛАНДШАФТ', '#bac699', 0.9);
  for (const dx of [-1.6, 1.6])
    box(root, -145 + dx, landscapeHeight(-145 + dx, 0) + 0.92, 0, 0.12, 1.86, 0.14, material('#605f51', 0.1));
  serviceFacades(root);
  detailRange(root);
  batchScenicMeshes(root);
  // Opt the local untextured finishes into mergeStatic's vertex-colour path.
  // Never tag cached paints: the same metal can appear on other maps.
  const finishes = new Map();
  for (const m of root.children)
    if (m.isMesh && !m.material.isMeshBasicMaterial) {
      const paint = m.material;
      if (!paint.userData.owned && !paint.map && !paint.vertexColors && !paint.emissive.getHex()) {
        if (!finishes.has(paint)) {
          const finish = paint.clone();
          Object.assign(finish.userData, { owned: true, mergeGroup: 'observatory', solidColor: paint.color });
          finishes.set(paint, finish);
        }
        m.material = finishes.get(paint);
      }
      m.receiveShadow = true;
      if (
        !m.userData.backgroundSurface &&
        !m.userData.groundDetail &&
        m !== water &&
        (m.geometry.parameters?.height ?? 0) > 0.55
      )
        m.castShadow = true;
    }
  labGarden(root,sceneryTier());
  return root;
}

export { landscapeHeight, buildLandscape };


// Build a varied leaf spray once. Bend each layer outwards to avoid flat angular crowns.
function spray(){
 const cv=document.createElement('canvas');cv.width=cv.height=384;
 const ctx=cv.getContext('2d'),rng=random(8317);
 for(let i=0;i<105;i++){
  const t=rng()*Math.PI*2,r=Math.sqrt(rng())*134;
  const x=192+Math.cos(t)*r,y=193+Math.sin(t)*r;
  for(let j=0;j<52;j++){
   const u=rng()*6.28,a=rng()*42;
   const q=.49+rng()*.42+(180-y)*.0019;
   ctx.fillStyle='rgb('+Math.round(110*q)+','+Math.round(143*q)+','+Math.round(80*q)+')';
   ctx.beginPath();ctx.ellipse(x+a*Math.cos(u),y+a*Math.sin(u),1.9+rng()*4.6,1.33+rng()*2.15,u,0,Math.PI*2);ctx.fill();
  }
 }
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const paint=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.43});
 paint.userData.owned=true;return paint;
}
function foliage(root,items){
 const fan=new T.PlaneGeometry(1,1,2,2),attr=fan.attributes.position;
 for(let j=0;j<attr.count;j++)attr.setZ(j,.31-.92*(attr.getX(j)**2+attr.getY(j)**2));
 const leaves=new T.InstancedMesh(fan,spray(),items.length),tx=new T.Object3D();
 for(const [i,[x,y,z,w,h,t,r,col]] of items.entries()){
   tx.position.set(x,y,z);tx.rotation.set(t,r,.29*Math.sin(i),'YXZ');tx.scale.set(w,h,w);
   tx.updateMatrix();leaves.setMatrixAt(i,tx.matrix);leaves.setColorAt(i,new T.Color(col))
 }
 root.add(leaves);
}
function gardens(root,items){
 const bunch=[];
 const rng=random(830);
 for(const [x,z,s] of items){
   const color=['#d4daab','#ccdafa','#f8c783','#acc6a5'][Math.floor(rng()*4)];
   for(const k of [0,1.57])bunch.push([x,s*.32,z,s*2.08,s*(.81+rng()),-.21,k+x,color]);
 }
 // Single alpha-tested batch of locally drawn grass and seed heads at the planting edge.
 const c=document.createElement('canvas');c.width=256;c.height=192;
 const g=c.getContext('2d');
 for(let j=0;j<155;j++){
   const x=35+rng()*186,y=10+rng()*140,bend=65*(rng()-.5);
   const grad=g.createLinearGradient(0,192,0,y);
   grad.addColorStop(0,'#252c19');grad.addColorStop(1,j%4?'#93984e':'#c7bb74');
   g.fillStyle=grad;g.beginPath();g.moveTo(x,192);g.quadraticCurveTo(x,117,x+bend,y);
   g.quadraticCurveTo(x+5,121,x+6,192);g.fill();
   if(j%6===0){
     g.fillStyle=j%12?'#f7d7a1':'#c5abec';
     g.beginPath();g.ellipse(x+bend,y,3,10,bend*.009,0,Math.PI*2);g.fill();
   }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.46});
 mat.userData.owned=true;
 const fan=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,items.length*2);
 const m=new T.Object3D();
 items.forEach(([x,z,s],i)=>{
   const h=.24+s*.74;
   m.position.set(x+.55*(rng()-.5),h*.46,z+.32+rng()*.39);
   m.scale.set(.7+s,h,1);
   for(let j=0;j<2;j++){
     m.rotation.set(-.13,x+j*1.57,0);m.updateMatrix();fan.setMatrixAt(i*2+j,m.matrix);
   }
 });
 fan.userData.noMerge=true;root.add(fan);
 foliage(root,bunch);
}
function deciduous(root,trees){
 const rng=random(5107),items=[],limbs=[],m=new T.Object3D();
 const count=sceneryTier()==='fast'?5:9;
 for(const [x,y,z,s,r] of trees){
  const narrow=Math.sin(x*3.1+z)>.48;
  const spread=(narrow?2.25:3.6+rng()*.83)*s,high=(3.84+rng()*1.52+(narrow?.84:0))*s;
  const col=['#e6eac4','#c5d6e0','#c6c8a0','#fff0b8'][Math.floor(rng()*4)];
  for(let j=0;j<count;j++){
   const a=r+j*2.399,h=high+(j/count-.33)*2.6*s,dist=(1-j/count)*spread*.52;
   const u=x+Math.sin(a)*dist,v=z+Math.cos(a)*dist;
   const width=spread*(.68+rng()*.35);
   items.push([u,y+h,v,width,width*(.77+rng()*.53),-.08-rng()*.47,a,col]);
   // Fine forks use the existing branch and canopy batches.
   const from=new T.Vector3(x,y+s*(1.74+j*.09),z),to=new T.Vector3(u,y+h,v);
   if(j%2===0 && x>0){
     for(const side of [-1,1]){
       const tip=to.clone().add(new T.Vector3(Math.sin(a+side*.94)*width*.31,width*(rng()*.38-.1),Math.cos(a+side*.94)*width*.31));
       const fork=from.clone().lerp(to,.68),branch=tip.clone().sub(fork);
       m.position.lerpVectors(fork,tip,.5);m.scale.set(.044*s,branch.length(),.044*s);
       m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),branch.normalize());m.updateMatrix();limbs.push(m.matrix.clone());
       items.push([tip.x,tip.y,tip.z,width*.93,width*.74,-.34,a+side*.94,col]);
     }
   }
   const dir=to.clone().sub(from);
   m.position.lerpVectors(from,to,.5);m.scale.set(.095*s,dir.length(),.095*s);
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());m.updateMatrix();limbs.push(m.matrix.clone());
  }
 }
 if(!items.length)return;
 const trunk=new T.InstancedMesh(new T.CylinderGeometry(.34,1,1,5),material('#514434',0),limbs.length);
 trunk.userData.noMerge=true;limbs.forEach((m,i)=>trunk.setMatrixAt(i,m));root.add(trunk);foliage(root,items);
}
