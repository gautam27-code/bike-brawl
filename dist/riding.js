import { lanes, vertical, horizontal } from "./routes.js";
export const profiles = [
  ["Phantom", "Hide from enemies and radar", 20, 11, 19, 1, 1, 0.78, 5],
  ["Falcon", "Launch into a nitro sprint", 23, 10, 18, 0.88, 0.96, 0.68, 4],
  ["Titan", "Block incoming damage", 18, 9, 21, 0.9, 1.18, 0.87, 6],
  ["Vortex", "Pull nearby rivals inward", 20, 10, 20, 0.97, 1.08, 0.78, 5],
  ["Nomad", "Full dirt grip and field repair", 17, 12, 21, 1.15, 0.94, 1, 8],
  ["Volt", "Disable nearby weapons", 21, 13, 17, 1.04, 0.92, 0.76, 4],
  ["Mirage", "Deploy a moving double", 20, 12, 20, 1.1, 0.93, 0.72, 6],
  ["Viper", "Slow nearby enemies", 19, 12, 21, 1.06, 1, 0.83, 5],
  ["Reaper", "Heal on every knockout", 20, 11, 18, 1.03, 1.02, 0.86, 12],
  ["Inferno", "Leave burning mines behind", 22, 13, 18, 0.95, 0.92, 0.7, 5],
].map(
  ([name, description, speed, accel, brake, steer, armor, grip, duration]) => ({
    name,
    description,
    speed,
    accel,
    brake,
    steer,
    armor,
    grip,
    duration,
  }),
);
export function ride(p, k, dt, map, rain, botLimit) {
  const spec = profiles[p.bike],
    before = p.v;
  p.dirt = !lanes.some(
    (r) =>
      Math.abs(vertical(p.z, r, map) - p.x) < 5.45 ||
      Math.abs(horizontal(p.x, r, map) - p.z) < 5.45,
  );
  const grip = p.air
    ? 1
    : p.slide
      ? 0.46
      : p.special && p.bike === 4
        ? 1
        : (p.dirt ? spec.grip : 1) * (1 - 0.16 * rain) * (map === 5 ? 0.79 : 1);
  const high = Math.abs(p.v) > 8,
    brake = !!(k & 2),
    gas = !!(k & 1);
  p.drift =
    !p.air &&
    high &&
    Math.abs(p.turn) > 0.58 &&
    (brake || !!(k & 512) || (p.bot && Math.abs(p.turn) > 0.94));
  const trick = k & 512 && !p.drift && high && Math.abs(p.turn) < 0.4;
  p.lift +=
    ((trick ? (brake ? 0.29 : -0.38) : 0) - p.lift) * (1 - Math.exp(-dt * 7));
  p.a +=
    p.turn *
    dt *
    (p.ice ? 0.5 : 2.12 - Math.min(1, Math.abs(p.v) / 20) * 0.68) *
    spec.steer *
    (p.air ? 0.53 : p.drift ? 1.28 : grip);
  const limit = (p.bot ? botLimit : spec.speed) * grip;
  const accel =
    brake && !p.drift
      ? -spec.brake
      : gas
        ? spec.accel * (1 - (0.29 * Math.max(0, p.v)) / spec.speed)
        : p.drift
          ? -p.v * 0.6
          : -p.v * 2.25;
  p.v = Math.max(
    -7,
    Math.min(Math.max(limit, p.v - 10 * dt), p.v + accel * grip * dt),
  );
  if (p.boost) p.v = 27;
  if (p.ice) p.v = Math.min(p.v, 4);
  p.load += (((before - p.v) / dt) * 0.003 - p.load) * (1 - Math.exp(-dt * 10));
  p.slip +=
    ((p.drift ? 0.53 * p.turn : (1 - grip) * p.turn * 0.44) - p.slip) *
    (1 - Math.exp(-dt * 6));
  p.x += Math.sin(p.a - p.slip) * p.v * dt;
  p.z += Math.cos(p.a - p.slip) * p.v * dt;
}
export function charge(p, amount, label) {
  if (p.special || p.ult >= 100) return;
  p.ult = Math.min(100, p.ult + amount);
  p.trick = label;
  p.show = 1;
}
export function stunts(p, foes, dt) {
  if (p.air) p.flight += dt;
  else if (p.flight) {
    if (p.flight > 0.32) charge(p, Math.min(38, 40 * p.flight), "Air time");
    p.flight = 0;
  }
  if (p.drift) charge(p, dt * 11, "Drift");
  else if (Math.abs(p.lift) > 0.2 && p.v > 8)
    charge(p, dt * 8, p.lift > 0 ? "Stoppie" : "Wheelie");
  if (
    !p.near &&
    p.v > 10 &&
    foes.some((q) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      return (
        d > 1.4 &&
        d < 3.2 &&
        Math.abs(q.y - p.y) < 1 &&
        Math.cos(q.a - p.a) < 0.45
      );
    })
  ) {
    p.near = 2;
    charge(p, 16, "Close pass");
  }
}
