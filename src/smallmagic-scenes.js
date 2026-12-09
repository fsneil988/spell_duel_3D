import {python,pythonTuple} from './python-runtime.js';
import {duelCue,eclipseArt,kaguneArt} from './eclipse-kagune.js';
import {standArrowArt,standArrowCue} from './stand-and-arrow.js';
import {ritualArt,ritualCue} from './anime-rituals.js';
import {bleachCue,coffinArt,mugetsuArt} from './bleach-effects.js';
import {animeSlashArt,animeSlashCue} from './anime-slashes.js';
import {excaliburArt,excaliburCue} from './excalibur.js';
import {animeStrikeArt,animeStrikeCue,animeStrikes} from './anime-strikes.js';
import {kamehamehaArt,kamehamehaCue} from './kamehameha.js';
import {shrineCue,shrineDomainArt} from './shrine-domain.js';
import {infiniteDomainArt,infiniteDomainCue} from './infinite-domain.js';
import {otherworldAccent} from './otherworld-accents.js';
import {voidCastArt,voidCue} from './void-cast.js';
import {otherworldScenes} from './otherworld-scenes.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';
import {smallMagicStyle} from './smallmagic-art.js';

const TAU=Math.PI*2;

const vertexShader=`
  varying vec2 tex;varying vec3 vNormal;
  void main(){
    tex=uv;vNormal=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragmentShader=`
  varying vec2 tex;varying vec3 vNormal;
  uniform float age,strength,style;
  uniform vec3 color,hot;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
    return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+1.),q.x),q.y);
  }
  float line(float h,float w){return exp(-abs(h)/w);}
  void main(){
    vec2 p=tex*2.-1.;
    float r=length(p),a=atan(p.y,p.x+.00001);
    float rough=noise(p*7.+age*1.5)*.65+noise(p*21.-age*3.4)*.35;
    float core=0.,glow=0.;
    if(style<.5){
      float threads=pow(.5+.5*cos(a*7.+r*23.+rough*5.-age*10.),9.);
      float edge=line(r-.72+(rough-.5)*.12,.030);
      core=edge*.78+threads*(1.-smoothstep(.30,.85,r))*.82;
      glow=line(r-.69,.105)*(.30+.7*rough);
    }else if(style<1.5){
      float s=abs(sin(p.x*12.+sin(p.y*7.+age*9.)));
      float bend=line(p.y-.36+p.x*p.x*.69+(rough-.5)*.13,.043);
      core=bend*(.34+.66*s);
      glow=line(p.y-.33+p.x*p.x*.65,.17)*(.3+.7*rough);
    }else if(style<2.5){
      float vapor=pow(rough,1.6)*pow(.5+.5*sin(age*7.-p.y*12.+p.x*8.),1.85);
      glow=vapor*(1.-smoothstep(.27,.99,r));
      core=glow*glow*2.4;
    }else if(style<3.5){
      float rim=pow(1.-abs(vNormal.z),2.5);
      vec2 hex=abs(fract(tex*vec2(14.,8.)+vec2(floor(tex.y*8.)*.5,0))-.5);
      float cells=line(max(hex.x,hex.y*.74+hex.x*.44)-.43,.041);
      core=rim*.73+cells*(.18+.66*rough);
      glow=rim*.55+rough*.13;
    }else if(style<4.5){
      float shards=pow(.5+.5*sin(a*9.+r*11.+rough*4.+age*5.),13.);
      core=shards*line(r-.62,.22)+line(r-.82,.024);
      glow=line(r-.61,.10)*(.3+rough);
    }else{
      float flow=pow(.5+.5*cos(p.x*28.+p.y*7.+age*12.),12.);
      float sweep=1.-smoothstep(.16,1.,r);
      core=flow*sweep;
      glow=line(p.x,.28)*sweep*(.35+.65*rough);
    }
    float edge=style>2.5&&style<3.5?1.:1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y)));
    gl_FragColor=vec4(mix(color,hot,clamp(core*.91,0.,1.)),clamp((core*.90+glow*.61)*strength*edge,0.,.97));
    #include <colorspace_fragment>
  }
