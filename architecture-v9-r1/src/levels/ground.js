import {interiors} from './interiors.js';
// World-space metres, shared verbatim by the room simulation and the renderer.
// The two spawns face the pickup. Camera forward is (+sin(yaw), -cos(yaw)).
export const sniperSpawns = [-1, 1].map((s) => ({ x: 6 * s, z: 48 * s, yaw: Math.atan2(-6 * s, 48 * s) }));
export const sniperObstacles = [];
export const riverX = (z) => -37 + 19 * Math.sin(z * 0.014) + 7 * Math.sin(z * 0.033);
export const riverHalf = (z) => 10 + 3 * Math.sin(z * 0.021);
export const bridge = { x: -43, z: -14, width: 84, depth: 10 };
export const crossStreets = [-100, bridge.z, 74, 164];
export const avenues = [18, 97, 181, 231];
export const office = { x: 137, z: 30, width: 38, depth: 27 };

function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function sample(x, z) {
  if (x >= 12) return 0;
  if (x <= -91)
    return (
      smooth((-x - 91) / 149) *
      (8.4 + 5 * Math.sin(x * 0.035) * Math.cos(z * 0.026) + 4 * Math.cos(z * 0.035))
    );
  const shore = Math.abs(x - riverX(z)) - riverHalf(z);
  return -2.7 + 2.7 * smooth((shore + 3) / 12);
}

// Sample the rendered plane's exact triangle, including the diagonal. Without
// this the feet clip on steep slopes and the two banks can drift from the mesh.
export const groundColumns = [24, 64, 16, 8];
export const groundRows = 24;
const heights = groundColumns.map((cols, col) => {
  const table = new Float32Array((cols + 1) * (4 * groundRows + 1));
  for (let row = 0; row <= 4 * groundRows; row++)
    for (let i = 0; i <= cols; i++)
      table[row * (cols + 1) + i] = sample(-250 + 125 * (col + i / cols), -250 + (row * 125) / groundRows);
  return table;
});

export function landscapeHeight(x, z) {
  if (x >= 16) return 0;
  const col = x < -125 ? 0 : x < 0 ? 1 : 2;
  const n = groundColumns[col],
    h = heights[col];
  const u = Math.max(0, ((x + 250) / 125 - col) * n);
  const v = Math.max(0, Math.min(4 * groundRows, ((z + 250) * groundRows) / 125));
  const i = Math.min(n - 1, Math.floor(u)),
    j = Math.min(4 * groundRows - 1, Math.floor(v));
  const a = j * (n + 1) + i,
    b = a + n + 1;
  const du = u - i,
    dv = v - j;
  return du + dv <= 1
    ? h[a] + (h[a + 1] - h[a]) * du + (h[b] - h[a]) * dv
    : h[b + 1] + (h[b] - h[b + 1]) * (1 - du) + (h[a + 1] - h[b + 1]) * (1 - dv);
}

export function groundHeight(x, z) {
  if (Math.abs(x - bridge.x) <= bridge.width / 2 && Math.abs(z - bridge.z) <= bridge.depth / 2) return 0.1;
  if (x < -1) return landscapeHeight(x, z);
  if (Math.abs(x - office.x) <= office.width / 2 && Math.abs(z - office.z) <= office.depth / 2) return 0.08;
  if (x >= 48 && x <= 96 && z >= -136 && z <= -105) return 0.14;
  for (const center of avenues) if (Math.abs(center - x) <= 4.5) return 0.1;
  if (x <= 244)
    for (const center of crossStreets) {
      if (Math.abs(center - z) <= 5) return 0.08;
      if (z >= center - 7.35 && z <= center + 5.75) return 0.15;
    }
  return landscapeHeight(x, z);
}

function solid(x, z, width, depth, height, cover = false, baseY = groundHeight(x, z)) {
  const block = { x, z, width, depth, baseY, height };
  if (cover) block.cover = true;
  sniperObstacles.push(block);
  return block;
}

