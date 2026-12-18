import * as T from "./three.js";
export function atmosphere(scene, sun, map) {
  const { sky, asphalt } = scene.userData,
    day = scene.fog.color.clone(),
    blue = new T.Color(0x23395b),
    gray = new T.Color(0x77899e),
    base = sun.intensity;
  const head = new T.SpotLight(0xffefce, 0, 34, 0.52, 0.65, 1.35);
  scene.add(head, head.target);
  const geo = new T.BufferGeometry(),
    v = new Float32Array(600 * 6);
  for (let i = 0; i < v.length; i += 6) {
    v[i] = Math.random() * 36 - 18;
    v[i + 1] = Math.random() * 18 - 8;
    v[i + 2] = Math.random() * 36 - 18;
  }
  geo.setAttribute("position", new T.BufferAttribute(v, 3));
  const drops = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0xc8e1ff,
      transparent: true,
      depthWrite: false,
    }),
  );
  drops.frustumCulled = false;
  scene.add(drops);
  return ({ weather, remaining }, camera, bike, dt) => {
    if (!weather) return;
    const { rain, night } = weather,
      flash = rain > 0.7 && remaining % 11 < 0.09 ? 0.56 : 0;
    sky.storm.value = rain;
    sky.night.value = night;
    sun.intensity = base * (1 - 0.71 * rain) * (1 - 0.91 * night) + flash;
    scene.environmentIntensity = 0.55 - 0.29 * night;
    scene.fog.density = 0.0076 + 0.011 * rain + 0.003 * night;
    scene.fog.color.copy(day).lerp(gray, rain).lerp(blue, night);
    asphalt.roughness = (map ? 0.81 : 0.56) * (1 - 0.8 * rain);
    asphalt.metalness = 0.28 * rain;
    asphalt.color.setScalar(1 - 0.38 * rain);
    head.intensity = night * 105 + rain * 42;
    head.position.copy(bike.position);
    head.position.y += 1.15;
    head.target.position.copy(bike.position);
    head.target.position.x += Math.sin(bike.rotation.y) * 10;
    head.target.position.z += Math.cos(bike.rotation.y) * 10;
    drops.visible = rain > 0.01;
    drops.material.opacity = 0.28 * rain;
    if (!drops.visible) return;
    drops.position.copy(camera.position);
    for (let i = 0; i < v.length; i += 6) {
      v[i + 1] -= dt * 25;
      if (v[i + 1] < -8) v[i + 1] += 18;
      v[i + 3] = v[i] + 0.06;
      v[i + 4] = v[i + 1] + 0.52;
      v[i + 5] = v[i + 2] + 0.035;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
