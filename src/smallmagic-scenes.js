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
import {beats} from './smallmagic-timing.js';

const TAU=Math.PI*2;
const ease=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const around=(time,hit,fall=.18)=>time<hit?0:Math.exp(-(time-hit)/fall);
const pulse=(time,cues,fall)=>Math.max(0,...cues.map(hit=>around(time,hit,fall)));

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
  function opacity(item,power){item.material.uniforms.strength.value=power;item.visible=power>.003;}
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
  function scatter(particles,t,amp,speed,lift){
    for(const {item,a,seed} of particles){
      const angle=a+t*speed;
      const r=radius*(.11+seed*.67)*Math.min(1.42,t*2.6);
      item.position.set(Math.cos(angle)*r,.15+lift*Math.max(0,(1.3+seed)*t-t*t*1.8),Math.sin(angle)*r);
      item.scale.setScalar(radius*(.13+seed*.13));
      item.material.rotation=angle;
      item.material.opacity=amp*(.44+seed*.53);
    }
  }
  function drawWithClock(draw){
    return (t,length)=>{
      for(const uniform of parts) uniform.value=t;
      draw(t,length);
    };
  }
  return {group,origin,radius,color,accent,plane,floor,paint,glow,opacity,link,embers,scatter,drawWithClock};
}

