import * as T from '@vendor/three.module.min.js';

const palette = {
  steel: '#303c46',
  edge: '#65727a',
  dark: '#172128',
  orange: '#db7134',
  cream: '#e8b47e',
  rubber: '#101417',
  concrete: '#42494b',
  ice: '#92abb6',
};
const cache = new Map();
function material(color, metal = 0.22, glow = 0) {
  const key = [color, metal, glow].join('|');
  if (!cache.has(key))
    cache.set(
      key,
      new T.MeshStandardMaterial({
        color,
        metalness: metal,
        roughness: 0.69,
        emissive: glow ? color : '#000000',
        emissiveIntensity: glow,
      })
    );
  return cache.get(key);
}
function mesh(parent, geometry, paint, x, y, z) {
  const solid = new T.Mesh(geometry, typeof paint === 'string' ? material(paint) : paint);
  solid.position.set(x, y, z);
  parent.add(solid);
  return solid;
}
function box(parent, x, y, z, w, h, d, paint) {
  return mesh(parent, new T.BoxGeometry(w, h, d), paint, x, y, z);
}
function cylinder(parent, x, y, z, r1, r2, h, paint, sides = 12) {
  return mesh(parent, new T.CylinderGeometry(r1, r2, h, sides), paint, x, y, z);
}
function ellipsoid(parent, x, y, z, w, h, d, paint) {
  const part = mesh(parent, new T.SphereGeometry(1, 24, 16), paint, x, y, z);
  part.scale.set(w, h, d);
  return part;
}
function sign(parent, x, y, z, title, caption, color = '#f7b664', scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#19242c';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = color;
  g.fillRect(0, 0, 12, 256);
  g.font = '800 95px system-ui';
  g.fillText(title, 48, 124, 915);
  g.fillStyle = '#d5dee0';
  g.font = '500 37px system-ui';
  g.fillText(caption, 52, 198, 915);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const signMaterial = new T.MeshBasicMaterial({ map: texture });
  signMaterial.userData.owned = true;
  const plane = new T.Mesh(new T.PlaneGeometry(5.2 * scale, 1.3 * scale), signMaterial);
  plane.position.set(x, y, z);
  parent.add(plane);
  return plane;
}
function armoredPanel(parent, points, width, paint) {
  const section = new T.Shape();
  points.forEach(([z, y], i) => (i ? section.lineTo(-z, y) : section.moveTo(-z, y)));
  section.closePath();
  const geometry = new T.ExtrudeGeometry(section, {
    depth: width,
    bevelEnabled: true,
    bevelSize: 0.065,
    bevelThickness: 0.06,
    bevelSegments: 2,
    steps: 1,
  });
  const result = mesh(parent, geometry, paint, -width / 2, 0, 0);
  result.rotation.y = Math.PI / 2;
  return result;
}

