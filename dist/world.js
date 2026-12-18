import { profiles, ride, stunts, charge } from "./riding.js";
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
import { extras, fieldSystem } from "./fields.js";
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
  ...extras.map((v) => v[0]),
];
export const icons =
  "snowflake flame bomb rocket crosshair sword wind shield heart zap orbit target"
    .split(" ")
    .concat(extras.map((v) => v[1]));
export const maps = [
  "Alpine Pass",
  "Amalfi Coast",
  "Neon City",
  "Red Canyon",
  "Iron Port",
  "Frozen Peaks",
  "Lost Jungle",
  "Volcanic Isle",
];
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
  const climate = ["Cycle", "Clear", "Storm", "Night"].includes(opt.climate)
    ? opt.climate
    : "Cycle";
  let weather = { rain: 0, night: 0 };
  const level = ["Easy", "Medium", "Hard", "Expert"].indexOf(opt.level);
  const skill = level < 0 ? 1 : level;
  let lobby = opt.mode === "create" && opt.lobby === "Vote";
  let map = Number.isInteger(opt.map) && maps[opt.map] ? opt.map : 0,
    { boxes, ramps, starts, props, paths } = layout(map),
    players = [],
    shots = [],
    events = [],
    serial = 0,
    remaining = ([3, 5, 10, 15].includes(opt.time) ? opt.time : 5) * 60;
  let obstacles = lanes.map((r, i) => {
    let z = [-9, 9, -16][i],
      x = vertical(z, r, map);
    return { x, z, y: elevation(x, z, map), broken: 0 };
  });
  const duration = remaining,
    field = fieldSystem();
  const rule = [
    "Arena",
    "Bounty",
    "Zone",
    "Stunt",
    "Teams",
    "Flags",
    "Race",
    "Royale",
  ].includes(opt.rule)
    ? opt.rule
    : "Arena";
  let bounty = 0,
    hold = 0,
    zone = null,
    leader = 0;
  const teams = rule === "Teams" || rule === "Flags";
  const enemy = (p, q) => p !== q && (!teams || p.team !== q.team);
  let ring = 95;
  const flags = [0, 1].map((team) => ({ team, carrier: 0 }));
  function objective(p) {
    if (rule === "Race") return boxes[[0, 4, 27, 22, 12][p.gates % 5]];
    if (rule === "Flags") {
      const own = flags[p.team],
        other = flags[1 - p.team];
      return other.carrier === p.id
        ? own
        : other.carrier
          ? players.find((q) => q.id === own.carrier) || own
          : other;
    }
  }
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
      load: 0,
      slip: 0,
      lift: 0,
      drift: false,
      flight: 0,
      near: 0,
      show: 0,
      special: 0,
      emp: 0,
      reflect: 0,
      ghost: 0,
      over: 0,
      streak: 0,
      slide: 0,
      frost: 0,
      trail: 0,
      zoneTime: 0,
    });
    let free = starts.filter((start) =>
      players.every((q) => p === q || q.dead || dist(start, q) > 6),
    );
    Object.assign(p, pick(free.length ? free : starts));
    p.y = elevation(p.x, p.z, map);
    p.pitch = 0;
    p.air = false;
  }
  const botMemory = new WeakMap();
  const sessions = new WeakMap(),
    pending = new Map();
  function add(o, bot = false) {
    const nonce =
      !bot && typeof o.resume === "string" && /^[a-f0-9-]{36}$/.test(o.resume)
        ? o.resume
        : null;
    const saved = nonce && pending.get(nonce);
    if (saved && saved.until > Date.now() && players.length < 8) {
      pending.delete(nonce);
      const p = saved.player;
      p.keys = p.tap = 0;
      p.ready = false;
      players.push(p);
      return p;
    }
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
      bike: Number.isInteger(o.bike) && bikes[o.bike] ? o.bike : 0,
      color: colors.includes(o.color) ? o.color : colors[0],
      helmet: colors.includes(o.helmet) ? o.helmet : null,
      neon: colors.includes(o.neon) ? o.neon : null,
      decal: [1, 2].includes(o.decal) ? o.decal : 0,
      gear: [1, 2, 3].includes(o.gear) ? o.gear : 0,
      bot,
      ready: bot,
      vote: map,
      team:
        players.filter((q) => q.team === 0).length <= players.length / 2
          ? 0
          : 1,
      score: 0,
      gates: 0,
      ult: 0,
      kills: 0,
      deaths: 0,
      keys: 0,
    };
    spawn(p);
    if (rule === "Royale" && duration - remaining > 8) {
      p.out = true;
      p.dead = 3;
    }
    if (nonce && !players.some((q) => sessions.get(q) === nonce))
      sessions.set(p, nonce);
    players.push(p);
    return p;
  }
  function fill() {
    while (players.length < (teams ? 6 : 5))
      add(
        {
          name: ["Turbo", "Veer", "Rani", "Blaze", "Ghost", "Nova"][
            players.length
          ],
          color: colors[players.length],
          bike: Math.floor(Math.random() * 10),
        },
        true,
      );
  }
  function damage(q, p, n, type) {
    if (q.guard || q.ghost || q.recovery || q.dead || !p || !enemy(q, p))
      return;
    q.hp = Math.max(
      0,
      q.hp - Math.round((n * (p.over ? 1.35 : 1)) / profiles[q.bike].armor),
    );
    q.hit = 0.25;
    if (type === 0) q.ice = 1.6;
    if (!q.hp) {
      q.dead = 3;
      if (rule === "Royale") q.out = true;
      q.deaths++;
      p.kills++;
      p.streak++;
      const bonus =
        Number(q.id === bounty) + Number(p.air) + Number(p.lastFoe === q.id);
      p.score += 1 + bonus;
      p.lastFoe = 0;
      q.lastFoe = p.id;
      if (p.bike === 8 && p.special) p.hp = 100;
      charge(p, p.air ? 45 : 18, p.air ? "Air KO" : "Knockout");
      events.push({
        kill: p.id,
        bonus,
        streak: p.streak,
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
    if (p.emp) return;
    if (k & 256 && p.ult >= 100 && !p.special) {
      p.ult = 0;
      p.special = profiles[p.bike].duration;
      if (rule === "Stunt") p.score += 3;
      events.push({ id: p.id, type: 24 + p.bike });
      switch (p.bike) {
        case 1:
          p.boost = p.special;
          break;
        case 2:
          p.guard = p.special;
          break;
        case 3:
          field.put(p, 12, p.special, 21);
          break;
        case 4:
          p.hp = Math.min(100, p.hp + 55);
          break;
        case 5:
        case 7:
          for (const q of foes)
            if (!q.guard && dist(p, q) < 25)
              q[p.bike === 5 ? "emp" : "ice"] = p.special;
          break;
        case 6:
          field.use(p, 23, foes);
          break;
      }
    }
    if (!p.trail && (p.frost || (p.bike === 9 && p.special))) {
      field.put(p, p.frost ? 15 : 1, 2, 2.7, -1);
      p.trail = 0.18;
    }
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
    if (t >= 12) {
      if (field.use(p, t, foes)) return;
      if (t === 14) {
        p.x = clamp(p.x, -84, 84);
        p.z = clamp(p.z, -84, 84);
        resolveContact(p, props, map);
      }
    } else if (t === 5) {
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
    if (!remaining) return;
    if (lobby) {
      const humans = players.filter((p) => !p.bot);
      for (const p of humans) {
        if (p.keys & 1024) p.ready = true;
        if (p.keys & 2048) p.vote = (p.keys >>> 12) & 7;
      }
      if (!humans.length || !humans.every((p) => p.ready)) return;
      const counts = maps.map(
        (_, i) => humans.filter((p) => p.vote === i).length,
      );
      if (counts[map] !== Math.max(...counts))
        map = counts.indexOf(Math.max(...counts));
      ({ boxes, ramps, starts, props, paths } = layout(map));
      for (const p of players) {
        spawn(p);
        p.keys = p.tap = 0;
      }
      lobby = false;
    }
    remaining = Math.max(0, remaining - dt);
    const cycle = (duration - remaining) % 90;
    weather = {
      rain:
        climate === "Cycle"
          ? clamp((19 - Math.abs(cycle - 38)) / 6, 0, 1)
          : Number(climate === "Storm"),
      night:
        climate === "Cycle"
          ? clamp((21 - Math.abs(cycle - 69)) / 12, 0, 1)
          : Number(climate === "Night"),
    };
    if (map === 2 && climate === "Cycle")
      weather.night = Math.max(0.77, weather.night);
    field.tick(dt, players, damage, enemy);
    const top = players.reduce(
      (a, b) => (!a || b.score > a.score ? b : a),
      null,
    );
    leader = top?.score ? top.id : 0;
    bounty = rule === "Bounty" ? leader : 0;
    if (bounty && hold === bounty) {
      top.survival = (top.survival || 0) + dt;
      if (top.survival >= 30) {
        top.score++;
        top.survival = 0;
      }
    } else if (top) top.survival = 0;
    hold = bounty;
    const elapsed = duration - remaining,
      index = Math.floor(elapsed / 30);
    for (const [i, o] of obstacles.entries()) {
      o.broken = Math.max(0, o.broken - dt);
      o.x =
        vertical(o.z, lanes[i], map) +
        Math.sin(elapsed * (map === 4 ? 2 : 0.84) + i) * 3.1;
      o.y = elevation(o.x, o.z, map);
    }
    if (rule === "Royale") {
      ring = Math.max(6, 100 - (95 * elapsed) / (duration * 0.75));
      const alive = players.filter((p) => !p.out);
      if (alive.length <= 1 && elapsed > 8) {
        if (alive[0]) alive[0].score += 100;
        remaining = 0;
        return;
      }
    }
    for (let f of flags) {
      const base = boxes[f.team ? 26 : 0];
      f.x = base.x;
      f.z = base.z;
      f.y = base.y;
      if (!players.some((p) => p.id === f.carrier && !p.dead && !p.recovery))
        f.carrier = 0;
    }
    const center = boxes[(index * 7 + 4) % boxes.length];
    zone =
      rule === "Zone" || elapsed % 30 >= 15
        ? {
            x: center.x,
            z: center.z,
            y: center.y,
            r: 13,
            kind:
              rule === "Zone"
                ? "Control"
                : ["Charge", "EMP", "Repair"][index % 3],
          }
        : null;
    for (let b of boxes) b.t = Math.max(0, b.t - dt);
    for (let p of players) {
      if (p.out) continue;
      if (rule === "Royale" && Math.hypot(p.x, p.z) > ring) {
        p.hp = Math.max(0, p.hp - 16 * dt);
        if (!p.hp) {
          p.out = true;
          p.deaths++;
          p.dead = 3;
          continue;
        }
      }
      if (p.dead) {
        if ((p.dead -= dt) <= 0) {
          let kick = p.kick;
          spawn(p);
          p.kick = kick;
        }
        continue;
      }
      for (let f of [
        "guard",
        "ice",
        "boost",
        "cd",
        "kick",
        "slash",
        "hit",
        "near",
        "show",
        "special",
        "emp",
        "reflect",
        "ghost",
        "over",
        "slide",
        "frost",
        "trail",
      ])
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
      const goalPoint = objective(p);
      if (
        goalPoint &&
        dist(goalPoint, p) < 5 &&
        Math.abs(p.y - goalPoint.y) < 3
      ) {
        if (rule === "Race") {
          p.gates++;
          p.score += 3;
          if (p.gates === 10) {
            p.score += 100;
            remaining = 0;
          }
        }
        if (rule === "Flags") {
          const flag = flags[1 - p.team];
          if (flag.carrier === p.id) {
            p.score += 5;
            flag.carrier = 0;
          } else if (!flag.carrier) flag.carrier = p.id;
        }
      }
      if (zone && dist(zone, p) < zone.r && Math.abs(zone.y - p.y) < 3) {
        if (zone.kind === "Charge") charge(p, dt * 13, "Surge zone");
        if (zone.kind === "Repair") p.hp = Math.min(100, p.hp + dt * 12);
        if (zone.kind === "EMP" && !p.guard) p.emp = 0.4;
        if (zone.kind === "Control") {
          p.zoneTime += dt;
          if (p.zoneTime >= 3) {
            p.score++;
            p.zoneTime -= 3;
          }
        }
      }
      if (p.kick < 29.18) p.leg = 0;
      let foes = players
        .filter(
          (q) =>
            enemy(p, q) &&
            !q.dead &&
            !q.recovery &&
            !(q.bike === 0 && q.special),
        )
        .sort((a, b) => dist(a, p) - dist(b, p));
      if (p.bot) {
        const style = p.id % 4;
        const utility = (q) =>
          dist(p, q) -
          (q.id === bounty ? 30 : 0) -
          (100 - q.hp) * (style === 2 ? 0.44 : 0.16);
        const rival = foes.slice().sort((a, b) => utility(a) - utility(b))[0];
        const escape =
          p.hp < (style === 1 ? 46 : 24) &&
          foes.length &&
          dist(p, foes[0]) < 17;
        const bait = field.fields.find(
          (f) => f.t === 23 && f.id !== p.id && dist(p, f) < 22,
        );
        let target =
          (rule === "Royale" &&
            Math.hypot(p.x, p.z) > ring * 0.82 && { x: 0, z: 0 }) ||
          (goalPoint && (p.item >= 0 || style !== 1) && goalPoint) ||
          (zone?.kind === "Control" &&
            dist(p, zone) > 10 &&
            style !== 0 &&
            zone) ||
          ((p.item < 0 || escape) &&
            boxes
              .filter((b) => !b.t && (!escape || dist(b, foes[0]) > 16))
              .sort((a, b) => dist(a, p) - dist(b, p))[0]) ||
          bait ||
          rival;
        if (target) {
          let goal = target;
          if (target === rival) {
            let lead = (Math.min(0.65, dist(p, target) / 55) * skill) / 3;
            goal = {
              x: target.x + Math.sin(target.a) * target.v * lead,
              z: target.z + Math.cos(target.a) * target.v * lead,
            };
          }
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
          const danger =
            skill > 1 &&
            shots.find(
              (b) =>
                b.id !== p.id &&
                dist(b, p) < 9 &&
                Math.cos(b.a) * (p.z - b.z) + Math.sin(b.a) * (p.x - b.x) > 0,
            );
          if (danger) a += style % 2 ? 1 : -1;
          p.keys =
            (p.ult >= 100 && rival && dist(p, rival) < 23 ? 256 : 0) |
            (skill > 0 && rival && dist(p, rival) < 3.7
              ? (rival.x - p.x) * Math.cos(p.a) -
                  (rival.z - p.z) * Math.sin(p.a) >
                0
                ? 64
                : 32
              : 0) |
            (Math.abs(a) < 1.2 ? 1 : 0) |
            (a > 0.08 ? 8 : a < -0.08 ? 4 : 0) |
            (p.item >= 0 &&
            Math.abs(a) < 0.32 - 0.035 * skill &&
            (p.item !== 5 || dist(p, target) < 6) &&
            (p.item !== 9 || dist(p, target) < 17)
              ? 16
              : 0);
        }
      }
      if (p.bot) {
        let check = botMemory.get(p);
        if (!check || elapsed - check.time > 2.4) {
          const stuck = check && dist(check, p) < 3 && !p.ice;
          check = { x: p.x, z: p.z, time: elapsed, retry: stuck ? 0.92 : 0 };
          botMemory.set(p, check);
        }
        if (check.retry > 0) {
          check.retry -= dt;
          p.keys = (check.retry > 0.48 ? 2 : 1) | (p.id % 2 ? 4 : 8);
        }
      }
      let k = p.keys;
      let input = Number(!!(k & 8)) - Number(!!(k & 4));
      p.turn +=
        (input - p.turn) * (1 - Math.exp(-dt * (p.bot ? 23 : input ? 11 : 15)));
      ride(p, k, dt, map, weather.rain, [9, 11, 14, 17][skill]);
      for (let axis of ["x", "z"])
        if (Math.abs(p[axis]) > 84) {
          p[axis] = Math.sign(p[axis]) * 84;
          p.v *= -0.35;
        }
      for (const o of obstacles)
        if (
          !o.broken &&
          !p.ghost &&
          Math.abs(o.x - p.x) < 2.15 &&
          Math.abs(o.z - p.z) < 0.85 &&
          Math.abs(p.y - o.y) < 1.1
        ) {
          o.broken = 13;
          p.v *= p.boost ? 1 : 0.55;
          events.push({ impact: 4, x: o.x, y: o.y + 0.5, z: o.z });
        }
      if (!p.ghost) resolveContact(p, props, map);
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
                Math.floor(
                  Math.random() *
                    (b.last === undefined ? items.length : items.length - 1),
                )) %
              items.length;
            b.last = p.item;
            p.ammo = p.item === 4 ? 20 : p.item === 5 ? 5 : 1;
            break;
          }
      stunts(p, foes, dt);
      act(p, foes);
    }
    // Separate bike centers without pushing jumping riders off course.
    for (let p of players)
      for (let q of players) {
        if (
          p.id >= q.id ||
          p.ghost ||
          q.ghost ||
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
        foes = players.filter(
          (q) =>
            owner &&
            enemy(owner, q) &&
            !q.dead &&
            !q.recovery &&
            !q.ghost &&
            !(b.t === 3 && q.special && q.bike === 0),
        ),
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
      const barrier = obstacles.find(
        (o) =>
          !o.broken &&
          Math.abs(o.x - b.x) < 2 &&
          Math.abs(o.z - b.z) < 0.9 &&
          Math.abs(o.y + 0.6 - b.y) < 1,
      );
      if (barrier) {
        barrier.broken = 13;
        events.push({ impact: 4, x: b.x, y: b.y, z: b.z });
        return false;
      }
      const clone = field.fields.find(
        (f) => f.t === 23 && f.id !== owner.id && dist(f, b) < 2,
      );
      if (clone) {
        clone.life = 0;
        return false;
      }
      if (q) {
        if (q.reflect && t !== 2) {
          b.a += Math.PI;
          b.id = q.id;
          b.x = q.x + Math.sin(b.a) * 2.3;
          b.z = q.z + Math.cos(b.a) * 2.3;
          return true;
        }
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
      if (i >= 0) {
        players.splice(i, 1);
        const nonce = sessions.get(p);
        if (nonce) {
          for (const [key, s] of pending)
            if (s.until < Date.now()) pending.delete(key);
          if (pending.size >= 8) pending.delete(pending.keys().next().value);
          pending.set(nonce, { player: p, until: Date.now() + 20000 });
        }
      }
    },
    state() {
      return {
        code,
        map,
        players,
        shots,
        boxes,
        events: events.splice(0),
        flags: rule === "Flags" ? flags : [],
        ring: rule === "Royale" ? ring : 0,
        lobby,
        obstacles,
        weather,
        remaining,
        fields: field.fields,
        zone,
        bounty,
        rule,
      };
    },
  };
}
