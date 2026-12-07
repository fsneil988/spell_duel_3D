import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const TAU=Math.PI*2;
const ease=T.MathUtils.smoothstep;
const envelope=(t,inStart,inEnd,outStart,outEnd)=>ease(t,inStart,inEnd)*(1-ease(t,outStart,outEnd));

const vertexShader=`
  varying vec3 p;
  varying vec3 n;
  varying vec2 uv0;
  void main(){
    p=position;
    n=normalize(normalMatrix*normal);
    uv0=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader=`
  varying vec3 p;
  varying vec3 n;
  varying vec2 uv0;
  uniform vec3 tint;
  uniform float mode,clock,opacity;
  float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(
      mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float turbulence(vec3 v){
    float a=0.,weight=.54;
    for(int i=0;i<5;i++){a+=noise(v)*weight;v=v*2.15+2.6;weight*=.52;}
    return a;
  }
  void main(){
    vec2 q=uv0*2.-1.;
    float a=atan(q.y,q.x+.00001),r=length(q);
    float f=turbulence(vec3(q*5.,clock*.61));
    vec3 color=tint;
    float alpha=0.;
    if(mode<.5){
      vec3 surface=normalize(p);
      vec3 warp=vec3(noise(surface*2.9+clock*.17),noise(surface*4.-clock*.22),noise(surface*3.2+clock*.3));
      float magma=turbulence(surface*5.4+warp*1.6+vec3(clock*.25,-clock*.34,0));
      float granules=noise(surface*52.+vec3(0,clock,0));
      float heat=clamp((magma-.26)*1.87+granules*.19,0.,1.);
      float rim=pow(1.-abs(n.z),2.3);
      color=mix(vec3(.29,.019,.005),tint,smoothstep(.05,.54,heat));
      color=mix(color,vec3(1.,.96,.81),smoothstep(.52,.98,heat)*.90+rim*.08);
      alpha=1.;
    }else if(mode<1.5){
      float gap=.36+.035*sin(a*6.+clock*2.)+f*.065;
      float flow=pow(.5+.5*cos(a*4.-r*16.+clock*5.+f*7.),4.);
      float band=exp(-abs(r-gap)*40.);
      float feather=(1.-smoothstep(.47,.99,r))*smoothstep(.25,.54,r);
      float strands=(.20+.80*flow)*feather*(.45+.55*f);
      color=mix(vec3(.20,.018,.37),mix(tint,vec3(1.,.68,.72),band*.7),band*.68+flow*.36);
      alpha=band*.86+strands*.83;
    }else if(mode<2.5){
      float arc=.63+.026*sin(a*7.+clock*2.1)+.032*(f-.5);
      float line=exp(-abs(r-arc)*63.)+.64*exp(-abs(r-arc*.83)*54.);
      float cog=pow(.5+.5*cos(a*32.+clock*.59),16.);
      vec2 grid=abs(fract(vec2(a*7.64,r*23.+clock*.11))-.5);
      float marks=(1.-smoothstep(.05,.115,grid.x))*smoothstep(.14,.19,grid.y)*(1.-smoothstep(.28,.34,grid.y));
      float script=(.40*cog+.88*marks)*exp(-abs(r-.738)*72.);
      alpha=(line+script)*.88;
      color=mix(tint,vec3(1.,.92,.69),min(1.,line*.75+script*.48));
    }else if(mode<3.5){
      float tongue=pow(.5+.5*sin(a*11.+f*9.+clock*3.),5.);
      float rip=r+f*.105-tongue*.095;
      float corona=exp(-abs(rip-.43)*16.)*smoothstep(.18,.39,r);
      float rays=tongue*(1.-smoothstep(.49,1.,r))*smoothstep(.36,.57,r);
      color=mix(tint,vec3(1.,.92,.71),clamp(corona*.88,0.,1.));
      alpha=corona*.61+rays*.65;
    }else{
      float spokes=pow(.5+.5*cos(a*21.+r*18.+f*8.),16.);
      float wave=exp(-abs(r-.64+f*.15)*17.);
      color=mix(tint,vec3(1.,.94,.82),wave*.68);
      alpha=wave*.71+spokes*(1.-smoothstep(.43,.89,r))*.62;
    }
    float edge=mode<.5?1.:1.-smoothstep(.84,1.,max(abs(q.x),abs(q.y)));
    gl_FragColor=vec4(color,clamp(alpha*opacity*edge,0.,1.));
    #include <colorspace_fragment>
  }
`;

function shader(group,geometry,mode,color){
  const solid=mode===0;
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color(color)},mode:{value:mode},clock:{value:0},opacity:{value:0}},
    transparent:!solid,depthWrite:solid,blending:solid?T.NormalBlending:T.AdditiveBlending,toneMapped:false});
  const object=new T.Mesh(geometry,material);
  group.add(object);
  return object;
}

function setAge(object,time,alpha){
  object.material.uniforms.clock.value=time;
  object.material.uniforms.opacity.value=alpha;
  object.visible=alpha>.004;
}

function glow(group,map,color){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,opacity:0,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(sprite);
  return sprite;
}

function level(group,size,kind,color){
  const ring=shader(group,new T.PlaneGeometry(2,2),kind,color);
  ring.rotation.x=-Math.PI/2;
  ring.scale.setScalar(size);
  return ring;
}

function rockSwarm(group,color,count){
  const material=new T.MeshStandardMaterial({color:0x433441,emissive:color,emissiveIntensity:.27,
    metalness:.26,roughness:.81,flatShading:true});
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(.34,0),material,count);
  rocks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rocks.frustumCulled=false;
  group.add(rocks);
  const part=new T.Object3D();
  return (active,pose)=>{
    rocks.visible=active;
    if(!active) return;
    for(let i=0;i<count;i++){
      const seed=((i*31)%count)/count;
      pose(part,i,seed);
      part.updateMatrix();
      rocks.setMatrixAt(i,part.matrix);
    }
    rocks.instanceMatrix.needsUpdate=true;
  };
}

export const ceremonyForms=new Set(['rift','sun','seal']);

export function ceremonyCue(form,t){
  if(form==='rift'){
    return {color:0xd33977,shadow:envelope(t,.11,.30,2.65,3.52)*.77,
      flash:envelope(t,.43,.49,.53,.72)*.45+envelope(t,2.68,2.76,2.79,3.01)*.38,
      shake:envelope(t,.35,.56,2.55,3.05)*.68,fov:envelope(t,.54,1.1,2.61,3.48)*6.1};
  }
  if(form==='sun'){
    return {color:0xff7430,shadow:envelope(t,.13,.36,1.44,2.65)*.26,
      flash:envelope(t,1.43,1.49,1.52,1.78)*.85,
      shake:envelope(t,1.42,1.49,1.61,2.03)*1.1,fov:envelope(t,.37,.66,1.43,2.10)*3.5};
  }
  return {color:0xff822e,shadow:envelope(t,.22,.70,1.45,2.44)*.32,
    flash:envelope(t,1.38,1.44,1.47,1.69)*.78,
    shake:envelope(t,1.39,1.46,1.58,2.0)*.97,fov:envelope(t,.42,.94,1.42,1.92)*2.8};
}

export function createCeremony(group,spell,duration,source){
  const {form,range}=spell;
  const radius=Math.min(range,6.7);
  const color=form==='rift'?0xe04e80:0xff8839;
  const target=new T.Vector3();
  const landing=new T.Vector3(0,.22,0);
  const begin=source?.clone().sub(group.position)??new T.Vector3(0,1.2,6);
  const flash=glow(group,'flash',color);
  const columns=form==='rift'?[]:Array.from({length:5},(_,i)=>glow(group,'flame',i%2?0xff5e26:0xffc865));
  const dust=Array.from({length:6},(_,i)=>glow(group,i%2?'smoke':'twirl',color));
  const ring=level(group,radius,form==='rift'?1:4,color);
  ring.position.y=.035;
  const debris=rockSwarm(group,color,form==='rift'?65:33);

  let drawMain;
  if(form==='rift'){
    const portal=shader(group,new T.PlaneGeometry(2,2),1,color);
    const core=new T.Mesh(new T.SphereGeometry(1,32,20),new T.MeshBasicMaterial({
      color:0x090514,toneMapped:false
    }));
    group.add(core);
    const yaw=Math.atan2(begin.x,begin.z);
    const filaments=Array.from({length:3},()=>level(group,1,1,color));
    drawMain=t=>{
      const open=envelope(t,.42,1.13,2.72,3.48);
      const radiusNow=.04+open*radius*.92;
      portal.position.set(0,2.8+radiusNow*.64,-.35);
      portal.scale.set(radiusNow*1.69,radiusNow*1.47,1);
      portal.rotation.set(.19,yaw-.13,t*.16);
      core.position.copy(portal.position);
      core.scale.set(radiusNow*.62,radiusNow*.54,radiusNow*.42);
      core.visible=open>.025;
      setAge(portal,t,open*.99);
      for(const [i,ribbon] of filaments.entries()){
        ribbon.position.y=portal.position.y+(i-1)*radiusNow*.19;
        ribbon.rotation.set(-Math.PI/2+i*.10,t*.10,t*(i%2?-1:1));
        ribbon.scale.setScalar(radiusNow*(1.12+i*.38));
        setAge(ribbon,t,open*(.62-i*.12));
      }
      target.copy(portal.position);
    };
  }else if(form==='sun'){
    const star=shader(group,new T.SphereGeometry(1,54,33),0,0xff9e34);
    const halos=Array.from({length:3},(_,i)=>
      shader(group,new T.PlaneGeometry(2,2),3,i===2?0xff5e2b:0xffa735));
    const flying=glow(group,'flame',0xff913b);
    drawMain=t=>{
      const swell=ease(t,.05,.72);
      const flight=ease(t,.69,1.45);
      const size=(.11+swell*radius*.46)*(1-ease(t,1.46,1.70));
      target.copy(begin).lerp(landing,flight);
      target.y+=swell*(1-flight)*2.24+Math.sin(flight*Math.PI)*2.6;
      star.position.copy(target);
      star.scale.setScalar(Math.max(.01,size));
      star.rotation.y=t*.39;
      setAge(star,t,envelope(t,.04,.17,1.48,1.60));
      for(const [i,halo] of halos.entries()){
        halo.position.copy(target);
        halo.scale.setScalar(size*(2.23+i*.41));
        halo.rotation.set(i*.48,i*1.08,t*(i%2?1:-1));
        setAge(halo,t,envelope(t,.10,.34,1.47,1.75)*(.82-i*.16));
      }
      flying.position.copy(target);
      flying.position.y+=flight*1.0;
      flying.scale.set(size*2.6,size*5.2,1);
      flying.material.rotation=-.20;
      flying.material.opacity=envelope(t,.68,.88,1.47,1.75)*.73;
    };
  }else{
    const seals=Array.from({length:3},(_,i)=>{
      const item=level(group,radius*(1.03-i*.105),2,i===1?0xffcf71:color);
      item.position.y=.22+i*1.20;
      item.rotation.x+=.16+i*.055;
      return item;
    });
    const shaft=shader(group,new T.CylinderGeometry(.13,.63,4.3,18,1,true),3,color);
    shaft.position.y=2.20;
    drawMain=t=>{
      target.set(0,1.12,0);
      for(const [i,item] of seals.entries()){
        const gather=ease(t,i*.26,.35+i*.26);
        item.rotation.z=t*(i%2?-1:1)*(.61+i*.47);
        item.position.y=.31+i*1.43+(1-ease(t,1.25,1.44))*.67*Math.sin(t*2);
        item.scale.setScalar(radius*(.92+i*.16)*(.38+.62*gather));
        setAge(item,t,gather*(1-ease(t,1.39,1.60)));
      }
      setAge(shaft,t,envelope(t,.21,1.27,1.45,1.70)*.91);
    };
  }

  return progress=>{
    const t=progress*duration;
    const hit=form==='rift'?2.72:form==='sun'?1.45:1.43;
    const aftermath=Math.max(0,t-hit);
    const impact=ease(t,hit-.035,hit+.055);
    const residue=impact*(1-ease(aftermath,.33,1.20));
    drawMain(t);
    for(const [i,flame] of columns.entries()){
      const angle=i*TAU/columns.length;
      const reach=i?radius*.16+aftermath*3.1:0;
      const lift=radius*(.22+Math.min(.61,aftermath*2.8))*(i?1:1.52);
      flame.position.set(Math.cos(angle)*reach,lift,Math.sin(angle)*reach);
      flame.scale.set(radius*(.60+aftermath*.85),radius*(.92+Math.min(1.26,aftermath*4.3)),1);
      flame.material.rotation=Math.sin(angle)*(.21+aftermath*.52);
      flame.material.opacity=impact*Math.exp(-aftermath*(i?4.6:3.8))*(i?.54:.92);
    }
    flash.position.set(0,1.01,0);
    flash.scale.setScalar(radius*(1.0+Math.min(aftermath*3.1,2.3)));
    flash.material.opacity=impact*Math.exp(-aftermath*7.8)*1.14;
    ring.scale.setScalar(radius*(.20+Math.min(1.50,aftermath*2.85)));
    setAge(ring,t,residue*.86);
    for(const [i,cloud] of dust.entries()){
      const a=i*TAU/dust.length+aftermath*1.3;
      const dist=radius*Math.min(1.1,aftermath*(.66+i*.155));
      cloud.position.set(Math.cos(a)*dist,.32+aftermath*(.47+i*.36),Math.sin(a)*dist);
      cloud.scale.setScalar(radius*(.54+aftermath*.65));
      cloud.material.rotation=a+aftermath;
      cloud.material.opacity=residue*(i%2?.29:.44);
    }
    const pull=envelope(t,.6,.91,2.64,3.49);
    debris(form==='rift'?pull>.01:residue>.015,(part,i,jitter)=>{
      const a=i*2.399963+t*(form==='rift'?1.9+1.5*jitter:.63);
      const amount=form==='rift'?(1-ease(t,.62+jitter*.63,2.8)):Math.min(1.34,aftermath*(1+.65*jitter));
      const r=radius*(.52+jitter*.93)*amount;
      const lift=form==='rift'?target.y*(1-amount)+jitter*1.8:
        Math.max(.10,(2.5+jitter*3)*aftermath-aftermath**2*2.8);
      part.position.set(Math.cos(a)*r,lift,Math.sin(a)*r);
      part.rotation.set(t*4+i,t*3+jitter,t*7);
      part.scale.setScalar((.26+jitter*.58)*(form==='rift'?pull:residue));
    });
  };
}
