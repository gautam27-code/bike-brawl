import * as T from "./three.js";
import { vertical, elevation } from "./routes.js";
export function district(s, map) {
  const groups = new Map(),
    o = new T.Object3D();
  function block(color, x, y, z, w, h, d, glow = false, angle = 0) {
    const key = glow ? "lit" : "base";
    if (!groups.has(key)) groups.set(key, []);
    o.position.set(-x, y, z);
    o.rotation.y = angle;
    o.scale.set(w, h, d);
    o.updateMatrix();
    groups.get(key).push([o.matrix.clone(), new T.Color(color)]);
  }
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24,
      x = 109 * Math.sin(a),
      z = 109 * Math.cos(a),
      h = 25 + Math.sin(i * 21) * 17 + (i % 6) * 4;
    if (map === 2) {
      block(0x22293f, x, h / 2 - 2, z, 12, h, 13);
      for (let j = 1; j < h - 2; j += 2.3)
        block(i % 3 ? 0x49dbff : 0xf52d88, x, j, z, 12.13, 0.27, 13.13, true);
      block(0xcfffef, x + 5.9, h / 2, z + 6.47, 0.32, h, 0.32, true);
    }
    if (map === 3 || map === 7) {
      for (let j = 0; j < 7; j++)
        block(
          map === 7 ? 0x352b29 : j % 2 ? 0x954521 : 0xbc653b,
          x,
          (j * h) / 7,
          z,
          18 - j,
          h / 7 + 1,
          19 - j,
          false,
          a + 0.04 * j,
        );
      if (map === 7)
        block(0xff4100, x, h * 0.42, z, 1.1, h * 0.87, 20, true, a);
    }
    if (map === 4) {
      for (let j = 0; j < 4; j++)
        block(
          [0x9e3524, 0x335664, 0xb4772a][(j + i) % 3],
          x,
          1.25 + j * 2.7,
          z,
          11,
          2.6,
          4,
          false,
          a,
        );
      if (i % 6 === 0) {
        for (let side of [-4, 4])
          block(0xe2921c, x + side, 11, z, 1.4, 25, 1.4);
        block(0xdd9e22, x, 23, z, 36, 2, 2);
        block(0x1e2432, x - 12, 17, z, 0.19, 12, 0.19);
      }
    }
    if (map === 5 && i % 3 === 0) {
      const peak = new T.Mesh(
        new T.ConeGeometry(24, 60 + h, 8),
        new T.MeshStandardMaterial({ color: 0xdfeaf5, flatShading: true }),
      );
      peak.position.set(-x, 11, z);
      s.add(peak);
    }
  }
  // A short covered section follows the actual western carriageway.
  for (let z = -32; z < -15; z += 1) {
    const x = vertical(z, -56, map),
      y = elevation(x, z, map);
    block(map === 6 ? 0x603e27 : 0x565859, x, y + 6.8, z, 15, 0.65, 1.06);
    for (let k of [-1, 1]) {
      if (z % 3 === 0) block(0x656368, x + k * 7, y + 3, z, 0.6, 7, 0.8);
      block(
        map === 2 ? 0xff3488 : 0xffedc2,
        x + k * 4.4,
        y + 6.38,
        z,
        0.2,
        0.12,
        1.05,
        true,
      );
    }
  }
  for (const [key, poses] of groups) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      key === "lit" ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial(),
      poses.length,
    );
    poses.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.castShadow = key === "base";
    mesh.receiveShadow = true;
    s.add(mesh);
  }
  const obstacles = [];
  return (state) => {
    for (const [i, p] of state.obstacles.entries()) {
      let mesh = obstacles[i];
      if (!mesh) {
        mesh = new T.Group();
        obstacles.push(mesh);
        s.add(mesh);
        for (let j = -3; j <= 3; j++) {
          const b = new T.Mesh(
            new T.BoxGeometry(0.55, 0.87, 0.39),
            new T.MeshStandardMaterial({ color: j % 2 ? 0xff6018 : 0xf5eacf }),
          );
          b.position.x = j * 0.55;
          b.castShadow = true;
          mesh.add(b);
        }
      }
      mesh.visible = !p.broken;
      mesh.position.set(-p.x, p.y + 0.44, p.z);
    }
  };
}