function vehicle(parent, x, y, z, color = '#7c5039') {
  const car = new T.Group();
  parent.add(car);
  car.position.set(x, y, z);
  const tint = new T.MeshStandardMaterial({ color, metalness: 0.54, roughness: 0.37 });
  const glass = new T.MeshStandardMaterial({ color: '#162933', metalness: 0.63, roughness: 0.19 });
  const armor = new T.MeshStandardMaterial({ color: '#30383b', metalness: 0.53, roughness: 0.4 });
  const hub = material('#838589', 0.7);
  const tread = material('#1f2021', 0.04);
  const rear = material('#b32a20', 0.2, 1.2).clone();
  const wheels = [];
  const lens = material('#fff0d6', 0.08, 2.1);
  armoredPanel(
    car,
    [
      [-2.15, 0.62],
      [-2.22, 1.12],
      [-1.85, 1.28],
      [0.48, 1.26],
      [1.82, 1.13],
      [2.25, 0.95],
      [2.19, 0.56],
      [-1.61, 0.48],
    ],
    2.16,
    tint
  );
  armoredPanel(
    car,
    [
      [-1.89, 1.22],
      [-1.68, 1.81],
      [-1.23, 1.99],
      [-0.27, 1.97],
      [0.54, 1.26],
    ],
    1.78,
    glass
  );
  armoredPanel(
    car,
    [
      [-1.78, 1.78],
      [-1.58, 1.98],
      [-1.22, 2.02],
      [-0.3, 1.99],
      [-0.02, 1.87],
      [-0.49, 1.86],
      [-1.52, 1.86],
    ],
    1.94,
    tint
  );
  box(car, 0, 0.62, 2.27, 2.48, 0.24, 0.31, armor);
  box(car, 0, 0.65, -2.27, 2.38, 0.22, 0.28, armor);
  box(car, 0, 0.91, 2.19, 1.12, 0.28, 0.13, '#171c1f');
  for (let i = 0; i < 8; i++) box(car, (i - 3.5) * 0.136, 0.915, 2.271, 0.04, 0.23, 0.04, hub);
  box(car, 0, 1.145, 1.55, 0.59, 0.071, 0.38, armor);
  for (let i = 0; i < 5; i++) box(car, 0, 1.184, 1.41 + i * 0.063, 0.43, 0.014, 0.022, hub);
  for (const side of [-1, 1]) {
    const lightBox = box(car, side * 0.85, 0.95, 2.146, 0.52, 0.245, 0.144, armor);
    lightBox.rotation.y = side * 0.16;
    for (let i = 0; i < 3; i++) box(car, side * 0.84, 0.89 + i * 0.054, 2.226, 0.43, 0.027, 0.039, lens);
    box(car, side * 0.92, 0.94, -2.226, 0.225, 0.127, 0.067, rear);
    box(car, side * 1.03, 1.46, -0.08, 0.24, 0.093, 0.23, armor);
    box(car, side * 0.91, 1.61, -0.77, 0.091, 0.59, 0.13, tint);
    const pillar = box(car, side * 0.91, 1.6, 0.14, 0.08, 0.75, 0.092, tint);
    pillar.rotation.x = 0.78;
    box(car, side * 1.102, 1.077, -0.67, 0.039, 0.037, 0.24, hub);
    box(car, side * 1.16, 0.54, -0.17, 0.23, 0.16, 1.58, armor);
    box(car, side * 0.66, 2.037, -0.94, 0.054, 0.044, 1.31, armor);
    box(car, side * 0.76, 0.53, 2.385, 0.106, 0.114, 0.078, material('#bc562f', 0.42));
    for (const axle of [-1.46, 1.45]) {
      const wheelGroup = new T.Group();
      wheelGroup.position.set(side * 1.22, 0.55, axle);
      car.add(wheelGroup);
      wheels.push({ turn: wheelGroup, front: axle > 0 });
      const spin = new T.Group();
      wheelGroup.add(spin);
      wheels.at(-1).spin = spin;
      const tire = mesh(
        spin,
        new T.LatheGeometry(
          [
            new T.Vector2(0.27, -0.223),
            new T.Vector2(0.4, -0.22),
            new T.Vector2(0.49, -0.18),
            new T.Vector2(0.546, -0.115),
            new T.Vector2(0.552, 0.12),
            new T.Vector2(0.5, 0.18),
            new T.Vector2(0.4, 0.214),
            new T.Vector2(0.27, 0.214),
          ],
          28
        ),
        tread,
        0,
        0,
        0
      );
      tire.rotation.z = Math.PI / 2;
      const rim = cylinder(spin, side * 0.22, 0, 0, 0.329, 0.329, 0.068, armor, 22);
      rim.rotation.z = Math.PI / 2;
      const ring = cylinder(spin, side * 0.258, 0, 0, 0.267, 0.267, 0.018, hub, 20);
      ring.rotation.z = Math.PI / 2;
      cylinder(spin, side * 0.273, 0, 0, 0.222, 0.222, 0.019, armor, 18).rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        cylinder(
          spin,
          side * 0.285,
          0.136 * Math.cos(a),
          0.136 * Math.sin(a),
          0.025,
          0.025,
          0.025,
          hub,
          6
        ).rotation.z = Math.PI / 2;
      }
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        const lug = box(
          spin,
          0,
          0.549 * Math.cos(a),
          0.549 * Math.sin(a),
          0.32,
          0.031,
          0.083,
          i % 2 ? tread : armor
        );
        lug.rotation.x = a;
      }
      const fender = new T.Mesh(new T.TorusGeometry(0.608, 0.075, 5, 16, Math.PI * 0.83), armor);
      fender.position.set(side * 1.16, 0.554, axle);
      fender.rotation.set(0.24, Math.PI / 2, 0);
      car.add(fender);
    }
  }
  box(car, 0, 2.057, -1.47, 1.4, 0.09, 0.13, armor);
  for (let i = -3; i <= 3; i++) box(car, i * 0.18, 2.035, -0.438, 0.151, 0.052, 0.09, lens);
  sign(car, 0, 0.67, 2.44, 'ЯСТРИКС', '', '#e4e6dc', 0.083);
  Object.assign(car.userData, { paint: tint, wheels, rear });
  return car;
}
function fighter(parent, x, y, z, pilot = false) {
  const person = new T.Group();
  person.position.set(x, y, z);
  parent.add(person);
  const suit = material('#363f43', 0.12);
  const armor = new T.MeshStandardMaterial({ color: '#636b66', metalness: 0.43, roughness: 0.43 });
  const trim = pilot
    ? new T.MeshStandardMaterial({ color: '#ffb224', roughness: 0.7, metalness: 0.19 })
    : material('#84634a', 0.19);
  if (pilot) person.userData.pilotTrim = trim;
  const enamel = pilot ? material('#ede3d2', 0.16) : armor;
  const gasket = material('#24282a', 0.09);
  const visor = new T.MeshStandardMaterial({ color: '#152632', metalness: 0.75, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const thigh = ellipsoid(person, side * 0.174, 0.87, 0.018, 0.155, 0.405, 0.159, suit);
    thigh.rotation.z = side * 0.15;
    ellipsoid(person, side * 0.214, 0.53, 0.077, 0.124, 0.17, 0.148, armor);
    const calf = ellipsoid(person, side * 0.23, 0.306, 0.02, 0.119, 0.296, 0.128, suit);
    calf.rotation.z = side * 0.05;
    const shin = ellipsoid(person, side * 0.225, 0.32, 0.115, 0.09, 0.19, 0.075, armor);
    shin.rotation.x = -0.12;
    ellipsoid(person, side * 0.232, 0.105, 0.117, 0.127, 0.106, 0.23, gasket);
    ellipsoid(person, side * 0.232, 0.102, 0.259, 0.1, 0.06, 0.1, armor);
    const upperArm = ellipsoid(person, side * 0.458, 1.422, 0.016, 0.112, 0.29, 0.12, suit);
    upperArm.rotation.z = side * 0.21;
    const shoulder = ellipsoid(person, side * 0.431, 1.652, 0.008, 0.18, 0.146, 0.154, enamel);
    shoulder.rotation.z = side * 0.31;
    const forearm = ellipsoid(person, side * 0.544, 1.196, 0.047, 0.097, 0.167, 0.1, armor);
    forearm.rotation.x = -0.18;
    ellipsoid(person, side * 0.56, 1.033, 0.071, 0.085, 0.109, 0.084, gasket);
    for (let i = 0; i < 3; i++) box(person, side * 0.55 + (i - 1) * 0.036, 1.07, 0.147, 0.025, 0.048, 0.022, trim);
    box(person, side * 0.185, 1.087, 0.168, 0.13, 0.151, 0.117, trim);
  }
  ellipsoid(person, 0, 1.119, 0, 0.285, 0.195, 0.184, suit);
  ellipsoid(person, 0, 1.445, -0.022, 0.372, 0.345, 0.209, suit);
  ellipsoid(person, 0, 1.512, 0.093, 0.341, 0.253, 0.171, armor);
  for (const side of [-1, 1]) {
    const strap = box(person, side * 0.173, 1.58, 0.226, 0.083, 0.301, 0.036, trim);
    strap.rotation.z = -side * 0.29;
  }
  for (let i = 0; i < 3; i++) box(person, 0, 1.311 - i * 0.048, 0.185, 0.338 - i * 0.038, 0.026, 0.057, gasket);
  box(person, 0, 1.1, 0.184, 0.128, 0.071, 0.068, armor);
  ellipsoid(person, 0, 1.761, 0, 0.143, 0.137, 0.128, gasket);
  ellipsoid(person, 0, 1.957, -0.015, 0.218, 0.233, 0.212, enamel);
  ellipsoid(person, 0, 1.91, 0.132, 0.183, 0.135, 0.117, visor);
  ellipsoid(person, 0, 1.836, 0.121, 0.137, 0.071, 0.112, gasket);
  ellipsoid(person, 0, 1.959, 0.203, 0.165, 0.058, 0.066, visor);
  const led = box(person, 0.11, 1.927, 0.25, 0.044, 0.014, 0.017, material('#eea66c', 0.06, 1.3));
  led.rotation.y = 0.3;
  for (const side of [-1, 1]) ellipsoid(person, side * 0.204, 1.946, 0, 0.037, 0.086, 0.084, gasket);
  return person;
}
function equipment(parent, x, y, z) {
  const rack = new T.Group();
  parent.add(rack);
  rack.position.set(x, y, z);
  box(rack, 0, 1.27, -0.32, 3.8, 2.52, 0.23, palette.dark);
  for (let i = -7; i <= 7; i++) box(rack, i * 0.245, 1.27, -0.172, 0.026, 2.4, 0.013, palette.edge);
  box(rack, 0, 0, 0.02, 3.9, 0.35, 1.5, palette.steel);
  const prop = new T.Group();
  prop.position.set(0, 1.46, 0);
  prop.rotation.z = 0.14;
  rack.add(prop);
  box(prop, 0, 0, 0, 2.42, 0.23, 0.22, palette.steel);
  box(prop, -1.2, -0.06, 0, 0.48, 0.31, 0.21, palette.edge);
  box(prop, 0.92, 0.032, 0, 1.42, 0.108, 0.13, palette.dark);
  box(prop, 1.5, 0.032, 0, 0.47, 0.137, 0.15, palette.steel);
  box(prop, -0.35, -0.18, 0, 0.21, 0.32, 0.17, palette.dark);
  box(prop, 0.2, -0.16, 0, 0.28, 0.23, 0.16, palette.edge);
  const optic = cylinder(prop, -0.05, 0.23, 0, 0.07, 0.08, 0.49, palette.dark);
  optic.rotation.z = Math.PI / 2;
  box(prop, 0.23, 0.07, 0.12, 0.37, 0.05, 0.025, material('#87cdf5', 0.13, 1.4));
  const blade = new T.Group();
  blade.position.set(0.03, 0.81, 0.04);
  blade.rotation.z = -0.11;
  rack.add(blade);
  box(blade, -0.7, 0, 0, 0.92, 0.08, 0.13, '#6f4630');
  box(blade, -0.18, 0, 0, 0.12, 0.36, 0.17, palette.orange);
  box(blade, 0.69, 0, 0, 1.59, 0.156, 0.085, palette.edge);
  box(blade, 0.8, -0.079, 0, 1.36, 0.035, 0.044, material('#bbd2d7', 0.47));
  const tip = box(blade, 1.47, 0, 0, 0.18, 0.13, 0.062, palette.edge);
  tip.rotation.z = 0.61;
  return rack;
}

export { palette, material, box, cylinder, sign, vehicle, fighter, equipment };
