import * as T from "./three.js";
// A pair of camera-facing ribbons follows the actual exhaust path in world space.
export function trail(scene, color) {
  const N = 80,
    history = [],
    geo = new T.BufferGeometry(),
    verts = new T.BufferAttribute(new Float32Array(N * 6), 3),
    uv = new T.BufferAttribute(new Float32Array(N * 4), 2),
    idx = [];
  for (let i = 2; i < 2 * N; i += 2) idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
  geo.setIndex(idx);
  geo.setAttribute("position", verts);
  geo.setAttribute("uv", uv);
  let mat = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) }, power: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;uniform vec3 tint;uniform float power;void main(){float r=abs(2.*v.x-1.);float core=exp(-100.*r*r);float glow=exp(-4.8*r*r);gl_FragColor=vec4(vec3(core*.94)+(.12+tint)*glow*1.2,power*pow(max(0.,1.-v.y),1.5));}",
  });
  let m = new T.Mesh(geo, mat);
  m.frustumCulled = false;
  scene.add(m);
  let temp = new T.Vector3(),
    axis = temp.clone(),
    view = temp.clone(),
    previous = temp.clone();
  return {
    dispose() {
      scene.remove(m);
      geo.dispose();
      mat.dispose();
    },
    step(point, cam, dt, v, boost) {
      for (let node of history) node.age += dt;
      if (history.length && history[0].p.distanceTo(point) > 7)
        history.length = 0;
      if (v > 1) history.unshift({ p: point, age: 0 });
      while (history.length > N || history.at(-1)?.age > 0.95) history.pop();
      m.visible = history.length > 1;
      if (!m.visible) return;
      mat.uniforms.power.value = boost ? 1.55 : 1;
      history.forEach(({ p, age }, i) => {
        axis.subVectors(
          history[Math.max(0, i - 1)].p,
          history[Math.min(i + 1, history.length - 1)].p,
        );
        view.subVectors(cam.position, p);
        axis
          .cross(view)
          .normalize()
          .multiplyScalar(
            (boost ? 0.42 : 0.26) *
              (1 - 0.68 * age) *
              Math.min(1, 0.28 + age * 12),
          );
        if (i && previous.dot(axis) < 0) axis.negate();
        if (i) axis.lerp(previous, 0.24);
        previous.copy(axis);
        for (let j = 0; j < 2; j++) {
          temp.copy(p).addScaledVector(axis, j ? 1 : -1);
          verts.setXYZ(i * 2 + j, temp.x, temp.y, temp.z);
          uv.setXY(i * 2 + j, j, age / 0.95);
        }
      });
      geo.setDrawRange(0, (history.length - 1) * 6);
      verts.needsUpdate = uv.needsUpdate = true;
    },
  };
}
