import {extendSpellRange} from './spell-range.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const kamehameha={launch:.84,full:1.02,fade:1.88,end:2.32,length:extendSpellRange(22),
  hits:[1.02,1.25,1.48,1.71,1.88]};

const smooth=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));

export function kamehamehaCue(t){
  const {launch,fade,end}=kamehameha;
  return {
    color:0x34bfff,
    shadow:envelope(t,.02,.67,fade,end)*.42,
    flash:envelope(t,launch-.026,launch+.022,launch+.05,launch+.22)*.68,
    shake:envelope(t,launch-.03,launch+.035,launch+.16,end)*.92,
    fov:envelope(t,.18,.73,launch,launch+.26)*-3.1+
      envelope(t,launch,launch+.09,fade,end)*3.8
  };
}

const plasmaVertex=`
  varying vec2 pixel;
  void main(){
    pixel=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const plasmaFragment=`
  uniform float age, strength;
  varying vec2 pixel;

  float hash(float n){return fract(sin(n*127.1)*43758.5453);}
  float noise(float n){
    float i=floor(n), f=fract(n);
    return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
  }
  void main(){
    float along=pixel.y;
    float across=pixel.x*2.-1.;
    float flow=along*48.+age*77.;
    float rip=noise(flow)*.65+noise(flow*2.4)*.35;
    float spine=.078*sin(along*35.+age*19.);
    float muzzle=mix(.45,1.,(1.-smoothstep(.88,1.,along)));
    float front=sqrt(max(0.,1.-pow(1.-min(1.,along/.13),2.)));
    float radius=max(.01,muzzle*front*(.61+(rip-.5)*.30)*strength);
    float edge=abs(across-spine)/radius;
    float light=1.-smoothstep(.43,.79,edge);
    float shell=1.-smoothstep(.87,1.18,edge);
    float aura=exp(-edge*edge*2.3);
    float stream=pow(noise(flow*.62+floor(across*19.)*31.),4.);
    vec3 blue=mix(vec3(.015,.19,1.),vec3(.01,.81,1.),shell);
    vec3 color=mix(blue,vec3(.86,.99,1.),light*.95);
    float alpha=(shell*.88+aura*.35+stream*.38*exp(-edge*edge*.9))*
      strength*(1.-smoothstep(.86,1.,abs(across)));
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

export function kamehamehaArt(group,width){
  const plasma=new T.ShaderMaterial({vertexShader:plasmaVertex,fragmentShader:plasmaFragment,
    uniforms:{age:{value:0},strength:{value:0}},side:T.DoubleSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const axis=new T.Group(),geometry=new T.PlaneGeometry(1,1);
  group.add(axis);
  for(let i=0;i<3;i++){
    const sheet=new T.Mesh(geometry,plasma);
    sheet.rotation.y=i*Math.PI/3;
    axis.add(sheet);
  }
  axis.rotation.x=Math.PI/2;
  function flare(map,color){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,opacity:0,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    group.add(sprite);
    return sprite;
  }
  const halo=flare('magic',0x319cff), core=flare('flash',0xe3fcff), head=flare('flash',0x6ff7ff);

  const count=64;
  const coordinates=new Float32Array(count*6);
  const sparks=new T.BufferGeometry();
  const attribute=new T.BufferAttribute(coordinates,3).setUsage(T.DynamicDrawUsage);
  sparks.setAttribute('position',attribute);
  const lines=new T.LineSegments(sparks,new T.LineBasicMaterial({
    color:0x81e7ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0
  }));
  lines.frustumCulled=false;
  group.add(lines);
  const light=new T.PointLight(0x4cbdff,0,7);
  group.add(light);

  return t=>{
    const {launch,full,fade,end,length}=kamehameha;
    const charge=envelope(t,0,launch-.04,launch,launch+.16);
    const thrust=envelope(t,launch,launch+.085,fade,end);
    const travel=smooth(t,launch,full);
    const reach=.1+(length-.1)*travel;
    const swell=width*(.87+.08*Math.sin(t*31)+.05*Math.sin(t*67));

    axis.visible=thrust>.005;
    axis.position.z=-reach*.5;
    axis.scale.set(swell*3,reach,swell*3);
    plasma.uniforms.strength.value=thrust;
    plasma.uniforms.age.value=t;
    light.intensity=charge*7+thrust*17;
    halo.material.opacity=charge*.72+thrust*.24;
    halo.material.rotation=t*1.9;
    halo.scale.setScalar(.45+charge*2.65+thrust*1.3);
    core.material.opacity=Math.max(charge*.93,thrust*.98);
    core.material.rotation=-t*3.1;
    core.scale.setScalar(.18+charge*1.39+thrust*.96);
    head.material.opacity=thrust*.88;
    head.position.z=-reach;
    head.scale.setScalar(.1+thrust*swell*2.95);

    lines.material.opacity=Math.max(charge,thrust)*.76;
    for(let i=0;i<count;i++){
      const seed=(i*.61803398875)%1;
      const angle=i*2.39996+t*(1.3+seed);
      const life=(seed+t*(axis.visible?1.4:.85))%1;
      const radius=axis.visible?swell*(.72+seed*.83):(1-life)*2.8+.12;
      const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
      const z=axis.visible?-life*reach:(seed-.5)*radius;
      const tail=axis.visible?Math.min(reach+z,.20+seed*1.04):0;
      const taper=axis.visible?.96:1.16;
      const n=i*2;
      attribute.setXYZ(n,x,y,z);
      attribute.setXYZ(n+1,x*taper,y*taper,z-tail);
    }
    attribute.needsUpdate=true;
  };
}