const directors={
  ember(fx){
    const {glow,floor,opacity,embers,scatter,origin,radius}=fx;
    const flame=glow('flame'),core=glow('flash',0xfff5bc);
    const sparks=embers(16,'spark'),burn=floor(0),after=glow('smoke');
    return t=>{
      const flight=ease(t,0,.30);
      flame.position.copy(origin).multiplyScalar(1-flight);
      flame.position.y+=Math.sin(flight*Math.PI)*.52;
      flame.scale.set(1+flight*.7,1.5+flight,1);
      flame.material.rotation=-.65;
      flame.material.opacity=envelope(t,0,.07,.25,.38);
      core.position.copy(flame.position);
      core.scale.setScalar(.78+flight*.57);
      const hit=pulse(t,beats.ember,.12);
      core.material.opacity=flame.material.opacity*.85+hit*.35;
      burn.scale.setScalar(radius*(.48+.24*ease(t,.3,.75)));
      opacity(burn,envelope(t,.28,.38,1.20,1.72)*(.41+hit*.64));
      after.position.y=.54+t*.39;
      after.scale.setScalar(radius*1.45);
      after.material.opacity=envelope(t,.31,.45,.93,1.67)*.52;
      scatter(sparks,Math.max(0,t-.30),envelope(t,.29,.34,.56,1.12),1.9,2.0);
    };
  },
  frost(fx){return cone(fx,true);},
  wind(fx){return cone(fx,false);},
  bloom(fx){
    const {group,floor,opacity,glow,radius}=fx;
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
    return t=>{
      const life=envelope(t,.03,.44,2.72,3.17);
      const healing=pulse(t,beats.bloom,.25);
      seal.scale.setScalar(radius*1.18);
      opacity(seal,life*(.56+healing*.40));
      seal.rotation.z=t*.29;
      for(const {base,stem,petal,i} of flora){
        const grow=ease(t,i*.036,.36+i*.036);
        base.scale.setScalar(.16+grow*.91);
        base.rotation.z=.17*Math.sin(t*2.3+i);
        opacity(stem,life*grow*.84);
        petal.scale.setScalar(.40+healing*.40);
        petal.material.opacity=life*grow*(.54+healing*.42);
      }
    };
  },
  well(fx){
    const {group,plane,floor,opacity,glow,radius,origin}=fx;
    const basin=floor(0,0xa667ff);
    const halo=plane(0);
    const hollow=new T.Mesh(new T.SphereGeometry(1,28,18),new T.MeshBasicMaterial({color:0x09071a}));
    group.add(hollow);
    const flecks=fx.embers(17,'trace'),rupture=glow('twirl',0xc6a6ff);
    return t=>{
      const swell=envelope(t,.04,.34,1.43,1.76);
      const last=around(t,1.58,.18);
      halo.position.y=radius*.37;
      halo.rotation.y=Math.atan2(origin.x,origin.z);
      halo.rotation.z=t*1.7;
      halo.scale.setScalar(radius*(.49+swell*.27));
      opacity(halo,swell*.93);
      hollow.position.copy(halo.position);
      hollow.scale.setScalar(.02+swell*radius*.23);
      hollow.visible=swell>.015;
      basin.scale.setScalar(radius*(.89+last*.44));
      opacity(basin,swell*.65+last*.65);
      for(const {item,a,seed} of flecks){
        const phase=(t*1.55+seed)%1;
        const r=radius*phase*(1-last*.2);
        item.position.set(Math.cos(a+t*5)*r,.19+(1-phase)*radius*.47,Math.sin(a+t*5)*r);
        item.scale.set(.41,.93,1);
        item.material.rotation=a+t*5;
        item.material.opacity=swell*(1-phase)*.86;
      }
      rupture.position.y=.46;
      rupture.scale.setScalar(radius*(.62+last*.63));
      rupture.material.opacity=last*.87;
    };
  },
  funnel(fx){
    const {opacity,radius,glow,floor}=fx;
    const spirals=Array.from({length:4},(_,i)=>fx.link(Array.from({length:39},(_,j)=>{
      const p=j/38,a=p*TAU*2.1+i*TAU/4;
      const r=radius*(.17+p*.59);
      return new T.Vector3(Math.cos(a)*r,p*radius*2.75,Math.sin(a)*r);
    }),.079+i*.022,i%2?0xd7ffea:0x71dac5));
    const mist=glow('twirl'),foot=floor(0);
    return t=>{
      const life=envelope(t,.03,.29,2.13,2.43),strike=pulse(t,beats.funnel,.13);
      for(const [i,spiral] of spirals.entries()){
        spiral.rotation.y=t*(4.5+i*.29);
        spiral.scale.set(.70+life*.26,.44+life*.60,.70+life*.26);
        opacity(spiral,life*(.48+strike*.28));
      }
      foot.scale.setScalar(radius*1.24);
      foot.rotation.z=-t*2.8;
      opacity(foot,life*.76);
      mist.position.y=radius*.77;
      mist.scale.set(radius*2.3,radius*3.9,1);
      mist.material.rotation=t*.29;
      mist.material.opacity=life*.49;
    };
  },
  clock(fx){
    const {radius,opacity,floor,link,glow}=fx;
    const dial=floor(4,0xffd395);
    const ticks=Array.from({length:12},(_,i)=>{
      const a=i*TAU/12;
      return link([new T.Vector3(Math.sin(a)*radius*.72,.14,Math.cos(a)*radius*.72),
        new T.Vector3(Math.sin(a)*radius*(i%3?.82:.92),.14,Math.cos(a)*radius*(i%3?.82:.92))],.043);
    });
    const hand=link([new T.Vector3(0,.19,0),new T.Vector3(.1,.19,radius*.44),
      new T.Vector3(0,.19,radius*.69)],.049,0xffeba8);
    const ghosts=Array.from({length:3},()=>glow('trace'));
    return t=>{
      const life=envelope(t,0,.20,1.72,2.03),rewind=ease(t,1.14,1.57);
      dial.scale.setScalar(radius*1.14);
      dial.rotation.z=.44*t-TAU*rewind;
      opacity(dial,life*.85);
      hand.rotation.y=.40-4.7*rewind;
      opacity(hand,life);
      ticks.forEach((tick,i)=>opacity(tick,life*(.42+.53*ease(t,i*.027,i*.027+.13))));
      for(const [i,part] of ghosts.entries()){
        const a=i*2.1+hand.rotation.y;
        part.position.set(radius*.51*Math.sin(a),.46+i*.26,radius*.51*Math.cos(a));
        part.scale.set(.48,1.05,1);
        part.material.rotation=-a;
        part.material.opacity=life*rewind*.68;
      }
    };
  },
  blade(fx){
    const {origin,group,plane,opacity,radius,glow}=fx;
    const cut=new T.Group();group.add(cut);
    cut.position.copy(origin).multiplyScalar(.46);cut.position.y=.95;
    cut.rotation.y=Math.atan2(origin.x,origin.z)-Math.PI/2;
    const edge=plane(1,0xffd59d,cut),halo=plane(1,0xff9a72,cut);
    edge.scale.set(Math.max(radius,Math.hypot(origin.x,origin.z))*.69,1.5,1);
    halo.scale.copy(edge.scale).multiplyScalar(1.15);
    halo.position.z=.11;
    const trace=glow('slash',0xffcdaa,cut);
    return t=>{
      const strike=envelope(t,.12,.25,.33,.68);
      cut.rotation.z=.25-t*.51;
      opacity(edge,strike*.94);
      opacity(halo,strike*.52);
      trace.scale.set(radius*2.8,radius*1.9,1);
      trace.material.opacity=strike*.50;
      trace.material.rotation=.42-t*.67;
    };
  },
  rock(fx){return strata(fx,false);},
  earth(fx){return strata(fx,true);},
  dome(fx){
    const {group,floor,plane,paint,opacity,radius}=fx;
    const roof=paint(group,new T.SphereGeometry(1,40,24,0,TAU,0,Math.PI/2),3,0xd963b7);
    roof.position.y=.05;
    const boundary=floor(0);
    const cuts=Array.from({length:3},()=>plane(1,0xff87c9));
    return t=>{
      const life=envelope(t,.09,.38,2.55,2.79),stroke=pulse(t,beats.dome,.12);
      roof.scale.set(radius*(.21+.76*life),radius*(.36+.43*life),radius*(.21+.76*life));
      roof.rotation.y=t*.45;
      opacity(roof,life*(.38+stroke*.38));
      boundary.scale.setScalar(radius*1.2);
      opacity(boundary,life*.85);
      for(const [i,cut] of cuts.entries()){
        cut.position.y=1.08+i*.43;
        cut.rotation.set(.2+i*.28,t*1.5+i*1.13,-.45+i*.44);
        cut.scale.set(radius,1.08+i*.26,1);
        opacity(cut,stroke*life*(.72-i*.13));
      }
    };
  },
  weight(fx){
    const {floor,plane,opacity,radius,glow}=fx;
    const rings=Array.from({length:3},(_,i)=>floor(i%2?0:4));
    const beam=plane(5,0xff6a69),flash=glow('flash');
    beam.scale.set(radius*.66,radius*1.55,1);
    beam.position.y=radius*.93;
    return t=>{
      const strike=pulse(t,beats.weight,.14);
      for(const [i,ring] of rings.entries()){
        const hit=beats.weight[i];
        const down=ease(t,hit-.28,hit);
        ring.position.y=.08+(1-down)*(2.5+i*.73);
        ring.scale.setScalar(radius*(.61+down*.36));
        opacity(ring,envelope(t,hit-.34,hit-.19,hit,hit+.26));
      }
      beam.rotation.y=t*.43;
      opacity(beam,strike*.73);
      flash.position.y=.31;
      flash.scale.setScalar(radius*1.55);
      flash.material.opacity=strike*.59;
    };
  },
  spear(fx){return thunder(fx,false);},
  bolt(fx){return thunder(fx,true);},
  giant(fx){
    const {group,paint,link,opacity,glow,radius,origin}=fx;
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
    return t=>{
      const assemble=envelope(t,.03,.67,1.43,2.21);
      const stroke=ease(t,.98,1.32),blast=around(t,1.32,.30);
      sentinel.scale.set(.60+assemble*.41,.40+assemble*.56,.71+assemble*.26);
      sentinel.rotation.x=stroke*.29;
      for(const component of [head,helm,chest,hammer]) opacity(component,assemble*.86);
      for(const {arm,sleeve,greave} of joints){
        arm.rotation.x=-ease(t,.40,.98)*1.42+stroke*2.38;
        opacity(sleeve,assemble*.79);
        opacity(greave,assemble*.54);
      }
      headFlare.position.set(0,4.1*assemble,0);
      headFlare.scale.setScalar(1.45+blast*2.9);
      headFlare.material.opacity=assemble*.53+blast*.38;
      impact.scale.setScalar(radius*(.78+ease(t,1.32,1.72)*.68));
      opacity(impact,blast*.92);
    };
  },
  ward(fx){
    const {group,paint,floor,opacity,radius,glow}=fx;
    const shield=paint(group,new T.SphereGeometry(1,36,25),3,0x7edbed);
    const circuit=floor(0,0x9cedef);
    const sparks=Array.from({length:8},()=>glow('spark'));
    return t=>{
      const life=envelope(t,.02,.30,1.79,2.01);
      shield.position.y=1.37;
      shield.rotation.y=t*.58;
      shield.scale.set(radius*.63*life,1.49*life,radius*.63*life);
      opacity(shield,life*(.55+.18*Math.sin(t*8)));
      circuit.scale.setScalar(radius*.89);
      opacity(circuit,life*.69);
      for(const [i,s] of sparks.entries()){
        const a=i*TAU/8+t*1.9;
        s.position.set(Math.cos(a)*radius*.58,1.25+.72*Math.sin(a*2),Math.sin(a)*radius*.58);
        s.scale.setScalar(.37+.09*Math.sin(a));
        s.material.opacity=life*.66;
      }
    };
  },
  stars(fx){return salvo(fx,false);},
  dart(fx){return salvo(fx,true);},
  dive(fx){
    const {glow,origin,plane,floor,opacity,radius}=fx;
    const bird=plane(1,0xa6f4ff);
    const streak=glow('trace',0xc1ebff);
    const shock=floor(4);
    return t=>{
      const flight=ease(t,.35,.94);
      bird.position.copy(origin).multiplyScalar(1-flight);
      bird.position.y+=(1-flight)*6.3;
      bird.scale.set(radius*.59,1.36,1);
      bird.rotation.z=-.42+flight*.49;
      opacity(bird,envelope(t,.25,.40,.93,1.08));
      streak.position.copy(bird.position);
      streak.position.y+=1.45;
      streak.scale.set(1.18,5.4,1);
      streak.material.rotation=-.42+flight*.29;
      streak.material.opacity=envelope(t,.39,.54,.93,1.13)*.89;
      const hit=around(t,.94,.33);
      shock.scale.setScalar(radius*(.43+ease(t,.94,1.33)*.99));
      opacity(shock,hit*.93);
    };
  }
};

