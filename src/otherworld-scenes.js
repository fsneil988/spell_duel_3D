import {python} from './python-runtime.js';
import * as T from 'three';
import {beats} from './smallmagic-timing.js';

function trajectory(fx,from,to,color,width,bend=0){
  const offset=to.clone().sub(from).setY(0).normalize();
  const side=new T.Vector3(offset.z,0,-offset.x);
  const points=Array.from({length:12},(_,i)=>{
    const p=i/11;
    return from.clone().lerp(to,p).addScaledVector(side,Math.sin(p*Math.PI)*bend);
  });
  return fx.link(points,width,color);
}

export const otherworldScenes={
  parallax(fx){
    const {origin,glow,floor,radius}=fx;
    const pair=[glow('twirl',0x67bfff),glow('twirl',0xff5e8c)];
    const contact=new T.Vector3(0,.80,0),start=origin.clone().setY(Math.max(1.3,origin.y));
    const fibers=[trajectory(fx,start,contact,0xac87ff,.25,.36),
      trajectory(fx,start,contact,0xffddff,.105,-.19),
      trajectory(fx,start,contact,0x84aaff,.077,-.55)];
    const lens=glow('flash',0xe9b2ff),mark=floor(4);
    return t=>python.otherworld_frame('base_parallax',t,pair,start,contact,fibers,lens,fx.radius,mark);
  },
  fractured(fx){
    const {plane,glow,floor,radius}=fx;
    const breaks=Array.from({length:3},(_,i)=>plane(4,i?0xff4977:0xffe0e9));
    const snap=glow('spark',0xff5985),crack=floor(4,0xff4269);
    return t=>python.otherworld_frame('base_fractured',t,breaks,fx.radius,snap,crack);
  },
  silent(fx){
    const {group,paint,floor,glow,radius}=fx;
    const shell=paint(group,new T.SphereGeometry(1,45,22,0,Math.PI*2,0,Math.PI/2),3,0x96a9ff);
    const seal=floor(0,0xb594ff);
    const stars=Array.from({length:18},(_,i)=>glow(i%3?'magic':'flash',i%2?0xbbaaff:0xb7ecff));
    return t=>python.otherworld_frame('base_silent',t,shell,fx.radius,seal,stars);
  },
  crosscut(fx){
    const {plane,floor,radius,glow}=fx;
    const axes=Array.from({length:4},(_,i)=>plane(1,i%2?0xff5a83:0xff99b3));
    const seal=floor(4,0xfc497a);
    const shards=fx.embers(13,'spark');
    return t=>python.otherworld_frame('base_crosscut',t,axes,seal,fx.radius,shards);
  },
  spring(fx){
    const {origin,glow,radius}=fx;
    const start=origin.clone().setY(Math.max(.90,origin.y));
    const end=new T.Vector3(0,1.1,0);
    const threads=beats.spring.map((_,i)=>trajectory(fx,start,end,0xffb285,.08+i*.025,(i-2)*.53));
    const knuckles=beats.spring.map((_,i)=>glow(i===4?'flash':'spark',i%2?0xff9365:0xffd298));
    const line=new T.Vector3();
    return t=>python.otherworld_frame('base_spring',t,threads,line,start,end,knuckles,fx.radius);
  },
  triplet(fx){
    const {plane,floor,origin,radius,group}=fx;
    const root=new T.Group(); group.add(root);
    root.position.copy(origin); root.position.y=0;
    root.rotation.y=Math.atan2(-origin.x,-origin.z);
    const blade=beats.triplet.map((_,i)=>plane(1,i===1?0xb2ffe0:0x52e6a6,root));
    const mist=floor(0,0x74ead3);
    return t=>python.otherworld_frame('base_triplet',t,mist,fx.radius,blade);
  },
  cloud(fx){
    const {glow,floor,link,radius}=fx;
    const banks=Array.from({length:6},(_,i)=>glow(i%2?'smoke':'twirl',i%2?0x5152a6:0x7aa8ec));
    const bolts=beats.cloud.map((_,i)=>link(Array.from({length:11},(_,j)=>{
      const y=(1-j/10)*5;
      return new T.Vector3((i-1)*1.04+Math.sin(i+j*2.52)*.35,y,Math.sin(j*2.13)*.35);
    }),.081+i*.018,i?0x93a9ff:0xd1f2ff));
    const strike=floor(4,0x98c6ff);
    return t=>python.otherworld_frame('base_cloud',t,banks,fx.radius,bolts,strike);
  },
  heel(fx){
    const {origin,glow,floor,plane,radius}=fx;
    const splash=floor(0,0xff963e);
    const heels=[plane(1,0xff773b),plane(1,0xffbf67)];
    const flare=glow('flame',0xff8143);
    const embers=fx.embers(14,'spark');
    const turn=Math.atan2(origin.x,origin.z);
    return t=>python.otherworld_frame('base_heel',t,splash,heels,fx.radius,turn,flare,embers);
  }
};
