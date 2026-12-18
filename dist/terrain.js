import { RGBELoader } from "./RGBELoader.js";
import { surface, foliage } from "./water.js";
import * as T from "./three.js";
import { asset } from "./assets.js";
import {
  river,
  vertical,
  deck,
  elevation,
  horizontal,
  lanes,
} from "./routes.js";
import { layout } from "./world.js";
const pi = Math.PI;
function texture(n, paint) {
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  paint(canvas.getContext("2d"), n);
  let t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
let environment;

const lighting = new Map();
export function studio(s, track = false) {
  const file = track ? "industrial_sunset_02.hdr" : "studio_small_08.hdr";
  if (!lighting.has(file))
    lighting.set(
      file,
      new RGBELoader().loadAsync(file).then((t) => {
        t.mapping = T.EquirectangularReflectionMapping;
        return t;
      }),
    );
  lighting
    .get(file)
    .then((t) => {
      s.environment = t;
      s.environmentIntensity = track ? 0.53 : 0.46;
    })
    .catch((e) => console.warn("Using backup lighting", e));
  environment ??= texture(256, (ctx, n) => {
    let grad = ctx.createLinearGradient(0, 0, 0, n);
    for (let [y, c] of [
      [0, "#769ccb"],
      [0.41, "#ecf8ff"],
      [0.49, "#fdfaf4"],
      [0.5, "#21202b"],
      [1, "#73695d"],
    ])
      grad.addColorStop(y, c);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, n, n);
    for (let x of [20, 77, 132, 195, 228]) {
      ctx.fillStyle = "#151923";
      ctx.fillRect(x, 49, 18, 83);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 2, 52, 4, 70);
    }
  });
  environment.mapping = T.EquirectangularReflectionMapping;
  s.environment = environment;
  s.environmentIntensity = 0.64;
}