// Continuous blocks just below water level. Leave the full width of the deck open.
for (const [a, b] of [
  [-250, bridge.z - 5],
  [bridge.z + 5, 250],
]) {
  for (let z = a; z < b; z += 3) {
    const depth = Math.min(3, b - z),
      mid = z + depth / 2;
    const r = riverHalf(mid) + 3.6 + Math.abs(riverX(z) - riverX(z + depth)) / 2;
    solid(riverX(mid), mid, 2 * r, depth, 1.45, false, -2.7);
  }
}
export const bridgeRails = [-1, 1].map((s) =>
  solid(bridge.x, bridge.z + s * 5, bridge.width, 0.24, 1.08, false, 0.1)
);

export function random(seed) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}

function footprint(x,z,width,depth,height){return {x,z,width,depth,height,baseY:groundHeight(x,z)}}
export const buildings = [];
const town = random(731);
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 4; col++) {
    buildings.push([
      footprint(36 + 44 * col, -200 + 26 * row, 12 + town() * 9, 12 + town() * 8, 6 + town() * 5),
      ['town', 'town2', 'town3'][(row + col) % 3],
    ]);
  }
}
for (const [x, z, w, d, h, kind] of [
  [51, 30, 27, 22, 17, 'office'],
  [52, 116, 29, 25, 15, 'office'],
  [138, 116, 35, 29, 29, 'office2'],
  [207, 116, 22, 27, 13, 'office2'],
  [38, -66, 17, 14, 7, 'town2'],
  [63, -65, 15, 12, 8, 'town3'],
  [129, -68, 26, 17, 11, 'town'],
  [206, -65, 29, 17, 8, 'town2'],
  [43, 205, 27, 19, 8, 'town3'],
  [131, 205, 31, 20, 10, 'town'],
  [207, 205, 18, 17, 9, 'town3'],
])
  buildings.push([footprint(x, z, w, d, h), kind]);

// Observatory annex. Four unobstructed doorways, an open reception floor
// and low sills with real openings above them, rather than a solid building box.
export const officeBlocks = [];
function officePart(dx, dz, w, d, h, kind) {
  officeBlocks.push([solid(office.x + dx, office.z + dz, w, d, h, true), kind]);
}
for (const s of [-1, 1]) {
  const front = s * (office.depth / 2 - 0.2),
    side = s * (office.width / 2 - 0.2);
  for (const k of [-1, 1]) {
    officePart(k * 14, front, 10, 0.4, 4.2, 'wall');
    officePart(k * 5.7, front, 6.6, 0.4, 0.92, 'sill');
    officePart(k * 2.15, front, 0.5, 0.5, 4.2, 'post');
    officePart(side, k * 10.4, 0.4, 5.4, 4.2, 'wall');
    officePart(side, k * 5, 0.4, 5.4, 0.92, 'sill');
    officePart(side, k * 2, 0.5, 0.6, 4.2, 'post');
    officePart(s * 9.5, k * 6.6, 0.72, 0.72, 4.2, 'post');
  }
  officePart(s * 11, s * 3.1, 5.8, 1.25, 1.16, 'desk');
  officePart(s * 5, -s * 5.3, 0.55, 5.7, 2.4, 'shelf');
  officePart(s * 14, -s * 6, 3, 0.94, 1.42, 'planter');
}
officePart(0, 3.8, 5.9, 1.35, 1.18, 'reception');

