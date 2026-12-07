import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const domainTiming={open:.51,close:3.32,end:4.16,beats:[.69,1.32,1.95,2.58,3.32]};
const ease=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const TAU=Math.PI*2;

const vertexShader=`
  varying vec3 vLocal;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main(){
    vLocal=position;
    vUv=uv;
    vNormal=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader=`
  varying vec3 vLocal,vNormal;
  varying vec2 vUv;
  uniform float power,clock,spread,shape;
  uniform vec3 palette;
  float h(vec2 p){return fract(sin(dot(p,vec2(124.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
  }
  float band(float x,float width){return exp(-abs(x)/width);}
  void main(){
    vec3 ray=normalize(vLocal+vec3(.00001,0.,0.));
    vec2 q=vUv*2.-1.;
    float r=length(q),a=atan(q.y,q.x+.00001);
    float grain=noise(q*24.+vec2(-clock,clock*.47));
    vec3 color=vec3(.13,.022,.35);
    float alpha=power;
    if(shape<.5){
      vec3 eye=normalize(vec3(.29,.14,-.94));
      vec3 tangent=normalize(cross(vec3(0.,1.,0.),eye));
      vec3 vertical=normalize(cross(eye,tangent));
      vec2 p=vec2(dot(ray,tangent),dot(ray,vertical));
      float forwardness=dot(ray,eye);
      float d=acos(clamp(forwardness,-1.,1.));
      float arg=atan(p.y,p.x+.00001);
      float angle=(arg/6.2831853+.5)*148.;
      float id=floor(angle);
      float seed=h(vec2(id,17.));
      float trace=band(fract(angle)-.50,.076+seed*.081);
      float wide=band(fract(angle)-.50,.29)*.31;
      float speed=fract(d*(1.95+seed*1.95)-clock*(.60+seed*.82)+seed*5.);
      float streak=smoothstep(.20,.76,speed);
      float threads=(trace+wide)*(.29+.71*streak)*(.30+.7*seed);
      float vanish=smoothstep(.11,.31,d);
      float cloud=noise(vec2(arg*3.,d*7.-clock*.27))*.67+noise(vec2(arg*10.,d*18.))* .33;
      float stars=pow(noise(p*163.+vec2(4.1,9.4)),17.)*.48;
      float rim=band(d-.135-cloud*.024,.027);
      vec3 tint=mix(vec3(.22,.049,.55),vec3(.70,.32,.79),cloud);
      color=vec3(.012,.006,.029)+tint*(cloud*.27+threads*vanish*.91);
      color+=vec3(.76,.53,1.)*(trace*streak*vanish*.42+rim*.38+stars*vanish);
      color*=.14+.86*smoothstep(.065,.142,d);
    }else if(shape<1.5){
      float curve=.69+sin(a*11.+clock*1.6)*.023;
      float broken=.46+noise(vec2(a*20.,clock*.47))*.54;
      float contour=(band(r-curve,.019)*.89+band(r-curve*.89,.024)*.42)*broken;
      float strands=pow(.5+.5*cos(a*42.+clock*.79+r*9.),11.)*band(r-.59,.19);
      float outgoing=band(r-(.19+.76*spread),.035);
      color=mix(vec3(.26,.086,.67),vec3(.86,.75,1.),clamp(contour+outgoing*.82,0.,1.));
      alpha=(contour+strands*.53+outgoing*.66)*(1.-smoothstep(.85,1.,r))*power;
    }else{
      float edge=pow(1.-abs(vNormal.z),3.4);
      float striation=pow(.5+.5*cos(vUv.x*97.+clock*2.+grain*4.),12.);
      float rimlight=smoothstep(.08,.24,vUv.y)*(1.-smoothstep(.78,1.,vUv.y));
      color=mix(vec3(.36,.16,.67),vec3(.84,.76,1.),edge*.73+striation*.17);
      alpha=(edge*.81+striation*.36+grain*.13)*rimlight*power;
    }
    color=mix(color,max(color.r,max(color.g,color.b))*palette,step(.01,palette.r));
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

function surface(group,geometry,shape,side,blending){
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,side,blending,transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{power:{value:0},clock:{value:0},spread:{value:0},shape:{value:shape},palette:{value:new T.Color(0)}}
  });
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return mesh;
}

function ornament(group,color){
  const material=new T.SpriteMaterial({map:vfxTexture('trace'),color,transparent:true,opacity:0,
    depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
  const sprite=new T.Sprite(material);
  group.add(sprite);
  return sprite;
}

export function infiniteDomainCue(t){
  const {open,close,end}=domainTiming;
  return {
    color:0xa476ef,
    shadow:envelope(t,.12,open,close,end)*.85,
    flash:envelope(t,open-.11,open-.025,open+.025,open+.17)*.68+
      envelope(t,close-.08,close+.025,close+.055,close+.24)*.54,
    shake:envelope(t,open-.05,open+.06,open+.13,open+.36)*.45+
      envelope(t,close-.08,close+.045,close+.12,close+.36)*.57,
    fov:envelope(t,open-.25,open+.19,close-.14,close+.52)*4.8
  };
}

export function infiniteDomainArt(group,spell,source,{timing=domainTiming,tint}={}){
  const {range}=spell;
  const {open,close,end,beats}=timing;
  const sky=surface(group,new T.SphereGeometry(61,38,24),0,T.BackSide,T.NormalBlending);
  sky.renderOrder=-3;
  const ground=surface(group,new T.PlaneGeometry(2,2),1,T.DoubleSide,T.AdditiveBlending);
  ground.rotation.x=-Math.PI/2;
  ground.position.y=.045;
  const boundary=surface(group,new T.CylinderGeometry(1,1,1,64,1,true),2,T.DoubleSide,T.AdditiveBlending);
  boundary.position.y=1.85;
  if(tint) for(const mesh of [sky,ground,boundary]) mesh.material.uniforms.palette.value.setHex(tint);
  const shardColors=tint?[tint,0xffad9f,0xffe4d0]:[0xecb7ff,0xb79cff,0xc3dfff];
  const shards=Array.from({length:46},(_,i)=>ornament(group,shardColors[i%3]));
  const gentle=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  const set=(mesh,t,opacity,spread)=>{
    mesh.visible=opacity>.003;
    mesh.material.uniforms.power.value=opacity;
    mesh.material.uniforms.clock.value=t;
    mesh.material.uniforms.spread.value=spread;
  };

  return t=>{
    const motion=gentle?.matches?t*.12:t;
    const hold=envelope(t,open-.23,open+.24,close-.04,end-.10);
    const radius=range*(.20+.8*ease(t,.15,open+.04));
    const inside=!source||Math.hypot(source.x-group.position.x,source.z-group.position.z)<=range+.08;
    set(sky,motion,inside?hold*.94:0,hold);
    const turn=gentle?.matches?0:motion*.13;
    ground.scale.setScalar(radius*1.19);
    ground.rotation.z=turn;
    const wake=beats.reduce((latest,at)=>t>=at?at:latest,0);
    set(ground,motion,hold*.94,Math.min(1,(t-wake)*2.2));
    boundary.scale.set(radius,3.7+hold*.49,radius);
    boundary.rotation.y=-turn*.79;
    set(boundary,motion,hold*(inside?.42:.76),hold);
    for(const [i,shard] of shards.entries()){
      const phase=(i*.137+motion*(.62+i%4*.071))%1;
      const a=i*2.399963-motion*.51;
      const rad=radius*(.11+phase*.96);
      shard.position.set(Math.cos(a)*rad,.16+((i*13)%31)*.117,Math.sin(a)*rad);
      shard.scale.set(.20+phase*.32,.12+phase*.88,1);
      shard.material.rotation=a+motion*.62;
      shard.material.opacity=hold*(.27+.61*phase);
    }
  };
}
