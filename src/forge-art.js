import * as T from 'three';

export function tower(kind,p,color){
  const group=new T.Group();
  group.position.set(p.x,1.4,p.z);
  const gold=0xdba758,slate=0x302941;
  function part(shape,tint,y,parent=group,lit=false){
    const material=lit?new T.MeshBasicMaterial({color:tint}):
      new T.MeshStandardMaterial({color:tint,metalness:.32,roughness:.44,flatShading:true});
    const node=new T.Mesh(shape,material);
    node.position.y=y;
    parent.add(node);
    return node;
  }
  function tier(top,bottom,h,y,tint,lit=false){
    return part(new T.CylinderGeometry(top,bottom,h,8),tint,y-1.4,group,lit);
  }
  tier(1.32,1.55,.35,.175,slate);
  tier(1.33,1.35,.08,.39,gold);
  tier(.93,1.23,.36,.6,slate);
  tier(.93,.94,.08,.81,color,true);
  tier(.8,.91,.65,1.17,slate);
  tier(1,.8,.22,1.6,gold);
  tier(.81,.95,.14,1.78,slate);
  tier(.64,.65,.045,1.86,color,true);
  const core=new T.Group();
  group.add(core);
  const gem=part(new T.OctahedronGeometry(.57),color,0,core);
  gem.material.emissive.set(color);
  gem.material.emissiveIntensity=.62;
  gem.scale.y=1.68;
  const halo=part(new T.TorusGeometry(.89,.026,6,48),color,0,core,true);
  halo.rotation.x=.7;
  const sigil=part(new T.TorusGeometry(1.02,.032,6,kind==='守護'?6:kind==='力量'?3:4),gold,0,core);
  sigil.rotation.y=Math.PI/2;
  for(let i=0;i<4;i++){
    const fin=new T.Group();
    group.add(fin);
    fin.rotation.y=i*Math.PI/2+Math.PI/4;
    const h=kind==='力量'?1.75:kind==='守護'?1.35:2.05;
    const w=kind==='守護'?.34:.21;
    part(new T.CylinderGeometry(w,w+.08,h,5),slate,h/2-1,fin).position.z=1.06;
    for(const y of [-.85,h-1]){
      part(new T.CylinderGeometry(w+.09,w+.1,.12,5),gold,y,fin).position.z=1.06;
    }
    const tip=part(new T.OctahedronGeometry(w),color,h-.66,fin,true);
    tip.position.z=1.06;
    tip.scale.y=.39/w;
    tip.rotation.x=kind==='力量'?.48:kind==='雷霆'?-.38:0;
    const strip=part(new T.BoxGeometry(.054,h-.38,.06),color,h/2-.94,fin,true);
    strip.position.z=1.29;
  }
  group.userData.animate=time=>{
    core.position.y=1.56+.12*Math.sin(time*2+p.x);
    core.rotation.y=time*.85;
    halo.rotation.z=time;
    gem.material.emissiveIntensity=.6+.2*Math.sin(time*3);
  };
  group.userData.animate(0);
  return group;
}

export function magma(){
  const shape=new T.RingGeometry(0,29,128,48);
  shape.rotateX(-Math.PI/2);
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},heat:{value:0}},
    side:T.DoubleSide,
    vertexShader:`
      uniform float time;
      varying vec2 ground;
      void main(){
        vec3 p=position;
        ground=p.xz;
        p.y+=.034*sin(p.x*2.+time)*cos(p.z*1.7-time);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time,heat;
      varying vec2 ground;
      float hash(vec2 v){return fract(sin(dot(v,vec2(43.7,97.3)))*15871.2);}
      float noise(vec2 v){
        vec2 i=floor(v), f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 v=ground*.66+time*vec2(.09,-.13);
        v+=.65*vec2(noise(v+time*.24),noise(v.yx-time*.22));
        float crust=abs(noise(v)+.24*noise(v*3.)+.09*noise(v*8.)-.64);
        float fire=exp(-crust*9.);
        vec3 c=mix(vec3(.105,.015,.032),vec3(1.,.105,.004),fire);
        c+=vec3(.86,.68,.095)*pow(fire,3.);
        gl_FragColor=vec4(c*(.42+.58*heat),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const node=new T.Mesh(shape,material);
  node.visible=false;
  node.position.y=-.1;
  node.userData.animate=(time,left)=>{
    node.visible=left>0;
    const rise=T.MathUtils.smoothstep(8-left,0,3);
    const h=rise*T.MathUtils.smoothstep(left,0,1);
    node.position.y=node.visible?.05+1.39*h:-.1;
    material.uniforms.time.value=time;
    material.uniforms.heat.value=h;
  };
  return node;
}
