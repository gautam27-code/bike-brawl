export const extras = [
  ["Gravity bomb", "orbit", 16, 4],
  ["EMP", "zap", 20, 3],
  ["Blink", "wind", 13, 0],
  ["Ice trail", "snowflake", 3, 5],
  ["Reflect", "shield", 0, 4],
  ["Magnetic hook", "magnet", 36, 0],
  ["Time warp", "timer", 19, 4],
  ["Ghost", "user-round", 0, 4],
  ["Overdrive", "flame", 0, 5],
  ["Thief", "magnet", 16, 0],
  ["Tornado", "wind", 16, 2],
  ["Hologram", "users", 0, 6],
];
export function fieldSystem() {
  const fields = [];
  function put(p, t, life, r, d = 0) {
    fields.push({
      id: p.id,
      t,
      life,
      r,
      x: p.x + Math.sin(p.a) * d,
      y: p.y,
      z: p.z + Math.cos(p.a) * d,
      a: p.a,
    });
  }
  function use(p, t, foes) {
    const [, , r, life] = extras[t - 12] || [];
    const targets = foes.filter(
      (q) => !q.guard && !q.ghost && Math.hypot(p.x - q.x, p.z - q.z) < r,
    );
    const q = targets[0];
    switch (t) {
      case 12:
        put(p, t, life, r, 7);
        break;
      case 13:
        for (const f of targets) f.emp = life;
        break;
      case 14:
        p.x += Math.sin(p.a) * r;
        p.z += Math.cos(p.a) * r;
        break;
      case 15:
        p.frost = life;
        break;
      case 16:
        p.reflect = life;
        break;
      case 17:
        if (q) {
          p.a = Math.atan2(q.x - p.x, q.z - p.z);
          p.boost = Math.min(1.2, Math.hypot(q.x - p.x, q.z - p.z) / 27);
        }
        break;
      case 18:
        for (const f of targets) f.ice = life;
        break;
      case 19:
        p.ghost = life;
        break;
      case 20:
        p.over = p.boost = life;
        break;
      case 21: {
        const victim = targets.find((f) => f.item >= 0);
        if (victim) {
          p.item = victim.item;
          p.ammo = victim.ammo;
          victim.item = -1;
          victim.ammo = 0;
          return true;
        }
        break;
      }
      case 22:
        put(p, t, life, r);
        break;
      case 23:
        put(p, t, life, 1.7, 2);
        break;
    }
    return false;
  }
  function tick(dt, players, damage, enemy) {
    for (let i = fields.length - 1; i >= 0; i--) {
      const f = fields[i],
        owner = players.find((p) => p.id === f.id);
      if ((f.life -= dt) <= 0 || !owner) {
        fields.splice(i, 1);
        continue;
      }
      if (f.t === 23) {
        f.x += Math.sin(f.a) * dt * 12;
        f.z += Math.cos(f.a) * dt * 12;
        if (Math.max(Math.abs(f.x), Math.abs(f.z)) > 83) f.a += Math.PI;
        continue;
      }
      for (const p of players) {
        if (
          !enemy(owner, p) ||
          p.dead ||
          p.guard ||
          p.ghost ||
          p.recovery ||
          Math.abs(p.y - f.y) > 3
        )
          continue;
        const dx = f.x - p.x,
          dz = f.z - p.z,
          d = Math.hypot(dx, dz);
        if (d >= f.r) continue;
        if (f.t === 15) {
          p.slide = 1.8;
          continue;
        }
        if (f.t === 1) {
          damage(p, owner, 32, 1);
          f.life = 0;
          break;
        }
        const v = ((f.t === 12 ? 11 : -24) * dt) / Math.max(d, 1);
        p.x += dx * v;
        p.z += dz * v;
      }
    }
  }
  return { fields, tick, put, use };
}
