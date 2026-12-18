// Keep full precision on the host. Send only the fields that affect presentation.
const internal = new Set([
  "tap",
  "flight",
  "near",
  "zoneTime",
  "survival",
  "lastFoe",
  "strike",
  "last",
  "trail",
]);
function publicPose(p) {
  const copy = {};
  for (const [k, v] of Object.entries(p)) {
    if (internal.has(k)) continue;
    copy[k] = typeof v === "number" ? Math.round(v * 1000) / 1000 : v;
  }
  return copy;
}
export function snapshot(s) {
  return {
    ...s,
    players: s.players.map(publicPose),
    boxes: s.boxes.map(publicPose),
    shots: s.shots.map(publicPose),
    fields: s.fields.map(publicPose),
    obstacles: s.obstacles.map(publicPose),
  };
}
