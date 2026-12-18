import { asset, motor, pilot } from "./assets.js";
import * as T from "./three.js";
import { clamp } from "./world.js";
const V = (...a) => new T.Vector3(...a),
  PI = Math.PI,
  Y = V(0, 1, 0);
const group = (parent, x = 0, y = 0, z = 0) => {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
};
const mat = (color, metalness = 0.1, roughness = 0.45) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const alloy = mat(0x898d93, 0.86, 0.26),
  carbon = mat(0x101219, 0.32, 0.32),
  rubber = mat(0x101015, 0, 0.83),
  gold = mat(0xc18a39, 0.75, 0.2),
  visor = mat(0x233347, 0.8, 0.12),
  leather = mat(0x15171e, 0.04, 0.53),
  trim = mat(0xbfc2be, 0.1, 0.43);
const led = (color) => new T.MeshBasicMaterial({ color }),
  tail = led(0xff1321),
  head = led(0xe1fbff);
const box = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 20, 14),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 20);
function mesh(g, geo, m, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
  let o = new T.Mesh(geo, m);
  g.add(o);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.castShadow = true;
  return o;
}
const ball = (g, m, ...a) => mesh(g, sphere, m, ...a);
function span(o, a, b, r, d = r) {
  let axis = b.clone().sub(a);
  o.position.lerpVectors(a, b, 0.5);
  o.scale.set(r, axis.length(), d);
  o.quaternion.setFromUnitVectors(Y, axis.normalize());
  return o;
}
const rod = (g, m, a, b, r) => span(mesh(g, cyl, m), V(...a), V(...b), r);
// Form a closed shell from a sequence of transverse elliptical sections.
function shell(g, m, rows, power = 0.8) {
  let pos = [],
    idx = [],
    N = 24;
  const signed = (x) => Math.sign(x) * Math.pow(Math.abs(x), power);
  rows.forEach(([z, y, w, h], j) => {
    for (let i = 0; i < N; i++) {
      let a = (2 * PI * i) / N;
      pos.push(w * signed(Math.cos(a)), y + h * signed(Math.sin(a)), z);
      let k = j * N + i,
        l = j * N + ((i + 1) % N);
      if (j) idx.push(k - N, l - N, k, l - N, l, k);
    }
  });
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(g, geo, m);
}
const ring = new T.TorusGeometry(0.218, 0.009, 8, 48);
function wheel(parent, z, width, paint, classic) {
  let pivot = group(parent, 0, 0.334, z),
    hub = group(pivot);
  let tire = new T.LatheGeometry(
    [
      [0.213, -0.58],
      [0.244, -0.91],
      [0.29, -1],
      [0.316, -0.79],
      [0.331, -0.36],
      [0.334, 0],
      [0.331, 0.36],
      [0.316, 0.79],
      [0.29, 1],
      [0.244, 0.91],
      [0.213, 0.58],
      [0.213, -0.58],
    ].map(([r, y]) => new T.Vector2(r, y * width)),
    48,
  );
  mesh(hub, tire, rubber).rotation.z = PI / 2;
  rod(hub, alloy, [-0.133, 0, 0], [0.133, 0, 0], 0.075);
  for (let i of [-1, 1]) {
    mesh(hub, ring, classic ? alloy : paint, i * width * 0.67).rotation.y =
      PI / 2;
    let x = i * width * 0.84;
    rod(hub, alloy, [x, 0, 0], [x + i * 0.008, 0, 0], z > 0 ? 0.3 : 0.235);
    rod(
      hub,
      carbon,
      [x + i * 0.009, 0, 0],
      [x + i * 0.012, 0, 0],
      z > 0 ? 0.217 : 0.14,
    );
    for (let j = 0; j < 12; j++) {
      let a = (j * PI) / 6,
        r = z > 0 ? 0.13 : 0.095;
      ball(
        hub,
        rubber,
        x + i * 0.009,
        r * Math.cos(a),
        r * Math.sin(a),
        0.006,
        0.016,
        0.016,
      );
    }
  }
  for (let j = 0; j < (classic ? 20 : 7); j++) {
    let a = (j * PI * 2) / (classic ? 20 : 7);
    rod(
      hub,
      classic ? alloy : carbon,
      [0, 0.037 * Math.sin(a), 0.037 * Math.cos(a)],
      [0, 0.22 * Math.sin(a + 0.24), 0.22 * Math.cos(a + 0.24)],
      classic ? 0.006 : 0.023,
    );
  }
  return { hub, pivot };
}
function suit(body, paint, classic, gear) {
  let rider = group(body),
    torso = group(rider),
    helmet = group(torso, 0, 0.715, 0.078);
  ball(torso, leather, 0, 0.04, 0, 0.36, 0.27, 0.31);
  shell(torso, leather, [
    [-0.04, 0, 0, 0],
    [0.03, 0, 0.168, 0.135],
    [0.21, 0, 0.155, 0.118],
    [0.39, 0, 0.207, 0.149],
    [0.505, 0, 0.22, 0.122],
    [0.56, 0, 0.1, 0.085],
    [0.57, 0, 0, 0],
  ]).rotation.x = -PI / 2;
  ball(torso, carbon, 0, 0.38, -0.11, 0.269, 0.317, 0.121);
  for (let i of [-1, 1]) {
    rod(torso, trim, [0, 0.33, -0.171], [0.11 * i, 0.405, -0.151], 0.019);
    rod(torso, paint, [0, 0.3, -0.167], [0.1 * i, 0.366, -0.156], 0.015);
    rod(torso, trim, [0, 0.122, -0.142], [i * 0.154, 0.14, -0.081], 0.032);
  }
  ball(torso, paint, 0, 0.477, -0.091, 0.457, 0.14, 0.135);
  for (let side of [-1, 1]) {
    let stripe = ball(
      torso,
      paint,
      0.122 * side,
      0.28,
      -0.095,
      0.063,
      0.31,
      0.068,
    );
    stripe.rotation.z = -side * 0.21;
    ball(
      torso,
      trim,
      0.146 * side,
      0.415,
      -0.128,
      0.137,
      0.032,
      0.04,
    ).rotation.z = side * 0.26;
  }
  rod(torso, leather, [0, 0.49, 0], [0, 0.68, 0.06], 0.172);
  ball(helmet, carbon, 0, 0, 0, 0.307, 0.32, 0.352);
  ball(helmet, paint, 0, 0.018, -0.017, 0.306, 0.299, 0.34);
  ball(helmet, visor, 0, 0.006, 0.058, 0.314, 0.157, 0.281);
  ball(helmet, carbon, 0, -0.085, 0.09, 0.268, 0.116, 0.223);
  ball(helmet, trim, 0, 0.02, -0.02, 0.041, 0.302, 0.345);
  ball(helmet, carbon, 0, 0.02, -0.175, 0.186, 0.048, 0.052);
  ball(helmet, trim, 0, 0.02, -0.2, 0.09, 0.02, 0.009);
  for (let i of [-1, 1]) {
    ball(helmet, carbon, 0.147 * i, 0.001, 0.037, 0.025, 0.06, 0.06);
    if (gear === 3)
      mesh(
        helmet,
        new T.ConeGeometry(0.042, 0.16, 12),
        gold,
        0.101 * i,
        0.155,
        0,
      ).rotation.z = -0.48 * i;
  }
  const limbs = [-1, 1].map((i) => {
    let boot = group(rider);
    ball(boot, rubber, 0, 0, 0.047, 0.116, 0.12, 0.26);
    ball(boot, alloy, 0, -0.033, 0.132, 0.119, 0.039, 0.111);
    let pieces = [0.155, 0.122, 0.183, 0.132].map((w, j) => {
      let bone = group(rider);
      mesh(bone, new T.CylinderGeometry(w * 0.53, w * 0.4, 1, 12), leather);
      ball(bone, paint, i * w * 0.385, 0.17, 0, w * 0.36, 0.6, w * 0.87);
      mesh(
        bone,
        cyl,
        j % 2 ? paint : trim,
        0,
        -0.19,
        0,
        w * 0.91,
        0.068,
        w * 0.91,
      );
      return bone;
    });
    let joints = [0.184, 0.14, 0.148, 0.17, 0.156].map((w, j) =>
      ball(rider, j === 3 || j === 0 ? paint : leather, 0, 0, 0, w, w, w),
    );
    return (hip, speedRatio, down, stand, kick, slash) => {
      let shoulder = V(i * 0.211, 0.478, 0)
        .applyEuler(torso.rotation)
        .add(hip);
      let hand = V(i * 0.34, classic ? 1.105 : 1.003, 0.405);
      if (i === 1) hand.add(V(0.28 * slash, 0.21 * slash, -0.23 * slash));
      let elbow = shoulder
        .clone()
        .lerp(hand, 0.51)
        .add(V(0.092 * i, -0.145, -0.09));
      let pelvis = hip.clone().add(V(0.118 * i, 0, 0));
      let ankle = V(
        i * (0.23 + 0.21 * down),
        0.383 - 0.24 * down + 0.25 * down * speedRatio,
        0.165 * down - 0.188,
      );
      ankle.lerp(V(i * 1.046, 1.085, 0.04), kick);
      let knee = pelvis.clone().lerp(ankle, 0.5);
      let bend = Math.sqrt(
        Math.max(0.002, 0.436 ** 2 - pelvis.distanceToSquared(ankle) / 4),
      );
      knee.add(
        V(i * (0.25 + down * 0.54), 0, 1)
          .normalize()
          .multiplyScalar(bend),
      );
      let pts = [shoulder, elbow, hand, knee, ankle];
      joints.forEach((j, k) => j.position.copy(pts[k]));
      [
        [shoulder, elbow],
        [elbow, hand],
        [pelvis, knee],
        [knee, ankle],
      ].forEach(([a, b], j) => span(pieces[j], b, a, 1));
      boot.position.copy(ankle);
      boot.rotation.z = -i * kick * 1.45;
      boot.rotation.x = 0.19 * (1 - kick - down);
    };
  });
  return {
    rider,
    pose(turn, speed, phase, side, slash) {
      let stand = Math.sin(PI * phase) ** 0.72,
        kick =
          T.MathUtils.smoothstep(phase, 0.19, 0.47) *
          (1 - T.MathUtils.smoothstep(phase, 0.57, 0.9));
      let drop = Math.abs(turn) * (1 - stand),
        lean = (classic ? 0.32 : 0.67 + speed * 0.18) * (1 - stand * 0.77);
      torso.position.set(
        -turn * 0.075 + side * stand * 0.047,
        0.925 + 0.256 * stand,
        -0.183 - 0.048 * speed,
      );
      torso.rotation.set(
        lean,
        side * stand * 0.24,
        -side * stand * 0.23 + turn * 0.115,
      );
      helmet.rotation.set(-lean * 0.9, -turn * 0.35, -turn * 0.24);
      limbs.forEach((fn, j) =>
        fn(
          torso.position,
          speed,
          turn * (j ? 1 : -1) < 0 ? drop : 0,
          stand,
          side === (j ? -1 : 1) ? kick : 0,
          slash,
        ),
      );
    },
  };
}
import { trail } from "./exhaust.js";
// Combine repeating rigid pieces while keeping the suspension and limbs independent.
export function batch(g) {
  let sets = new Map();
  g.updateWorldMatrix(true, true);
  let inv = g.matrixWorld.clone().invert();
  g.traverse((o) => {
    if (o.isMesh) {
      let key = o.material.uuid + o.geometry.uuid;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(o);
    }
  });
  for (let list of sets.values()) {
    if (list.length < 3) continue;
    let o = list[0],
      m = new T.InstancedMesh(o.geometry, o.material, list.length);
    list.forEach((p, j) => {
      m.setMatrixAt(j, new T.Matrix4().multiplyMatrices(inv, p.matrixWorld));
      p.removeFromParent();
    });
    m.castShadow = o.castShadow;
    g.add(m);
  }
}
export function model(scene, p, garage = false) {
  let root = group(scene),
    body = group(root),
    frame = group(body),
    n = p.bike,
    classic = [2, 3, 4].includes(n),
    sport = [0, 1, 6, 9].includes(n);
  let paint = mat(p.color, 0.37, 0.22),
    L = [0.737, 0.816, 0.787, 0.749, 0.71, 0.696, 0.704, 0.735, 0.721, 0.756][
      n
    ],
    W = [1, 1.16, 0.87, 0.93, 0.71, 0.9, 0.86, 0.91, 0.94, 0.99][n];
  let rear = wheel(body, -L, 0.118 * W, paint, classic),
    front = wheel(body, L, 0.074, paint, classic);
  let fallback = suit(body, paint, classic, p.gear),
    rider = group(body),
    pose = fallback.pose;
  rider.add(fallback.rider);
  let bike,
    person,
    disposed = false;
  const ready =
    typeof document === "undefined"
      ? Promise.resolve()
      : Promise.all([asset(n), asset(10)])
          .then(([src, suitSrc]) => {
            if (disposed) return;
            bike = motor(src, n, p.color, p);
            person = pilot(suitSrc, bike, n, p.color, p);
            pose = person.pose;
            pose(0, 0, 0, 0, 0);
            frame.visible =
              rear.pivot.visible =
              front.pivot.visible =
              fallback.rider.visible =
                false;
            body.add(bike.mesh);
            rider.add(person.mesh);
            if (p.gear === 1)
              mesh(
                body,
                box,
                carbon,
                0,
                bike.seat + 0.24,
                -0.86,
                0.78,
                0.043,
                0.16,
              );
            for (let sign of [-1, 1]) {
              if (p.gear === 2)
                ball(
                  body,
                  carbon,
                  sign * 0.265,
                  bike.seat - 0.07,
                  -0.666,
                  0.245,
                  0.36,
                  0.47,
                );
              if (p.gear === 3)
                mesh(
                  person.bones[1],
                  new T.ConeGeometry(0.041, 0.14, 12),
                  gold,
                  0.095 * sign,
                  0.395,
                  0,
                ).rotation.z = -0.46 * sign;

              const { y, z } = bike.tail;
              ball(body, carbon, 0, y, z + 0.052, 0.209, 0.074, 0.15);
              rod(
                body,
                tail,
                [0, y - 0.008, z - 0.026],
                [0.081 * sign, y + 0.015, z - 0.007],
                0.019,
              );
              rod(
                body,
                alloy,
                [0.149 * sign, 0.35, -0.23],
                [0.226 * sign, 0.513, -0.769],
                0.059,
              );
              rod(
                body,
                carbon,
                [0.208 * sign, 0.455, -0.586],
                [0.231 * sign, 0.584, -0.976],
                0.137,
              );
              rod(
                body,
                alloy,
                [0.231 * sign, 0.568, -0.924],
                [0.231 * sign, 0.584, -0.99],
                0.136,
              );
              rod(
                body,
                rubber,
                [0.231 * sign, 0.581, -0.985],
                [0.231 * sign, 0.587, -1.004],
                0.097,
              );
            }
          })
          .catch((e) => console.warn("Unable to load detailed model", e));

  const contact = new T.Mesh(
    new T.PlaneGeometry(1.36, 3.13),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        "varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){vec2 q=vec2(p.x,abs(p.y)-.232);gl_FragColor=vec4(.005,.006,.009,.46*exp(-dot(p,p)*15.)+.6*exp(-dot(q,q)*85.));}",
    }),
  );
  root.add(contact);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.063;
  let trails = [],
    nozzles = [];
  ball(frame, carbon, 0, 0.528, 0.012, 0.442, 0.538, 0.56);
  ball(frame, paint, 0, 0.889, 0.168, 0.445 * W, 0.348, 0.626);
  shell(frame, leather, [
    [-0.87, 0.91, 0, 0],
    [-0.68, 0.91, 0.145, 0.055],
    [-0.45, 0.85, 0.154, 0.068],
    [-0.26, 0.797, 0.143, 0.056],
    [-0.035, 0.808, 0.119, 0.045],
    [0.05, 0.84, 0, 0],
  ]);
  shell(frame, paint, [
    [-0.99, 0.957, 0, 0],
    [-0.904, 0.933, 0.119, 0.045],
    [-0.623, 0.826, 0.194, 0.096],
    [-0.307, 0.721, 0.157, 0.084],
    [0.04, 0.589, 0, 0],
  ]);
  for (let i of [-1, 1]) {
    rod(frame, alloy, [0.132 * i, 0.334, -L], [0.144 * i, 0.476, 0.017], 0.079);
    rod(frame, carbon, [0.15 * i, 0.42, -0.12], [0.161 * i, 0.86, 0.32], 0.069);
    rod(
      frame,
      classic ? alloy : gold,
      [0.102 * i, 0.335, L],
      [0.102 * i, 1.014, 0.444],
      0.052,
    );
    rod(
      frame,
      alloy,
      [0.102 * i, 0.335, L],
      [0.102 * i, 0.587, L - 0.105],
      0.061,
    );
    rod(
      frame,
      carbon,
      [0, 1, 0.445],
      [0.37 * i, classic ? 1.11 : 1, 0.405],
      0.036,
    );
    rod(
      frame,
      alloy,
      [0.164 * i, 0.82, -0.57],
      [0.143 * i, 0.49, -0.13],
      0.031,
    );
    rod(frame, tail, [0, 0.91, -0.973], [0.128 * i, 0.952, -0.916], 0.032);
    rod(
      frame,
      alloy,
      [0.145 * i, 0.29, 0.06],
      [0.229 * i, 0.445, -0.58],
      0.056,
    );
    rod(
      frame,
      carbon,
      [0.214 * i, 0.38, -0.42],
      [0.231 * i, 0.571, -0.967],
      0.131,
    );
    rod(
      frame,
      alloy,
      [0.231 * i, 0.561, -0.942],
      [0.231 * i, 0.584, -0.99],
      0.127,
    );
    rod(
      frame,
      rubber,
      [0.231 * i, 0.582, -0.989],
      [0.231 * i, 0.587, -1],
      0.088,
    );
    nozzles.push(group(frame, 0.231 * i, 0.587, -1.002));
    if (!garage) trails.push(trail(scene, p.neon || p.color));
    rod(
      frame,
      carbon,
      [0.17 * i, 1.056, 0.568],
      [0.356 * i, 1.159, 0.52],
      0.018,
    );
    ball(frame, carbon, 0.363 * i, 1.166, 0.531, 0.146, 0.076, 0.087);
    ball(frame, alloy, 0.363 * i, 1.166, 0.508, 0.119, 0.057, 0.051);
    if (sport) {
      let fairing = shell(
        frame,
        paint,
        [
          [-0.32, 0.303, 0, 0],
          [-0.105, 0.4, 0.054, 0.159],
          [0.125, 0.558, 0.057, 0.306],
          [0.331, 0.739, 0.059, 0.278],
          [0.513, 0.939, 0.022, 0.103],
          [0.611, 1.012, 0, 0],
        ],
        0.56,
      );
      fairing.position.x = i * 0.189 * W;
      fairing.rotation.z = -i * 0.033;
      ball(
        frame,
        carbon,
        i * 0.241 * W,
        0.68,
        0.175,
        0.044,
        0.086,
        0.352,
      ).rotation.x = -0.56;
      rod(
        frame,
        trim,
        [0.249 * i * W, 0.492, 0.073],
        [0.262 * i * W, 0.739, 0.368],
        0.015,
      );
      rod(
        frame,
        head,
        [0.032 * i, 0.945, 0.829],
        [0.198 * i, 1.024, 0.704],
        0.035,
      );
    } else {
      rod(frame, alloy, [0, 0.535, 0], [0.238 * i, 0.535, 0], 0.227);
      for (let k = 0; k < 7; k++)
        mesh(frame, box, alloy, 0, 0.61 + k * 0.029, 0.12, 0.31, 0.01, 0.197);
    }
    if (p.gear === 2)
      ball(frame, carbon, i * 0.236, 0.763, -0.641, 0.214, 0.311, 0.522);
  }
  if (sport) {
    shell(frame, paint, [
      [0.315, 0.887, 0, 0],
      [0.457, 0.93, 0.232, 0.133],
      [0.657, 0.969, 0.23, 0.109],
      [0.813, 0.93, 0.095, 0.044],
      [0.853, 0.898, 0, 0],
    ]);
    shell(frame, visor, [
      [0.349, 1.25, 0, 0],
      [0.393, 1.213, 0.147, 0.02],
      [0.552, 1.148, 0.18, 0.054],
      [0.705, 1.026, 0.163, 0.051],
      [0.796, 0.979, 0, 0],
    ]);
  } else {
    rod(frame, carbon, [0, 1, 0.542], [0, 1, 0.69], 0.241);
    rod(frame, head, [0, 1, 0.69], [0, 1, 0.7], 0.202);
  }
  ball(frame, carbon, 0, 0.707, -L, 0.29, 0.067, 0.41);
  ball(frame, paint, 0, 0.69, L, 0.19, 0.091, 0.491);
  if (p.gear === 1) mesh(frame, box, carbon, 0, 1, -0.85, 0.83, 0.035, 0.18);
  batch(frame);
  batch(rear.hub);
  batch(front.hub);
  let gun = mesh(body, box, alloy, 0.37, 1, 0.64, 0.079, 0.083, 0.66),
    sword = mesh(rider, box, head, 0.39, 1.39, 0.411, 0.043, 0.89, 0.02);
  let shield = ball(
    root,
    new T.MeshBasicMaterial({
      color: 0x5ddfff,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    }),
    0,
    0.87,
    0,
    2.24,
    2.34,
    2.84,
  );
  let turn = 0,
    clock = 0,
    lastKick = 0,
    side = 0,
    wasDead = false;
  return {
    root,
    body,
    ready,
    rider,
    dispose() {
      disposed = true;
      bike?.dispose();
      person?.dispose();
      trails.forEach((t) => t.dispose());
      root.removeFromParent();
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && ![box, sphere, cyl, ring].includes(o.geometry))
          o.geometry.dispose();
      });
      contact.material.dispose();
      paint.dispose();
      shield.material.dispose();
    },
    update(q, dt, cam) {
      let speed = clamp(Math.abs(q.v) / 20, 0, 1),
        dest = V(-q.x, q.y, q.z);
      if (wasDead || dest.distanceTo(root.position) > 10) {
        root.position.copy(dest);
        root.rotation.y = -q.a;
        turn = 0;
      }
      root.position.lerp(dest, 1 - Math.exp(-21 * dt));
      let diff = -q.a - root.rotation.y;
      root.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-20 * dt));
      contact.visible = !q.air && !q.recovery;
      contact.rotation.x = -Math.PI / 2 + (q.pitch || 0);
      root.visible = !q.dead;
      wasDead = !!(q.dead || q.recovery);
      turn += (q.turn - turn) * (1 - Math.exp(-12 * dt));
      if (q.leg && !lastKick) {
        clock = 0.001;
        side = q.leg;
      }
      lastKick = q.leg;
      if (clock > 0) clock = clock + dt > 0.79 ? 0 : clock + dt;
      let phase = clock / 0.79,
        roll =
          turn *
          (0.106 + 0.527 * Math.sqrt(speed)) *
          (1 - 0.74 * Math.sin(phase * PI));
      body.rotation.z = roll + q.hit * 0.42 * Math.sin(performance.now() / 32);
      body.position.y =
        0.32 * (1 - Math.cos(roll)) +
        Math.abs(q.lift || 0) * 0.66 -
        Math.min(0.055, Math.abs(q.load || 0));
      body.rotation.y = -(q.slip || 0) * 0.33;
      body.rotation.x +=
        ((q.air
          ? clamp(-q.vy * 0.024, -0.35, 0.35)
          : clamp(q.pitch || 0, -0.32, 0.32) +
            (q.lift || 0) +
            clamp(q.load || 0, -0.07, 0.07)) -
          body.rotation.x) *
        (1 - Math.exp(-15 * dt));
      bike?.step(q.v, turn, dt);
      front.pivot.rotation.y = -turn * (0.31 - speed * 0.244);
      front.hub.rotation.x += (q.v * dt) / 0.334;
      rear.hub.rotation.x += (q.v * dt) / 0.334;
      let swing = Math.sin(q.slash * 7.85);
      pose(turn, speed, phase, side, swing);
      shield.visible = !!(q.guard || q.ice || q.reflect || q.ghost);
      gun.visible = q.item === 4;
      sword.visible = q.item === 5 || !!q.slash;
      sword.rotation.z = -0.32 - swing * 1.54;
      sword.position.x = 0.51 + 0.55 * swing;
      trails.forEach((t, i) =>
        t.step(
          nozzles[i].getWorldPosition(V()),
          cam,
          dt,
          q.dead || (q.bike === 0 && q.special) ? 0 : q.v,
          q.boost,
        ),
      );
    },
  };
}