`;

function buildStage(group,spell,source){
  const {color,range,form}=spell;
  const [,accent,,,,,map]=smallMagicStyle(form);
  const radius=Math.min(range,6.2);
  const origin=source?.clone().sub(group.position)??new T.Vector3(0,1.2,5);
  const parts=[];
  function paint(parent,geometry,style,tint=color){
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
      uniforms:{age:{value:0},strength:{value:0},style:{value:style},color:{value:new T.Color(tint)},
        hot:{value:new T.Color(0xfff0df)}}});
    const mesh=new T.Mesh(geometry,material);
    parent.add(mesh);
    parts.push(material.uniforms.age);
    return mesh;
  }
  function glow(name=map,tint=color,parent=group){
    const item=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(name),color:tint,opacity:0,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    parent.add(item);
    return item;
  }
  function plane(style,tint=color,parent=group){return paint(parent,new T.PlaneGeometry(2,2),style,tint);}
  function floor(style,tint=color){
    const mesh=plane(style,tint);
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=.026;
    return mesh;
  }
  function link(path,width,tint=color,parent=group){
    const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(path),36,width,6,false);
    return paint(parent,geometry,3,tint);
  }
  function embers(count,name=map){
    return Array.from({length:count},(_,i)=>({item:glow(name,i%3?color:accent),a:i*2.399963,seed:(i*17%count)/count}));
  }
  function drawWithClock(draw){
    return (t,length)=>{
      for(const uniform of parts) uniform.value=t;
      draw(t,length);
    };
  }
  return {group,origin,radius,color,accent,plane,floor,paint,glow,link,embers,drawWithClock};
}

const directors={
  ember(fx){
    const {glow,floor,embers,origin,radius}=fx;
    const flame=glow('flame'),core=glow('flash',0xfff5bc);
    const sparks=embers(16,'spark'),burn=floor(0),after=glow('smoke');
    return t=>python.smallmagic_frame('ember',t,flame,core,origin,burn,radius,after,sparks);
  },
  frost(fx){return cone(fx,true);},
  wind(fx){return cone(fx,false);},
  bloom(fx){
    const {group,floor,glow,radius}=fx;
    const seal=floor(4);
    const flora=Array.from({length:15},(_,i)=>{
      const base=new T.Group();
      group.add(base);
      const angle=i*2.4,dist=radius*(.22+(i%6)*.116);
      base.position.set(Math.cos(angle)*dist,.05,Math.sin(angle)*dist);
      const stem=fx.link([new T.Vector3(),new T.Vector3(.08,.48,0),new T.Vector3(-.16,.84,0)],.038,0x83f8a0,base);
      const petal=glow('magic',i%3?0xaafa72:0xffd7b7,base);
      petal.position.y=.85;
      return {base,stem,petal,i};
    });
    return t=>python.smallmagic_frame('bloom',t,seal,radius,flora);
  },
  well(fx){
    const {group,plane,floor,glow,radius,origin}=fx;
    const basin=floor(0,0xa667ff);
    const halo=plane(0);
    const hollow=new T.Mesh(new T.SphereGeometry(1,28,18),new T.MeshBasicMaterial({color:0x09071a}));
    group.add(hollow);
    const flecks=fx.embers(17,'trace'),rupture=glow('twirl',0xc6a6ff);
    return t=>python.smallmagic_frame('well',t,halo,origin,radius,hollow,basin,flecks,rupture);
  },
  funnel(fx){
    const {radius,glow,floor}=fx;
    const spirals=Array.from({length:4},(_,i)=>fx.link(Array.from({length:39},(_,j)=>{
      const p=j/38,a=p*TAU*2.1+i*TAU/4;
      const r=radius*(.17+p*.59);
      return new T.Vector3(Math.cos(a)*r,p*radius*2.75,Math.sin(a)*r);
    }),.079+i*.022,i%2?0xd7ffea:0x71dac5));
    const mist=glow('twirl'),foot=floor(0);
    return t=>python.smallmagic_frame('funnel',t,spirals,foot,radius,mist);
  },
  clock(fx){
    const {radius,floor,link,glow}=fx;
    const dial=floor(4,0xffd395);
    const ticks=Array.from({length:12},(_,i)=>{
      const a=i*TAU/12;
      return link([new T.Vector3(Math.sin(a)*radius*.72,.14,Math.cos(a)*radius*.72),
        new T.Vector3(Math.sin(a)*radius*(i%3?.82:.92),.14,Math.cos(a)*radius*(i%3?.82:.92))],.043);
    });
    const hand=link([new T.Vector3(0,.19,0),new T.Vector3(.1,.19,radius*.44),
      new T.Vector3(0,.19,radius*.69)],.049,0xffeba8);
    const ghosts=Array.from({length:3},()=>glow('trace'));
    return t=>python.smallmagic_frame('clock',t,dial,radius,hand,ticks,ghosts);
  },
  blade(fx){
    const {origin,group,plane,radius,glow}=fx;
    const cut=new T.Group();group.add(cut);
    cut.position.copy(origin).multiplyScalar(.46);cut.position.y=.95;
    cut.rotation.y=Math.atan2(origin.x,origin.z)-Math.PI/2;
    const edge=plane(1,0xffd59d,cut),halo=plane(1,0xff9a72,cut);
    edge.scale.set(Math.max(radius,Math.hypot(origin.x,origin.z))*.69,1.5,1);
    halo.scale.copy(edge.scale).multiplyScalar(1.15);
    halo.position.z=.11;
    const trace=glow('slash',0xffcdaa,cut);
    return t=>python.smallmagic_frame('blade',t,cut,edge,halo,trace,radius);
  },
  rock(fx){return strata(fx,false);},
  earth(fx){return strata(fx,true);},
  dome(fx){
    const {group,floor,plane,paint,radius}=fx;
    const roof=paint(group,new T.SphereGeometry(1,40,24,0,TAU,0,Math.PI/2),3,0xd963b7);
    roof.position.y=.05;
    const boundary=floor(0);
    const cuts=Array.from({length:3},()=>plane(1,0xff87c9));
    return t=>python.smallmagic_frame('dome',t,roof,radius,boundary,cuts);
  },
  weight(fx){
    const {floor,plane,radius,glow}=fx;
    const rings=Array.from({length:3},(_,i)=>floor(i%2?0:4));
    const beam=plane(5,0xff6a69),flash=glow('flash');
    beam.scale.set(radius*.66,radius*1.55,1);
    beam.position.y=radius*.93;
    return t=>python.smallmagic_frame('weight',t,rings,radius,beam,flash);
  },
  spear(fx){return thunder(fx,false);},
  bolt(fx){return thunder(fx,true);},
  giant(fx){
    const {group,paint,link,glow,radius,origin}=fx;
    const sentinel=new T.Group();group.add(sentinel);
    sentinel.rotation.y=Math.atan2(origin.x,origin.z)+Math.PI;
    sentinel.position.z=-radius*.36;
    const head=paint(sentinel,new T.DodecahedronGeometry(.64,0),3,0xffb45e);
    head.position.y=4.82;
    const helm=link([new T.Vector3(-.81,4.92,0),new T.Vector3(0,5.51,0),new T.Vector3(.81,4.92,0)],.15,0xffe6ab,sentinel);
    const chest=paint(sentinel,new T.CylinderGeometry(.94,.52,1.9,6),3,0xffb45e);
    chest.position.y=3.48;
    const joints=[-1,1].map(side=>{
      const arm=new T.Group();sentinel.add(arm);arm.position.set(side*1.10,3.96,0);
      const sleeve=link([new T.Vector3(),new T.Vector3(side*.29,-.66,.25),new T.Vector3(side*.18,-1.21,1.02)],.24,0xffbf76,arm);
      const greave=link([new T.Vector3(side*.42,2.57,0),new T.Vector3(side*.65,1.61,.18),new T.Vector3(side*.70,.56,.34)],.28,0xffd394,sentinel);
      return {arm,sleeve,greave};
    });
    const hammer=link([new T.Vector3(0,-1.22,1.0),new T.Vector3(0,-1.30,2.0),
      new T.Vector3(0,-1.15,2.95)],.15,0xffedb3,joints[1].arm);
    const headFlare=glow('flash');
    const impact=fx.floor(4);
    return t=>python.smallmagic_frame('giant',t,sentinel,head,helm,chest,hammer,joints,headFlare,impact,radius);
  },
  ward(fx){
    const {group,paint,floor,radius,glow}=fx;
    const shield=paint(group,new T.SphereGeometry(1,36,25),3,0x7edbed);
    const circuit=floor(0,0x9cedef);
    const sparks=Array.from({length:8},()=>glow('spark'));
    return t=>python.smallmagic_frame('ward',t,shield,radius,circuit,sparks);
  },
  stars(fx){return salvo(fx,false);},
  dart(fx){return salvo(fx,true);},
  dive(fx){
    const {glow,origin,plane,floor,radius}=fx;
    const bird=plane(1,0xa6f4ff);
    const streak=glow('trace',0xc1ebff);
    const shock=floor(4);
    return t=>python.smallmagic_frame('dive',t,bird,origin,radius,streak,shock);
  }
};

function cone(fx,cold){
  const {glow,plane,radius}=fx;
  const sheets=Array.from({length:3},()=>plane(cold?2:1));
  const flecks=Array.from({length:12},(_,i)=>glow(cold?(i%3?'trace':'smoke'):'slash'));
  const key=cold?'frost':'wind';
  return t=>python.smallmagic_frame('cone',t,key,cold,sheets,radius,flecks);
}

function strata(fx,earth){
  const {group,plane,radius,glow}=fx;
  const cluster=new T.Group();group.add(cluster);
  const stone=new T.MeshStandardMaterial({color:earth?0x6d4a3b:0x603e53,
    roughness:.85,emissive:earth?0xff995d:0xfc7f94,emissiveIntensity:.29,flatShading:true});
  const geo=new T.DodecahedronGeometry(.55,0);
  const chips=Array.from({length:earth?10:23},(_,i)=>{
    const item=new T.Mesh(geo,stone);
    cluster.add(item);
    return {item,angle:i*2.399963,seed:(i*11%23)/23};
  });
  const cracks=fx.floor(4),dust=glow('smoke',earth?0xfaa070:0xd0819b);
  const beam=plane(5,earth?0xffa06d:0xf4a57f);
  return (t,length)=>python.smallmagic_frame('strata',t,length,earth,chips,radius,cluster,cracks,dust,beam);
}

function thunder(fx,chain){
  const {origin,group,radius,glow,floor}=fx;
  const paths=Array.from({length:chain?4:3},(_,branch)=>{
    const path=Array.from({length:12},(_,i)=>{
      const p=i/11;
      const point=chain?origin.clone().multiplyScalar(1-p):new T.Vector3(0,6.1*(1-p),0);
      const bend=Math.sin(p*Math.PI)*(.32+branch*.13);
      point.x+=Math.sin(i*2.5+branch)*bend;
      point.z+=Math.cos(i*2.17+branch)*bend;
      return point;
    });
    return fx.link(path,.058+branch*.017,branch%2?0x90a7ff:0xcdecff);
  });
  const javelin=new T.Group();group.add(javelin);
  const edge=fx.link([new T.Vector3(0,-1.23,0),new T.Vector3(0,.28,0),new T.Vector3(0,1.55,0)],.11,0xc6eafa,javelin);
  const floorGlow=floor(4),flash=glow('flash',0x91c9ff);
  return t=>python.smallmagic_frame('thunder',t,chain,paths,javelin,origin,edge,floorGlow,radius,flash);
}

function salvo(fx,red){
  const {glow,floor,origin,radius}=fx;
  const reticle=floor(red?0:4);
  const bolts=Array.from({length:red?3:9},(_,i)=>glow(i%3?'trace':'flash',red?0xff4c6c:0xb8a2ff));
  return t=>python.smallmagic_frame('salvo',t,red,reticle,radius,bolts,origin);
}

export function layeredSmallMagic(group,spell,duration,source){
  if(spell.form==='eclipse'||spell.form==='kagune'){
    const draw=spell.form==='eclipse'?eclipseArt(group):kaguneArt(group);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(standArrowArt,spell.form)){
    const draw=standArrowArt[spell.form](group,spell);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(ritualArt,spell.form)){
    const draw=ritualArt[spell.form](group,spell);
    return t=>draw(t*duration);
  }
  if(spell.form==='blackCoffin'||spell.form==='mugetsu'){
    const draw=spell.form==='blackCoffin'?coffinArt(group,spell.range):mugetsuArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(animeSlashArt,spell.form)){
    const draw=animeSlashArt[spell.form](group);
    return t=>draw(t*duration);
  }
  if(spell.form==='excalibur'){
    const draw=excaliburArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(animeStrikes,spell.form)){
    const draw=animeStrikeArt(group,spell);
    return t=>draw(t*duration);
  }
  if(spell.form==='kamehameha'){
    const draw=kamehamehaArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(spell.form==='shrine'){
    const draw=shrineDomainArt(group,spell,source);
    return t=>draw(t*duration);
  }
  if(spell.form==='infinity'){
    const draw=infiniteDomainArt(group,spell,source);
    return t=>draw(t*duration);
  }
  if(spell.form==='hollow'){
    const draw=voidCastArt(group,source);
    return t=>draw(t*duration);
  }
  const stage=buildStage(group,spell,source);
  const director=directors[spell.form]??otherworldScenes[spell.form];
  const drawBase=director(stage);
  const drawAccent=otherworldAccent(stage,spell.form);
  const draw=stage.drawWithClock((time,length)=>{
    drawBase(time,length);
    drawAccent?.(time);
  });
  return progress=>draw(progress*duration,duration);
}

export function layeredCue(spell,t,group){
  if(spell.form==='eclipse'||spell.form==='kagune') return duelCue(spell.form,t);
  if(Object.hasOwn(standArrowArt,spell.form)) return standArrowCue(spell,t,group);
  if(Object.hasOwn(ritualArt,spell.form)) return ritualCue(spell,t);
  if(spell.form==='blackCoffin'||spell.form==='mugetsu') return bleachCue(spell.form,t);
  if(Object.hasOwn(animeSlashArt,spell.form)) return animeSlashCue(spell,t);
  if(spell.form==='excalibur') return excaliburCue(t);
  if(Object.hasOwn(animeStrikes,spell.form)) return animeStrikeCue(spell,t);
  if(spell.form==='kamehameha') return kamehamehaCue(t);
  if(spell.form==='hollow') return voidCue(t);
  if(spell.form==='infinity') return infiniteDomainCue(t);
  if(spell.form==='shrine') return shrineCue(t);
  const cue=python.smallmagic_cue(spell.form,t);
  if(!cue) return null;
  const [shadow,flash,shake,fov]=pythonTuple(cue);
  return {color:spell.color,shadow,flash,shake,fov};
}
