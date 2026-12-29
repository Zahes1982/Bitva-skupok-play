// World-space layout shared by the room, free walk, scene and camera.
export function interiors(buildings, office, officeBlocks, obstacles, terrain) {
  const rooms = [],
    apertures = [],
    fixed = obstacles.slice();
  const lobby = new Set(officeBlocks.map(([o]) => o));
  const blocks = buildings.concat([[{ ...office, height: 24, baseY: 0.08 }, 'annex']]);
  const all = [],
    radius = 0.34;
  for (const [b, type] of blocks) {
    const { x, z, width: w, depth: d, height: h } = b,
      annex = type === 'annex';
    const floors = annex ? 7 : Math.max(2, Math.round(h / 3.55));
    const base = annex ? 0.08 : 0.045,
      levels = Array.from(
        { length: floors + 1 },
        (_, i) => base + (annex && i ? 4.2 + (i - 1) * 3.3 : ((h - base) * i) / floors),
      );
    const sx = x + (annex ? -6.55 : -w / 2 + 2.6),
      run = 6,
      span = 1.92;
    const parts = [],
      steps = [];
    const room = { ...b, levels, type, parts, steps, sx, run, span };
    rooms.push(room);
    function part(role, x, y, z, width, height, depth, cover = false) {
      const o = { x, z, width, depth, height, baseY: y, role, cover };
      all.push(o);
      parts.push(o);
      return o;
    }
    for (let i = 0; i < floors; i++) {
      const y = levels[i],
        top = levels[i + 1],
        rise = top - y;
      if (!i && !annex) part('floor', x, y - 0.14, z, w, 0.14, d);
      if (i) {
        // Four slabs leave the stairwell completely open.
        for (const k of [-1, 1]) {
          const strip = (w - span) / 2 - k * (sx - x);
          part('floor', x + (k * (w - strip)) / 2, y - 0.16, z, strip, 0.16, d);
          part('floor', sx, y - 0.16, z + (k * (d + run)) / 4, span, 0.16, (d - run) / 2);
        }
      }
      if (i < floors - 1) {
        const count = Math.ceil(rise / 0.19);
        steps.push(count);
        for (let j = 0; j < count; j++)
          part(
            'step',
            sx,
            y + (j * rise) / count,
            z + run * (0.5 - (j + 0.5) / count),
            span,
            rise / count,
            run / count,
          );
      }
      if (!i && annex) continue;
      for (const axis of ['x', 'z'])
        for (const k of [-1, 1]) {
          const across = axis === 'z',
            length = across ? w : d,
            edge = (across ? z : x) + k * ((across ? d : w) / 2 - 0.14);
          const wall = (role, off, bot, len, high) =>
            part(
              role,
              across ? x + off : edge,
              y + bot,
              across ? edge : z + off,
              across ? len : 0.28,
              high,
              across ? 0.28 : len,
              true,
            );
          const door = across && i === 0,
            center = door ? 2.5 : 1.64;
          if (door) wall('lintel', 0, 2.36, center, rise - 2.36);
          else wall('pier', 0, 0, center, rise);
          for (const dir of [-1, 1]) {
            const bay = (length - center) / 2,
              mid = dir * (center / 2 + bay / 2);
            // Side walls use solid end bays. Do not create a false opening into stairs.
            const width = Math.min(5.3, bay - 1.5, Math.max(2.25, bay * 0.62)),
              side = (bay - width) / 2;
            for (const sign of [-1, 1]) wall('jamb', mid + (sign * (width + side)) / 2, 0, side, rise);
            const sill = wall('sill', mid, 0, width, 0.88);
            const clear = Math.min(2.45, rise - 0.39);
            wall('lintel', mid, clear, width, rise - clear);
            apertures.push({ sill, axis, clear: y + clear });
          }
        }
      // Built-in storage, worktop, low seat. Keep the central corridor clear.
      const dx = w * 0.28;
      part('cabinet', x + w * 0.5 - 0.63, y, z - 1, 0.69, 2.05, 2.3, true);
      part('desk', x + dx, y, z + 1.34, Math.min(w * 0.24, 3.2), 0.77, 0.92, true);
      part('seat', x + dx, y, z + 0.25, 0.58, 0.48, 0.58, true);
      if (w > 18) part('divider', x + w * 0.16, y, z - 1.8, 0.17, rise, 3.6, true);
    }
    // Continuous guards prevent lateral entry onto the wrong flight.
    for (const k of [-1, 1])
      part('core', sx + k * (span / 2 + 0.06), base, z, 0.12, levels.at(-1) - base, run, true);
    part('roof', x, levels.at(-1) - 0.16, z, w, 0.16, d);
  }
  for (const [sill, role] of officeBlocks)
    if (role === 'sill') apertures.push({ sill, axis: sill.width > sill.depth ? 'z' : 'x', clear: 3.85 });
  obstacles.push(...all);
  function occupied(x, z, margin = 0) {
    return rooms.find(
      (b) => Math.abs(x - b.x) <= b.width / 2 + margin && Math.abs(z - b.z) <= b.depth / 2 + margin,
    );
  }
  function support(x, z, y, b = occupied(x, z)) {
    if (!b) return terrain(x, z);
    const flight = Math.abs(x - b.sx) < b.span / 2 && Math.abs(z - b.z) < b.run / 2;
    let best = Infinity,
      gap = Infinity;
    for (let i = 0; i < b.levels.length - 1; i++) {
      let v = b.levels[i];
      if (flight) {
        const n = b.steps[i];
        if (!n) continue;
        v += ((b.levels[i + 1] - v) * Math.ceil((0.5 - (z - b.z) / b.run) * n)) / n;
      }
      if (Math.abs(v - y) < gap) {
        gap = Math.abs(v - y);
        best = v;
      }
    }
    return best;
  }
  function move(p, dx, dz) {
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.115));
    function go(x, z) {
      const b = occupied(x, z, radius),
        y = support(x, z, p.y);
      if (b && Math.abs(y - p.y) > 0.235) return;
      function hits(o) {
        if (o.destroyed || o.role === 'floor' || o.role === 'step' || o.role === 'roof') return false;
        const a = Math.max(0, Math.abs(x - o.x) - o.width / 2);
        if (a >= radius) return false;
        const c = Math.max(0, Math.abs(z - o.z) - o.depth / 2);
        return (
          a * a + c * c < radius * radius &&
          ((!o.role && !lobby.has(o)) || (o.baseY < y + 1.86 && o.baseY + o.height > y + 0.001))
        );
      }
      if (fixed.some(hits) || b?.parts.some(hits)) return;
      p.x = x;
      p.z = z;
      p.y = y;
    }
    for (let i = 0; i < count; i++) {
      if (dx) go(p.x + dx / count, p.z);
      if (dz) go(p.x, p.z + dz / count);
    }
    if (!dx && !dz) p.y = support(p.x, p.z, p.y);
    return p;
  }
  function peeking(p) {
    const vx = Math.sin(p.yaw),
      vz = -Math.cos(p.yaw);
    return apertures.some(({ sill: o, axis, clear }) => {
      const across = axis === 'z',
        normal = across ? vz : vx;
      if (p.y + 1.68 <= o.baseY + o.height || p.y + 1.68 >= clear || Math.abs(normal) < 0.1) return false;
      const delta = o[axis] - p[axis],
        half = (across ? o.depth : o.width) / 2;
      if (delta * normal <= 0 || Math.abs(delta) > 1.3 + half || Math.abs(delta) < half) return false;
      for (const t of [(delta - half) / normal, (delta + half) / normal]) {
        const eye = p.y + 1.68 + Math.tan(p.pitch || 0) * t;
        if (
          eye <= o.baseY + o.height ||
          eye >= clear ||
          Math.abs(across ? p.x + vx * t - o.x : p.z + vz * t - o.z) >= (across ? o.width : o.depth) / 2
        )
          return false;
      }
      return true;
    });
  }
  return { rooms, move, peeking, apertures, support };
}
