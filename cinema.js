import * as T from "./three.js";

// Render the world in linear light. The HUD stays outside the lens pass.
export function lens(renderer, garage = false, warm = 0) {
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  const uniforms = {
    frameTex: { value: frame.texture },
    depthMap: { value: frame.depthTexture },
    pixel: { value: new T.Vector2() },
    clipRange: { value: new T.Vector2() },
    warm: { value: warm },
    focus: { value: 0 },
    portrait: { value: 0 },
    time: { value: 0 },
    studio: { value: +garage },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 st;
 uniform sampler2D frameTex,depthMap;
 uniform vec2 pixel,clipRange;
 uniform float warm,focus,portrait,time,studio;
 float distanceAt(vec2 p){
 float z=texture2D(depthMap,p).r;
 return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
 }
 vec3 readColor(vec2 p,float level){return textureLod(frameTex,p,level).rgb;}
 vec3 highlight(vec3 c){return c*smoothstep(.56,1.55,max(c.r,max(c.g,c.b)));}
 void main(){
 float depth=distanceAt(st);
 float falloff=smoothstep(1.2,6.,depth-focus);
 float blur=portrait*falloff*mix(1.2,2.55,studio);
 vec3 c=readColor(st,blur);
 // Small screen-space contact shadows only on nearby surfaces.
 if(depth<35.){
 float occlusion=0.;
 vec2 delta=pixel*clamp(65./depth,2.,14.);
 for(int i=0;i<6;i++){
 float a=float(i)*1.0471976;
 float gap=depth-distanceAt(st+delta*vec2(cos(a),sin(a)));
 occlusion+=smoothstep(.025,.095,gap)*(1.-smoothstep(.13,.62,gap));
 }
 c*=1.-.053*occlusion;
 }
 vec3 bloom=.115*highlight(readColor(st,2.))+.085*highlight(readColor(st,3.6));
 vec2 horizontal=vec2(pixel.x*10.,0.);
 bloom+=.042*(highlight(readColor(st-horizontal,2.8))+highlight(readColor(st+horizontal,2.8)));
 c+=bloom;
 float y=dot(c,vec3(.2126,.7152,.0722));
 // Cool shadows, warm shoulder, soft roll-off in sunlit areas.
 c*=mix(vec3(.84,.991,1.09),mix(vec3(1.08,1.02,.945),vec3(1.17,1.015,.865),warm),smoothstep(.02,.62,y));
 c=mix(vec3(y),c,1.065);
 c=max(vec3(0.),c)*mix(1.03,1.22,studio);
 c=(c*(2.09*c+.17))/(c*(2.18*c+.81)+.26);
 vec2 offset=st-.5;
 c*=1.-(.42+portrait*.31)*dot(offset,offset);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*24.),vec2(.06711,.005837))));
 gl_FragColor.rgb+=(grain-.5)*.012;
 }`,
  });
  const post = new T.Scene(),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  post.add(quad);
  function render(scene, cam, focus, portrait) {
    const { width, height } = renderer.domElement;
    if (width < 1 || height < 1) return;
    frame.setSize(width, height);
    uniforms.pixel.value.set(1 / width, 1 / height);
    uniforms.clipRange.value.set(cam.near, cam.far);
    uniforms.focus.value = focus;
    uniforms.portrait.value = +portrait;
    uniforms.time.value = performance.now() / 1000;
    renderer.setRenderTarget(frame);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(post, cam);
  }
  render.dispose = () => {
    frame.dispose();
    quad.geometry.dispose();
    mat.dispose();
  };
  return render;
}
