import test from "node:test";
import assert from "node:assert/strict";
import { room } from "./dist/world.js";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
test("3 second pickup, new item, score reset and timer", () => {
  let g = room("123456", { time: 3 }),
    p = g.add({}),
    b = g.state().boxes[0];
  p.x = b.x;
  p.z = b.z;
  g.tick(0.01);
  let item = p.item;
  assert.ok(item >= 0);
  p.item = -1;
  for (let i = 0; i < 179; i++) g.tick(1 / 60);
  assert.equal(p.item, -1);
  g.tick(0.02);
  assert.ok(p.item >= 0 && p.item !== item);
  p.score = 4;
  let fresh = room("111111", { time: 15 });
  assert.equal(fresh.add({}).score, 0);
  assert.equal(fresh.state().remaining, 900);
  for (let i = 0; i < 10800; i++) g.tick(1 / 60);
  assert.equal(g.state().remaining, 0);
});
test("sword hit, side kick, cooldown and respawn", () => {
  let g = room("123456", {}),
    p = g.add({}),
    q = g.add({});
  Object.assign(p, { x: 10, z: 10, y: 0, a: 0, item: 5, ammo: 5, keys: 16 });
  Object.assign(q, { x: 12, z: 10, y: 0, guard: 0 });
  g.tick(0.01);
  assert.equal(q.hp, 40);
  p.keys = 64;
  g.tick(0.01);
  assert.equal(q.hp, 40);
  assert.equal(p.kick, 30);
  for (let j = 0; j < 20; j++) g.tick(1 / 60);
  assert.equal(q.hp, 0);
  assert.equal(p.score, 1);
  assert.ok(p.kick < 30);
  p.keys = 0;
  for (let i = 0; i < 175; i++) g.tick(1 / 60);
  assert.ok(q.dead > 0);
  for (let i = 0; i < 8; i++) g.tick(1 / 60);
  assert.equal(q.hp, 100);
  assert.ok(p.kick > 26.4);
});
test("all abilities activate", () => {
  for (let i = 0; i < 24; i++) {
    let g = room("123456", {}),
      p = g.add({});
    Object.assign(p, { keys: 16, item: i, ammo: 1 });
    g.tick(0.01);
    assert.equal(g.state().events[0].type, i);
    assert.equal(p.item, -1);
  }
});
test(
  "two WebSocket clients share rooms, movement and matchmaking",
  { timeout: 12000 },
  async (t) => {
    let child = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0" },
    });
    t.after(() => child.kill());
    let url = String((await once(child.stdout, "data"))[0])
      .trim()
      .replace("http://localhost", "ws://127.0.0.1");
    async function client(mode, name, code, lobby) {
      let c = new WebSocket(url);
      t.after(() => c.terminate());
      await once(c, "open");
      c.send(JSON.stringify({ mode, name, code, time: 3, map: 1, lobby }));
      let id = JSON.parse((await once(c, "message"))[0]).id;
      async function next() {
        return JSON.parse((await once(c, "message"))[0]);
      }
      return { c, id, next, state: await next() };
    }
    let a = await client("create", "Alpha");
    assert.match(a.state.code, /^\d{6}$/);
    let b = await client("join", "Beta", a.state.code);
    assert.equal(b.state.map, 1);
    assert.equal(b.state.players[0].name, "Alpha");
    b.c.send("1");
    let frame;
    for (let i = 0; i < 4; i++) frame = await a.next();
    assert.ok(frame.players.find((p) => p.id === b.id).v > 0);
    let c = await client("online", "C"),
      d = await client("online", "D");
    assert.equal(c.state.code, d.state.code);
    assert.notEqual(a.state.code, c.state.code);
    const host = await client("create", "Host", undefined, "Vote");
    const guest = await client("join", "Guest", host.state.code);
    assert.equal(guest.state.lobby, true);
    for (const r of [host, guest]) r.c.send(String(2048 + (5 << 12)));
    for (let i = 0; i < 3; i++) frame = await host.next();
    assert.equal(frame.remaining, 180);
    assert.equal(frame.players.find((p) => p.id === guest.id).vote, 5);
    for (const r of [host, guest]) r.c.send("1024");
    for (const r of [host, guest]) {
      for (let i = 0; i < 3; i++) frame = await r.next();
      assert.equal(frame.map, 5);
      assert.equal(frame.lobby, false);
    }
  },
);

