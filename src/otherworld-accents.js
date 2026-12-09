import {python} from './python-runtime.js';
import * as T from 'three';
import {beats} from './smallmagic-timing.js';

const TAU=Math.PI*2;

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

const accents={
  parallax(fx){
    const {origin,radius,group,glow}=fx;
    const start=origin.clone().setY(Math.max(1.3,origin.y));
    const end=new T.Vector3(0,1,0);
    const line=glow('flash',0xcbb5ff);
    const spun=Array.from({length:12},(_,i)=>glow(i%2?'magic':'trace',i%3?0x9e8cff:0xfa7fa8));
    const aim=new T.Vector3();
    return t=>python.otherworld_frame('accent_parallax',t,aim,start,end,line,spun,fx.radius);
  },
  fractured(fx){
    const back=bolts(fx.group,0x180b1b,8,6);
    const hot=bolts(fx.group,0xff426f,8,8);
    const bloom=fx.glow('flash',0xffb4c1);
    return t=>python.otherworld_frame('accent_fractured',t,back,hot,fx.radius,bloom);
  },
  silent(fx){
    const knots=fx.embers(29,'magic');
    const layers=Array.from({length:3},(_,i)=>cut(fx.group,i%2?0x96bcfa:0xa4f4f7,-2.8,2.8,i*.29));
    return t=>python.otherworld_frame('accent_silent',t,knots,layers,fx.radius);
  },
  crosscut(fx){
    const traces=beats.crosscut.map((_,i)=>cut(fx.group,i%2?0xe998b6:0xff446e,-1.1,1.65,-.95+i*.62));
    return t=>python.otherworld_frame('accent_crosscut',t,traces,fx.radius);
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
    const target=new T.Vector3(0,1.04,0);
    const aim=new T.Vector3();
    return t=>python.otherworld_frame('accent_spring',t,aim,fx.origin,target,hand,plates,smoke,fx.radius);
  },
  triplet(fx){
    const pivot=new T.Group();
    fx.group.add(pivot);
    pivot.position.copy(fx.origin).setY(0);
    pivot.rotation.y=Math.atan2(-fx.origin.x,-fx.origin.z);
    const ribbons=beats.triplet.map((_,i)=>cut(pivot,i===1?0xadf9b8:0x54dda6,-1.25,1.25,(i-1)*.96));
    return t=>python.otherworld_frame('accent_triplet',t,ribbons);
  },
  cloud(fx){
    const branching=bolts(fx.group,0xc6edff,7,9);
    const roll=fx.floor(2,0x7a8bff);
    const fog=fx.embers(14,'smoke');
    return t=>python.otherworld_frame('accent_cloud',t,branching,fx.radius,roll,fog);
  },
  heel(fx){
    const side=Math.atan2(fx.origin.x,fx.origin.z);
    const start=fx.origin.clone().setY(.09);
    const trail=[cut(fx.group,0xff7130,-2.24,2.1,-.15),cut(fx.group,0xffa343,-1.23,1.45,.64)];
    const embers=fx.embers(18,'flame');
    return t=>python.otherworld_frame('accent_heel',t,trail,start,side,fx.radius,embers);
  }
};

export function otherworldAccent(fx,form){
  return accents[form]?.(fx);
}
