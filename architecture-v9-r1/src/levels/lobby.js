import * as T from '@vendor/three.module.min.js';
import { box, material } from '../render/models.js';
import { groundHeight, office, officeBlocks, random } from './ground.js';

function directory() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#192e34';
  g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = '#edb05c';
  g.lineWidth = 7;
  for (const angle of [0, Math.PI * 0.78]) {
    g.beginPath();
    g.ellipse(105, 96, 65, angle ? 24 : 65, angle, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#fff3d4';
  g.beginPath();
  g.arc(147, 53, 10, 0, Math.PI * 2);
  g.fill();
  g.font = 'bold 72px system-ui';
  g.fillText('ОБСЕРВАТОРИЯ', 211, 105, 777);
  g.font = 'bold 31px system-ui';
  g.fillStyle = '#f8b969';
  g.fillText('01    /    ЦЕНТР НАБЛЮДЕНИЙ', 216, 150);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map: texture });
  mat.userData.owned = true;
  return mat;
}

function flooring() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const g = c.getContext('2d'),
    r = random(547);
  g.fillStyle = '#817967';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 18; j++) {
      const v = Math.floor(181 + r() * 10);
      g.fillStyle = 'rgb(' + v + ',' + (v - 7) + ',' + (v - 17) + ')';
      g.fillRect((i * c.width) / 24, (j * c.height) / 18, c.width / 24 - 1, c.height / 18 - 1);
    }
  g.scale(c.width / office.width, c.height / office.depth);
  g.translate(office.width / 2 - office.x, office.depth / 2 - office.z);
  g.shadowColor = '#18201ddd';
  g.shadowBlur = 18;
  g.fillStyle = '#26252466';
  for (const [b] of officeBlocks) g.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mat = new T.MeshStandardMaterial({ map: texture, roughness: 0.58 });
  mat.userData.owned = true;
  return mat;
}

export function buildLobby(root) {
  const { x, z, width: w, depth: d } = office;
  const floor = groundHeight(x, z),
    ceiling = floor + 4.2;
  const stone = material('#b1ac9c', 0.06),
    trim = material('#324349', 0.35);
  const wood = material('#a86841', 0.05),
    amber = material('#e2aa62', 0.13);
  const light = material('#ffe0a6', 0, 1.35),
    green = material('#577747', 0);
  const name = directory();
  function label(px, y, pz, width) {
    const m = new T.Mesh(new T.PlaneGeometry(width, (width * 3) / 16), name);
    m.position.set(px, y, pz);
    root.add(m);
  }
  for(const s of [-1,1]) {
    box(root, x, ceiling - 0.5, z + s * (d / 2 + 0.57), 15, 1, 1.65, trim);
    box(root, x, ceiling - 1, z + s * (d / 2 + 0.64), 15, 0.07, 1.66, amber);
  }
  label(x, ceiling - 0.31, z + d / 2 + 1.41, 7.2);
  // Terracotta bands on the stone floor lead from the four doors to reception.
  box(root, x, floor - 0.05, z, w, 0.1, d, flooring()).userData.groundDetail = true;
  for (const s of [-1, 1]) {
    box(root, x + s * 1.52, floor + 0.003, z, 0.082, 0.005, d, wood);
    box(root, x, floor + 0.004, z + s * 1.54, w, 0.005, 0.082, wood);
  }
  for (let i = -5; i <= 5; i++) {
    if(i===-2)continue;
    box(root, x + 3.3 * i, ceiling - 0.32, z, 0.28, 0.3, d, wood);
    for (const k of [-1, 1]) box(root, x + 3.3 * i, ceiling - 0.48, z + 6 * k, 0.085, 0.03, 7, light);
  }
  const r = random(123);
  const leaf = new T.IcosahedronGeometry(1, 0);
  for (const [b, kind] of officeBlocks) {
    const { x: cx, z: cz, width, depth, baseY, height: h } = b;
    const top = baseY + h;
    const shelf = kind === 'shelf',
      reception = kind === 'reception',
      desk = kind === 'desk' || reception;
    const paint = kind === 'post' || shelf ? trim : desk ? wood : stone;
    box(root, cx, baseY + h / 2, cz, width, h, depth, paint);
    box(root, cx, baseY + 0.08, cz, width + 0.03, 0.16, depth + 0.03, trim);
    if (desk) {
      box(root, cx, top - 0.045, cz, width + 0.12, 0.09, depth + 0.09, stone);
      for (let dx = 0.12; dx < width; dx += 0.19)
        box(root, cx - width / 2 + dx, baseY + h * 0.54, cz + depth / 2, 0.055, h - 0.28, 0.052, amber);
      if (reception) label(cx, baseY + 0.63, cz + depth / 2 + 0.062, 3.8);
    } else if (shelf) {
      for (let i = 0; i < 5; i++) {
        const py = baseY + 0.22 + i * 0.43;
        box(root, cx, py, cz, width + 0.09, 0.035, depth, wood);
        for (let k = 0; k < 12; k++) {
          const size = 0.2 + r() * 0.16;
          box(
            root,
            cx,
            py + size * 0.5,
            cz - depth / 2 + 0.26 + k * 0.45,
            width + 0.05,
            size,
            0.32 + r() * 0.1,
            r() < 0.5 ? amber : stone
          );
        }
      }
    } else if (kind === 'wall') {
      const across = width > depth;
      const length = across ? width : depth;
      for (let j = 0.24; j < length; j += 0.55) {
        const off = j - length / 2;
        box(
          root,
          cx + (across ? off : 0),
          baseY + 2.17,
          cz + (across ? 0 : off),
          across ? 0.105 : 0.46,
          3.9,
          across ? 0.46 : 0.105,
          wood
        );
      }
    } else if (kind === 'post') {
      box(root, cx, baseY + 2.7, cz, width + 0.02, 0.08, depth + 0.02, amber);
    } else if (kind === 'sill') {
      box(root, cx, top, cz, width + 0.07, 0.08, depth + 0.07, trim);
    } else if (kind === 'planter') {
      for (let i = 0; i < 7; i++) {
        const m = new T.Mesh(leaf, green);
        m.position.set(cx - 1.24 + i * 0.41, top - 0.12, cz);
        m.scale.set(0.4, 0.26 + r() * 0.27, 0.42);
        root.add(m);
      }
    }
  }
}
