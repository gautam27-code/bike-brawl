export const bikes = [
  "Ninja ZX-10R",
  "Hayabusa",
  "Bullet 350",
  "GT 650",
  "Splendor",
  "Duke 390",
  "YZF R15",
  "Pulsar NS200",
  "Apache RTR",
  "Panigale V4",
];
export const colors = [
  "#00eaff",
  "#ff365f",
  "#ffcc14",
  "#a472ff",
  "#52f977",
  "#ffffff",
  "#ff7626",
];
export const items = [
  "Ice bolt",
  "Fireball",
  "Land mine",
  "Missile",
  "Machine gun",
  "Sword",
  "Nitro",
  "Shield",
  "Repair",
  "Shockwave",
  "Plasma",
  "Triple shot",
];
export const icons =
  "snowflake flame bomb rocket crosshair sword wind shield heart zap orbit target".split(
    " ",
  );
export const maps = ["Alpine Pass", "Amalfi Coast"];
export const clamp = (x, l, h) => Math.max(l, Math.min(h, x)),
  pick = (a) => a[Math.floor(Math.random() * a.length)],
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
import {
  route,
  elevation,
  floorAt,
  resolveContact,
  submerged,
  nearestRoad,
  river,
  vertical,
  lanes,
} from "./routes.js";
export const layout = route;
export function room(code, opt) {
  let map = +!!opt.map,
    { boxes, ramps, starts, props, paths } = layout(map),
    players = [],
    shots = [],
    events = [],
    serial = 0,
    remaining = ([3, 5, 10, 15].includes(opt.time) ? opt.time : 5) * 60;
  function spawn(p) {
    Object.assign(p, {
      x: 0,
      z: 0,
      a: Math.random() * 6,
      y: 0,
      vy: 0,
      v: 0,
      hp: 100,
      dead: 0,
      recovery: 0,
      guard: 2,
      ice: 0,
      boost: 0,
      item: -1,
      ammo: 0,
      cd: 0,
      kick: 0,
      leg: 0,
      strike: false,
      slash: 0,
      hit: 0,
      turn: 0,
    });
    let free = starts.filter((start) =>
      players.every((q) => p === q || q.dead || dist(start, q) > 6),
    );
    Object.assign(p, pick(free.length ? free : starts));
    p.y = elevation(p.x, p.z, map);
    p.pitch = 0;
    p.air = false;
  }
  function add(o, bot = false) {
    if (players.length >= 8) {
      let i = players.findIndex((p) => p.bot);
      if (i < 0) return;
      players.splice(i, 1);
    }
    let p = {
      id: ++serial,
      name:
        String(o.name || "Rider")
          .replace(/[^\p{L}\p{M}\p{N} _-]/gu, "")
          .trim()
          .slice(0, 14) || "Rider",
      bike: bikes[o.bike] ? +o.bike : 0,
      color: colors.includes(o.color) ? o.color : colors[0],
      gear: [1, 2, 3].includes(o.gear) ? o.gear : 0,
      bot,
      score: 0,
      deaths: 0,
      keys: 0,
    };
    spawn(p);
    players.push(p);
    return p;
  }
  function fill() {
    while (players.length < 5)
      add(
        {
          name: ["Turbo", "Veer", "Rani", "Blaze", "Ghost"][players.length],
          color: colors[players.length],
          bike: Math.floor(Math.random() * 10),
        },
        true,
      );
  }
  function damage(q, p, n, type) {
    if (q.guard || q.recovery || q.dead || !p) return;
    q.hp = Math.max(0, q.hp - n);
    q.hit = 0.25;
    if (type === 0) q.ice = 1.6;
    if (!q.hp) {
      q.dead = 2.5;
      q.deaths++;
      p.score++;
      events.push({
        kill: p.id,
        victim: q.id,
        who: p.name,
        target: q.name,
        x: q.x,
        z: q.z,
        y: q.y + 0.8,
      });
    }
  }
  function act(p, foes) {
    let k = p.keys | p.tap;
    p.tap = 0;
    let s = Math.sin(p.a),
      c = Math.cos(p.a);
    if (k & 96 && !p.kick) {
      p.kick = 30;
      p.leg = k & 32 ? -1 : 1;
      p.strike = true;
    }
    if (p.strike && p.kick <= 29.68 && p.leg) {
      p.strike = false;
      for (let q of foes)
        if (
          Math.abs(p.y - q.y) < 1.45 &&
          dist(p, q) < 4 &&
          ((q.x - p.x) * c - (q.z - p.z) * s) * p.leg > 0
        )
          damage(q, p, 100);
      events.push({ id: p.id, type: 9 });
    }
    let t = p.item;
    if (!(k & 16) || t < 0 || p.cd) return;
    p.cd = t === 4 ? 0.105 : t === 5 ? 0.46 : 0.32;
    events.push({ id: p.id, type: t });
    if (t === 5) {
      p.slash = 0.4;
      for (let q of foes) if (dist(p, q) < 6) damage(q, p, 60);
    } else if (t === 6) p.boost = 3;
    else if (t === 7) p.guard = 5;
    else if (t === 8) p.hp = 100;
    else if (t === 9) {
      for (let q of foes) if (dist(p, q) < 18) damage(q, p, 90);
    } else
      for (let offset of t === 11 ? [-0.18, 0, 0.18] : [0]) {
        let d = t === 2 ? -2 : 1.3;
        shots.push({
          id: p.id,
          t,
          x: p.x + s * d,
          z: p.z + c * d,
          y: p.y + 0.8,
          a: p.a + offset,
          life: t === 2 ? 20 : 2,
        });
      }
    if (!--p.ammo) p.item = -1;
  }
  function tick(dt) {
    remaining = Math.max(0, remaining - dt);
    for (let b of boxes) b.t = Math.max(0, b.t - dt);
    for (let p of players) {
      if (p.dead) {
        if ((p.dead -= dt) <= 0) {
          let kick = p.kick;
          spawn(p);
          p.kick = kick;
        }
        continue;
      }
      for (let f of ["guard", "ice", "boost", "cd", "kick", "slash", "hit"])
        p[f] = Math.max(0, p[f] - dt);
      if (p.recovery) {
        p.tap = 0;
        p.recovery = Math.max(0, p.recovery - dt);
        p.y = elevation(p.x, p.z, map) - Math.min(2.3, (2 - p.recovery) * 3.4);
        if (p.recovery < 1e-7)
          Object.assign(p, nearestRoad(p, paths, map), {
            recovery: 0,
            guard: Math.max(1, p.guard),
          });
        continue;
      }
      if (p.kick < 29.18) p.leg = 0;
      let foes = players
        .filter((q) => q !== p && !q.dead && !q.recovery)
        .sort((a, b) => dist(a, p) - dist(b, p));
      if (p.bot) {
        let target =
          (p.item < 0 &&
            boxes
              .filter((b) => !b.t)
              .sort((a, b) => dist(a, p) - dist(b, p))[0]) ||
          foes[0];
        if (target) {
          let goal = target;
          if ((p.z - river(p.x, map)) * (target.z - river(target.x, map)) < 0) {
            let lane = lanes.reduce((a, b) =>
              Math.abs(vertical(28, a, map) - p.x) <
              Math.abs(vertical(28, b, map) - p.x)
                ? a
                : b,
            );
            let z = 28 + Math.sign(target.z - p.z) * 9;
            goal = { x: vertical(z, lane, map), z };
          }
          let a = Math.atan2(goal.x - p.x, goal.z - p.z) - p.a;
          for (let o of props) {
            let dx = o.x - p.x,
              dz = o.z - p.z,
              along = dx * Math.sin(p.a) + dz * Math.cos(p.a),
              side = dx * Math.cos(p.a) - dz * Math.sin(p.a);
            if (
              along > 0 &&
              along < o.radius + 5 &&
              Math.abs(side) < o.radius + 1.2
            )
              a += side >= 0 ? -1.5 : 1.5;
          }
          a = Math.atan2(Math.sin(a), Math.cos(a));
          p.keys =
            (Math.abs(a) < 1.2 ? 1 : 0) |
            (a > 0.08 ? 8 : a < -0.08 ? 4 : 0) |
            (p.item >= 0 &&
            Math.abs(a) < 0.24 &&
            (p.item !== 5 || dist(p, target) < 6) &&
            (p.item !== 9 || dist(p, target) < 17)
              ? 16
              : 0);
        }
      }
      let k = p.keys;
      let input = Number(!!(k & 8)) - Number(!!(k & 4));
      p.turn +=
        (input - p.turn) * (1 - Math.exp(-dt * (p.bot ? 23 : input ? 11 : 15)));
      p.a +=
        p.turn *
        dt *
        (p.ice ? 0.5 : 2.12 - Math.min(1, Math.abs(p.v) / 20) * 0.68);
      p.v = clamp(
        p.v + dt * (k & 2 ? -19 : k & 1 ? 11 : -p.v * 2.25),
        -7,
        p.ice ? 4 : p.bot ? 11 : 20,
      );
      if (p.boost) p.v = 27;
      p.x += Math.sin(p.a) * p.v * dt;
      p.z += Math.cos(p.a) * p.v * dt;
      for (let axis of ["x", "z"])
        if (Math.abs(p[axis]) > 84) {
          p[axis] = Math.sign(p[axis]) * 84;
          p.v *= -0.35;
        }
      resolveContact(p, props, map);
      let ground = floorAt(p.x, p.z, map, p.y);
      let dx = Math.sin(p.a) * 0.65,
        dz = Math.cos(p.a) * 0.65;
      p.pitch = -Math.atan(
        (floorAt(p.x + dx, p.z + dz, map, ground) -
          floorAt(p.x - dx, p.z - dz, map, ground)) /
          1.3,
      );
      for (let r of ramps)
        if (Math.abs(r.x - p.x) < 3 && Math.abs(r.z - p.z) < 5) {
          let h = 1.5 + (p.z - r.z) * r.dir * 0.3;
          if (p.y >= ground + h - 0.28) {
            ground += h;
            p.pitch = -r.dir * 0.29 * Math.cos(p.a);
            if (h > 2.63 && !p.air && Math.cos(p.a) * r.dir * p.v > 7) p.vy = 8;
          }
        }
      p.vy -= 21 * dt;
      p.y += p.vy * dt;
      if (p.y <= ground + 0.155 && p.vy <= 0) {
        p.y = ground;
        p.vy = 0;
        p.air = false;
      } else p.air = true;
      if (submerged(p, map)) {
        Object.assign(p, {
          v: 0,
          vy: 0,
          air: false,
          turn: 0,
          pitch: 0,
          boost: 0,
          leg: 0,
          strike: false,
          slash: 0,
          recovery: 2,
          waterY: ground - 0.72,
          tap: 0,
        });
        events.push({ splash: p.id, x: p.x, y: ground - 0.72, z: p.z });
        continue;
      }
      if (p.item < 0 && !p.air)
        for (let b of boxes)
          if (!b.t && Math.abs(p.y - b.y) < 2 && dist(p, b) < 2.6) {
            b.t = 3;
            p.item =
              ((b.last ?? -1) +
                1 +
                Math.floor(Math.random() * (b.last === undefined ? 12 : 11))) %
              12;
            b.last = p.item;
            p.ammo = p.item === 4 ? 20 : p.item === 5 ? 5 : 1;
            break;
          }
      act(p, foes);
    }
    // Separate bike centers without pushing jumping riders off course.
    for (let p of players)
      for (let q of players) {
        if (
          p.id >= q.id ||
          p.dead ||
          q.dead ||
          p.recovery ||
          q.recovery ||
          Math.abs(p.y - q.y) > 0.85
        )
          continue;
        const d = dist(p, q);
        if (d >= 1.28) continue;
        const delta = (1.28 - d) / 2;
        for (let axis of ["x", "z"]) {
          let push =
            delta * (d ? (q[axis] - p[axis]) / d : Number(axis === "x"));
          p[axis] = clamp(p[axis] - push, -84, 84);
          q[axis] = clamp(q[axis] + push, -84, 84);
        }
      }
    shots = shots.filter((b) => {
      let owner = players.find((p) => p.id === b.id),
        foes = players.filter((q) => q !== owner && !q.dead && !q.recovery),
        t = b.t;
      if (!owner || (b.life -= dt) <= 0) return false;
      if (t === 3 && foes.length) {
        let q = foes.sort((a, c) => dist(b, a) - dist(b, c))[0],
          a = Math.atan2(q.x - b.x, q.z - b.z) - b.a;
        b.a += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -dt * 4, dt * 4);
      }
      let speed = t === 2 ? 0 : t === 4 ? 78 : 55;
      b.x += Math.sin(b.a) * speed * dt;
      b.z += Math.cos(b.a) * speed * dt;
      if (t !== 2) b.y = floorAt(b.x, b.z, map, b.y - 0.8) + 0.8;
      if (
        props.some(
          (o) =>
            Math.abs(o.x - b.x) < o.radius &&
            dist(o, b) < o.radius &&
            !(o.kind === "pier" && b.y > 5),
        )
      ) {
        events.push({ impact: t, x: b.x, y: b.y, z: b.z });
        return false;
      }
      let q = foes.find(
        (q) => dist(q, b) < (t === 2 ? 3 : 2) && Math.abs(q.y + 0.8 - b.y) < 2,
      );
      if (q) {
        events.push({ impact: t, x: b.x, y: b.y, z: b.z });
        damage(q, owner, [55, 100, 100, 100, 18, 0, 0, 0, 0, 0, 100, 55][t], t);
        return false;
      }
      return Math.max(Math.abs(b.x), Math.abs(b.z)) < 88;
    });
  }
  return {
    add,
    fill,
    players,
    tick,
    remove(p) {
      let i = players.indexOf(p);
      if (i >= 0) players.splice(i, 1);
    },
    state() {
      return {
        code,
        map,
        players,
        shots,
        boxes,
        events: events.splice(0),
        remaining,
      };
    },
  };
}
