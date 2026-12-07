import * as T from 'three';
import {beats} from './smallmagic-timing.js';

const TAU=Math.PI*2;
const ease=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const pulse=(t,at,tail)=>t<at?0:Math.exp(-(t-at)/tail);
const peak=(t,form,tail)=>Math.max(...beats[form].map(at=>pulse(t,at,tail)));

function bolts(group,color,arms,count){
  let seed=113;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  return Array.from({length:count},(_,i)=>{
    const points=Array.from({length:13},(_,n)=>{
      const f=n/12,side=(random()-.5)*Math.sin(f*Math.PI);
      return new T.Vector3(side*(1+arms*.11),f,side*.7);
    });
    const material=new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,
      toneMapped:false,blending:i%4===0?T.NormalBlending:T.AdditiveBlending});
    const tube=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),26,.009+(i%3)*.009,5,false),material);
    group.add(tube);
    return tube;
  });
}

function cut(group,color,start,end,roll){
  const path=[];
  for(let i=0;i<=32;i++){
    const f=i/32,a=start+(end-start)*f;
    path.push({a,w:Math.sin(Math.PI*f)**.71*(.095+.28*f)});
  }
  const positions=[],uvs=[],indices=[];
  for(const [i,{a,w}] of path.entries()){
    for(const side of [-1,1]){
      const r=1+side*w;
      positions.push(Math.sin(a)*r,0,Math.cos(a)*r);
      uvs.push(i/32,side===1?1:0);
    }
    if(i>0){const n=i*2;indices.push(n-2,n-1,n,n-1,n+1,n);}
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{color:{value:new T.Color(color)},clock:{value:0},alpha:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;
      uniform vec3 color;uniform float clock,alpha;
      void main(){
        float oblique=tex.y+.10*sin(tex.x*58.-clock*28.);
        float edge=exp(-abs(oblique-.86)*39.);
        float bright=exp(-abs(oblique-.71)*16.);
        float filaments=pow(.5+.5*sin(tex.x*88.+tex.y*25.-clock*20.),7.);
        float puff=exp(-abs(tex.y-.57)*6.);
        vec3 tint=mix(color,vec3(1.,.96,.87),clamp(edge*.96+bright*.45,0.,1.));
        float cut=clamp((edge+bright*.64+puff*.27+filaments*puff*.39)*alpha,0.,.98);
        gl_FragColor=vec4(tint,cut);
        #include <colorspace_fragment>
      }`
  });
  const object=new T.Mesh(geometry,material);
  object.rotation.z=roll;
  group.add(object);
  return object;
}
function sweep(arc,t,opacity){
  arc.material.uniforms.clock.value=t;
  arc.material.uniforms.alpha.value=opacity;
  arc.visible=opacity>.008;
}

const accents={
  parallax(fx){
    const {origin,radius,group,glow}=fx;
    const start=origin.clone().setY(Math.max(1.3,origin.y));
    const end=new T.Vector3(0,1,0);
    const line=glow('flash',0xcbb5ff);
    const spun=Array.from({length:12},(_,i)=>glow(i%2?'magic':'trace',i%3?0x9e8cff:0xfa7fa8));
    const aim=new T.Vector3();
    return t=>{
      const lift=ease(t,.03,.42),meet=ease(t,.41,.83),strike=pulse(t,.83,.20);
      const along=lift*.53+meet*.38;
      const a=t*6;
      aim.copy(start).lerp(end,along);
      line.position.copy(aim);
      line.scale.setScalar(.39+meet*2.2+strike*.91);
      line.material.opacity=envelope(t,.14,.32,.88,1.29)*.81;
      for(const [i,part] of spun.entries()){
        const phase=i/12;
        const radiusNow=radius*(.11+.62*(1-meet))*(.41+phase*.61);
        part.position.copy(aim);
        part.position.x+=Math.sin(a+i*2.4)*radiusNow;
        part.position.y+=Math.cos(a+i*2.4)*radiusNow;
        part.position.z+=(phase-.5)*radiusNow;
        part.scale.set(.32,.74,1);
        part.material.rotation=a+i*.39;
        part.material.opacity=envelope(t,.05,.29,.88,1.37)*(.35+strike*.45);
      }
    };
  },
  fractured(fx){
    const back=bolts(fx.group,0x180b1b,8,6);
    const hot=bolts(fx.group,0xff426f,8,8);
    const bloom=fx.glow('flash',0xffb4c1);
    return t=>{
      const after=pulse(t,.54,.16),first=pulse(t,.24,.08);
      const force=Math.max(first*.34,after);
      for(const [set,list] of [back,hot].entries()){
        for(const [i,arc] of list.entries()){
          const a=i*TAU/list.length+t*.52;
          arc.position.set(Math.sin(a)*.22,1.08,Math.cos(a)*.21);
          arc.rotation.set(a*.66,a,.66+i*.35);
          arc.scale.set(1.4,fx.radius*(.46+i%3*.35)*(1+force*.32),1.4);
          arc.material.opacity=force*(set?.81:.94);
        }
      }
      bloom.position.y=1.06;
      bloom.scale.setScalar(1.18+after*2.5);
      bloom.material.opacity=.74*after;
    };
  },
  silent(fx){
    const knots=fx.embers(29,'magic');
    const layers=Array.from({length:3},(_,i)=>cut(fx.group,i%2?0x96bcfa:0xa4f4f7,-2.8,2.8,i*.29));
    return t=>{
      const night=envelope(t,.14,.45,1.92,2.35);
      for(const {item,a,seed} of knots){
        const distance=fx.radius*(.36+seed*.57);
        item.position.set(Math.sin(a+t*.48)*distance,.5+seed*3.75,Math.cos(a+t*.48)*distance);
        item.scale.setScalar(.11+seed*.52);
        item.material.opacity=night*(.32+.65*seed);
      }
      for(const [i,layer] of layers.entries()){
        layer.position.y=.23+i*.83;
        layer.scale.setScalar(fx.radius*(.6+i*.12));
        layer.rotation.y=t*(i%2?-.81:.35)+i*1.8;
        sweep(layer,t,night*(.36+i*.17));
      }
    };
  },
  crosscut(fx){
    const traces=beats.crosscut.map((_,i)=>cut(fx.group,i%2?0xe998b6:0xff446e,-1.1,1.65,-.95+i*.62));
    return t=>{
      for(const [i,arc] of traces.entries()){
        const at=beats.crosscut[i];
        const spread=ease(t,at-.07,at+.26);
        arc.position.set(0,.85+i*.38,0);
        arc.rotation.x=-.62+i*.37;
        arc.rotation.y=i*1.37+t*.25;
        arc.scale.setScalar(fx.radius*(.49+spread*.66));
        sweep(arc,t,envelope(t,at-.055,at,at+.044,at+.31)*.86);
      }
    };
  },
  spring(fx){
    const hand=new T.Group();fx.group.add(hand);
    const stone=new T.IcosahedronGeometry(1,1);
    const plates=Array.from({length:5},(_,i)=>{
      const item=fx.paint(hand,stone,3,i?0xffbc83:0xff8359);
      item.position.set(i?(i-2.5)*.25:0,i?.10:-.2,i?.15:0);
      item.scale.set(i?.20:.63,i?.23:.34,i?.32:.42);
      return item;
    });
    const smoke=fx.embers(12,'trace');
    const aim=new T.Vector3();
    return t=>{
      const punches=beats.spring;
      const next=punches.findIndex(at=>t<at+.09);
      const i=next===-1?4:next;
      const at=punches[i];
      const stretch=ease(t,at-.11,at);
      const force=envelope(t,at-.13,at-.066,at+.035,at+.12);
      aim.copy(fx.origin).lerp(new T.Vector3(0,1.04,0),stretch);
      aim.x+=Math.sin(stretch*Math.PI)*(i-2)*.78;
      hand.position.copy(aim);
      hand.rotation.set(.15+stretch*.24,-.7+i*.31,.2+i*.16);
      hand.scale.setScalar((i===4?1.66:.79+i*.11)*(.72+stretch*.43));
      plates.forEach(part=>fx.opacity(part,force*.79));
      fx.scatter(smoke,Math.max(0,t-at),peak(t,'spring',.13)*.74,2.2,1.7);
    };
  },
  triplet(fx){
    const pivot=new T.Group();
    fx.group.add(pivot);
    pivot.position.copy(fx.origin).setY(0);
    pivot.rotation.y=Math.atan2(-fx.origin.x,-fx.origin.z);
    const ribbons=beats.triplet.map((_,i)=>cut(pivot,i===1?0xadf9b8:0x54dda6,-1.25,1.25,(i-1)*.96));
    return t=>{
      for(const [i,arc] of ribbons.entries()){
        const at=beats.triplet[i];
        const reach=ease(t,at-.09,at+.27);
        arc.position.set((i-1)*reach*1.84,1.0+i*.42,reach*(i===1?8.25:6.15));
        arc.scale.setScalar(.71+reach*2.68);
        arc.rotation.x=.27+i*.19;
        arc.rotation.y=(i-1)*.21;
        sweep(arc,t,envelope(t,at-.09,at+.02,at+.11,at+.39));
      }
    };
  },
  cloud(fx){
    const branching=bolts(fx.group,0xc6edff,7,9);
    const roll=fx.floor(2,0x7a8bff);
    const fog=fx.embers(14,'smoke');
    return t=>{
      const build=envelope(t,.12,.56,1.27,1.69),charge=peak(t,'cloud',.13);
      for(const [i,bolt] of branching.entries()){
        const a=i*2.4;
        bolt.position.set(Math.sin(a)*fx.radius*.24,.07,Math.cos(a)*fx.radius*.26);
        bolt.rotation.set(Math.sin(a)*.17,a,Math.cos(a)*.21);
        bolt.scale.set(1.43,4.4+i%3*.42,1.31);
        bolt.material.opacity=charge*(.32+.65*Math.sin(t*71+i)**2);
      }
      roll.scale.setScalar(fx.radius*1.2);
      fx.opacity(roll,build*.36+charge*.68);
      fx.scatter(fog,Math.max(0,t-.64),charge*.59,3.2,2.2);
    };
  },
  heel(fx){
    const side=Math.atan2(fx.origin.x,fx.origin.z);
    const start=fx.origin.clone().setY(.09);
    const trail=[cut(fx.group,0xff7130,-2.24,2.1,-.15),cut(fx.group,0xffa343,-1.23,1.45,.64)];
    const embers=fx.embers(18,'flame');
    return t=>{
      const steps=[.27,.60];
      for(const [i,arc] of trail.entries()){
        const at=steps[i];
        const step=ease(t,at-.076,at+.25);
        arc.position.copy(start).multiplyScalar(i?1-step:1);
        arc.position.y=.70+i*.52;
        arc.rotation.y=side+step*3.4+i*.22;
        arc.rotation.x=.30+i*.44;
        arc.scale.setScalar(fx.radius*(.79+step*.43));
        sweep(arc,t,envelope(t,at-.082,at+.018,at+.077,at+.32));
      }
      fx.scatter(embers,Math.max(0,t-.27),peak(t,'heel',.20)*.68,4.25,2.3);
    };
  }
};

export function otherworldAccent(fx,form){
  return accents[form]?.(fx);
}