function roadTexture() {
  let tex = texture(1024, (ctx, n) => {
    let img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      let x = i % n,
        y = Math.floor(i / n);
      let shade =
        64 +
        (Math.random() - 0.5) * 37 +
        3 * Math.sin(x * 0.11) +
        2 * Math.sin(x * 0.27 + y * 0.01);
      if ([126, 362, 662, 898].some((a) => Math.abs(a - x) < 45)) shade -= 7;
      let edge = x < 38 || x > 986;
      let color = edge
        ? y % 256 < 128
          ? [174, 50, 33]
          : [198, 192, 172]
        : Math.abs(x - 512) < 7 && y < 529
          ? [225, 207, 157]
          : x < 60 || x > 964
            ? [240, 234, 208]
            : [shade, shade, shade + 2];
      img.data.set([...color, 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
  });
  tex.wrapT = T.RepeatWrapping;
  return tex;
}
function grid(parent, rows, cols, fn, material) {
  let pos = [],
    uv = [],
    color = [],
    idx = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      let [x, y, z, u, v, c] = fn(i, j);
      pos.push(-x, y, z);
      uv.push(u, v);
      if (c) color.push(c.r, c.g, c.b);
      let k = i * (cols + 1) + j;
      if (i && j)
        idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
    }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if (color.length)
    g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  let m = new T.Mesh(g, material);
  parent.add(m);
  m.receiveShadow = true;
  return m;
}
export function landscape(s, map) {
  let { paths, props } = layout(map),
    alive = true;
  const time = { value: 0 };
  let sky = new T.Mesh(
    new T.SphereGeometry(365, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        time,
        storm: { value: 0 },
        night: { value: 0 },
        warm: { value: map % 2 },
      },
      vertexShader:
        "varying vec3 d; void main(){d=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;uniform float time,warm,storm,night;
float hash(vec2 p){return fract(sin(dot(p,vec2(72.3,217.7)))*13946.423);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){vec3 n=normalize(d);vec3 sun=normalize(mix(vec3(-42.,55.,-30.),vec3(-53.,23.,-34.),warm));float dotS=max(dot(n,sun),0.);
vec3 horizon=mix(vec3(.68,.83,.97),vec3(1.5,.71,.29),warm);
vec3 c=mix(horizon,mix(vec3(.026,.135,.29),vec3(.087,.155,.205),warm),smoothstep(-.06,.64,n.y));
vec2 p=n.xz/max(.11,n.y)*2.3+vec2(time*.012,time*.006);
float cloud=noise(p)*.55+noise(p*2.2)*.24+noise(p*5.)*.14+noise(p*12.)*.07;
c=mix(c,mix(vec3(.32,.41,.52),vec3(1.27,1.12,.93),smoothstep(.51,.76,cloud)),smoothstep(.43,.68,cloud)*smoothstep(.08,.27,n.y)*.78);
c=mix(c,vec3(.12,.15,.19)*(.5+cloud),storm*.91); c=mix(c,vec3(.012,.029,.074)*(.5+cloud)+.8*smoothstep(.9996,.99993,dotS),night);gl_FragColor=vec4(c+(1.-night)*(1.-storm)*vec3(1.,.77,.39)*(.66*pow(dotS,12.)+2.6*pow(dotS,320.)+12.*smoothstep(.9995,.99987,dotS)),1.);
#include <colorspace_fragment>
}`,
    }),
  );
  s.add(sky);
  sky.renderOrder = -20;
  s.fog = new T.FogExp2(map ? 0xf9bd83 : 0x9dc3dc, 0.0076);
  let mat = (c, options = {}) =>
    new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, ...options });
  let rough = texture(256, (ctx, n) => {
    for (let i = 0; i < 45000; i++) {
      let v = Math.random() * 110 + 128;
      ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      ctx.fillRect(
        Math.random() * n,
        Math.random() * n,
        1 + Math.random() * 4,
        2,
      );
    }
  });
  rough.wrapS = rough.wrapT = T.RepeatWrapping;
  let terrain = mat(0xffffff, { vertexColors: true, map: rough, roughness: 1 });
  function height(x, z) {
    let outside = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 87);
    let mountain = Math.min(1, outside / 49);
    let crag =
      27 +
      18 * Math.sin(x * 0.046 + z * 0.036) +
      10 * Math.cos(z * 0.087) +
      5 * Math.sin((x + z) * 0.16) +
      Math.sin(x * 0.4) * 3 +
      3 * Math.cos(z * 0.61) +
      1.8 * Math.sin(x * 3.14 + z * 0.78);
    let coast =
      Number([1, 4, 7].includes(map)) *
      T.MathUtils.smoothstep(z, 82, 125) *
      (1 - T.MathUtils.smoothstep(Math.abs(x), 70, 165));
    return (
      elevation(x, z, map) -
      0.058 +
      mountain * (crag * (1 - coast) - 12 * coast) -
      Math.max(0, Math.min(1, 5.8 - Math.abs(z - river(x, map)))) * 2.45
    );
  }
  function land(x, z) {
    let h = height(x, z),
      shade = new T.Color(
        [
          0x526735, 0x98733c, 0x34374b, 0xc4874e, 0x63666a, 0xd7edff, 0x255224,
          0x392929,
        ][map],
      );
    let rock = Math.max(
      Math.abs(height(x + 1, z) - h),
      Math.abs(height(x, z + 1) - h),
    );
    if (rock > 0.96 || h > 27) shade.set(map ? 0xad8866 : 0x95918a);
    if (map === 7) shade.set(0x352b2b);
    if (map === 5 && h > 9) shade.set(0xf0f8ff);
    if (!map && h > 34 + Math.sin(x * 0.43) * 4) shade.set(0xf4f9ff);
    shade.multiplyScalar(
      0.94 + 0.25 * Math.cos(z * 0.4 + x * 0.6) + Math.random() * 0.26,
    );
    return [x, h, z, x * 0.08, z * 0.08, shade];
  }
  grid(s, 190, 190, (i, j) => land(j - 95, i - 95), terrain);
  for (let sign of [-1, 1]) {
    grid(
      s,
      84,
      220,
      (i, j) => land((j - 110) * 2, sign * (94 + i * 1.5)),
      terrain,
    );
    grid(s, 95, 84, (i, j) => land(sign * (94 + j * 1.5), i * 2 - 95), terrain);
  }

  s.userData.time = time;
  let water = surface(time, map % 2);
  grid(
    s,
    180,
    16,
    (i, j) => {
      let x = i - 90,
        z = river(x, map) + (j / 16 - 0.5) * 11.6;
      return [x, elevation(x, z, map) - 0.72, z, i, j / 16];
    },
    water,
  );
  if ([1, 4, 7].includes(map))
    grid(
      s,
      1,
      1,
      (i, j) => [j * 390 - 195, -2.9, 86 + i * 144, j, i],
      surface(time, map % 2, true),
    );
  let asphalt = mat(0xffffff, {
    map: roadTexture(),
    roughness: map ? 0.81 : 0.56,
    bumpMap: rough,
    bumpScale: 0.012,
  });
  s.userData.sky = sky.material.uniforms;
  s.userData.asphalt = asphalt;
  let steel = mat(0x8c9398, { metalness: 0.47 }),
    concrete = mat(0xa39a88),
    yellow = mat(0xe99424);
  let blocks = new Map();
  function beam(m, a, b, w, h) {
    let p = new T.Vector3(-a[0], a[1], a[2]),
      q = new T.Vector3(-b[0], b[1], b[2]),
      o = new T.Object3D();
    o.position.lerpVectors(p, q, 0.5);
    o.lookAt(q);
    o.scale.set(w, h, p.distanceTo(q) + 0.028);
    o.updateMatrix();
    if (!blocks.has(m)) blocks.set(m, []);
    blocks.get(m).push(o.matrix);
  }
  for (let { pts, high } of paths) {
    let ns = pts[0].z === -86;
    function point(i, off, lift = 0) {
      let p = pts[i],
        x = p.x + (ns ? off : 0),
        z = p.z + (ns ? 0 : off);
      return [
        x,
        elevation(x, z, map) + (high ? deck(x) : 0) + lift + (ns ? 0.01 : 0.04),
        z,
      ];
    }
    grid(
      s,
      pts.length - 1,
      8,
      (i, j) => [...point(i, (ns ? 1 : -1) * (j - 4) * 1.35), j / 8, i / 8],
      asphalt,
    );
    for (let i = 0; i < pts.length - 1; i++) {
      let p = pts[i],
        bridge = ns && Math.abs(p.z - river(p.x, map)) < 7.5,
        raised = high && Math.abs(p.x) < 44;
      if (!bridge && !raised) continue;
      for (let w of [-5.05, 5.05])
        beam(
          concrete,
          point(i, w, -0.385),
          point(i + 1, w, -0.385),
          0.62,
          0.61,
        );
      for (let side of [-5.24, 5.24]) {
        for (let h of [0.48, 0.92])
          beam(steel, point(i, side, h), point(i + 1, side, h), 0.14, 0.115);
        if (i % 2 === 0)
          beam(yellow, point(i, side), point(i, side, 0.99), 0.155, 0.155);
      }
    }
  }
  for (let x of [-85, 85])
    for (let k = -85; k < 85; k += 2) {
      for (let swap of [0, 1]) {
        let at = (t, h) =>
          swap
            ? [t, elevation(t, x, map) + h, x]
            : [x, elevation(x, t, map) + h, t];
        beam(steel, at(k, 0.55), at(k + 2, 0.55), 0.14, 0.46);
        beam(concrete, at(k, 0), at(k, 0.85), 0.2, 0.18);
      }
    }
  // Roadside delineators, reflective arrow boards and steel posts mark each approach.
  let signMap = texture(128, (c, n) => {
    c.fillStyle = "#242626";
    c.fillRect(0, 0, n, n);
    c.fillStyle = "#ffb526";
    c.fillRect(4, 4, 120, 120);
    c.fillStyle = "#151619";
    c.beginPath();
    c.moveTo(19, 12);
    c.lineTo(66, 12);
    c.lineTo(111, 64);
    c.lineTo(66, 116);
    c.lineTo(19, 116);
    c.lineTo(64, 64);
    c.closePath();
    c.fill();
  });
  let board = new T.MeshBasicMaterial({ map: signMap, side: T.DoubleSide }),
    signGeo = new T.PlaneGeometry(1.35, 1.35);
  for (let r of lanes)
    for (let z = -78; z <= 78; z += 8) {
      let x = vertical(z, r, map),
        bend = vertical(z - 7, r, map) + vertical(z + 7, r, map) - 2 * x;
      if (
        lanes.some((k) => Math.abs(horizontal(x, k, map) - z) < 8) ||
        Math.abs(z - river(x, map)) < 9
      )
        continue;
      let post = x - Math.sign(bend) * 6.3,
        y = elevation(post, z, map),
        tall = Math.abs(bend) > 2.25;
      beam(
        steel,
        [post, y - 0.1, z],
        [post, y + (tall ? 1.46 : 0.82), z],
        0.104,
        0.104,
      );
      if (tall) {
        let m = new T.Mesh(signGeo, board);
        m.position.set(-post, y + 1.53, z);
        m.rotation.y = bend > 0 ? Math.PI : 0;
        s.add(m);
      } else
        beam(yellow, [post, y + 0.63, z], [post, y + 0.84, z], 0.136, 0.136);
    }
  let groups = new Map();
  function place(kind, x, y, z, size, angle) {
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind).push({ x, y, z, size, angle });
  }
  for (let o of props) {
    let { kind, x, z, size, angle } = o,
      y = elevation(x, z, map);
    if (kind === "post") continue;
    if (kind === "pier") {
      beam(concrete, [x, y - 0.5, z], [x, y + deck(x) - 0.35, z], 2.1, 2.1);
      continue;
    }
    if (kind === 19 || kind === 20) {
      beam(concrete, [x, y - 0.45, z], [x, y + 1.45, z], 4.4, 4.4);
      beam(steel, [x, y + 1.45, z], [x, y + 1.65, z], 4.76, 4.76);
      y += 1.69;
    }
    place(kind, x, y - ([15, 16].includes(kind) ? 1.65 : 0.17), z, size, angle);
  }
  for (let i = 0; i < ([2, 3, 4, 7].includes(map) ? 0 : 68); i++) {
    let x = -85 + (i % 17) * 10,
      z = (i % 2 ? 1 : -1) * (89 + 3 * Math.sin(i));
    if (i >= 34) [x, z] = [z, x];
    if (!map || z < 84)
      place(
        17 + (map % 2),
        x,
        height(x, z) - 0.5,
        z,
        8 + 5 * Math.cos(i * 6),
        i,
      );
  }
  for (let i = 0; i < ([2, 3, 4, 7].includes(map) ? 0 : 88); i++) {
    let x = Math.sin(i * 2.4) * (101 + (i % 9) * 2),
      z = Math.cos(i * 2.4) * (104 + (i % 8) * 2);
    if (Math.max(Math.abs(x), Math.abs(z)) < 89 || (map && z > 85)) continue;
    place(
      17 + (map % 2),
      x,
      height(x, z) - 1.33,
      z,
      9 + Math.sin(i * 2.33) * 3.4,
      i,
    );
  }
  let cube = new T.BoxGeometry();
  for (let [m, poses] of blocks) {
    let mesh = new T.InstancedMesh(cube, m, poses.length);
    poses.forEach((p, i) => mesh.setMatrixAt(i, p));
    mesh.castShadow = mesh.receiveShadow = true;
    s.add(mesh);
  }
  for (let [kind, items] of groups)
    asset(kind)
      .then((src) => {
        if (!alive) return;
        let geo = src.geometry,
          box = geo.boundingBox.getSize(new T.Vector3());
        let tree = [17, 18, 21].includes(kind);
        let mesh = new T.InstancedMesh(
            geo,
            tree ? foliage(src.material, box.y, time) : src.material,
            items.length,
          ),
          o = new T.Object3D();
        mesh.userData.cached = true;
        if (kind === 17 || kind === 18) twigs(s, items, geo, box, kind === 17);
        if (tree)
          mesh.addEventListener("dispose", () => mesh.material.dispose());
        items.forEach(({ x, y, z, size, angle }, i) => {
          o.position.set(-x, y, z);
          o.rotation.y = angle;
          o.scale.setScalar(size / Math.max(box.x, box.y, box.z));
          if (tree) {
            o.scale.y *= 1 + 0.12 * Math.sin(angle * 8);
            mesh.setColorAt(
              i,
              new T.Color().setRGB(
                0.91 + 0.18 * Math.sin(x),
                0.95 + 0.13 * Math.cos(z),
                0.82 + 0.12 * Math.sin(z),
              ),
            );
          }
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.castShadow = mesh.receiveShadow = true;
        s.add(mesh);
      })
      .catch(console.error);
  return () => {
    alive = false;
  };
}

// Fine cutout branches follow the imported evergreen crown silhouette.
function twigs(scene, items, geo, box, spruce) {
  const needles = texture(256, (c, n) => {
    function stroke(x, y, a, b, w, color) {
      c.lineWidth = w;
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(a, b);
      c.stroke();
    }
    stroke(128, 253, 128, 13, 5, "#443929");
    for (let j = 0; j < 115; j++) {
      const side = j % 2 ? 1 : -1,
        t = j / 115,
        y = 237 - t * 211;
      const span = (0.58 + Math.random() * 0.42) * 104 * Math.pow(1 - t, 0.45);
      let x = 128 + side * span,
        b = y - 16 - Math.random() * 42;
      stroke(128, y, x, b, 3, "#293e29");
      for (let k = 0; k < 26; k++) {
        const f = k / 26,
          u = 128 + side * span * f,
          v = y + (b - y) * f;
        stroke(
          u,
          v,
          u + side * Math.random() * 16,
          v - 19 + Math.random() * 30,
          1 + Math.random() * 2.4,
          ["#56734c", "#314c37", "#416046", "#779069"][
            Math.floor(Math.random() * 4)
          ],
        );
      }
    }
  });
  const branch = new T.PlaneGeometry(1, 1);
  branch.translate(0, 0.3, 0);
  const material = new T.MeshLambertMaterial({
    map: needles,
    alphaTest: 0.34,
    side: T.DoubleSide,
  });
  const n = 112,
    clusters = new T.InstancedMesh(branch, material, n * items.length);
  const points = geo.attributes.position,
    tiers = Array.from({ length: 22 }, () => []);
  for (let i = 0; i < points.count; i++) {
    let x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i),
      idx = Math.floor((y / box.y) * 22);
    if (idx < 4 || idx >= 22 || Math.hypot(x, z) < box.x * 0.08) continue;
    tiers[idx].push(Math.hypot(x, z));
  }
  const radii = tiers.map(
    (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.89)] || 0,
  );
  const o = new T.Object3D();
  let id = 0;
  for (let { x, y, z, size, angle } of items) {
    const scale = size / Math.max(box.x, box.y, box.z);
    for (let j = 0; j < n; j++) {
      let t = 0.2 + (j / n) * 0.76,
        theta = j * 2.4 + angle;
      const r = radii[Math.floor(t * 22)] * scale * 0.9;
      if (!r) continue;
      o.position.set(
        -x + Math.sin(theta) * r,
        y + t * box.y * scale * (1 + 0.12 * Math.sin(angle * 8)),
        z + Math.cos(theta) * r,
      );
      o.rotation.set(
        spruce ? 1.8 + 0.48 * Math.sin(j) : 0.65,
        theta,
        0.29 * Math.cos(j),
        "YXZ",
      );
      const len = size * (spruce ? 0.119 : 0.073) * (1.2 - t * 0.72);
      o.scale.set(len * 1.14, len, 1);
      o.updateMatrix();
      clusters.setMatrixAt(id, o.matrix);
      clusters.setColorAt(
        id++,
        new T.Color().setScalar(0.49 + t * 0.54 + 0.15 * Math.sin(j)),
      );
    }
  }
  clusters.count = id;
  clusters.receiveShadow = true;
  scene.add(clusters);
}
