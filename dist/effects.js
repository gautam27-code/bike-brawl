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
  function draw(state, dt, pixel) {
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
      else if ([7, 8, 9].includes(e.type)) {
        const p = state.players.find((p) => p.id === e.id);
        if (p)
          burst(
            -p.x,
            p.y + 0.7,
            p.z,
            e.type === 8 ? [0.16, 1, 0.44] : ice,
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
