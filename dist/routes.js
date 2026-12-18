const { sin, cos, abs, min, max, hypot } = Math;
export const lanes = [-56, 0, 56];
export function vertical(z, r, map) {
  if (map > 1)
    return (
      r +
      [0, 0, 3, 14, 2, 10, 13, 8][map] *
        sin(z * (0.041 + 0.005 * map) + r * 0.06 + map) +
      3 * cos(z * 0.13 + map)
    );
  return (
    r +
    (map
      ? 12 * sin(z * 0.06 + r * 0.029) + 4 * cos(z * 0.123)
      : 9 * sin(z * 0.068 + r * 0.04) - 3 * sin(z * 0.15))
  );
}
export function horizontal(x, r, map) {
  if (map > 1)
    return r + (r ? 10 : 5) * sin(x * (0.04 + map * 0.004) + r * 0.06 + map);
  if (!r) return (map ? -1 : 1) * 6 * sin(x * 0.049);
  return (
    r + (map ? 9 * cos(x * 0.068 + r * 0.08) : 12 * sin(x * 0.058 + r * 0.044))
  );
}
export function river(x, map) {
  return 28 + (map ? 4 : -4) * sin(x * 0.082);
}
export function elevation(x, z, map) {
  return (
    0.74 * sin(x * 0.054) * cos(z * 0.056) +
    (map ? 1.9 : 3.3) * Math.max(0, Math.min(1, (-z - 28) / 42))
  );
}
export function deck(x) {
  let t = max(0, min(1, (50 - abs(x)) / 34));
  return 6.6 * t * t * (3 - 2 * t);
}
export function floorAt(x, z, map, y) {
  let base = elevation(x, z, map),
    rise = deck(x);
  return abs(horizontal(x, 0, map) - z) < 5.45 && y > base + rise - 0.43
    ? base + rise
    : base;
}
export function route(map) {
  let paths = [],
    starts = [],
    boxes = [],
    ramps = [],
    props = [];
  for (let r of lanes) {
    let ns = [],
      ew = [];
    for (let a = -86; a <= 86; a++) {
      ns.push({ x: vertical(a, r, map), z: a });
      ew.push({ x: a, z: horizontal(a, r, map) });
    }
    paths.push({ pts: ns }, { pts: ew, high: !r });
    for (let z of [-71, -34, -12, 15, 42, 71]) {
      let x = vertical(z, r, map);
      boxes.push({ x, z, t: 0, y: elevation(x, z, map) });
    }
    for (let x of [-68, -31, 0, 31, 68]) {
      let z = horizontal(x, r, map);
      boxes.push({ x, z, t: 0, y: elevation(x, z, map) + (r ? 0 : deck(x)) });
    }
    for (let z of [-50, -22, 50, 65]) {
      let x = vertical(z, r, map),
        dir = z > 0 ? -1 : 1;
      starts.push({
        x,
        z,
        a: Math.atan2(vertical(z + dir * 8, r, map) - x, dir * 8),
      });
    }
    for (let z of [-39, 65])
      ramps.push({ x: vertical(z, r, map) + 3.2, z, dir: z < 0 ? 1 : -1 });
  }
  function place(x, z, radius, kind, size, angle = 0, extra = {}) {
    props.push({ x, z, radius, kind, size, angle, ...extra });
  }
  for (let x of [-36, -20, 20, 37]) {
    for (let z of [-75, -45, -26, 14, 41, 72]) {
      if (
        lanes.some(
          (r) =>
            abs(vertical(z, r, map) - x) < 12 ||
            abs(horizontal(x, r, map) - z) < 11,
        ) ||
        abs(z - river(x, map)) < 10
      )
        continue;
      let id = Math.abs(x + z) % 2;
      place(x, z, 5.3, 11 + 2 * (map % 2) + id, 10, x < 0 ? 1.57 : -1.57);
    }
  }
  for (let x of [-19, 19]) place(x, horizontal(x, 0, map), 1.25, "pier", 2);
  for (let x of [-33, 33])
    place(x, -14, 2.65, map ? 20 : 19, 7.1, x < 0 ? -1.5 : 1.5);
  let seed = 73 + map;
  let random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 320; i++) {
    let x = random() * 164 - 82,
      z = random() * 164 - 82;
    let rock = map === 3 || map === 7 || i % 5 === 0,
      radius = rock ? 3.8 : 0.82;
    if (
      abs(z - river(x, map)) < 7 ||
      lanes.some(
        (r) =>
          abs(vertical(z, r, map) - x) < 8 + radius ||
          abs(horizontal(x, r, map) - z) < 8 + radius,
      ) ||
      props.some((p) => hypot(x - p.x, z - p.z) < radius + p.radius + 3)
    )
      continue;
    place(
      x,
      z,
      radius,
      rock ? 15 + (map % 2) : i % 4 === 0 ? 21 : 17 + (map % 2),
      rock ? 8 : 6 + random() * 6,
      random() * 6,
    );
  }
  for (let z = -32; z < -15; z += 3)
    for (let side of [-1, 1])
      place(vertical(z, -56, map) + side * 7, z, 0.38, "post", 1);
  return {
    paths,
    starts,
    ramps,
    props: props.filter(
      (o) => !([2, 4].includes(map) && [15, 16, 17, 18, 21].includes(o.kind)),
    ),
    boxes,
  };
}
export function resolveContact(p, props, map) {
  let offset = p.z - horizontal(p.x, 0, map);
  if (
    deck(p.x) > 1.1 &&
    p.y > elevation(p.x, p.z, map) + deck(p.x) - 0.35 &&
    Math.abs(offset) > 4.78 &&
    Math.abs(offset) < 5.65
  ) {
    p.z = horizontal(p.x, 0, map) + Math.sign(offset) * 4.78;
  }
  for (let o of props) {
    if (abs(p.x - o.x) > o.radius + 1 || abs(p.z - o.z) > o.radius + 1)
      continue;
    if (o.kind === "pier" && p.y >= elevation(o.x, o.z, map) + deck(o.x) - 0.7)
      continue;
    let d = hypot(p.x - o.x, p.z - o.z),
      r = o.radius + 0.49;
    if (d < r) {
      let nx = d ? (p.x - o.x) / d : 1,
        nz = d ? (p.z - o.z) / d : 0;
      p.x = o.x + nx * r;
      p.z = o.z + nz * r;
      if (nx * sin(p.a) * p.v + nz * cos(p.a) * p.v < 0) p.v *= -0.17;
    }
  }
}

export function submerged(p, map) {
  return (
    abs(p.z - river(p.x, map)) < 5.25 &&
    !lanes.some((r) => abs(vertical(p.z, r, map) - p.x) < 5.4) &&
    p.y <= elevation(p.x, p.z, map) + 0.16
  );
}
// Project onto the actual road mesh centerlines, including bridge and elevated decks.
export function nearestRoad(p, paths, map) {
  let best = Infinity,
    result;
  for (let { pts, high } of paths)
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1],
        dx = pts[i].x - a.x,
        dz = pts[i].z - a.z;
      let t = max(
        0,
        min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)),
      );
      let x = a.x + t * dx,
        z = a.z + t * dz,
        d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d >= best || abs(x) > 84 || abs(z) > 84) continue;
      best = d;
      let angle = Math.atan2(dx, dz);
      if (cos(angle - p.a) < 0) angle += Math.PI;
      result = {
        x,
        z,
        y: elevation(x, z, map) + (high ? deck(x) : 0),
        a: angle,
      };
    }
  return result;
}
