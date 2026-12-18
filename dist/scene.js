import { ride } from "./riding.js";
import { district } from "./district.js";
import { atmosphere } from "./atmosphere.js";
import { lens } from "./cinema.js";
import { effects } from "./effects.js";
import * as T from "./three.js";
import { layout, colors, clamp } from "./world.js";
import { elevation } from "./routes.js";
import { model } from "./moto.js";
import { landscape, studio } from "./terrain.js";
const PI = Math.PI,
  black = 0x181729,
  metal = 0x989bbb,
  gold = 0xffba21;
const group = (parent) => {
  let g = new T.Group();
  parent.add(g);
  return g;
};
const geo = {
  box: new T.BoxGeometry(),
  ball: new T.SphereGeometry(0.5, 16, 12),
  wheel: new T.CylinderGeometry(0.5, 0.5, 1, 24),
  hill: new T.ConeGeometry(0.5, 1, 8),
  ring: new T.TorusGeometry(0.415, 0.085, 8, 32),
};
const mats = new Map();
function part(
  parent,
  c,
  x,
  y,
  z,
  w,
  h,
  d,
  shape = "box",
  rx = 0,
  ry = 0,
  rz = 0,
) {
  if (typeof c !== "object" && !mats.has(c))
    mats.set(
      c,
      typeof c === "object"
        ? c
        : new T.MeshStandardMaterial({ color: c, roughness: 0.55 }),
    );
  let m = new T.Mesh(geo[shape], typeof c === "object" ? c : mats.get(c));
  m.castShadow = true;
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
const light = (c) => new T.MeshBasicMaterial({ color: c });
const shieldMat = new T.MeshBasicMaterial({
  color: 0x70efff,
  transparent: true,
  opacity: 0.21,
  depthWrite: false,
});
const red = light(0xff174b),
  white = light(0xffffea),
  blue = light(0x66ffff);
let renderer;
function setup(el) {
  renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  el.append(renderer.domElement);
  let s = new T.Scene(),
    cam = new T.PerspectiveCamera(62, 1, 0.05, 420);
  studio(s, el.id === "view");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  let sun = new T.DirectionalLight(0xffefd9, 2.45);
  sun.position.set(-42, 55, -30);
  sun.castShadow = el.id === "view";
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -33,
    right: 33,
    top: 33,
    bottom: -33,
    near: 0.1,
    far: 170,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00024;
  s.add(sun.target);
  s.add(sun, new T.HemisphereLight(0xfffaff, 0x918b84, 0.74));
  function size() {
    let w = el.clientWidth,
      h = el.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  size();
  return { s, cam, size, sun };
}
let currentPreview;
export async function preview(el, p) {
  currentPreview?.dispose();
  let { s, cam } = setup(el),
    m = (currentPreview = model(s, { ...p }, true));
  await m.ready;
  if (
    m !== currentPreview ||
    !el.isConnected ||
    renderer.domElement.parentNode !== el
  )
    return;
  cam.position.set(2.54, 1.29, 1.27);
  cam.fov = 44;
  cam.updateProjectionMatrix();
  cam.lookAt(0, 0.94, 0);
  m.update(
    { x: 0, z: 0, y: 0, v: 0, a: 0, hit: 0, turn: 0, slash: 0, item: -1 },
    0,
    cam,
  );
  let angle = Math.atan2(2.54, 1.27),
    start = null;
  el.style.touchAction = "none";
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    start = e.clientX;
  };
  el.onpointermove = (e) => {
    if (start !== null) {
      angle -= (e.clientX - start) * 0.016;
      start = e.clientX;
    }
  };
  el.onlostpointercapture = () => (start = null);
  function inspect() {
    if (
      m !== currentPreview ||
      !el.isConnected ||
      !el.closest("dialog")?.open ||
      renderer.domElement.parentNode !== el
    )
      return;
    if (start === null) angle += 0.002;
    cam.position.set(2.88 * Math.sin(angle), 1.29, 2.88 * Math.cos(angle));
    cam.lookAt(0, 0.94, 0);
    renderer.render(s, cam);
    requestAnimationFrame(inspect);
  }
  inspect();
}
function arena(s, map) {
  let { roads, ramps, boxes } = layout(map);
  let teardown = landscape(s, map);
  s.userData.stop = teardown;
  for (let r of ramps) {
    let g = group(s);
    let base = elevation(r.x, r.z, map);
    g.position.set(-r.x, 1.35 + base, r.z);
    g.rotation.x = -r.dir * Math.atan(0.3);
    for (let i of [-1, 1]) {
      part(g, 0xf6ac17, i * 2.89, 0.161, 0, 0.17, 0.031, 10.45);
      for (let k of [-3, 0, 3])
        part(
          s,
          0x37383b,
          -r.x + i * 2.74,
          base + (1.42 + k * 0.29) / 2,
          r.z + k * r.dir,
          0.16,
          1.42 + k * 0.29,
          0.23,
        );
    }
    part(g, 0x37393d, 0, 0, 0, 6, 0.3, 10.45);
    for (let z of [-3, 0, 3])
      for (let i of [-1, 1])
        part(
          g,
          0xf7b942,
          i,
          0.16,
          z,
          2.6,
          0.03,
          0.28,
          "box",
          0,
          i * r.dir * 0.55,
        );
  }
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  let ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5c564";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#202937";
  ctx.fillRect(6, 6, 116, 116);
  ctx.fillStyle = "white";
  ctx.font = "bold 110px Arial";
  ctx.fillText("?", 30, 105);
  let tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  let mat = new T.MeshBasicMaterial({ map: tex });
  return boxes.map((b) =>
    part(s, mat, -b.x, 1.35, b.z, 1.18, 1.18, 1.18, "box", 0.12),
  );
}
export function scene(el, map, options = {}) {
  let { s, cam, size, sun } = setup(el),
    boxes = arena(s, map),
    scenery = district(s, map),
    models = new Map(),
    clones = new Map(),
    shots = [],
    fx = effects(s);
  for (let c of [black, metal])
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.55,
          roughness: 0.35,
        }),
      );
  const preset = Math.max(
    0,
    ["Low", "Medium", "High", "Ultra"].indexOf(options.quality || "High"),
  );
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, [1, 1.25, 1.6, 2][preset]) *
      (options.resolution || 1),
  );
  renderer.shadowMap.enabled = preset > 0;
  sun.shadow.mapSize.setScalar([512, 1024, 2048, 4096][preset]);
  size();
  const film = lens(renderer, false, map % 2),
    climate = atmosphere(s, sun, map);
  let cine = 0,
    target = new T.Vector3(),
    yaw,
    bank = 0;
  if (map % 2 && map !== 5) {
    sun.color.set(0xffbd79);
    sun.intensity = 3.25;
    sun.position.set(-53, 23, -34);
  }
  let offset = sun.position.clone(),
    { props } = layout(map);
  function draw(state, me, mode, dt, tags, keys) {
    if (
      cam.aspect !== el.clientWidth / el.clientHeight ||
      renderer.domElement.width !==
        Math.floor(el.clientWidth * renderer.getPixelRatio())
    )
      size();
    s.userData.time.value += dt;
    boxes.forEach((m, i) => {
      m.visible = !state.boxes[i].t;
      m.rotation.y += dt * 2;
      m.position.y =
        (state.boxes[i].y || 0) +
        1.04 +
        0.12 * Math.sin(performance.now() / 300 + i);
    });
    for (let [id, m] of models)
      if (!state.players.some((q) => q.id === id)) {
        m.dispose();
        models.delete(id);
      }
    for (let p of state.players) {
      if (!models.has(p.id)) {
        let m = model(s, p);
        models.set(p.id, m);
        m.root.position.set(-p.x, p.y, p.z);
        m.root.rotation.y = -p.a;
      }
      let m = models.get(p.id);
      // Predict only the visual pose until the next authoritative snapshot.
      const age = Math.min(
        0.065,
        Math.max(0, (performance.now() - state.received) / 1000),
      );
      if (p === me && !p.dead && !p.recovery && !p.bot && age > 0.001) {
        const next = { ...p };
        next.turn +=
          (Number(!!(keys & 8)) - Number(!!(keys & 4)) - next.turn) *
          (1 - Math.exp(-11 * age));
        ride(next, keys, age, map, state.weather.rain, 17);
        m.update(next, dt, cam);
      } else m.update(p, dt, cam);
      if (p !== me && p.special && p.bike === 0) m.root.visible = false;
      m.rider.visible = m.body.visible = true;
      if (p === me && mode === 1) m.rider.visible = false;
    }
    const doubles = (state.fields || []).filter((f) => f.t === 23);
    for (const [id, m] of clones)
      if (!doubles.some((f) => f.id === id)) {
        m.dispose();
        clones.delete(id);
      }
    for (const f of doubles) {
      const p = state.players.find((q) => q.id === f.id);
      if (!p) continue;
      if (!clones.has(f.id)) clones.set(f.id, model(s, p));
      clones.get(f.id).update(
        {
          ...p,
          ...f,
          y: elevation(f.x, f.z, map),
          v: 12,
          dead: 0,
          special: 0,
          guard: 0.5,
        },
        dt,
        cam,
      );
    }
    let own = models.get(me.id).root,
      aim = own.rotation.y;
    sun.target.position.copy(own.position);
    sun.position.copy(own.position).add(offset);
    yaw ??= aim;
    yaw +=
      Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw)) *
      (1 - Math.exp(-10 * dt));
    bank += (me.turn - bank) * (1 - Math.exp(-6 * dt));
    cine += ((mode === 3 ? 1 : 0) - cine) * (1 - Math.exp(-dt * 4.6));
    if (mode === 1) cine = 0;
    let track =
      yaw + cine * (0.55 * Math.sin(s.userData.time.value * 0.32) + bank * 0.4);
    let dir = new T.Vector3(
      Math.sin(mode === 1 ? aim : track),
      0,
      Math.cos(mode === 1 ? aim : track),
    );
    cam.fov = mode === 2 ? 95 : mode === 1 ? 81 : 79 + Math.abs(me.v) * 0.19;
    cam.fov += (47 + Math.abs(me.v) * 0.26 - cam.fov) * cine;
    cam.updateProjectionMatrix();
    cam.position
      .copy(own.position)
      .addScaledVector(dir, mode === 1 ? 0.23 : mode === 2 ? -8.6 : -7.05);
    cam.position.y += mode === 1 ? 1.83 : mode === 2 ? 4.55 : 3.43;
    cam.position.y -= cine * 2.18;
    target.copy(own.position).addScaledVector(dir, 6 - 5.33 * cine);
    target.y += 0.48 * cine;
    target.y += mode === 1 ? 0.61 : mode === 2 ? 0.38 : 0.37;
    if (!me.air) target.y -= Math.max(-0.27, Math.min(0.27, me.pitch || 0)) * 4;
    if (mode !== 1) {
      let maxDistance = mode === 2 ? 8.6 : 7.05 - cine * 2.91;
      for (let o of props) {
        let rx = -o.x - own.position.x,
          rz = o.z - own.position.z;
        let along = -(rx * dir.x + rz * dir.z);
        if (along <= 0 || along > maxDistance + o.radius + 1) continue;
        let across = Math.abs(rx * dir.z - rz * dir.x);
        if (across < o.radius + 1)
          maxDistance = Math.max(
            1.65,
            Math.min(
              maxDistance,
              along - Math.sqrt((o.radius + 1) ** 2 - across ** 2),
            ),
          );
      }
      cam.position.x = own.position.x - dir.x * maxDistance;
      cam.position.z = own.position.z - dir.z * maxDistance;
      if (maxDistance < 3.4) {
        cam.position.y = own.position.y + 2.62;
        target.lerp(own.position, 1 - maxDistance / 3.4);
      }
    }
    if (me.recovery) {
      cam.position.y = me.waterY + 3.45;
      target.copy(own.position);
      target.y = me.waterY;
    }
    if (options.shake !== "Off")
      cam.position.y += me.hit * 0.45 * Math.sin(performance.now() * 0.11);
    cam.lookAt(target);
    cam.rotateZ(-bank * (mode === 1 ? 0.16 : 0.042));
    cam.updateMatrixWorld();
    for (let [i, p] of state.players.entries()) {
      let tag = tags.children[i],
        v = models.get(p.id).root.position.clone();
      if (p !== me && p.bike === 0 && p.special) {
        tag.hidden = true;
        continue;
      }
      v.y += 2.21;
      let range = Math.hypot(me.x - p.x, me.z - p.z);
      if (p !== me && !p.dead && !p.recovery) {
        tag.className =
          state.rule === "Teams" && p.team === me.team ? "ally" : "enemy";
        tag.dataset.range = Math.round(range) + " m";
      }
      v.project(cam);
      tag.hidden =
        !!p.recovery ||
        !!p.dead ||
        (p === me && cine > 0.38) ||
        v.z > 1 ||
        v.z < 0 ||
        (p === me && mode === 1);
      if (
        p !== me &&
        !p.dead &&
        !p.recovery &&
        range < 40 &&
        (tag.hidden || Math.abs(v.x) > 0.94)
      ) {
        tag.hidden = false;
        v.x =
          (p.x - me.x) * Math.cos(me.a) - (p.z - me.z) * Math.sin(me.a) > 0
            ? 0.85
            : -0.85;
        v.y = -0.13 - 0.11 * (i % 3);
        tag.className = "enemy edge";
        tag.dataset.range = (v.x < 0 ? "◀ " : "▶ ") + Math.round(range) + " m";
      }
      tag.style.left = (v.x + 1) * 50 + "%";
      tag.style.top = (1 - v.y) * 50 + "%";
    }
    for (let m of shots) m.visible = false;
    state.shots.forEach((b, i) => {
      let m = (shots[i] ??= part(s, white, 0, 0, 0, 1, 1, 1, "ball"));
      m.visible = true;
      m.position.set(-b.x, b.y, b.z);
      m.material =
        b.t === 0 ? blue : b.t === 2 ? red : b.t === 4 ? white : fire;

      m.rotation.y = -b.a;
      if (b.t === 2) {
        m.geometry = geo.wheel;
        m.scale.set(0.9, 0.18, 0.9);
        m.position.y -= 0.65;
        m.material = mats.get(black) ?? red;
      } else {
        m.geometry = geo.ball;
        if (b.t === 0) m.scale.set(0.32, 0.32, 1.15);
        else if (b.t === 3) {
          m.scale.set(0.24, 0.24, 1.12);
          m.material = mats.get(metal) ?? white;
        } else if (b.t === 4) m.scale.set(0.058, 0.058, 0.66);
        else {
          m.scale.setScalar(b.t === 1 ? 0.36 : 0.21);
          m.material = b.t === 10 ? violet : white;
        }
      }
    });
    state.markers = state.flags.map((f) => ({
      ...playersPosition(f),
      r: 4,
      kind: f.team ? "EMP" : "Blue",
    }));
    function playersPosition(f) {
      return state.players.find((p) => p.id === f.carrier) || f;
    }
    if (state.rule === "Race")
      state.markers.push({
        ...state.boxes[[0, 4, 27, 22, 12][me.gates % 5]],
        r: 5,
        kind: "Control",
      });
    if (state.ring)
      state.markers.push({ x: 0, z: 0, y: 1, r: state.ring, kind: "EMP" });
    scenery(state);
    climate(state, cam, own, dt);
    fx(
      state,
      dt,
      renderer.domElement.height * cam.projectionMatrix.elements[5] * 0.5,
    );
    if (options.post === "Off") renderer.render(s, cam);
    else film(s, cam, cam.position.distanceTo(own.position), cine);
  }
  draw.dispose = () => {
    film.dispose();
    clones.forEach((m) => m.dispose());
    models.forEach((m) => m.dispose());
    s.userData.stop();
    sun.shadow.dispose();
    s.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.userData.cached) return;
      if (o.material?.map) {
        o.material.map.dispose();
        o.material.bumpMap?.dispose();
      }
      o.geometry?.dispose();
      if (!mats.has(o.material)) o.material?.dispose();
    });
  };
  return draw;
}
const violet = light(0xad55ff);
const fire = light(0xff9100);