function cone(fx,cold){
  const {glow,plane,opacity,radius}=fx;
  const sheets=Array.from({length:3},()=>plane(cold?2:1));
  const flecks=Array.from({length:12},(_,i)=>glow(cold?(i%3?'trace':'smoke'):'slash'));
  const key=cold?'frost':'wind';
  return t=>{
    const travel=ease(t,.04,.63),force=pulse(t,beats[key],cold?.22:.25);
    const life=envelope(t,.03,.20,cold?.94:.53,cold?1.25:.85);
    for(const [i,sheet] of sheets.entries()){
      sheet.position.set((i-1)*.31,.53+i*.15,radius*(.25+travel*.25));
      sheet.rotation.set(-1.12+i*.24,0,i*.16-.18);
      sheet.scale.set(radius*(.37+travel*.31),radius*.52,1);
      opacity(sheet,life*(.47+force*.52));
    }
    for(const [i,item] of flecks.entries()){
      const f=(t*(cold?2.6:2.2)+i/flecks.length)%1;
      item.position.set((i%7-3)*f*radius*.15,.37+f*.91+Math.sin(i)*.13,f*radius);
      item.scale.set(.38+f*.27,.48+f*.56,1);
      item.material.rotation= i%2 ? -f : f;
      item.material.opacity=life*(1-f)*(.52+force*.45);
    }
  };
}