test("steering builds progressively and releases without snapping", () => {
  const g = room("123456", {}),
    p = g.add({});
  p.keys = 8;
  g.tick(1 / 60);
  assert.ok(p.turn > 0 && p.turn < 0.25);
  for (let i = 0; i < 25; i++) g.tick(1 / 60);
  assert.ok(p.turn > 0.97);
  p.keys = 0;
  g.tick(1 / 60);
  assert.ok(p.turn > 0.5 && p.turn < 0.9);
});
test("all bikes produce finite poses, curved trails and clean teardown", async () => {
  const T = await import("./dist/three.js"),
    { model } = await import("./dist/moto.js");
  let s = new T.Scene(),
    cam = new T.Camera();
  cam.position.set(0, 2, -5);
  for (let bike = 0; bike < 10; bike++) {
    let m = model(s, { bike, gear: bike % 4, color: "#00eaff" });
    for (let i = 0; i < 60; i++) {
      let a = i / 50;
      m.update(
        {
          x: 12 * (1 - Math.cos(a)),
          z: 12 * Math.sin(a),
          y: 0,
          v: 16,
          turn: 1,
          a,
          leg: bike % 2 ? 1 : -1,
          slash: 0,
          hit: 0,
        },
        1 / 60,
        cam,
      );
      if (i % 20 === 0) {
        s.updateMatrixWorld();
        s.traverse((o) =>
          assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
        );
      }
    }
    let trails = s.children.filter((o) => o.material?.isShaderMaterial);
    assert.equal(trails.length, 2);
    for (let t of trails) {
      let pos = t.geometry.attributes.position;
      assert.ok(t.geometry.drawRange.count > 200);
      assert.ok(Math.abs(pos.getX(0) - pos.getX(108)) > 3);
    }
    m.dispose();
    assert.equal(s.children.length, 0);
  }
});
test("eight riders spawn separately and contact preserves clearance", () => {
  let g = room("123456", {}),
    riders = Array.from({ length: 8 }, () => g.add({}));
  assert.equal(new Set(riders.map((p) => p.x + "," + p.z)).size, 8);
  let [a, b] = riders;
  b.x = a.x;
  b.z = a.z;
  b.y = a.y; // Random spawn points can be on different road levels.
  g.tick(1 / 60);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.25);
});

test("the two flyover routes support a continuous climb, descent and ground-level underpass", async () => {
  const { deck, elevation, horizontal, floorAt } =
    await import("./dist/routes.js");
  for (let map of [0, 1]) {
    let g = room("123456", { map }),
      p = g.add({});
    p.x = -55;
    p.z = horizontal(p.x, 0, map);
    p.y = elevation(p.x, p.z, map);
    p.v = 20;
    p.keys = 1;
    let peak = 0;
    for (let i = 0; i < 450 && p.x < 54; i++) {
      p.a = Math.atan2(1, horizontal(p.x + 1, 0, map) - p.z);
      g.tick(1 / 60);
      peak = Math.max(peak, p.y);
      assert.ok(Math.abs(p.y - elevation(p.x, p.z, map) - deck(p.x)) < 0.2);
    }
    assert.ok(peak > 6 && p.x > 53);
    assert.equal(floorAt(0, 0, map, 0), 0);
  }
});
test("normal speed peaks at 72 km/h and boost stays below 100", () => {
  let g = room("123456", {}),
    p = g.add({});
  p.keys = 1;
  p.v = 20;
  g.tick(0.01);
  assert.equal(p.v, 20);
  p.boost = 1;
  g.tick(0.01);
  assert.equal(p.v, 27);
});
test("all 22 GLB meshes have valid indexed geometry, every imported bike fits the animated rider", async () => {
  const { readFile } = await import("node:fs/promises"),
    T = await import("./dist/three.js"),
    { motor, pilot } = await import("./dist/assets.js");
  const models = [];
  for (let i = 0; i < 22; i++) {
    let file = await readFile("dist/model" + i + ".glb");
    assert.equal(file.readUInt32LE(8), file.length);
    let n = file.readUInt32LE(12),
      j = JSON.parse(file.subarray(20, 20 + n));
    let view = (id, type) => {
      let v = j.bufferViews[j.accessors[id].bufferView];
      return new type(
        file.buffer,
        file.byteOffset + n + 28 + v.byteOffset,
        v.byteLength / 4,
      );
    };
    let vertices = view(0, Float32Array),
      indices = view(3, Uint32Array);
    assert.ok(indices.every((x) => x < vertices.length / 3));
    let geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(vertices, 3));
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    geometry.computeBoundingBox();
    if (i !== 10) geometry.translate(0, -geometry.boundingBox.min.y, 0);
    models.push(new T.Mesh(geometry, new T.MeshStandardMaterial()));
  }
  for (let i = 0; i < 10; i++) {
    let b = motor(models[i], i, "#00eaff"),
      r = pilot(models[10], b, i, "#00eaff");
    b.step(13, 0.56, 0.02);
    assert.ok(b.mesh.geometry.index.count < models[i].geometry.index.count);
    assert.ok(b.mesh.geometry.index.count > 300);
    for (let f of [0, 0.25, 0.5, 0.8]) {
      r.pose(1, 0.8, f, 1, 0);
      r.mesh.updateMatrixWorld();
      r.mesh.skeleton.update();
      assert.ok(r.mesh.skeleton.boneMatrices.every(Number.isFinite));
      assert.ok(r.bones[1].position.y > b.seat + 0.32);
    }
    r.dispose();
    b.dispose();
  }
});

