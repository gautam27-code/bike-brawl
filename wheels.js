import * as T from "./three.js";
import { mergeGeometries } from "./BufferGeometryUtils.js";
const TAU = Math.PI * 2;
const steel = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.74,
  roughness: 0.33,
  side: T.DoubleSide,
});
const rubber = new T.MeshStandardMaterial({ color: 0x202024, roughness: 0.83 });
const models = new Map();
const width = [
  [0.108, 0.077],
  [0.134, 0.084],
  [0.073, 0.057],
  [0.068, 0.058],
  [0.068, 0.051],
  [0.102, 0.071],
  [0.095, 0.063],
  [0.07, 0.058],
  [0.078, 0.055],
  [0.1, 0.067],
];
const vec = (...v) => new T.Vector3(...v);
function build(n, front) {
  const w = width[n][+front],
    classic = n === 2 || n === 3;
  const radius = 0.319,
    rim = 0.232;
  const profile = [
    [-1, 0.224],
    [-1, 0.255],
    [-0.94, 0.282],
    [-0.72, 0.302],
    [-0.41, 0.315],
    [0, radius],
    [0.41, 0.315],
    [0.72, 0.302],
    [0.94, 0.282],
    [1, 0.255],
    [1, 0.224],
  ];
  const tyre = new T.LatheGeometry(
    profile.map(([x, r]) => new T.Vector2(r, x * w)),
    84,
  );
  tyre.rotateZ(Math.PI / 2);
  // Shallow diagonal shoulder channels, reflected across the centre line.
  const p = tyre.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getZ(i)),
      t = Math.abs(p.getX(i)) / w;
    const inset =
      0.003 * Math.pow(Math.max(0, Math.cos(28 * a + 4 * t)), 4) * t;
    p.setY(i, p.getY(i) * (1 - inset / radius));
    p.setZ(i, p.getZ(i) * (1 - inset / radius));
  }
  tyre.computeVertexNormals();
  const parts = [];
  function add(g, tint) {
    const c = new T.Color(tint),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < a.length; j += 3) c.toArray(a, j);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    parts.push(g);
  }
  function bar(a, b, r, c, segments = 6) {
    const d = b.clone().sub(a),
      g = new T.CylinderGeometry(r, r, d.length(), segments);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), d.normalize()),
    );
    add(g.translate(...a.clone().lerp(b, 0.5).toArray()), c);
  }
  const point = (x, r, a) => vec(x, r * Math.sin(a), r * Math.cos(a));
  const hoop = (x, r, t, c) =>
    add(
      new T.TorusGeometry(r, t, 6, 64).rotateY(Math.PI / 2).translate(x, 0, 0),
      c,
    );
  const metal = classic ? 0x9c9992 : 0x34363d;
  bar(vec(-w * 1.42, 0, 0), vec(w * 1.42, 0, 0), 0.039, 0x54565a, 18);
  add(
    new T.CylinderGeometry(0.23, 0.23, w * 1.97, 64, 1, true).rotateZ(
      Math.PI / 2,
    ),
    metal,
  );
  for (let side of [-1, 1]) {
    hoop(side * w * 0.956, rim, 0.012, metal);
    hoop(side * w * 1.015, rim - 0.002, 0.0035, classic ? 0xd9d7ca : 0xc4823e);
    hoop(side * w * 0.99, 0.256, 0.002, 0x36363a);
    const count = classic ? 22 : n === 4 ? 5 : 8;
    for (let i = 0; i < count; i++) {
      let a = (TAU * i) / count;
      bar(
        point(side * w * 0.46, 0.033, a),
        point(side * w * 0.18, 0.227, a + side * (classic ? 0.27 : 0.22)),
        classic ? 0.0023 : 0.011,
        metal,
      );
    }
    if (!front && side < 0) continue;
    const x = side * (w + 0.009),
      r = front ? 0.153 : 0.117;
    add(
      new T.RingGeometry(r - 0.039, r, 72)
        .rotateY(Math.PI / 2)
        .translate(x, 0, 0),
      0x989b9e,
    );
    for (let i = 0; i < 9; i++) {
      let a = (TAU * i) / 9;
      bar(point(x, 0.03, a), point(x, r - 0.035, a + 0.27), 0.009, 0x474341);
      let v = point(x, r - 0.036, a + 0.27);
      bar(
        v.clone().add(vec(-0.005, 0, 0)),
        v.clone().add(vec(0.005, 0, 0)),
        0.007,
        0xd9b66e,
      );
    }
    // Perforation inlays on the outward face of each rotor.
    for (let i = 0; i < 48; i++) {
      let v = point(
        x + side * 0.001,
        r - (i % 2 ? 0.01 : 0.023),
        (i * TAU) / 48,
      );
      add(
        new T.CircleGeometry(0.0039, 6)
          .rotateY(Math.PI / 2)
          .translate(...v.toArray()),
        0x17191b,
      );
    }
  }
  const wheel = mergeGeometries(parts);
  parts.length = 0;
  for (let side of [-1, 1]) {
    const x = side * (w + 0.027);
    bar(vec(x - 0.013, 0, 0), vec(x + 0.013, 0, 0), 0.023, 0x969799);
    if (front) {
      const y = 0.585,
        z = -0.194;
      bar(vec(x, 0, 0), vec(x, y, z), 0.021, classic ? 0xb0b2ae : 0xc78d36, 12);
      bar(vec(x, 0, 0), vec(x, 0.255, -0.085), 0.027, 0x363639, 12);
      for (let i = 0; i < 4; i++)
        bar(
          vec(x, 0.236 + i * 0.013, -0.08 - i * 0.004),
          vec(x, 0.242 + i * 0.013, -0.082 - i * 0.004),
          0.029,
          0x919198,
          12,
        );
    }
    if (front || side > 0) {
      add(
        new T.BoxGeometry(0.05, 0.092, 0.049)
          .rotateX(-0.36)
          .translate(x, 0.048, front ? -0.117 : -0.084),
        0xa15627,
      );
    }
  }
  const rigid = mergeGeometries(parts);
  return { tyre, wheel, rigid };
}
export function runningGear(bike, n, axles, h) {
  const holder = new T.Group();
  holder.scale.set(1, 1 / h, 1 / 1.12);
  bike.mesh.add(holder);
  const hubs = axles.map((center, j) => {
    const id = 2 * n + j;
    if (!models.has(id)) models.set(id, build(n, !!j));
    const { tyre, wheel, rigid } = models.get(id);
    const pivot = new T.Group(),
      rotor = new T.Group();
    holder.add(pivot);
    pivot.position.set(0, 0.319, center.z * 1.12);
    pivot.add(rotor, new T.Mesh(rigid, steel));
    rotor.add(new T.Mesh(tyre, rubber), new T.Mesh(wheel, steel));
    pivot.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    return { pivot, rotor };
  });
  // Remove the baked wheel triangles from the bike's private mesh, retaining the swingarm and body panels.
  const g = bike.mesh.geometry,
    p = g.attributes.position,
    ix = g.index.array,
    keep = [];
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t],
      b = ix[t + 1],
      c = ix[t + 2];
    const x = Math.abs((p.getX(a) + p.getX(b) + p.getX(c)) / 3),
      y = ((p.getY(a) + p.getY(b) + p.getY(c)) * h) / 3,
      z = ((p.getZ(a) + p.getZ(b) + p.getZ(c)) * 1.12) / 3;
    const j = +(z > 0),
      dz = z - axles[j].z * 1.12;
    if (
      j &&
      dz > 0 &&
      y < 0.603 &&
      x < 0.146 &&
      Math.hypot(dz, y - 0.319) < 0.428
    )
      continue;
    if (j && x < 0.13 && y < 0.485 && Math.abs(dz) < 0.126) continue;
    if (
      x < width[n][j] + 0.021 &&
      Math.hypot(dz, y - 0.319) < (y > 0.52 ? 0.327 : 0.359)
    )
      continue;
    keep.push(a, b, c);
  }
  g.setIndex(keep);
  return (spin, turn) => {
    for (let { rotor, pivot } of hubs) rotor.rotation.x = spin;
    hubs[1].pivot.rotation.y = -turn * 0.123;
  };
}