export const rangeLights = [48, 96].flatMap((x) => [-107, -135].map((z) => solid(x, z, 0.22, 0.22, 5)));
export const station = solid(-182, -45, 14.4, 14.4, 11.8, true, landscapeHeight(-182, -45) - 1);
export const covers = [];
for (const [x, z, w, d, h, kind] of [
  // The straight approaches are screened. Both detours to the centre have equal length.
  ...[-1, 1].flatMap((s) => [
    [s * 4, s * 31, 5.2, 2.5, 2.66, 'container'],
    [-s * 5, s * 24, 3.2, 1.55, 2.08, 'wood'],
    [s * 12, s * 25, 2.2, 4.5, 1.3, 'concrete'],
    [s * 6.8, s * 7, 3.1, 1.2, 1.96, 'wood'],
    [-s * 3.5, s * 8, 3.6, 0.96, 1.2, 'concrete'],
  ]),
  [26, 5, 4.4, 2.5, 2.66, 'container'],
  [29, -25, 3, 1.5, 1.98, 'wood'],
  [24, 42, 3.4, 1, 1.37, 'concrete'],
  [18, -47, 3.2, 1, 1.45, 'concrete'],
  [8, 57, 4.4, 2.4, 2.65, 'container'],
  [-9, -63, 3.1, 1.5, 2.04, 'wood'],
  // Clear all five practice sightlines from (70,-105).
  [64, -111, 3, 1.1, 1.26, 'concrete'],
  [76, -110, 3.8, 0.9, 1.34, 'concrete'],
  [58, -121, 2.4, 1.5, 2.05, 'wood'],
  [90, -117, 4.8, 2.5, 2.66, 'container'],
  [51, -124, 2.9, 0.85, 1.2, 'concrete'],
  [70, -130, 5.2, 2.6, 2.65, 'container'],
  [92, -113, 2.15, 1.7, 1.9, 'wood'],
  [60, -133, 3.4, 0.95, 1.48, 'concrete'],
  [85, -131, 4.3, 2.4, 2.65, 'container'],
  [96, -127, 3.1, 1.05, 1.34, 'concrete'],
  [45, -100, 4.3, 2.45, 2.65, 'container'],
  [99, -147, 3, 0.9, 1.28, 'concrete'],
  [51, 54, 4.4, 2.4, 2.65, 'container'],
  [129, 62, 3.8, 0.95, 1.25, 'concrete'],
  [130, 83, 2.5, 1.5, 1.9, 'wood'],
  [153, 68, 4.3, 0.96, 1.35, 'concrete'],
  [-144, -2, 2.8, 1.3, 1.36, 'wood'],
  [-156, 12, 3, 1.4, 1.6, 'wood'],
  [-133, 8, 2.7, 0.92, 1.25, 'concrete'],
  [-190, 102, 2.8, 1.3, 1.36, 'wood'],
  [-125, 170, 2.8, 1.3, 1.36, 'wood'],
  [-17, -22, 2.5, 0.9, 1.24, 'concrete'],
])
  covers.push([solid(x, z, w, d, h, true), kind]);

export const parkTrees = [
  [31, -55],
  [66, -55],
  [110, -65],
  [158, -65],
  [204, -53],
  [31, 55],
  [71, 55],
  [119, 55],
  [168, 55],
  [205, 55],
  [31, 145],
  [70, 145],
  [164, 145],
].map(([x, z]) => solid(x, z, 0.4, 0.4, 3.6));
export const lamps = [],
  benches = [],
  planters = [];
for (const z of crossStreets) {
  for (const x of [36, 72, 134, 208]) {
    const edge = z + 7.6;
    planters.push(solid(x, edge, 2.1, 0.75, 0.66));
    benches.push(solid(x + 3.2, edge, 1.65, 0.45, 0.96));
  }
  if (z !== -100) for (const x of [36, 73, 118, 157, 205]) lamps.push(solid(x, z + 6, 0.22, 0.22, 4.5));
}

export const forestRoad = (x) => -14 - 31 * smooth((-x - 92) / 90);
export const forest = [];
const rng = random(876);
for (let i = 0; i < 345; i++) {
  const x = -238 + rng() * 153,
    z = -237 + rng() * 474;
  if (Math.abs(x - riverX(z)) < riverHalf(z) + 17 || Math.abs(z - 8) < 13) continue;
  if (Math.hypot(x + 182, z + 45) < 11 || Math.hypot(x + 150, z - 20) < 4 || Math.hypot(x + 120, z - 174) < 4)
    continue;
  if (forest.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 12)) continue;
  const scale = 0.64 + rng() * 1.19;
  if (x > -192 && Math.abs(z - forestRoad(x)) < 6) continue;
  forest.push(solid(x, z, 0.38 * scale, 0.38 * scale, 3.8 * scale));
}

// Existing forest sign. Append so all previous obstacle indices remain stable.
for (const dx of [-1.6, 1.6]) solid(-145 + dx, 0, 0.12, 0.14, 1.86, false, landscapeHeight(-145 + dx, 0) - 0.01);

export const district=interiors(buildings,office,officeBlocks,sniperObstacles,groundHeight);