import { drive } from "./dist/engine.js";
import { vertical, river, elevation, route, submerged } from "./dist/routes.js";
test("engine loads up, drops RPM on shifts and eases off in corners", () => {
  for (let bike = 0; bike < 10; bike++) {
    const p = { bike, v: 7.1, keys: 1, turn: 0 };
    let before = drive(p);
    let after = drive({ ...p, v: 7.3 });
    assert.equal(after.gear, 1);
    assert.ok(before.rpm > after.rpm);
    assert.ok(before.volume > drive({ ...p, keys: 0 }).volume);
    assert.ok(before.volume > drive({ ...p, turn: 1 }).volume);
    assert.ok(before.rpm > drive({ ...p, turn: 1 }).rpm);
    assert.equal(drive({ ...p, v: 5 }, 1).gear, 0);
  }
});
for (let map of [0, 1])
  test("river recovery and safe bridge crossings on map " + map, () => {
    const g = room("123456", { map }),
      p = g.add({});
    let x = 25,
      z = river(x, map) - 5;
    Object.assign(p, {
      x,
      z,
      y: elevation(x, z, map),
      score: 3,
      hp: 75,
      item: 4,
      ammo: 3,
    });
    g.tick(1 / 60);
    assert.equal(g.state().events[0].splash, p.id);
    p.keys = 17;
    for (let i = 0; i < 119; i++) g.tick(1 / 60);
    assert.ok(p.recovery > 0);
    assert.equal(p.x, x);
    assert.equal(p.z, z);
    g.tick(1 / 60);
    assert.equal(p.recovery, 0);
    assert.deepEqual([p.hp, p.score, p.ammo, p.deaths], [75, 3, 3, 0]);
    let distance = Math.hypot(x - p.x, z - p.z);
    assert.ok(
      distance <=
        Math.min(
          ...route(map).paths.flatMap((a) =>
            a.pts.map((b) => Math.hypot(x - b.x, z - b.z)),
          ),
        ) +
          0.001,
    );
    assert.ok(!submerged(p, map));
    for (let lane of [-56, 0, 56])
      for (let z = 18; z <= 38; z += 0.25) {
        let x = vertical(z, lane, map);
        assert.equal(submerged({ x, z, y: elevation(x, z, map) }, map), false);
      }
  });

test("Ten unique pairs of recorded loops and seventeen distinct Hindi lines are shipped", async () => {
  const { readFile } = await import("node:fs/promises");
  const { createHash } = await import("node:crypto");
  const seen = new Set();
  async function check(file) {
    const data = await readFile("dist/" + file);
    assert.ok(data.length > 2500);
    seen.add(createHash("sha256").update(data).digest("hex"));
    return data;
  }
  for (let i = 0; i < 10; i++)
    for (let layer of ["idle", "rev"]) {
      const buffer = await check("motor" + i + "-" + layer + ".wav");
      assert.equal(buffer.toString("ascii", 0, 4), "RIFF");
      assert.equal(buffer.readUInt32LE(24), 32000);
      assert.ok(buffer.length > 60000);
    }
  for (let i = 0; i < 17; i++) await check("hindi" + i + ".mp3");
  assert.equal(seen.size, 37);
});