function strata(fx,earth){
  const {group,plane,opacity,radius,glow}=fx;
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
  return (t,length)=>{
    const fall=earth?0:1.70;
    const growth=earth?envelope(t,.01,.16,.36,length):envelope(t,.13,.66,1.69,2.25);
    const hit=earth?envelope(t,0,.07,.12,length):around(t,fall,.24);
    for(const {item,angle,seed} of chips){
      const r=earth?radius*(.14+seed*.52):radius*(.24+seed*.68)*(1-.77*ease(t,.10,1.38));
      const lift=earth?growth*(.3+seed*1.8):growth*(1.4+seed*3.7)*(1-ease(t,1.54,fall));
      item.position.set(Math.cos(angle+t*.73)*r,.07+lift,Math.sin(angle+t*.73)*r);
      item.rotation.set(angle*.17+t,angle+t*.43,seed*t*2.7);
      item.scale.set(.13+seed*.67,earth?growth*(.34+seed*2.6):.29+seed*.75,.22+seed*.60);
    }
    cluster.visible=growth>.025;
    cracks.scale.setScalar(radius*(.89+hit*.28));
    opacity(cracks,hit*.96+growth*.46);
    dust.position.y=.35+hit*.39;
    dust.scale.setScalar(radius*(1.3+growth*.47));
    dust.material.opacity=hit*.66;
    beam.position.y=radius*.72;
    beam.scale.set(radius*.51,radius*1.09,1);
    opacity(beam,hit*.68);
  };
}

