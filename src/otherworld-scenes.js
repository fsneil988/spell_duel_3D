import * as T from 'three';
import {beats} from './smallmagic-timing.js';

const ease=T.MathUtils.smoothstep;
const fade=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const hit=(t,at,tail=.18)=>t<at?0:Math.exp(-(t-at)/tail);
const impacts=(t,form,tail)=>Math.max(...beats[form].map(at=>hit(t,at,tail)));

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
    const {origin,glow,opacity,floor,radius}=fx;
    const pair=[glow('twirl',0x67bfff),glow('twirl',0xff5e8c)];
    const contact=new T.Vector3(0,.80,0),start=origin.clone().setY(Math.max(1.3,origin.y));
    const fibers=[trajectory(fx,start,contact,0xac87ff,.25,.36),
      trajectory(fx,start,contact,0xffddff,.105,-.19),
      trajectory(fx,start,contact,0x84aaff,.077,-.55)];
    const lens=glow('flash',0xe9b2ff),mark=floor(4);
    return t=>{
      const fusion=ease(t,.18,.78);
      const blast=hit(t,.83,.25);
      for(const [i,sprite] of pair.entries()){
        const angle=t*8+i*Math.PI;
        sprite.position.copy(start).lerp(contact,fusion*.66);
        sprite.position.x+=Math.cos(angle)*(1-fusion)*1.34;
        sprite.position.y+=Math.sin(angle)*(1-fusion)*1.23;
        sprite.scale.setScalar(1.2+fusion*.59);
        sprite.material.rotation=angle;
        sprite.material.opacity=fade(t,.02,.18,.77,.91);
      }
      fibers.forEach((fiber,i)=>opacity(fiber,blast*(1-i*.17)));
      lens.position.copy(contact);
      lens.scale.setScalar(1.2+radius*blast);
      lens.material.opacity=blast*.93;
      mark.scale.setScalar(radius*(.62+ease(t,.83,1.18)*.85));
      opacity(mark,blast*.83);
    };
  },
  fractured(fx){
    const {plane,glow,floor,opacity,radius}=fx;
    const breaks=Array.from({length:3},(_,i)=>plane(4,i?0xff4977:0xffe0e9));
    const snap=glow('spark',0xff5985),crack=floor(4,0xff4269);
    return t=>{
      const immediate=hit(t,.24,.12),echo=hit(t,.54,.24);
      for(const [i,part] of breaks.entries()){
        part.position.set(0,1.1+i*.14,0);
        part.rotation.set(.25+i*.23,t*.45+i*1.13,t*2+i*.54);
        part.scale.setScalar(radius*(.29+echo*.75+i*.12));
        opacity(part,Math.max(immediate*.63,echo)*(i===0?1:.62));
      }
      snap.position.y=1.14;
      snap.scale.setScalar(.8+radius*echo);
      snap.material.opacity=immediate*.43+echo*.85;
      crack.scale.setScalar(radius*(.69+ease(t,.54,.86)*.71));
      opacity(crack,echo*.92);
    };
  },
  silent(fx){
    const {group,paint,floor,glow,opacity,radius}=fx;
    const shell=paint(group,new T.SphereGeometry(1,45,22,0,Math.PI*2,0,Math.PI/2),3,0x96a9ff);
    const seal=floor(0,0xb594ff);
    const stars=Array.from({length:18},(_,i)=>glow(i%3?'magic':'flash',i%2?0xbbaaff:0xb7ecff));
    return t=>{
      const boundary=fade(t,.06,.43,1.94,2.29);
      const snap=hit(t,2.05,.21);
      shell.scale.set(radius*boundary,radius*boundary*.62,radius*boundary);
      shell.rotation.y=t*.46;
      opacity(shell,boundary*.63);
      seal.scale.setScalar(radius*(.68+.46*boundary));
      opacity(seal,boundary*.70+snap*.60);
      for(const [i,star] of stars.entries()){
        const a=i*2.399963+t*.41;
        const r=radius*(.27+i%5*.12)*boundary;
        star.position.set(Math.cos(a)*r,.38+i%7*.48,Math.sin(a)*r);
        star.scale.setScalar(.22+(i%3)*.13+snap*.29);
        star.material.rotation=-a;
        star.material.opacity=boundary*(.54+.24*Math.sin(i+t*7));
      }
    };
  },
  crosscut(fx){
    const {plane,floor,opacity,radius,glow}=fx;
    const axes=Array.from({length:4},(_,i)=>plane(1,i%2?0xff5a83:0xff99b3));
    const seal=floor(4,0xfc497a);
    const shards=fx.embers(13,'spark');
    return t=>{
      const stroke=impacts(t,'crosscut',.13);
      const life=fade(t,0,.21,1.25,1.77);
      seal.scale.setScalar(radius*1.2);
      opacity(seal,life*.50+stroke*.42);
      for(const [i,blade] of axes.entries()){
        blade.position.y=.6+i*.51;
        blade.rotation.set(i*.18,i*Math.PI/3+(i%2?.51:0),i%2?-.61:.49);
        blade.scale.set(radius*1.13,1.0+i*.22,1);
        opacity(blade,hit(t,beats.crosscut[i],.19)*.95);
      }
      fx.scatter(shards,Math.max(0,t-beats.crosscut[0])% .32,stroke*.75,4.5,2.5);
    };
  },
  spring(fx){
    const {origin,opacity,glow,radius}=fx;
    const start=origin.clone().setY(Math.max(.90,origin.y));
    const end=new T.Vector3(0,1.1,0);
    const threads=beats.spring.map((_,i)=>trajectory(fx,start,end,0xffb285,.08+i*.025,(i-2)*.53));
    const knuckles=beats.spring.map((_,i)=>glow(i===4?'flash':'spark',i%2?0xff9365:0xffd298));
    const line=new T.Vector3();
    return t=>{
      for(const [i,at] of beats.spring.entries()){
        const wind=fade(t,at-.12,at-.032,at+.014,at+.14);
        const fraction=ease(t,at-.14,at);
        opacity(threads[i],wind*.73);
        line.copy(start).lerp(end,fraction);
        line.x+=Math.sin(fraction*Math.PI)*(i-2)*.48;
        knuckles[i].position.copy(line);
        knuckles[i].scale.setScalar(.57+i*.13+hit(t,at,.13)*radius*.28);
        knuckles[i].material.opacity=wind*.70+hit(t,at,.10)*.28;
      }
    };
  },
  triplet(fx){
    const {plane,floor,opacity,origin,radius,group}=fx;
    const root=new T.Group(); group.add(root);
    root.position.copy(origin); root.position.y=0;
    root.rotation.y=Math.atan2(-origin.x,-origin.z);
    const blade=beats.triplet.map((_,i)=>plane(1,i===1?0xb2ffe0:0x52e6a6,root));
    const mist=floor(0,0x74ead3);
    return t=>{
      const stroke=impacts(t,'triplet',.15);
      opacity(mist,stroke*.72);
      mist.scale.setScalar(radius*(1.5+stroke));
      for(const [i,at] of beats.triplet.entries()){
        const fly=ease(t,at-.12,at+.35);
        blade[i].position.set((i-1)*fly*2.7,.8+i*.30,1.25+fly*(i===1?9.8:7.2));
        blade[i].scale.set(1.4+fly*2.6,1.0+fly*.67,1);
        blade[i].rotation.set(.26,(i-1)*.22,(i-1)*.65+.47-fly*.51);
        opacity(blade[i],fade(t,at-.10,at,at+.10,at+.33)*.99);
      }
    };
  },
  cloud(fx){
    const {glow,floor,link,opacity,radius}=fx;
    const banks=Array.from({length:6},(_,i)=>glow(i%2?'smoke':'twirl',i%2?0x5152a6:0x7aa8ec));
    const bolts=beats.cloud.map((_,i)=>link(Array.from({length:11},(_,j)=>{
      const y=(1-j/10)*5;
      return new T.Vector3((i-1)*1.04+Math.sin(i+j*2.52)*.35,y,Math.sin(j*2.13)*.35);
    }),.081+i*.018,i?0x93a9ff:0xd1f2ff));
    const strike=floor(4,0x98c6ff);
    return t=>{
      const life=fade(t,.03,.38,1.21,1.65),flashes=impacts(t,'cloud',.17);
      for(const [i,cloud] of banks.entries()){
        const a=i*2.4+t*.38;
        cloud.position.set(Math.cos(a)*radius*.42,4.9+i%3*.24,Math.sin(a)*radius*.42);
        cloud.scale.set(radius*1.19,radius*.53,1);
        cloud.material.rotation=a;
        cloud.material.opacity=life*(.37+flashes*.34);
      }
      for(const [i,bolt] of bolts.entries()) opacity(bolt,hit(t,beats.cloud[i],.13));
      strike.scale.setScalar(radius*(.61+flashes*.42));
      opacity(strike,flashes*.91);
    };
  },
  heel(fx){
    const {origin,glow,floor,opacity,plane,radius}=fx;
    const splash=floor(0,0xff963e);
    const heels=[plane(1,0xff773b),plane(1,0xffbf67)];
    const flare=glow('flame',0xff8143);
    const embers=fx.embers(14,'spark');
    const turn=Math.atan2(origin.x,origin.z);
    return t=>{
      const first=hit(t,.27,.16),last=hit(t,.60,.24);
      const spin=ease(t,.15,.55);
      splash.scale.setScalar(radius*(.69+spin*.57));
      splash.rotation.z=t*3.7;
      opacity(splash,first*.89+last*.66);
      for(const [i,heel] of heels.entries()){
        heel.position.y=.67+i*.46;
        heel.scale.set(radius*(.70+i*.25),1.0,1);
        heel.rotation.set(-.30+i*.31,turn+spin*4.12+i*.45,.58-i*1.05);
        opacity(heel,(i?last:first)*.99);
      }
      flare.position.y=.72+last*.61;
      flare.scale.set(radius*1.13,2.1+last,1);
      flare.material.opacity=last*.71;
      fx.scatter(embers,Math.max(0,t-.27),Math.max(first,last),3.8,3.0);
    };
  }
};