import { phoneDisplay, touchControls } from "./dist/mobile.js";
test("mobile screen locks on entry, releases on exit and keeps fallback when denied", async () => {
  let current = false,
    locked = false;
  const game = {
    classList: {
      toggle(name, value) {
        assert.equal(name, "mobile");
        current = value;
      },
    },
  };
  const doc = {
    documentElement: {
      async requestFullscreen() {
        doc.fullscreenElement = this;
      },
    },
    async exitFullscreen() {
      doc.fullscreenElement = null;
    },
  };
  const orientation = {
    async lock(value) {
      assert.equal(value, "landscape");
      locked = true;
    },
    unlock() {
      locked = false;
    },
  };
  const display = phoneDisplay(game, doc, { orientation }, () => true);
  await display.enter();
  assert.ok(current && locked && doc.fullscreenElement);
  display.exit();
  assert.ok(!locked && !doc.fullscreenElement);
  doc.documentElement.requestFullscreen = async () => {
    throw Error("Denied");
  };
  orientation.lock = async () => {
    throw Error("Unavailable");
  };
  await display.enter();
  assert.ok(current && !locked && !doc.fullscreenElement);
  display.exit();
  await phoneDisplay(game, doc, { orientation }, () => false).enter();
  assert.equal(current, false);
});
test("two thumbs can accelerate and steer while firing and release independently", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile("dist/index.html", "utf8");
  const buttons = [...html.matchAll(/data-key="(\d+)"/g)].map((m) => ({
    dataset: { key: m[1] },
    setPointerCapture() {},
    classList: { add() {}, remove() {} },
  }));
  assert.deepEqual(
    buttons.map((b) => +b.dataset.key),
    [1, 2, 256, 512, 32, 16, 64, 4, 8],
  );
  const [gas, back, ultimate, trick, , fire, , left, right] = buttons;
  let keys = 0;
  const reset = touchControls(
    { querySelectorAll: () => buttons },
    (k, down) => {
      keys = down ? keys | k : keys & ~k;
    },
  );
  const tap = (b, id) =>
    b.onpointerdown({ pointerId: id, button: 0, preventDefault() {} });
  tap(gas, 1);
  tap(right, 2);
  tap(fire, 3);
  assert.equal(keys, 25);
  tap(ultimate, 6);
  tap(trick, 7);
  assert.equal(keys, 793);
  ultimate.onpointerup({ pointerId: 6 });
  trick.onpointerup({ pointerId: 7 });
  fire.onpointerup({ pointerId: 3 });
  right.onpointercancel({ pointerId: 2 });
  assert.equal(keys, 1);
  gas.onlostpointercapture({ pointerId: 1 });
  assert.equal(keys, 0);
  tap(left, 4);
  tap(back, 5);
  assert.equal(keys, 6);
  reset();
  assert.equal(keys, 0);
});

