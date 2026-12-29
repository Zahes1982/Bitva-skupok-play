// Local valley art direction. No global lights, world or shared materials are changed.
import { maps } from './valley-maps.js';
export function valleyKit(T) {
  const images = {};
  const get = (id) => {
    if (!images[id]) {
      const im = new Image();
      im.src = maps[id];
      images[id] = im;
    }
    return images[id];
  };
  const ready = (id, fn) => {
    const im = get(id);
    if (im.complete && im.naturalWidth) fn(im);
    else im.addEventListener('load', () => fn(im), { once: true });
  };
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const fast = () => document.getElementById('graphicsModeSelect')?.value === 'fast';
  function horizon(geo) {
    const cv = canvas(fast() ? 768 : 1360, fast() ? 346 : 612),
      g = cv.getContext('2d');
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    g.scale(cv.width / 1360, cv.height / 612);
    g.fillStyle = '#93a6b4';
    g.fillRect(0, 0, 1360, 612);
    ready('sky', (img) => {
      g.drawImage(img, 0, 0, 1360, 612);
      const haze = g.createLinearGradient(0, 0, 0, 612);
      haze.addColorStop(0, '#9ebbd236');
      haze.addColorStop(0.56, '#abc6df38');
      haze.addColorStop(1, '#b1c9db89');
      g.fillStyle = haze;
      g.fillRect(0, 0, 1360, 612);
      g.globalCompositeOperation = 'destination-in';
      const blend = g.createLinearGradient(0, 0, 0, 258);
      blend.addColorStop(0, '#fff0');
      blend.addColorStop(1, '#fff');
      g.fillStyle = blend;
      g.fillRect(0, 0, 1360, 612);
      map.needsUpdate = true;
    });
    const pos = geo.attributes.position,
      n = pos.count / 10,
      uv = new Float32Array(2 * pos.count);
    // Only the distant, non-playable rings. Fold the panorama at the two ends.
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        x = Math.sin(a),
        z = Math.cos(a);
      const u = Math.abs((((i / n) * 4 + 0.49) % 2) - 1);
      const edge = 250 / Math.max(Math.abs(x), Math.abs(z)),
        floor = pos.getY(i * 10);
      for (let j = 0; j < 10; j++) {
        const k = i * 10 + j,
          v = Math.max(0, (j - 1) / 8);
        const radius = j === 0 ? edge : j === 1 ? edge + 16 : 495;
        const h = j === 0 ? floor : j === 1 ? floor + 3 : -25 + v * (336 + 34 * Math.sin(5 * a));
        pos.setXYZ(k, x * radius, h, z * radius);
        uv[k * 2] = u;
        uv[k * 2 + 1] = v;
      }
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const mat = new T.MeshBasicMaterial({
      map,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      forceSinglePass: true,
    });
    mat.userData.owned = true;
    return mat;
  }
  function turf(mat) {
    for (const [id, key] of [
      ['turf', 'map'],
      ['relief', 'normalMap'],
    ]) {
      if (fast() && id !== 'turf') continue;
      ready(id, (img) => {
        const tx = new T.CanvasTexture(img);
        tx.wrapS = tx.wrapT = T.RepeatWrapping;
        tx.anisotropy = fast() ? 1 : 4;
        if (id === 'turf') tx.colorSpace = T.SRGBColorSpace;
        mat[key]?.dispose();
        mat[key] = tx;
        mat.needsUpdate = true;
      });
    }
    mat.normalScale.set(0.48, 0.48);
    mat.color.setRGB(1.42, 1.48, 1.36);
  }
  function shade(g, trees, blocks, station) {
    g.save();

    for (const tree of trees) {
      const h = tree.height;
      g.translate(tree.x, tree.z);
      g.rotate(-0.56);
      const r = h * 0.35;
      const shadow = g.createLinearGradient(0, 0, h * 1.55, 0);
      shadow.addColorStop(0, '#0b192c54');
      shadow.addColorStop(0.54, '#142a4768');
      shadow.addColorStop(1, '#1f314425');
      g.fillStyle = shadow;
      g.beginPath();
      g.moveTo(0, -r * 0.22);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
          const t = side < 0 ? i : 6 - i;
          const span = r * (1 - t / 8);
          g.lineTo(h * (0.34 + t * 0.16), side * span * 0.61);
          g.lineTo(h * (0.4 + t * 0.16), side * span);
        }
        if (side < 0) g.lineTo(h * 1.61, 0);
      }
      g.lineTo(0, r * 0.22);
      g.fill();
      g.rotate(0.56);
      g.translate(-tree.x, -tree.z);
    }
    for (const b of [station, ...blocks.map((q) => q[0])]) {
      const x = b.x - b.width / 2,
        z = b.z - b.depth / 2;
      g.fillStyle = '#24364c44';
      g.beginPath();
      for (const [u, v] of [
        [0, 0],
        [b.height, -b.height * 0.64],
        [b.width + b.height, -b.height * 0.64],
        [b.width + b.height, b.depth - b.height * 0.64],
        [b.width, b.depth],
        [0, b.depth],
      ])
        g.lineTo(x + u, z + v);
      g.fill();
    }
    g.restore();
    const soft = canvas(g.canvas.width, g.canvas.height),
      context = soft.getContext('2d');
    context.filter = 'blur(1.25px)';
    context.drawImage(g.canvas, 0, 0);
    g.save();
    g.resetTransform();
    g.drawImage(soft, 0, 0);
    g.restore();
  }
  function fir() {
    const cv = canvas(384, 576),
      g = cv.getContext('2d');
    let seed = 101;
    const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 180; i++) {
      const y = 473 - i * 2.5,
        side = i % 2 ? 1 : -1,
        w = side * (y * 0.34 + 8) * (0.48 + r() * 0.52);
      for (let k = 0; k <= 40; k++) {
        const f = k / 40,
          x = 192 + w * f,
          v = y + f * 58 - 35 * f * f * f;
        for (let j = 0; j < 8; j++) {
          const h = r() * 28 * (1 - f * 0.62),
            l = r() * 32;
          g.strokeStyle = 'rgb(' + (19 + l) + ',' + (48 + l * 1.46) + ',' + (26 + l * 0.8) + ')';
          g.lineWidth = 1 + r() * 2;
          g.beginPath();
          g.moveTo(x, v);
          g.lineTo(x + side * h * 0.5, v + h * (r() - 0.34));
          g.stroke();
        }
      }
    }
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  function dome() {
    const cv = canvas(768, 384),
      g = cv.getContext('2d');
    const gradient = g.createLinearGradient(0, 0, 0, 384);
    for (const [t, col] of [
      [0, '#ccd6d4'],
      [0.29, '#96afae'],
      [0.57, '#738887'],
      [0.89, '#829299'],
      [1, '#53626b'],
    ])
      gradient.addColorStop(t, col);
    g.fillStyle = gradient;
    g.fillRect(0, 0, 768, 384);
    for (let x = 0; x < 768; x += 64) {
      g.fillStyle = '#1a303caa';
      g.fillRect(x, 0, 2, 384);
      g.fillStyle = '#ffffffbc';
      g.fillRect(x + 2, 0, 2, 384);
      for (let y = 36; y < 384; y += 24) {
        g.fillStyle = '#233540aa';
        g.fillRect(x + 6, y, 3, 2);
      }
    }
    for (let y = 90; y < 384; y += 90) {
      g.fillStyle = '#1c364995';
      g.fillRect(0, y, 768, 2);
      g.fillStyle = '#f9ffff';
      g.fillRect(0, y + 2, 768, 1);
    }
    const tx = new T.CanvasTexture(cv);
    tx.colorSpace = T.SRGBColorSpace;
    return tx;
  }
  return { horizon, turf, shade, fir, dome };
}
