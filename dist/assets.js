import { runningGear } from "./wheels.js";
import * as T from "./three.js";
import { GLTFLoader } from "./GLTFLoader.js";
const loader = new GLTFLoader(),
  cache = new Map();
export function asset(i) {
  if (!cache.has(i))
    cache.set(
      i,
      loader
        .loadAsync("model" + i + ".glb")
        .then(({ scene }) => {
          let o = scene.getObjectByProperty("isMesh", true);
          let g = o.geometry;
          g.computeBoundingBox();
          const center = g.boundingBox.getCenter(new T.Vector3());
          if (i !== 10) g.translate(-center.x, -g.boundingBox.min.y, -center.z);
          g.computeBoundingBox();
          o.material.side = T.DoubleSide;
          if (o.material.map) o.material.map.anisotropy = 4;
          o.material.envMapIntensity = 0.57;
          return o;
        })
        .catch((e) => {
          cache.delete(i);
          throw e;
        }),
    );
  return cache.get(i);
}
const V = (...args) => new T.Vector3(...args);
const smooth = T.MathUtils.smoothstep;
// Retain the texture's luminance, wear and neutral metal when changing the paint.

let decal;
function racePatch() {
  if (decal) return decal;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#eeeae2";
  g.textAlign = "center";
  g.font = "italic 900 57px Arial";
  g.fillText("APEX", 256, 64);
  g.fillRect(163, 74, 186, 4);
  g.font = "bold 21px Arial";
  g.fillText("R A C I N G", 256, 107);
  g.font = "italic 900 142px Arial";
  g.fillText("07", 256, 235);
  decal = new T.CanvasTexture(c);
  decal.anisotropy = 4;
  return decal;
}
function paint(source, color, cloth = false, wheel = null, style = {}) {
  let m = source.clone();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.helmetTint = { value: new T.Color(style.helmet || color) };
    shader.uniforms.decalMode = { value: style.decal || 0 };
    shader.uniforms.patchTex = { value: racePatch() };
    shader.uniforms.axleData = { value: wheel?.axles || new T.Vector3() };
    shader.uniforms.spin = wheel?.spin || { value: 0 };
    shader.uniforms.livery = { value: new T.Color(color) };
    shader.uniforms.isSuit = { value: cloth ? 1 : 0 };
    shader.vertexShader =
      "varying vec3 garment;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n garment=position;",
      );
    shader.fragmentShader =
      "uniform vec3 helmetTint;uniform float decalMode;uniform sampler2D patchTex;uniform vec3 axleData;uniform float spin;uniform vec3 livery;uniform float isSuit; varying vec3 garment;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 vec3 base=diffuseColor.rgb;
 float hi=max(max(base.r,base.b),base.g),lo=min(min(base.r,base.b),base.g);
 float mask=smoothstep(.21,.52,(hi-lo)/max(.04,hi))*smoothstep(.04,.16,hi);
 diffuseColor.rgb=mix(base,livery*hi*.77+base*.055,mask*.92);

 if(isSuit<.5){
   diffuseColor.rgb*=mix(.67,.52,mask);
   if(garment.y<.53&&abs(garment.z)>.43)diffuseColor.rgb*=.36;
 }else{
 float x=abs(garment.x),y=garment.y;

 float panel=smoothstep(.109,.171,x)*(1.-smoothstep(.212,.29,x));

 diffuseColor.rgb=mix(vec3(.011,.014,.021)+base*.047,diffuseColor.rgb*.54,panel);
 if(y>.559)diffuseColor.rgb=mix(base*.082,livery*.34,mask*.72);
 if(y<-.145)diffuseColor.rgb*=.65;
 float band=y-.37-x*.43;
 float seam=1.-smoothstep(.013,.018,abs(band));
 float leather=1.-smoothstep(.0,.012,band);
 float inset=smoothstep(.06,.14,x)*smoothstep(.005,.055,y);
 if(y<.54&&x<.222){
 diffuseColor.rgb=mix(diffuseColor.rgb,base*.075+vec3(.008,.009,.014),leather*(1.-.69*inset));

 diffuseColor.rgb+=seam*vec3(.28);
 if(garment.z<-.035&&y>.1&&y<.366){
   vec2 label=vec2(.5-garment.x/.35,(y-.1)/.266);
   float ink=texture2D(patchTex,label).a;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.86,.79),ink);
 }
 if(y>-.003&&y<.085)diffuseColor.rgb*=.44+.24*cos(garment.y*540.);
 if(x>.16&&y>.18&&y<.48)diffuseColor.rgb*=.48;

 if(abs(y-.042)<.014)diffuseColor.rgb+=vec3(.54);
 }

 if(x>.224&&y<.23)diffuseColor.rgb*=.23;
 if(x>.22&&y>.28&&y<.34)diffuseColor.rgb*=.14;
 if(x>.22&&abs(y-.3)<.006)diffuseColor.rgb+=.47;
 if(y<-.34&&y>-.58)diffuseColor.rgb*=.71+.235*cos(y*204.);
 if(y<-.6&&abs(y+.71)<.012)diffuseColor.rgb+=livery*.39;

 if(y>.61&&x<.185&&garment.z<0.){
 diffuseColor.rgb*=.31;
 if(x<.017||abs(x-.097)<.006)diffuseColor.rgb+=livery*.39;
 }
 }
 `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
  #include <roughnessmap_fragment>
  if(isSuit<.5&&decalMode>.5){
 float stripe=abs(fract((garment.y+garment.z*.45)*4.)-.5);
 float ink=decalMode<1.5?1.-smoothstep(.045,.068,stripe):step(.5,fract(10.*garment.y+floor(20.*garment.z)*.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86),ink*mask*.82);
 }
 float helmet=smoothstep(.569,.61,garment.y)*isSuit;
  float visor=helmet*smoothstep(.055,.096,garment.z)*smoothstep(.698,.728,garment.y)*(1.-smoothstep(.8,.832,garment.y));
  if(isSuit>.5){

 float fold=sin(garment.y*186.+5.*sin(garment.x*49.)+garment.z*29.);
 float bend=1.-smoothstep(.018,.095,min(abs(garment.y-.18),abs(garment.y+.482)));
 float weave=sin(garment.x*313.)*sin(garment.y*342.);
 roughnessFactor=mix(.475+.095*bend*fold+.053*weave,.17,helmet)-.074*visor;
 diffuseColor.rgb*=1.+bend*fold*.21;

   diffuseColor.rgb=mix(diffuseColor.rgb,helmetTint*.49,helmet*mask);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.012,.019),visor*.85);
   float dots=sin(garment.x*685.)*sin(garment.y*690.);
   diffuseColor.rgb*=1.+dots*.08*(1.-helmet)*(1.-smoothstep(.001,.006,fwidth(garment.y)));
  }else{
   roughnessFactor=mix(.38,.155,mask);

   vec2 d=vec2(garment.z*1.12-(garment.z>0.?axleData.y:axleData.x),garment.y*axleData.z-.319);
   float radius=length(d), lateral=abs(garment.x);
   if(garment.y<.26)roughnessFactor=.74;
   if(radius>.248&&radius<.353&&lateral<.128&&hi<.31){
     float cycle=atan(d.y,d.x)+spin;
     float tread=abs(fract(cycle*4.456+lateral*4.7)-.5);
     float lines=(1.-smoothstep(.032,.09,tread))*smoothstep(.012,.035,lateral);
     float grain=sin(cycle*362.)*sin(garment.x*464.);
     float detail=1.-smoothstep(.009,.032,fwidth(cycle));
     diffuseColor.rgb=(base*.23+vec3(.008,.009,.011))*(1.-detail*(.79*lines+.098*grain));
     roughnessFactor=.78;
   }
   if(garment.y<.6&&radius<.236&&lateral<.125&&hi>.15)diffuseColor.rgb*=.21;
   if(mask>.45&&lateral>.15&&garment.y>.34&&garment.y<.81){
     float band=garment.y-.47*garment.z;
     if(band<.385)diffuseColor.rgb*=.105;
     if(abs(band-.417)<.008)diffuseColor.rgb=vec3(.65,.7,.74);
   }

  }
  `,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `
  #include <metalnessmap_fragment>
  metalnessFactor=isSuit>.5?.12*helmet+.63*visor:mix(.33,.53,mask);
  `,
      );
  };
  m.roughness = cloth ? 0.64 : 0.35;
  m.envMapIntensity = cloth ? 0.78 : 1.04;
  return m;
}
// Linear blend skinning with independent bone transforms for a motion-controlled racer.
function rig(src, origins, assign, material) {
  let geo = src.geometry.clone(),
    P = geo.attributes.position,
    indices = [],
    weights = [];
  for (let j = 0; j < P.count; j++) {
    let [a, b = a, t = 0] = assign(P.getX(j), P.getY(j), P.getZ(j));
    indices.push(a, b, 0, 0);
    weights.push(1 - t, t, 0, 0);
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  let mesh = new T.SkinnedMesh(geo, material);
  let bones = origins.map((pos) => {
    let b = new T.Bone();
    b.position.copy(pos);
    mesh.add(b);
    return b;
  });
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  return {
    mesh,
    bones,
    dispose() {
      mesh.removeFromParent();
      mesh.skeleton.dispose();
      geo.dispose();
      material.dispose();
    },
  };
}
const seats = [0.93, 1.18, 0.76, 0.8, 0.93, 0.88, 0.91, 0.82, 0.89, 0.96];
const heights = [1.04, 0.94, 1.11, 1.07, 0.99, 1.06, 1, 0.99, 0.99, 1.01];
const grips = [
  [0.31, 1.03, 0.31],
  [0.33, 1.12, 0.35],
  [0.255, 0.98, 0.35],
  [0.345, 1.06, 0.24],
  [0.34, 1.19, 0.27],
  [0.34, 1.12, 0.29],
  [0.35, 1.16, 0.3],
  [0.32, 1.08, 0.22],
  [0.37, 1.25, 0.29],
  [0.36, 1.09, 0.41],
];
export function motor(src, n, color, style) {
  let h = heights[n],
    bb = src.geometry.boundingBox;
  let axles = [-1, 1].map((sign) => {
    let a = src.geometry.attributes.position,
      sum = 0,
      count = 0;
    for (let j = 0; j < a.count; j++)
      if (a.getY(j) < 0.055 && sign * a.getZ(j) > 0.25) {
        sum += a.getZ(j);
        count++;
      }
    return V(0, 0.319 / h, count ? sum / count : sign * 0.644);
  });

  const wheel = {
    axles: V(axles[0].z * 1.12, axles[1].z * 1.12, h),
    spin: { value: 0 },
  };
  let bike = rig(
    src,
    [V(), ...axles],
    (x, y, z) => {
      let k = z < 0 ? 0 : 1,
        r = Math.hypot((y - axles[k].y) * h, (z - axles[k].z) * 1.12);
      return [0, 1 + k, Math.abs(x) < 0.118 && r < 0.281 && r > 0.073 ? 1 : 0];
    },
    paint(src.material, color, false, wheel, style),
  );
  bike.mesh.scale.set(1, h, 1.12);

  const rotate = runningGear(bike, n, axles, h);
  bike.seat = seats[n] * h;
  const vertices = src.geometry.attributes.position;
  let tip = -0.58,
    tipY = bike.seat;
  for (let i = 0; i < vertices.count; i++) {
    let z = vertices.getZ(i) * 1.12,
      y = vertices.getY(i) * h;
    if (Math.abs(vertices.getX(i)) < 0.078 && y > bike.seat - 0.11 && z < tip) {
      tip = z;
      tipY = y;
    }
  }
  bike.tail = V(0, tipY, tip);

  bike.grip = V(...grips[n]);
  bike.grip.y *= h;
  bike.grip.z *= 1.12;
  bike.step = (v, turn, dt) => {
    wheel.spin.value = (wheel.spin.value + (v * dt) / 0.319) % (Math.PI * 2);
    rotate(wheel.spin.value, turn);
  };
  return bike;
}
export function pilot(src, bike, n, color, style) {
  let base = V(0, -0.074, 0),
    neck = V(0, 0.562, 0.005),
    origins = [base, neck];
  for (let i of [-1, 1])
    origins.push(
      V(i * 0.212, 0.466, 0),
      V(i * 0.302, 0.185, 0),
      V(i * 0.333, -0.078, 0.048),
      V(i * 0.103, -0.084, 0),
      V(i * 0.149, -0.486, 0),
      V(i * 0.174, -0.855, -0.041),
    );
  let person = rig(
    src,
    origins,
    (x, y, z) => {
      let k = x < 0 ? 2 : 8,
        ax = Math.abs(x);
      if (y > 0.51 && ax < 0.183) return [0, 1, smooth(y, 0.51, 0.61)];
      if (y > -0.227 && ax > (y > 0.34 ? 0.192 : y > 0.23 ? 0.205 : 0.227)) {
        if (y > 0.32) return [k, 0, smooth(y, 0.37, 0.53)];
        if (y > 0.012) return [k + 1, k, smooth(y, 0.118, 0.249)];
        return [k + 2, k + 1, smooth(y, -0.114, -0.024)];
      }
      if (y > 0.004) return [0];
      if (y > -0.27) return [k + 3, 0, smooth(y, -0.144, 0.004)];
      if (y > -0.684) return [k + 4, k + 3, smooth(y, -0.55, -0.41)];
      return [k + 5, k + 4, smooth(y, -0.883, -0.766)];
    },
    paint(src.material, color, true, null, style),
  );
  const b = person.bones;
  tailor(person);
  function limb(k, a, end) {
    let srcDir = origins[k + 1].clone().sub(origins[k]),
      dst = end.clone().sub(a);
    b[k].position.copy(a);
    b[k].scale.y = dst.length() / srcDir.length();
    srcDir.y *= b[k].scale.y;
    b[k].quaternion.setFromUnitVectors(srcDir.normalize(), dst.normalize());
  }

  person.stand = (time) => {
    const breath = Math.sin(time * 1.8) * 0.005;
    b[0].rotation.set(0.046 + breath, 0.065, -0.039);
    b[0].position.set(-0.014, base.y + breath, 0);
    b[1].position.set(0.01, neck.y + breath, 0.03);
    b[1].rotation.set(
      0.064 + 0.038 * Math.sin(time * 0.96),
      -0.13 + 0.18 * Math.sin(time * 0.61),
      0.035,
    );
    for (let i of [-1, 1]) {
      let k = i < 0 ? 2 : 8;
      const shoulder = V(i * 0.211, 0.46 + breath, 0.021 - i * 0.02);
      const elbow = V(i * 0.299, 0.181, -0.027);
      const hand = V(i * 0.262, -0.08, 0.094 + i * 0.033);
      limb(k, shoulder, elbow);
      limb(k + 1, elbow, hand);
      b[k + 2].position.copy(hand);
      b[k + 2].rotation.x = -0.24;
      const hip = V(i * 0.102 - 0.014, -0.084, 0),
        knee = V(i * 0.145, -0.486, 0.02 + i * 0.04),
        ankle = V(i * 0.19, -0.855, -0.041 + i * 0.093);
      limb(k + 3, hip, knee);
      limb(k + 4, knee, ankle);
      b[k + 5].position.copy(ankle);
      b[k + 5].rotation.y = i * 0.14;
    }
  };
  person.pose = (turn, speed, phase, side, slash) => {
    let stand = Math.sin(phase * Math.PI) ** 0.8,
      kick = smooth(phase, 0.18, 0.47) * (1 - smooth(phase, 0.56, 0.94)),
      sport = [0, 1, 6, 9].includes(n);
    let angle = ((sport ? 0.787 : 0.44) + 0.156 * speed) * (1 - 0.72 * stand);
    const breath = 0.006 * Math.sin(performance.now() * 0.003 + n);
    let hip = V(
      -turn * 0.055 + 0.047 * side * stand,
      bike.seat + 0.09 + breath + stand * 0.234,
      -0.311 - 0.02 * speed,
    );
    b[0].position.copy(hip);
    b[0].rotation.set(
      angle,
      0.2 * stand * side,
      turn * 0.14 - side * stand * 0.2,
    );
    const torso = (p) =>
      p.clone().sub(base).applyQuaternion(b[0].quaternion).add(hip);
    b[1].position.copy(torso(neck));
    b[1].rotation.set(0.079 + breath * 2, -turn * 0.42, -turn * 0.24);
    for (let i of [-1, 1]) {
      let k = i < 0 ? 2 : 8,
        shoulder = torso(origins[k]),
        hand = bike.grip.clone();
      hand.x *= i;
      hand.z -= 0.058;
      hand.y += 0.025;
      if (i === 1) hand.add(V(0.27 * slash, 0.22 * slash, -0.14 * slash));
      let elbow = shoulder
        .clone()
        .lerp(hand, 0.51)
        .add(V(i * 0.085, -0.114, -0.074));
      limb(k, shoulder, elbow);
      limb(k + 1, elbow, hand);
      b[k + 2].position.copy(hand);
      b[k + 2].rotation.x = -0.56;
      let drop = Math.max(0, -i * turn) * (1 - stand),
        extension = i === -side ? kick : 0;
      let pelvis = hip.clone().add(V(i * 0.116, 0, 0));
      let ankle = V(
        i * (0.224 + 0.207 * drop),
        0.354 +
          Math.max(0, bike.seat - 0.93) * 0.62 -
          (0.21 - 0.2 * speed) * drop,
        -0.227 + 0.256 * drop,
      );
      ankle.lerp(V(i * 1.005, 1.12, 0.054), extension);
      let knee = pelvis.clone().lerp(ankle, 0.5);
      let bend = Math.sqrt(
        Math.max(0.002, 0.432 ** 2 - pelvis.distanceToSquared(ankle) / 4),
      );
      knee.addScaledVector(V(i * (0.31 + 0.42 * drop), 0, 1).normalize(), bend);
      limb(k + 3, pelvis, knee);
      limb(k + 4, knee, ankle);
      b[k + 5].position.copy(ankle);
      b[k + 5].rotation.set(
        0.22 * (1 - drop),
        i * 0.25 * drop,
        i * extension * 1.35,
      );
    }
  };
  return person;
}

const guardShell = new T.MeshStandardMaterial({
  color: 0x15191d,
  roughness: 0.42,
  metalness: 0.26,
});
const ridgeMaterial = new T.MeshStandardMaterial({
  color: 0x383b41,
  roughness: 0.53,
  metalness: 0.22,
});
const guardShape = new T.SphereGeometry(1, 18, 12);
function tailor(person) {
  const b = person.bones;
  function pad(bone, x, y, z, w, h, d, material = guardShell) {
    const pad = new T.Mesh(guardShape, material);
    pad.position.set(x, y, z);
    pad.scale.set(w, h, d);
    bone.add(pad);
    return pad;
  }
  for (let side of [-1, 1]) {
    const k = side < 0 ? 2 : 8;
    pad(b[k], side * 0.052, -0.026, 0, 0.05, 0.077, 0.081).rotation.z =
      -side * 0.33;
    pad(b[k + 1], side * 0.028, 0, -0.029, 0.053, 0.073, 0.055);
    pad(b[k + 4], side * 0.044, 0.004, 0.04, 0.066, 0.086, 0.059);
    pad(b[k + 5], side * 0.04, 0.018, 0, 0.023, 0.038, 0.036, ridgeMaterial);
    pad(b[1], side * 0.126, 0.18, 0.015, 0.011, 0.023, 0.024, ridgeMaterial);
    pad(b[1], side * 0.026, 0.336, 0.051, 0.014, 0.011, 0.056).rotation.x =
      0.25;
  }
  pad(b[0], 0, 0.473, -0.123, 0.09, 0.113, 0.052);
  for (let i = 0; i < 4; i++)
    pad(b[0], 0, 0.438 + 0.021 * i, -0.174, 0.06, 0.004, 0.004, ridgeMaterial);
}
