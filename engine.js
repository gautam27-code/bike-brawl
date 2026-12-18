// One full four-stroke cycle spans two crank revolutions.
const cylinders = [4, 4, 1, 2, 1, 1, 1, 1, 1, 4];
const limits = [7.2, 11.8, 16.4, 21, Infinity];
export function drive(p, gear = 0) {
  const speed = Math.abs(p.v),
    corner = Math.min(1, Math.abs(p.turn || 0));
  const throttle = (p.v < 0 ? p.keys & 2 : p.keys & 1) || p.boost ? 1 : 0;
  if (p.v < 0) gear = 0;
  else if (speed > limits[gear]) gear++;
  else if (gear && speed < limits[gear - 1] * 0.78) gear--;
  const count = cylinders[p.bike] || 1,
    idle = p.bike === 2 ? 960 : count === 4 ? 1450 : 1280;
  const load = throttle * (1 - 0.47 * corner);
  const revs =
    idle +
    speed *
      [890, 565, 413, 332, 270][gear] *
      (count === 4 ? 1 : p.bike === 2 ? 0.51 : 0.79);
  return {
    gear,
    count,
    rpm: revs * (1 - 0.095 * corner) + load * 460,
    volume:
      (0.21 + Math.min(1, speed / 19) * 0.21 + load * 0.46) *
      (1 - 0.24 * corner),
  };
}
export function engineSound(ctx, out) {
  const gain = (volume = 0) => {
    let g = ctx.createGain();
    g.gain.value = volume;
    return g;
  };
  const filter = (type, freq, q) => {
    let f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  const bus = gain(),
    pipe = filter("lowpass", 400, 0.75),
    resonator = filter("peaking", 175, 1.1);
  resonator.gain.value = 4;
  pipe.connect(resonator).connect(bus).connect(out);

  let gear = 0,
    chosen = -1,
    loops = [],
    pending;
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function prepare(bike) {
    if (bike === chosen) return pending;
    for (const loop of loops) {
      loop.player.stop();
      loop.level.disconnect();
    }
    loops = [];
    chosen = bike;
    pending = Promise.all(
      ["idle", "rev"].map(async (mode) => {
        const res = await fetch("motor" + bike + "-" + mode + ".wav");
        if (!res.ok) throw Error("Missing engine recording");
        return ctx.decodeAudioData(await res.arrayBuffer());
      }),
    )
      .then((buffers) => {
        if (chosen !== bike) return;
        loops = buffers.map((buffer) => {
          const player = ctx.createBufferSource(),
            level = gain();
          player.buffer = buffer;
          player.loop = true;
          player.connect(level).connect(pipe);
          player.start();
          return { player, level };
        });
      })
      .catch((error) => {
        if (chosen === bike) chosen = -1;
        console.warn(error);
      });
    return pending;
  }
  function transient(kind, level = 1) {
    const s = ctx.createBufferSource(),
      f = filter(
        "bandpass",
        kind === "splash" ? 2400 : kind === "shift" ? 680 : 380,
        0.65,
      ),
      g = gain();
    const now = ctx.currentTime,
      d = kind === "shift" ? 0.084 : kind === "splash" ? 0.91 : 0.48;
    s.buffer = noise;
    s.connect(f).connect(g).connect(out);
    f.frequency.exponentialRampToValueAtTime(
      kind === "splash" ? 420 : 73,
      now + d,
    );
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + d);
    s.start(now);
    s.stop(now + d);
  }
  function update(p) {
    let now = ctx.currentTime;
    if (!p || p.dead || p.recovery) {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0, now, 0.026);
      gear = 0;
      return;
    }
    const d = drive(p, gear);
    if (chosen !== p.bike) prepare(p.bike);
    const shifted = d.gear !== gear;
    if (shifted) {
      transient("shift", 0.42);
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0.045, now, 0.012);
    }
    gear = d.gear;
    bus.gain.setTargetAtTime(d.volume, now + (shifted ? 0.047 : 0), 0.043);

    const idle = p.bike === 2 ? 960 : d.count === 4 ? 1450 : 1280;
    const rpmRange = d.count === 4 ? 7000 : p.bike === 2 ? 3700 : 5500;
    const rpm = Math.min(1.15, Math.max(0, (d.rpm - idle) / rpmRange));
    const load = Math.min(1, rpm * 1.16);
    const tuning = [1.03, 1, 0.97, 0.98, 1.12, 0.88, 1.07, 0.82, 1.09, 0.98][
      p.bike
    ];
    const blend = load * load * (3 - 2 * load);
    for (const [index, layer] of loops.entries()) {
      const rate = (index ? 0.74 + rpm * 0.97 : 0.95 + rpm * 1.46) * tuning;
      layer.player.playbackRate.setTargetAtTime(
        rate,
        now,
        shifted ? 0.035 : 0.072,
      );
      layer.level.gain.setTargetAtTime(
        1.13 * Math.sqrt(index ? blend : 1 - blend),
        now,
        0.044,
      );
    }
    pipe.frequency.setTargetAtTime(
      780 + rpm * 5100 + d.volume * 2200,
      now,
      0.061,
    );
  }
  return { update, transient, prepare };
}
