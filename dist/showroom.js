import { lens } from "./cinema.js";
import * as T from "./three.js";
import { asset, motor, pilot } from "./assets.js";
import { studio } from "./terrain.js";

export function showroom(el, opts) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  const film = lens(renderer, true);
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  el.append(renderer.domElement);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 1, 0.05, 55);
  scene.background = new T.Color(0x090d15);
  scene.fog = new T.FogExp2(0x101321, 0.125);
  studio(scene);
  scene.environmentIntensity = 0.43;
  const paint = (color, metalness = 0.26, roughness = 0.55) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const plain = (color) => new T.MeshBasicMaterial({ color });
  const cube = new T.BoxGeometry();
  function part(m, x, y, z, w, h, d, g = cube) {
    let o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    scene.add(o);
    o.receiveShadow = true;
    return o;
  }
  const concrete = paint(0x242735),
    dark = paint(0x111625),
    rim = paint(0x545765, 0.86, 0.24),
    cyan = plain(0x86eeff),
    amber = plain(0xff8147);
  let grain = document.createElement("canvas");
  grain.width = grain.height = 512;
  let c = grain.getContext("2d");
  for (let i = 0; i < 66000; i++) {
    c.fillStyle = Math.random() > 0.5 ? "#bfc9db" : "#4f5059";
    c.fillRect(Math.random() * 512, Math.random() * 512, 4, 1);
  }
  let tex = new T.CanvasTexture(grain);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 8);
  let floor = paint(0x303440, 0.48, 0.38);
  floor.bumpMap = tex;
  floor.bumpScale = 0.013;
  floor.roughnessMap = tex;
  part(floor, 0, -0.13, 0, 20, 0.1, 20);
  let plinth = part(
    floor,
    0,
    -0.047,
    0,
    1,
    0.09,
    1,
    new T.CylinderGeometry(1.76, 1.83, 1, 128),
  );
  let ring = part(
    cyan,
    0,
    -0.007,
    0,
    1,
    1,
    1,
    new T.TorusGeometry(1.768, 0.009, 8, 160),
  );
  ring.rotation.x = Math.PI / 2;
  for (let j = 0; j < 2; j++) {
    let wall = new T.Group();
    scene.add(wall);
    wall.rotation.y = (j * Math.PI) / 2;
    for (let i = -6; i < 7; i++) {
      let p = part(i % 2 ? concrete : dark, -4.6, 2, i * 1.5, 0.25, 4.3, 1.49);
      wall.add(p);
      for (let y of [0.16, 0.26, 3.8]) {
        p = part(y === 0.16 ? cyan : rim, -4.45, y, i * 1.5, 0.04, 0.024, 1.48);
        wall.add(p);
      }
      p = part(rim, -4.4, 2, i * 1.5 + 0.7, 0.2, 4.4, 0.045);
      wall.add(p);
      if (i % 2 === 0) {
        p = part(
          j ? cyan : amber,
          -4.26,
          2,
          i * 1.5 + 0.72,
          0.015,
          2.83,
          0.062,
        );
        wall.add(p);
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    part(dark, i, 0, -4, 0.9, 7, 0.31);
    part(i < 1 ? amber : cyan, i, 1.9, -3.8, 0.043, 3.4, 0.033).rotation.z =
      -0.34;
    part(dark, i, 3.9, 0, 0.19, 0.14, 10);
    part(plain(0xc2ecff), i, 3.81, 0, 0.074, 0.035, 9);
  }
  function lamp(color, power, x, y, z) {
    let l = new T.PointLight(color, power, 10);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  lamp(0x9abfff, 10, -1, 1.8, 1.7);
  lamp(0xffa75b, 14, -1.3, 1.4, -1.55);
  lamp(0x15b8ff, 1.2, 0.5, 0.48, 0.24);
  lamp(0xff6221, 3, 0, 0.42, -1.54);
  let key = new T.DirectionalLight(0xfff8ef, 1.78);
  key.position.set(3.5, 5.3, 1.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -2,
    right: 2,
    top: 2,
    bottom: -2,
    near: 0.2,
    far: 11,
  });
  key.shadow.bias = -0.00017;
  key.shadow.normalBias = 0.006;
  scene.add(key, new T.HemisphereLight(0xc8dcff, 0x504051, 1.15));
  let sprite = document.createElement("canvas");
  sprite.width = sprite.height = 128;
  let ctx = sprite.getContext("2d");
  for (let i = 0; i < 55; i++) {
    let x = 40 + Math.random() * 48,
      y = 42 + Math.random() * 44,
      r = 9 + Math.random() * 28;
    let gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "#e6eaff22");
    gradient.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  let texture = new T.CanvasTexture(sprite);
  let shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  let brush = shade.getContext("2d"),
    fade = brush.createRadialGradient(64, 64, 1, 64, 64, 64);
  fade.addColorStop(0, "#000000f8");
  fade.addColorStop(0.42, "#000000ac");
  fade.addColorStop(1, "#00000000");
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 128, 128);
  let ao = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shade),
    transparent: true,
    depthWrite: false,
  });
  for (let z of [-0.72, 0, 0.72]) {
    let shadow = part(
      ao,
      0,
      0.004,
      z,
      z ? 0.65 : 1.2,
      z ? 0.78 : 2.74,
      1,
      new T.PlaneGeometry(),
    );
    shadow.rotation.x = -Math.PI / 2;
  }

  let smoke = Array.from({ length: 38 }, (_, i) => {
    let p = new T.Sprite(
      new T.SpriteMaterial({
        map: texture,
        color: i % 2 ? 0x99d8ff : 0xe7cccf,
        depthWrite: false,
        transparent: true,
      }),
    );
    scene.add(p);
    return p;
  });
  let last = "",
    bike,
    rider,
    spin = 0,
    drag = null,
    time = 0;
  el.onpointerdown = (e) => {
    drag = e.clientX;
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (drag !== null) {
      spin -= (e.clientX - drag) * 0.009;
      drag = e.clientX;
    }
  };
  el.onlostpointercapture = () => (drag = null);
  async function change(id) {
    let [src, human] = await Promise.all([asset(opts.bike), asset(10)]);
    if (id !== last) return;
    bike?.dispose();
    bike = motor(src, opts.bike, opts.color);
    scene.add(bike.mesh);
    bike.mesh.rotation.z = 0.057;

    rider?.dispose();
    rider = pilot(human, bike, opts.bike, opts.color);
    rider.mesh.position.set(-0.53, 0.933, -0.51);
    rider.mesh.rotation.y = 1.08;
    rider.mesh.scale.setScalar(0.98);
    scene.add(rider.mesh);
    el.classList.add("ready");
  }
  function render(t) {
    requestAnimationFrame(render);
    if (el.parentElement.hidden || document.hidden || t - time < 30) return;
    time = t;
    let id = opts.bike + opts.color;
    if (last !== id) {
      last = id;
      change(id).catch((e) => {
        console.error(e);
        el.dataset.error = "Unable to load the garage. Reload to retry.";
      });
    }
    let w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    if (
      renderer.domElement.clientWidth !== w ||
      renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
      cam.aspect !== w / h
    )
      renderer.setSize(w, h, false);
    let phone = matchMedia("(max-aspect-ratio:4/5)").matches;
    let angle = 1.01 + Math.sin(t * 0.00031) * 0.104 + spin;
    let radius = phone
      ? Math.max(3.75, (4.04 * h) / w)
      : Math.max(3.64, (6.1 * h) / w);
    radius += 0.12 * Math.sin(t * 0.00042);
    cam.position.set(
      Math.sin(angle) * radius,
      1.015 + Math.sin(t * 0.00049) * 0.104,
      Math.cos(angle) * radius,
    );
    cam.lookAt(0, 0.85, 0);
    cam.setViewOffset(w, h, phone ? 0 : -0.165 * w, 0, w, h);
    cam.updateProjectionMatrix();
    smoke.forEach((p, i) => {
      let u = (t * 0.00036 + i * 0.618) % 1;
      p.position.set(
        0.166 + 0.26 * u * Math.sin(5 * u + i),
        0.44 + u * (0.32 + (i % 5) * 0.21),
        -0.79 - u * 1.22,
      );
      p.scale.setScalar(0.17 + u * 1.61);
      p.material.opacity = Math.sin(Math.PI * u) * 0.35;
      p.material.rotation = i + t * 0.00043;
    });
    rider?.stand(t / 1000);
    film(scene, cam, radius, true);
  }
  requestAnimationFrame(render);
}
