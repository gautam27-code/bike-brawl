import * as T from "./three.js";
export function surface(time, warm, sea = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, warm: { value: warm }, sea: { value: +sea } },
    vertexShader: `
 uniform float time,sea;
 varying vec3 world;
 varying float bank;
 void main(){
 world=position;
 bank=abs(uv.y*2.-1.)*(1.-sea);
 world.y+=.045*sin(position.x*1.7+time*2.1+position.z)*cos(position.z*3.1+time);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
    fragmentShader: `
 uniform float time,warm,sea;
 varying vec3 world; varying float bank;
 float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float waves(vec2 p){
 vec2 q=p*vec2(1.,2.4)+vec2(time*1.42,time*.32);
 return noise(q)*.54+noise(q*2.3-vec2(time*.8,time))*.31+noise(p*7.+time*2.)*.15;
 }
 void main(){
 vec2 p=world.xz;
 float w=waves(p);
 vec3 n=normalize(vec3(w-waves(p+vec2(.07,0)),.44,w-waves(p+vec2(0,.07))));
 vec3 eye=normalize(cameraPosition-world),r=reflect(-eye,n);
 float fres=.06+.88*pow(1.-max(dot(eye,n),0.),3.);
 vec3 sky=mix(vec3(.63,.84,.96),vec3(1.,.64,.36),warm);
 vec3 reflected=mix(vec3(.053,.11,.087),sky,smoothstep(-.12,.27,r.y+.13*noise(r.xz*24.)));
 vec3 water=mix(vec3(.006,.075,.088),vec3(.079,.38,.31),smoothstep(.25,1.,bank)*.82+w*.18);
 vec3 color=mix(water,reflected,fres);
 float glint=max(dot(r,normalize(mix(vec3(-42.,55.,-30.),vec3(-53.,23.,-34.),warm))),0.);
 color+=vec3(1.,.83,.6)*(pow(glint,240.)*3.+pow(glint,27.)*.27);
 float foam=smoothstep(.79,1.,bank+.16*(w-.47))*smoothstep(.32,.67,w);
 color=mix(color,vec3(.79,.94,.92),foam);
 color=mix(color,sky,1.-exp(-.000042*dot(cameraPosition-world,cameraPosition-world)));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
  });
}
// Bend the crown while keeping the root fixed. Tint individual tree instances.
export function foliage(src, height, time) {
  const m = src.clone();
  m.roughness = 1;
  m.metalness = 0;
  m.envMapIntensity = 0.16;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.uniforms.treeHeight = { value: height };
    shader.vertexShader =
      "uniform float time,treeHeight;varying float crown;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 crown=clamp(position.y/treeHeight,0.,1.);
 float phase=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23;
 transformed.x+=treeHeight*crown*crown*(.012*sin(time*1.65+phase)+.003*sin(4.*time+position.z*12.));
 transformed.z+=treeHeight*crown*crown*.008*cos(time*1.25+phase);`,
      );
    shader.fragmentShader =
      "varying float crown;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 diffuseColor.rgb*=mix(vec3(.34,.36,.27),vec3(.98,1.08,.69),crown);
 `,
      );
  };
  return m;
}
