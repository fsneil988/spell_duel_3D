import * as T from 'three';

// Classify visible surfaces with the same camera and depth test as the color pass.
const size=new T.Vector2();
const color=new T.WebGLRenderTarget(1,1),mask=new T.WebGLRenderTarget(1,1);
const world=new T.MeshBasicMaterial({color:0,fog:false,toneMapped:false});
const live=world.clone(),hit=world.clone(),skip=world.clone();
live.color.setHex(0x00ff00);
hit.color.setHex(0xff0000);
skip.visible=false;
const black=new T.Color(0);
const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{wave:{value:new T.Vector4()},frame:{value:color.texture},tags:{value:mask.texture},stepUV:{value:new T.Vector2()}},
  vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;
    uniform sampler2D frame,tags;
    uniform vec2 stepUV;
    uniform vec4 wave;
    float edge(vec2 d){return texture2D(tags,v+stepUV*d).r;}
    void main(){
      gl_FragColor=texture2D(frame,v);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 rgb=gl_FragColor.rgb;
      vec2 tag=texture2D(tags,v).rg;
      float l=dot(rgb,vec3(.2126,.7152,.0722));
      if(tag.r>.5){
        gl_FragColor=vec4(vec3(.015+.88*smoothstep(.16,.97,l)),1.);
      }else{
        float rim=max(max(edge(vec2(1,0)),edge(vec2(-1,0))),max(edge(vec2(0,1)),edge(vec2(0,-1))));
        rim=max(rim,max(max(edge(vec2(.707,.707)),edge(vec2(-.707,.707))),max(edge(vec2(.707,-.707)),edge(vec2(-.707,-.707)))));
        float d=length((v-wave.xy)*vec2(wave.z,1.));
        float fade=1.-smoothstep(wave.w-.05,wave.w+.05,d);
        float crest=1.-smoothstep(0.,.032,abs(d-wave.w));
        vec3 base=mix(rgb,vec3(.24+.66*l+.19*crest),fade*(1.-tag.g));
        gl_FragColor=vec4(mix(base,vec3(1.),rim),1.);
      }
    }`
}));
const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
quad.frustumCulled=false;

export function drawFreeze(renderer,camera,scene,foes,stop){
  renderer.getDrawingBufferSize(size);
  color.setSize(size.x,size.y);
  mask.setSize(size.x,size.y);
  // Project the caster once, then expand in screen-height units regardless of aspect ratio.
  const aspect=size.x/size.y;
  if(!stop.origin){
    const center=stop.caster.clone();
    center.y-=.55;
    center.project(camera);
    stop.origin=new T.Vector2(center.x*.5+.5,center.y*.5+.5).clampScalar(0,1);
  }
  const {x,y}=stop.origin;
  const far=Math.hypot(Math.max(x,1-x)*aspect,Math.max(y,1-y));
  quad.material.uniforms.wave.value.set(x,y,aspect,(far+.1)*Math.min(1,stop.elapsed/.85)-.05);
  const width=Math.max(2,3*renderer.getPixelRatio());
  quad.material.uniforms.stepUV.value.set(width/size.x,width/size.y);
  const roles=new Map([[stop.root,live],[scene.getObjectByName('player-avatar'),live]]);
  for(const f of foes)roles.set(f.body,stop.marked.has(f)?hit:live);
  const saved=[],bg=scene.background,previous=renderer.getRenderTarget();
  function visit(o,role){
    if(!o.visible)return;
    role=roles.get(o)??role;
    if(o.material){
      const m=o.material;
      saved.push([o,m]);
      o.material=!o.isMesh||!m.visible&&!Array.isArray(m)||m.blending===T.AdditiveBlending||
        (m.transparent&&(m.opacity<.5||!m.depthWrite))?skip:role;
    }
    for(const child of o.children)visit(child,role);
  }
  try{
    renderer.setRenderTarget(color);
    renderer.render(scene,camera);
    visit(scene,world);
    scene.background=black;
    renderer.setRenderTarget(mask);
    renderer.render(scene,camera);
  }finally{
    for(const [o,m] of saved)o.material=m;
    scene.background=bg;
    renderer.setRenderTarget(previous);
  }
  renderer.render(quad,screen);
  return true;
}