function thunder(fx,chain){
  const {origin,group,opacity,radius,glow,floor}=fx;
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
  return t=>{
    const hit=around(t,chain?.22:.88,.17);
    for(const [i,path] of paths.entries()){
      path.rotation.y=(chain?.025:1)*Math.sin(t*20+i);
      opacity(path,hit*(.51+.44*Math.sin(t*34+i)**2));
    }
    const fly=ease(t,0,.43);
    javelin.position.copy(origin).multiplyScalar(1-fly);
    javelin.position.y+=.39+Math.sin(Math.PI*fly)*1.4;
    javelin.rotation.x=.75*(1-fly);
    opacity(edge,chain?0:envelope(t,.04,.18,.91,1.26));
    floorGlow.scale.setScalar(radius*(.64+ease(t,.88,1.30)*.48));
    opacity(floorGlow,hit*.85+(!chain?envelope(t,.41,.52,.83,.92)*.58:0));
    flash.position.y=.59;
    flash.scale.setScalar(radius*1.25);
    flash.material.opacity=hit*.78;
  };
}

function salvo(fx,red){
  const {glow,floor,opacity,origin,radius}=fx;
  const reticle=floor(red?0:4);
  const bolts=Array.from({length:red?3:9},(_,i)=>glow(i%3?'trace':'flash',red?0xff4c6c:0xb8a2ff));
  return t=>{
    const times=red?beats.dart:beats.stars;
    opacity(reticle,envelope(t,.02,.19,1.15,1.66)*(.46+pulse(t,times,.13)*.48));
    reticle.scale.setScalar(radius*.61);
    reticle.rotation.z=t*(red?-2.4:1.54);
    for(const [i,bolt] of bolts.entries()){
      const hit=times[i%3];
      const f=ease(t,hit-.22,hit+.09);
      const side=Math.floor(i/3)-1;
      bolt.position.copy(origin).multiplyScalar(1-f);
      bolt.position.x+=Math.sin(f*Math.PI)*side*1.42;
      bolt.position.y+=.59+Math.sin(f*Math.PI)*(.61+Math.abs(side)*.38);
      bolt.scale.set(red?.62:.73,red?1.12:1.32,1);
      bolt.material.rotation=f*(side+.45);
      bolt.material.opacity=envelope(t,hit-.22,hit-.12,hit+.02,hit+.25)*.93;
    }
  };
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

const strongest={
  ember:.16,frost:.12,wind:.24,bloom:.10,well:.35,funnel:.20,clock:.24,blade:.30,rock:.55,
  dome:.29,weight:.37,spear:.47,giant:.61,ward:.16,stars:.16,earth:.25,dart:.17,dive:.45,bolt:.34,parallax:.72,fractured:.47,silent:.58,crosscut:.39,spring:.32,triplet:.41,cloud:.52,heel:.42
};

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
  const strength=strongest[spell.form];
  if(!strength) return null;
  const times=spell.form==='earth'?[0]:beats[spell.form];
  const peak=pulse(t,times,.18);
  const first=times[0];
  const build=envelope(t,0,Math.min(.31,first*.45+.13),
    Math.max(.56,first),Math.max(1.17,first+.38));
  return {color:spell.color,shadow:strength*build*.40,flash:strength*peak*.57,
    shake:peak*strength*.71,fov:strength*peak*2.1};
}