test("ten signatures spend charge, last for their advertised interval and stop when jammed", async () => {
  const { profiles } = await import("./dist/riding.js");
  for (let bike = 0; bike < 10; bike++) {
    const g = room("123456", { rule: "Stunt" }),
      p = g.add({ bike });
    Object.assign(p, { keys: 256, ult: 100, emp: 0.3 });
    g.tick(0.01);
    assert.equal(p.ult, 100);
    p.emp = 0;
    g.tick(0.01);
    assert.equal(p.ult, 0);
    assert.equal(p.special, profiles[bike].duration);
    assert.equal(p.score, 3);
    p.keys = 0;
    for (let i = 0; i < 740; i++) g.tick(1 / 60);
    assert.equal(p.special, 0);
  }
});
test("drift, jump and close pass build charge and wet roads reduce grip", async () => {
  const { ride, stunts } = await import("./dist/riding.js");
  const make = () => ({
    bike: 0,
    a: 0,
    v: 16,
    turn: 1,
    x: 0,
    z: 0,
    slip: 0,
    lift: 0,
    load: 0,
    ult: 0,
    flight: 0.7,
  });
  let a = make(),
    b = make();
  ride(a, 513, 0.1, 0, 0);
  ride(b, 513, 0.1, 0, 1);
  assert.ok(a.drift && a.v > b.v);
  stunts(a, [], 0.1);
  assert.ok(a.ult > 28);
  stunts(a, [{ x: a.x + 2, z: a.z, a: Math.PI, y: (a.y = 0) }], 0.1);
  assert.ok(a.ult > 44);
});
test("each course runs AI, synchronized weather, obstacles and a moving objective", async () => {
  const { maps } = await import("./dist/world.js");
  const layouts = new Set();
  for (let map = 0; map < maps.length; map++) {
    const g = room("123456", { map, rule: "Zone", level: "Expert" });
    g.fill();
    let start = g.state();
    layouts.add(start.boxes[0].x);
    for (let i = 0; i < 1860; i++) {
      g.tick(1 / 60);
      if (i % 30 === 0) g.state();
    }
    const s = g.state();
    assert.ok(s.weather.rain > 0.9);
    assert.equal(s.map, map);
    assert.ok(s.obstacles.length);
    assert.notEqual(s.zone.x, start.boxes[4].x);
    for (const p of s.players)
      assert.ok(Number.isFinite(p.x + p.z + p.y + p.hp + p.ult));
  }
  assert.equal(layouts.size, maps.length);
});
test("teams protect allies and reflect returns projectiles", () => {
  const g = room("123456", { rule: "Teams" }),
    p = g.add({}),
    q = g.add({}),
    ally = g.add({});
  Object.assign(p, {
    x: 0,
    z: 0,
    y: 0,
    a: 0,
    guard: 0,
    keys: 16,
    item: 5,
    ammo: 1,
  });
  Object.assign(q, { x: 0, z: 5, y: 0, guard: 0 });
  Object.assign(ally, { x: 2, z: 0, y: 0, guard: 0 });
  g.tick(0.01);
  assert.equal(ally.hp, 100);
  assert.equal(q.hp, 40);
  Object.assign(p, { cd: 0, item: 1, ammo: 1 });
  q.reflect = 2;
  for (let i = 0; i < 12; i++) g.tick(1 / 60);
  assert.equal(p.hp, 0);
  assert.equal(q.score, 1);
});

test("flag carriers return to base, race gates advance, royale eliminates without respawn", () => {
  const flags = room("123456", { rule: "Flags" }),
    p = flags.add({});
  flags.tick(0.01);
  const [home, away] = flags.state().flags;
  for (const spot of [away, home]) {
    p.x = spot.x;
    p.z = spot.z;
    p.y = spot.y;
    flags.tick(0.01);
  }
  assert.equal(p.score, 5);
  assert.equal(away.carrier, 0);
  const race = room("123456", { rule: "Race" }),
    r = race.add({});
  const b = race.state().boxes[0];
  Object.assign(r, { x: b.x, y: b.y, z: b.z });
  race.tick(0.01);
  assert.equal(r.gates, 1);
  const battle = room("123456", { rule: "Royale" }),
    a = battle.add({}),
    v = battle.add({});
  Object.assign(a, { x: 10, y: 0, z: 10, item: 5, keys: 16, ammo: 1 });
  Object.assign(v, { x: 12, y: 0, z: 10, guard: 0, hp: 30 });
  for (let i = 0; i < 500; i++) battle.tick(1 / 60);
  assert.ok(v.out && v.dead);
  assert.equal(battle.state().remaining, 0);
  assert.equal(a.score, 101);
});
test("every map references installed models and keeps starts clear of water", async () => {
  const { maps, layout } = await import("./dist/world.js"),
    { submerged, elevation } = await import("./dist/routes.js");
  for (const map of maps.keys()) {
    const { props, starts } = layout(map);
    assert.ok(
      props.every(
        (p) => !Number.isInteger(p.kind) || (p.kind >= 11 && p.kind <= 21),
      ),
    );
    for (const p of starts)
      assert.ok(!submerged({ ...p, y: elevation(p.x, p.z, map) }, map));
  }
});

test("rejoin preserves a rider without publishing the resume key", () => {
  const g = room("123456", {}),
    opts = { resume: "11a4a2de-ac33-44a5-ae70-92c6aa55bec1" };
  const a = g.add(opts);
  a.score = 10;
  a.keys = 7;
  g.remove(a);
  assert.notEqual(g.add({}).id, a.id);
  const b = g.add(opts);
  assert.equal(b.id, a.id);
  assert.equal(b.score, 10);
  assert.equal(b.keys, 0);
  assert.ok(!JSON.stringify(g.state()).includes(opts.resume));
});
