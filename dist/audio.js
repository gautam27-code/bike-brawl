import { engineSound } from "./engine.js";
let ctx,
  master,
  engine,
  beat,
  step = 0;
export let enabled = true;
export function init() {
  if (ctx) {
    ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.24 : 0;
  master.connect(ctx.destination);
  engine = engineSound(ctx, master);
  voiceGain = ctx.createGain();
  voiceGain.gain.value = 1.95;
  voiceGain.connect(master);
  clips = lines.map((_, i) =>
    fetch("hindi" + i + ".mp3")
      .then((r) => {
        if (!r.ok) throw Error("Voice unavailable");
        return r.arrayBuffer();
      })
      .then((b) => ctx.decodeAudioData(b))
      .catch(() => null),
  );
}
export function toggle() {
  enabled = !enabled;
  if (ctx) master.gain.value = enabled ? 0.24 : 0;
  if (!enabled) stopVoice();
}
export function tone(f = 490, end = 800, len = 0.13, wave = "sine", vol = 0.5) {
  if (!ctx) return;
  let o = ctx.createOscillator(),
    g = ctx.createGain(),
    now = ctx.currentTime;
  o.type = wave;
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(end, now + len);
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.001, now + len);
  o.connect(g).connect(master);
  o.start();
  o.stop(now + len);
}
let intense = false;
export function speed(v, remaining) {
  intense = remaining < 30 || v?.hit > 0 || v?.special > 0;
  if (!ctx) return;
  engine.update(v);
  if (v === null) {
    stopVoice();
    clearInterval(beat);
    beat = null;
    return;
  }
  beat ??= setInterval(() => {
    let note = [
      110, 110, 165, 220, 98, 147, 196, 147, 87, 131, 175, 220, 98, 147, 196,
      247,
    ][step++ % 16];
    tone(note, note, 0.26, "triangle", 0.11);
    if (intense) tone(note * 2, note, 0.12, "sawtooth", 0.06);
    if (step % 2 || intense) tone(120, 29, 0.2, "sine", 0.18);
  }, 212);
}
const lines =
  "ये माराआआ|कौन है बे|रुक रुक रुक|आजा आजा|अब तो तू गया|हा हा हा हा हा हा|ड्रूम ड्रूम|चाय पियो बिस्किट खाओ|ख़तम भाई ख़तम|तेरा टायर घूम रहा है|धीमे बेटा धीमे|स्पीड बढ़ा स्पीड|बच्चा है तू मेरा|जय दिवाली|बधाई हो|डूम हूँ मैं|देसी स्पाइडरमून".split(
    "|",
  );

let clips,
  voiceGain,
  speaker,
  previous = -1,
  voiceId = 0;
function stopVoice() {
  voiceId++;
  speaker?.stop();
  speaker = null;
  window.speechSynthesis?.cancel();
}
export async function callout() {
  if (!enabled || !ctx) return;
  stopVoice();
  const token = voiceId;
  let i = Math.floor(Math.random() * (lines.length - (previous >= 0 ? 1 : 0)));
  if (previous >= 0 && i >= previous) i++;
  previous = i;
  const buffer = await clips[i];
  if (!enabled || token !== voiceId) return;
  if (buffer) {
    const src = ctx.createBufferSource();
    speaker = src;
    src.buffer = buffer;
    src.connect(voiceGain);
    src.onended = () => {
      if (speaker === src) speaker = null;
    };
    src.start();
    return;
  }
  if (window.speechSynthesis) {
    const u = new SpeechSynthesisUtterance(lines[i]);
    u.lang = "hi-IN";
    speechSynthesis.speak(u);
  }
}
export function preloadEngine(bike) {
  return engine.prepare(bike);
}
export function effect(kind, volume) {
  engine?.transient(kind, volume);
}
export function spatial(source, listener, hz, end) {
  if (!ctx || !enabled) return;
  const x = source.x - listener.x,
    z = source.z - listener.z,
    d = Math.hypot(x, z);
  if (d > 60) return;
  const o = ctx.createOscillator(),
    pan = ctx.createStereoPanner(),
    g = ctx.createGain(),
    now = ctx.currentTime;
  pan.pan.value =
    (x * Math.cos(listener.a) - z * Math.sin(listener.a)) / Math.max(1, d);
  o.type = "triangle";
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(end, now + 0.38);
  g.gain.value = 0.52 / (1 + d / 8);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  o.connect(g).connect(pan).connect(master);
  o.start();
  o.stop(now + 0.41);
}

const buffers = new Map(),
  voices = new Map();
export function nearby(players, listener) {
  if (!ctx) return;
  const candidates = players
    .filter(
      (p) =>
        p !== listener &&
        !p.dead &&
        !p.recovery &&
        !(p.bike === 0 && p.special),
    )
    .map((p) => ({ p, d: Math.hypot(p.x - listener.x, p.z - listener.z) }))
    .filter((v) => v.d < 36)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  for (const [id, v] of voices)
    if (!candidates.some((c) => c.p.id === id)) {
      voices.delete(id);
      v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      v.src?.stop(ctx.currentTime + 0.18);
    }
  for (const { p, d } of candidates) {
    if (!voices.has(p.id)) {
      const g = ctx.createGain(),
        pan = ctx.createStereoPanner(),
        v = { g, pan };
      voices.set(p.id, v);
      g.connect(pan).connect(master);
      if (!buffers.has(p.bike))
        buffers.set(
          p.bike,
          fetch("motor" + p.bike + "-rev.wav")
            .then((r) => r.arrayBuffer())
            .then((b) => ctx.decodeAudioData(b))
            .catch(() => null),
        );
      buffers.get(p.bike).then((buffer) => {
        if (!buffer || voices.get(p.id) !== v) return;
        const src = (v.src = ctx.createBufferSource());
        src.buffer = buffer;
        src.loop = true;
        src.connect(g);
        src.start();
      });
    }
    const { src, g, pan } = voices.get(p.id),
      now = ctx.currentTime;
    pan.pan.setTargetAtTime(
      ((p.x - listener.x) * Math.cos(listener.a) -
        (p.z - listener.z) * Math.sin(listener.a)) /
        Math.max(1, d),
      now,
      0.04,
    );
    g.gain.setTargetAtTime(0.42 * (1 - d / 36) ** 2, now, 0.05);
    src?.playbackRate.setTargetAtTime(0.55 + Math.abs(p.v) * 0.036, now, 0.05);
  }
}
