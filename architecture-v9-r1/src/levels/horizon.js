import * as T from '@vendor/three.module.min.js';
import { landscapeHeight } from './ground.js';
import { valleyKit } from './valley.js';
const valley = valleyKit(T);

// Sample the original outer rail and cap only the non-playable rings.
export function ridgeline(root) {
  const n = document.getElementById('graphicsModeSelect')?.value === 'detail' ? 512 : 384;
  const geo = new T.BufferGeometry();
  const positions = new Float32Array(n * 10 * 3),
    tris = [];
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      x = Math.sin(a),
      z = Math.cos(a);
    const edge = 250 / Math.max(Math.abs(x), Math.abs(z));
    positions[30 * i + 1] = landscapeHeight(x * edge, z * edge) - 0.45;
    for (let j = 1; j < 10; j++) {
      const k = i * 10 + j,
        p = (k + 10) % (n * 10);
      tris.push(k - 1, k, p, p, p - 1, k - 1);
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(tris);
  const mat = valley.horizon(geo);
  const mountains = new T.Mesh(geo, mat);
  mountains.name = 'Хребет';
  Object.assign(mountains.userData, { backgroundSurface: true, noMerge: true });
  root.add(mountains);
}

// Fine boughs surround each solid 3D crown. The irregular gaps let the sky
// show through the needles without using thousands of twig meshes per tree.
export function pineBoughs(root, trees) {
  const paint = new T.MeshStandardMaterial({
    map: valley.fir(),
    roughness: 0.92,
    side: T.DoubleSide,
    alphaTest: 0.42,
    transparent: true,
    forceSinglePass: true,
  });
  paint.userData.owned = true;
  const fan = new T.PlaneGeometry(1, 1, 2, 1);
  const p = fan.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.23 - Math.abs(p.getX(i)) * 0.43);
  fan.computeVertexNormals();
  const fronds = new T.InstancedMesh(fan, paint, trees.length * 3);
  const transform = new T.Object3D();
  let i = 0;
  for (const [x, y, z, scale, rot] of trees) {
    transform.position.set(x, y + (3.68 + 0.27 * Math.cos(z * 3)) * scale, z);
    transform.scale.set(
      (5.1 + 1.21 * Math.sin(x * 7 + z)) * scale,
      (7.95 + 0.57 * Math.cos(z * 3)) * scale,
      1
    );
    for (let k = 0; k < 3; k++) {
      transform.rotation.set(0, rot + (k * Math.PI) / 3, 0, 'YXZ');
      transform.updateMatrix();
      fronds.setMatrixAt(i++, transform.matrix);
    }
  }
  fronds.receiveShadow = true;
  root.add(fronds);
}
