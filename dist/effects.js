import * as T from "./three.js";
// Single dynamic particle batch. Positive opacity is luminous, negative is smoke.
export function effects(scene) {
  const capacity = 2400,
    geo = new T.BufferGeometry();
  function buffer(name, n) {
    const a = new T.BufferAttribute(new Float32Array(capacity * n), n).setUsage(
      T.DynamicDrawUsage,
    );
    geo.setAttribute(name, a);
    return a;
  }
  const pos = buffer("position", 3),
    tint = buffer("tint", 3),
    params = buffer("params", 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { pixel: { value: 600 } },
    vertexShader: `
 uniform float pixel;
 attribute vec3 tint;
 attribute vec2 params;
 varying vec3 col;
 varying float power;
 void main(){
 vec4 v=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(pixel*params.x/max(.2,-v.z),1.,192.);
 col=tint;power=params.y*smoothstep(.3,1.,-v.z);
 }`,
    fragmentShader: `
 varying vec3 col;
 varying float power;
 void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float a=max(0.,1.-dot(p,p));
 float strength=a*a*abs(power);
 gl_FragColor=vec4(col*strength,power<0.?strength:0.);
 }`,
  });
  const cloud = new T.Points(geo, material);
  cloud.frustumCulled = false;
  cloud.renderOrder = 4;
  scene.add(cloud);
  let particles = [],
    count = 0;
  function point(x, y, z, size, color, opacity) {
    if (count >= capacity) return;
    pos.setXYZ(count, x, y, z);
    tint.setXYZ(count, ...color);
    params.setXY(count++, size, opacity);
  }
  const ember = [1, 0.22, 0.022],
    hot = [1, 0.82, 0.36],
    ice = [0.27, 0.84, 1],
    plasma = [0.64, 0.24, 1],
    mist = [0.74, 0.89, 0.94],
    ash = [0.16, 0.14, 0.13];
  const rand = () => Math.random() - 0.5;
  const light = new T.PointLight(0xff721a, 0, 6);
  scene.add(light);
  function burst(x, y, z, color, wet = false, ring = false) {
    let n = ring ? 96 : wet ? 85 : 45;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2,
        v = ring ? 20 : Math.random() * (wet ? 4.3 : 8);
      let smoke = !wet && !ring && i % 5 === 0;
      particles.push({
        x,
        y,
        z,
        vx: Math.sin(a) * v,
        vy: ring ? 0 : smoke ? 3 : Math.random() * (wet ? 6.7 : 8),
        vz: Math.cos(a) * v,
        gravity: ring || smoke ? 0 : 17,
        size: ring
          ? 0.56
          : smoke
            ? 1.6
            : wet
              ? 0.09 + Math.random() * 0.43
              : i % 3
                ? 0.15
                : 1.13,
        color: smoke ? ash : wet ? mist : color,
        opacity: smoke ? -0.74 : wet ? -0.92 : 1.25,
        age: 0,
        life: ring ? 0.82 : smoke ? 1.04 : 0.22 + Math.random() * 0.61,
      });
    }
    if (particles.length > 1200) particles.splice(0, particles.length - 1200);
  }
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(0.2, 0.96),
    new T.MeshBasicMaterial({
      color: 0x0c1017,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    200,
  );
  marks.frustumCulled = false;
  marks.count = 0;
  scene.add(marks);
  let nextMark = 0,
    stamp = 0;
  const stampMesh = new T.Object3D();
  function draw(state, dt, pixel) {
    stamp += dt;
    const lay = stamp > 0.042;
    if (lay) stamp = 0;
    count = 0;
    material.uniforms.pixel.value = pixel;
    light.intensity *= Math.exp(-dt * 9);
    for (let b of state.shots) {
      let { t, y, z } = b,
        x = -b.x,
        dx = Math.sin(b.a),
        dz = -Math.cos(b.a);
      if (t === 2) {
        point(x, y - 0.48, z, 0.48, [1, 0.035, 0.01], 1);
        continue;
      }
      let color = t === 0 ? ice : t === 10 ? plasma : t === 4 ? hot : ember;
      let r = t === 4 ? 0.17 : t === 3 ? 0.29 : t === 11 ? 0.38 : 0.83;
      if (t === 1) {
        light.position.set(x, y, z);
        light.intensity = 6 + Math.random() * 3;
      }
      point(x, y, z, r * 3, color, 0.38);
      for (let j = 0; j < (t === 4 ? 9 : 42); j++) {
        let u = j / (t === 4 ? 9 : 42),
          d = u * (t === 4 ? 1.5 : t === 3 ? 5 : t === 1 ? 4 : 3),
          scatter = t === 4 ? 0 : r * (0.19 + u);
        let smoke = (t === 3 || t === 1) && u > 0.58;
        point(
          x + dx * d + rand() * scatter,
          y + rand() * scatter + (smoke ? u * u * 0.57 : 0),
          z + dz * d + rand() * scatter,
          smoke ? 0.52 + u : r * (1 - u) * (0.68 + Math.random()),
          smoke ? ash : u < 0.16 ? hot : color,
          smoke ? -0.18 * (1 - u) : (1 - u) * 0.85,
        );
      }
    }
    for (let p of state.players)
      if (p.recovery) {
        let r = (2 - p.recovery) * 1.7;
        for (let i = 0; i < 90; i++) {
          let a = i * 0.069813;
          point(
            -p.x + r * Math.cos(a),
            p.waterY + 0.065,
            p.z + r * Math.sin(a),
            0.24,
            mist,
            -0.44 * p.recovery,
          );
        }
      }
    for (const p of state.players) {
      if (p.dead || p.recovery || p.air || (p.bike === 0 && p.special))
        continue;
      if (lay && p.drift && !p.dirt) {
        stampMesh.position.set(
          -p.x + 0.77 * Math.sin(p.a),
          p.y + 0.078,
          p.z - 0.77 * Math.cos(p.a),
        );
        stampMesh.rotation.set(-Math.PI / 2 + p.pitch, -p.a + p.slip, 0, "YXZ");
        stampMesh.updateMatrix();
        marks.setMatrixAt(nextMark, stampMesh.matrix);
        nextMark = (nextMark + 1) % 200;
        marks.count = Math.min(200, marks.count + 1);
        marks.instanceMatrix.needsUpdate = true;
      }
      const smoke = p.hp < 35;
      if (
        (smoke || p.drift || (p.dirt && Math.abs(p.v) > 6)) &&
        particles.length < 380
      ) {
        particles.push({
          x: -p.x + Math.sin(p.a) * 0.8,
          y: p.y + 0.22,
          z: p.z - Math.cos(p.a) * 0.8,
          vx: rand(),
          vy: smoke ? 1.9 : 0.6,
          vz: rand(),
          life: 0.53,
          age: 0,
          gravity: 0,
          size: 0.65,
          opacity: -0.48,
          color: smoke ? ash : p.drift ? mist : [0.42, 0.29, 0.17],
        });
      }
    }
    for (const f of [
      ...(state.markers || []),
      ...(state.fields || []),
      ...(state.zone ? [state.zone] : []),
    ]) {
      if (f.t === 23) continue;
      const color =
        f.kind === "EMP" || f.t === 1
          ? ember
          : f.kind === "Repair"
            ? [0.17, 1, 0.47]
            : f.kind === "Control"
              ? hot
              : f.t === 12
                ? plasma
                : ice;
      const n = f.r > 5 ? 96 : 14;
      for (let i = 0; i < n; i++) {
        let u = i / n,
          a = u * Math.PI * 2 + state.remaining * 1.5,
          r = f.r;
        if (f.t === 12 || f.t === 22)
          r *= 0.6 + 0.4 * Math.sin(3 * a + state.remaining * 6);
        point(
          -f.x + Math.sin(a) * r,
          f.y +
            0.3 +
            (f.t === 1
              ? Math.random()
              : f.t === 22
                ? u * 4
                : Math.sin(a * 6) * 0.12),
          f.z + Math.cos(a) * r,
          f.r > 5 ? 1.6 : 1,
          color,
          0.7,
        );
      }
    }
    for (let e of state.events.splice(0)) {
      if (e.splash) burst(-e.x, e.y, e.z, mist, true);
      else if (e.kill) burst(-e.x, e.y, e.z, ember);
      else if (e.impact !== undefined)
        burst(
          -e.x,
          e.y,
          e.z,
          e.impact === 0 ? ice : e.impact === 10 ? plasma : ember,
        );
      else if (e.type >= 12 || [7, 8, 9].includes(e.type)) {
        const p = state.players.find((p) => p.id === e.id);
        if (p)
          burst(
            -p.x,
            p.y + 0.7,
            p.z,
            e.type === 8
              ? [0.16, 1, 0.44]
              : e.type >= 12
                ? [
                    0.55 + 0.45 * Math.sin(e.type * 4),
                    0.55 + 0.44 * Math.cos(e.type * 2),
                    0.65 + 0.35 * Math.cos(e.type),
                  ]
                : ice,
            false,
            true,
          );
      }
    }
    particles = particles.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;
      p.vy -= dt * p.gravity;
      const u = p.age / p.life;
      point(
        p.x,
        p.y,
        p.z,
        p.size * (p.opacity < 0 ? 1 + u : 1 - u * 0.6),
        p.color,
        p.opacity * (1 - u),
      );
      return true;
    });
    geo.setDrawRange(0, count);
    for (let a of [pos, tint, params]) a.needsUpdate = true;
  }
  return draw;
}
