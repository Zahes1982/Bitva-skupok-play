import {solar} from './solstice.js';
import { campus, floorAtlas, daylight } from './campus.js';
import * as T from '@vendor/three.module.min.js';
import { localPhoto } from '../render/surfaces.js';
import { district } from './ground.js';

// Instance the exact solids used by the simulation. Group by neighbourhood for frustum culling.
export function architecture(root, tier) {
  const wayfinding = [],
    groups = new Map(),
    fast = tier === 'fast';
  const graphite = '#30434c',
    wood = '#80513a',
    linen = '#d0c6ae',
    bronze = '#ba794b',
    teal = '#287475';
  const site = campus(root, tier);
  for (const b of district.rooms) {
    const { x, z, width: w, depth: d, levels, type } = b,
      top = levels.at(-1);
    const key = Math.floor((z + 250) / 100) + '/' + Math.floor(x / 125);
    if (!groups.has(key)) groups.set(key, []);
    const group = groups.get(key);
    const town = type.startsWith('town'),
      warm = type === 'town' || x === 51;
    const wall = town
      ? { town: '#a7785c', town2: '#dccdb2', town3: '#b0a691' }[type]
      : x === 51
        ? '#b6afa1'
        : type === 'office2'
          ? '#a16b53'
          : '#a1aaa6';
    const accent = town ? '#695342' : x === 51 ? '#314046' : '#405256';
    const id = district.rooms.indexOf(b);
    const add = (cx, y, cz, width, height, depth, color, kind = 0) =>
      group.push([cx, y, cz, width, height, depth, color, [x, z, w, d], [kind, id]]);
    site.detail(b, add);
    for (const o of b.parts) {
      const { x: u, z: v, baseY: y, width: W, depth: D, height: H, role } = o;
      const color =
        {
          step: '#9e8061',
          core: town ? '#a8845e' : '#344746',
          roof: graphite,
          floor: town ? '#d6ae80' : '#c2c0b6',
          sill: wall,
          desk: wood,
          seat: teal,
          divider: '#b5a992',
          cabinet: '#42555c',
          pier: town ? wall : '#63777a',
        }[role] || wall;
      add(
        u,
        y + H / 2,
        v,
        W,
        H,
        D,
        color,
        role === 'floor'
          ? 3
          : role === 'core'
            ? 5
            : ['jamb', 'pier', 'lintel', 'sill'].includes(role)
              ? type === 'town' || type === 'office2'
                ? 2
                : 1
              : 0,
      );
      if (role === 'sill') {
        // Reveals sit outside the clear aperture.
        const spread = W > D ? W : D,
          along = W > D;
        if (!fast)
          for (const k of [-1, 1])
            add(
              u + (along ? k * (spread / 2 + 0.07) : 0),
              y + 1.57,
              v + (along ? 0 : k * (spread / 2 + 0.07)),
              along ? 0.14 : 0.37,
              1.58,
              along ? 0.37 : 0.14,
              graphite,
            );

        const front = D < W;
        add(u, y + H - 0.04, v, W + (front ? 0 : 0.16), 0.08, D + (front ? 0.16 : 0), graphite);
      }
      if (role === 'core') {
        for (let i = 0; i < levels.length - 1; i++) {
          add(u, levels[i] + 1.11, v, 0.135, 0.14, D + 0.01, bronze);
          add(u, levels[i] + 0.13, v, 0.141, 0.23, D + 0.02, '#192c35');
          if (!fast)
            for (const k of [-1, 1]) add(u, levels[i] + 1.47, v + k * 2.84, 0.16, 2.84, 0.22, wood);
        }
      }
      if (role === 'cabinet') {
        for (const t of [0.52, 1.02, 1.52]) add(u - W / 2 - 0.01, y + t, v, 0.025, 0.048, D, bronze);
      }
      if (role === 'desk') {
        add(u, y + H - 0.04, v, W + 0.05, 0.08, D + 0.04, '#d9b27e');
        if (!fast) {
          add(u, y + 0.4, v - D * 0.5, 0.76, 0.43, 0.02, '#52595a');
          add(u, y + 0.52, v - D * 0.52, 0.28, 0.028, 0.026, linen);
        }
      }
      if (role === 'step' && tier === 'detail')
        add(u, y + H + 0.003, v + D / 2 - 0.02, W, 0.008, 0.04, '#d8b886');
    }
    for (let i = 0; i < levels.length - 1; i++) {
      wayfinding.push([b.sx + 1.093, levels[i] + 1.73, z, i]);
      const base = levels[i],
        ceiling = levels[i + 1],
        h = ceiling - base;
      if (type === 'annex' && !i) continue;
      for (const k of [-1, 1]) {
        add(x, ceiling - 0.175, z + (k * d) / 2, w + 0.38, 0.31, 0.39, accent);
        add(x + (k * w) / 2, ceiling - 0.175, z, 0.39, 0.31, d + 0.38, accent);
        if (!town && !fast) add(x, ceiling - 0.09, z + k * (d / 2 + 0.18), w, 0.075, 0.18, '#bdc6bc');
        for (const side of [-1, 1]) {
          add(x + side * (w / 2 - 0.25), base + h / 2, z + k * (d / 2 - 0.09), 0.56, h, 0.53, accent);
        }
      }
      // Light strips and floor inlays leave the passage and stairhead clear.
      if (!fast)
        for (const k of [-1, 1]) {
          add(x + k * w * 0.24, ceiling - 0.24, z + d * 0.25, 1.65, 0.085, 0.3, '#ffefbd');
          add(x, base + 0.006, z + k * (d / 2 - 1.13), 2.32, 0.012, 1.63, graphite);
        }
      add(x, ceiling - 0.21, z, 1.1, 0.1, 3.18, graphite);
      add(x, ceiling - 0.268, z, 0.97, 0.025, 3.04, '#fff0c4');
      if(x!==51 || base>1)for (const k of [-1, 1]) add(x + k * 1.22, base + 0.004, z, 0.05, 0.008, d - 0.56, accent);
      if (!fast) {
        for (let j = -1; j <= 1; j++)
          add(x + w * 0.5 - 0.99, base + 1.06, z + j * 0.41 - 1, 0.07, 1.58, 0.035, linen);
        add(b.sx, base + 0.007, z + 3.28, 1.85, 0.014, 0.24, bronze);
      }
    }
    if (type !== 'annex')
      for (const k of [-1, 1]) {
        const plane = z + (k * d) / 2;
        for (const side of [-1, 1]) add(x + side * 1.42, 1.29, plane, 0.28, 2.57, 0.45, accent);
        add(x, 2.58, plane + k * 0.63, 4.16, 0.19, 1.69, graphite);
        add(x, 2.51, plane + k * 1.34, 3.97, 0.15, 0.17, bronze);
        add(x, 2.46, plane + k * 0.7, 1.82, 0.05, 0.13, '#ffdc96');
        add(x, 0.024, plane + k * 1.8, 3.15, 0.048, 3.6, '#787e7b');
        if (!fast)
          for (const s of [-1, 1]) add(x + s * 1.61, 0.055, plane + k * 1.9, 0.115, 0.11, 3.7, '#a3a8a0');
      }
    if (!town && type !== "annex" && type !== "office2") {
      // Offset service plant and louvres change the skyline without entering the rooms.
      add(x + w * 0.21, top + 0.83, z, 4, 1.66, 3.4, '#717e83');
      for (let j = 0; j < 4; j++)
        add(x + w * 0.21, top + 0.36 + j * 0.28, z + 1.72, 3.5, 0.12, 0.12, graphite);
    } else if (town) {
      for (const k of [-1, 1]) add(x, top + 0.13, z + k * (d / 2 - 0.07), w + 0.45, 0.26, 0.36, accent);
      add(x + w * 0.29, top + 0.51, z - d * 0.23, 1.07, 1.05, 1.28, wall);
      add(x + w * 0.29, top + 1.06, z - d * 0.23, 1.2, 0.13, 1.39, accent);
    }
  }
  // Shared inexpensive daylight pass. Project the tile in world space so that
  // variations in the dimensions of a wall never stretch the surface grain.
  const mat = tier !== "detail" ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({roughness:.84,metalness:.0});
  site.finish();
  daylight(mat, floorAtlas(district.rooms, fast),solar(groups,fast));
  localPhoto('./assets/derby/dirty_concrete_diff_1k.jpg')
    .then((t) => {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.colorSpace = T.SRGBColorSpace;
      mat.map = t;
      mat.needsUpdate = true;
    })
    .catch(() => {});

  mat.userData.owned = true;
  for (const parts of groups.values()) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, parts.length);
    mesh.geometry.setAttribute(
      'slab',
      new T.InstancedBufferAttribute(new Float32Array(parts.flatMap((p) => p[7])), 4),
    );
    mesh.geometry.setAttribute(
      'finish',
      new T.InstancedBufferAttribute(new Float32Array(parts.flatMap((p) => p[8])), 2),
    );
    const a = new T.Object3D();
    parts.forEach(([x, y, z, w, h, d, c], i) => {
      a.position.set(x, y, z);
      a.scale.set(w, h, d);
      a.updateMatrix();
      mesh.setMatrixAt(i, a.matrix);
      mesh.setColorAt(i, new T.Color(c));
    });
    mesh.userData.noMerge = true;
    mesh.name = 'Обсерватория / квартал';
    mesh.castShadow = tier === 'detail';
    mesh.receiveShadow = tier === 'detail';
    root.add(mesh);
  }

  // One atlas for all landing identifiers, on the hall-facing side of each core.
  const atlas = document.createElement('canvas');
  atlas.width = 512;
  atlas.height = 128 * 9;
  const c = atlas.getContext('2d'),
    points = [],
    uv = [];
  for (let r = 0; r < 9; r++) {
    const y = r * 128;
    c.fillStyle = '#182832';
    c.fillRect(0, y, 512, 128);
    c.fillStyle = '#e2a863';
    c.fillRect(0, y, 12, 128);
    c.fillStyle = '#edf2e8';
    c.font = 'bold 83px sans-serif';
    c.fillText(String(r + 1).padStart(2, '0'), 34, y + 93);
    c.font = 'bold 27px sans-serif';
    c.fillText('ЭТАЖ', 180, y + 53);
    c.font = '23px sans-serif';
    c.fillText('ЛЕСТНИЦА', 180, y + 91);
    c.strokeStyle = '#e2a863';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(395, y + 94);
    for (let j = 0; j < 4; j++) {
      c.lineTo(395 + 20 * j, y + 76 - 18 * j);
      c.lineTo(415 + 20 * j, y + 76 - 18 * j);
    }
    c.stroke();
  }
  for (const [x, y, z, i] of wayfinding)
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      points.push(x, y + (v - 0.5) * 0.75, z + (0.5 - u) * 3);
      uv.push(u, 1 - (i + 1 - v) / 9);
    }
  const geo = new T.BufferGeometry(),
    map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const paint = new T.MeshBasicMaterial({ map });
  paint.userData.owned = true;
  const signs = new T.Mesh(geo, paint);
  signs.userData.noMerge = true;
  root.add(signs);
}
