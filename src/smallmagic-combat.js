import {eclipseTiming,kaguneTiming} from './eclipse-kagune.js';
import {standArrowTiming} from './stand-and-arrow.js';
import {ritualTiming} from './anime-rituals.js';
import {coffinTiming,mugetsuTiming} from './bleach-effects.js';
import {extendSpellRange} from './spell-range.js';
import {slashTiming} from './anime-slashes.js';
import {excalibur} from './excalibur.js';
import {animeStrikes} from './anime-strikes.js';
import {kamehameha} from './kamehameha.js';
import {shrineEnd,shrineHits,shrineWaves} from './shrine-domain.js';
import {domainTiming} from './infinite-domain.js';
import {voidTiming} from './void-cast.js';
import {beats as cueTimes} from './smallmagic-timing.js';
import {Vector3} from 'three';

export function castSmallMagic(spell,aim,time,player,power,api) {
  const {field,nearby,hurt,heal,guard,teleport,push,trail,impact}=api;
  const {range,form}=spell;
  const clocks=cueTimes[form];
  const origin=player.clone();
  const center=aim.clone();
  const direction=center.clone().sub(origin).setY(0);
  if(direction.lengthSq()<.01) direction.set(0,0,-1);
  direction.normalize();
  const damage=(foe,fraction)=>hurt(foe,Math.round(power*fraction));
  const hit=(point,radius,fraction,apply)=>{
    for(const foe of nearby(point,radius)){
      apply?.(foe);
      damage(foe,fraction);
    }
  };
  const slow=(foe,until)=>{foe.slow=Math.max(foe.slow??0,until);};
  const freeze=(foe,until)=>{foe.frozenUntil=Math.max(foe.frozenUntil??0,until);};
  const circle=(position,duration)=>field(position,time,duration);
  const schedule=(position,duration,beats,show=true)=>{
    const active=field(position,time,duration,now=>{
      const beat=beats.shift();
      beat.run(now);
      active.next=beats.length?time+beats[0].at:Infinity;
      if(!beats.length) active.pulse=null;
    },show);
    active.next=time+beats[0].at;
    return active;
  };
  const burst=(at,fraction,extra)=>({at,run:()=>hit(center,range,fraction,extra)});
  const climax=(at,fraction,extra)=>({at,run:()=>{impact(center);hit(center,range,fraction,extra);}});
  const area=(duration,beats)=>schedule(center,duration,beats);
  const nearest=(point,size)=>nearby(point,size).sort((a,b)=>
    a.body.position.distanceToSquared(point)-b.body.position.distanceToSquared(point));
  const targetAt=(position,foe,at)=>trail(position,foe.body.position,at,.28);
  const move=(foe,from,amount)=>push(foe,from,amount);
  const sweep=(from,heading,length,width,fraction,apply)=>{
    for(const foe of nearby(from,length+width)){
      const offset=foe.body.position.clone().sub(from).setY(0);
      const along=offset.dot(heading);
      if(along<-.30||along>length||offset.addScaledVector(heading,-along).length()>width) continue;
      apply?.(foe);
      damage(foe,fraction);
    }
  };
  const stages=(times,create)=>times.map((at,index)=>({at,run:now=>create(now,index)}));

  switch(form){
    case 'eclipse':
    case 'kagune': {
      const eclipse=form==='eclipse';
      const {beats,end,reach}=eclipse?eclipseTiming:kaguneTiming;
      const distance=Math.max(.9,Math.min(reach,Math.hypot(center.x-origin.x,center.z-origin.z)));
      center.copy(origin).addScaledVector(direction,distance);
      const sequence=schedule(origin,end,stages(beats,(now,index)=>{
        const last=index===beats.length-1;
        if(last) impact(center);
        if(eclipse){
          sweep(origin,direction,distance+.36,range,last?.53:.073,foe=>{
            if(last) move(foe,origin,2.2);
            else slow(foe,now+.11);
          });
        }else{
          hit(center,range,last?.73:.32,foe=>{
            if(last) move(foe,origin,2.55);
            else slow(foe,now+.26);
          });
        }
      }));
      sequence.group.userData.duelReach=distance;
      sequence.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'platinum': {
      const {beats,end,reach}=standArrowTiming.platinum;
      const distance=Math.max(1,Math.min(reach,Math.hypot(center.x-origin.x,center.z-origin.z)));
      const point=origin.clone().addScaledVector(direction,distance);
      const rush=schedule(origin,end,stages(beats,(now,index)=>{
        const last=index===beats.length-1;
        if(last) impact(point);
        sweep(origin,direction,distance+.46,range,last?.61:.19,foe=>{
          if(last) move(foe,origin,2.5);
          else slow(foe,now+.16);
        });
      }));
      rush.group.userData.standReach=distance;
      rush.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'requiem': {
      const {capture,reset,finish,end,reach}=standArrowTiming.requiem;
      const distance=Math.min(reach,Math.hypot(center.x-origin.x,center.z-origin.z));
      center.copy(origin).addScaledVector(direction,distance);
      const captured=new Map();
      const rewound=[];
      const event=area(end,[
        {at:capture,run:()=>{for(const foe of nearby(center,range)) captured.set(foe,foe.body.position.clone());}},
        {at:reset,run:now=>{
          impact(center);
          for(const foe of nearby(center,range*1.45)){
            const position=captured.get(foe);
            if(!position) continue;
            if(!foe.immovable) foe.body.position.copy(position);
            if(foe.plan){
              foe.windup=0;
              foe.attack=Math.max(foe.attack??0,now+.48);
            }
            rewound.push(foe);
            freeze(foe,now+.29);
            damage(foe,.49);
          }
        }},
        {at:finish,run:()=>{for(const foe of rewound) damage(foe,.97);}}
      ]);
      event.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      event.move=()=>{
        event.group.userData.requiemEchoes=Array.from(captured.values(),point=>({
          x:(point.x-center.x)*-direction.z+(point.z-center.z)*direction.x,
          z:-(point.x-center.x)*direction.x-(point.z-center.z)*direction.z
        })).slice(0,9);
      };
      break;
    }
    case 'sagittarius': {
      const {launch,flight,end,reach}=standArrowTiming.sagittarius;
      const muzzle=origin.clone().setY(api.floor(origin.x,origin.z)+1.65);
      const limit=api.cover(muzzle,direction,reach);
      const steps=14;
      const beats=Array.from({length:steps},(_,i)=>launch+flight*(i+1)/steps);
      const arrow=schedule(origin,end,stages(beats,(now,index)=>{
        if(arrow.group.userData.arrowImpact) return;
        const front=reach*(index+1)/steps;
        let nearestFoe=null,nearestDistance=Math.min(front,limit);
        for(const foe of nearby(muzzle,front+range)){
          const offset=foe.body.position.clone().sub(muzzle);
          const along=offset.dot(direction);
          if(along<0||along>nearestDistance||offset.addScaledVector(direction,-along).length()>range) continue;
          nearestFoe=foe;
          nearestDistance=along;
        }
        if(nearestFoe){
          damage(nearestFoe,1.92);
          move(nearestFoe,origin,2.43);
        }
        if(nearestFoe||front>=limit){
          arrow.group.userData.arrowStop=nearestDistance;
          arrow.group.userData.arrowImpact={at:now-time,distance:nearestDistance};
          impact(muzzle.clone().addScaledVector(direction,nearestDistance));
        }
      }));
      arrow.group.userData.arrowStop=limit;
      arrow.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'cruelSun':
    case 'guanyin': {
      const timing=ritualTiming[form];
      const distance=Math.max(1.6,Math.min(timing.reach,Math.hypot(center.x-origin.x,center.z-origin.z)));
      center.copy(origin).addScaledVector(direction,distance);
      const sun=form==='cruelSun';
      const beats=sun?[climax(timing.land,1.32,foe=>move(foe,center,2.0)),
        burst(1.57,.27),burst(1.95,.19)]:
        timing.beats.map((at,i)=>i===2?climax(at,.73,foe=>move(foe,origin,2.1)):burst(at,.35));
      const ritual=schedule(origin,timing.end,beats);
      ritual.group.userData.ritualReach=distance;
      ritual.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'compass': {
      const {beats,end}=ritualTiming.compass;
      const countered=new WeakMap(),lastHit=new WeakMap();
      let practiceBeat=0;
      const sensor=field(center,time,end,now=>{
        const practice=now>=time+(beats[practiceBeat]??Infinity);
        if(practice) practiceBeat++;
        for(const foe of nearby(center,range)){
          if(foe.immovable&&practice){
            lastHit.set(foe,now-time);
            damage(foe,.42);
          }
          if(!foe.plan||foe.windup<=now||countered.get(foe)===foe.plan) continue;
          countered.set(foe,foe.plan);
          lastHit.set(foe,now-time);
          impact(foe.body.position);
          move(foe,center,.84);
          damage(foe,.78);
        }
        sensor.next=now+.045;
      });
      sensor.next=time+.43;
      sensor.move=()=>{
        sensor.group.userData.compassTargets=nearby(center,range).map(foe=>({
          x:foe.body.position.x-center.x,z:foe.body.position.z-center.z,hit:lastHit.get(foe)??-5
        })).slice(0,8);
      };
      break;
    }
    case 'blackCoffin': {
      const {seal,crush,break:collapse,end}=coffinTiming;
      const inside=()=>nearby(center,range*Math.SQRT2).filter(foe=>
        Math.abs(foe.body.position.x-center.x)<=range&&Math.abs(foe.body.position.z-center.z)<=range);
      const prison=area(end,stages([seal,crush,collapse],(_now,index)=>{
        if(index===2) impact(center);
        for(const foe of inside()) damage(foe,[.23,.46,1.02][index]);
      }));
      prison.move=now=>{
        if(now<time+seal||now>=time+collapse) return;
        for(const foe of inside()) freeze(foe,Math.min(time+collapse,now+.10));
      };
      break;
    }
    case 'mugetsu': {
      const {launch,travel,end,length}=mugetsuTiming;
      const struck=new Set();
      const steps=10;
      const beats=Array.from({length:steps},(_,i)=>launch+travel*(i+1)/steps);
      const wave=schedule(origin,end,stages(beats,(_now,index)=>{
        if(!index) impact(origin);
        const front=length*(index+1)/steps;
        for(const foe of nearby(origin,front+range)){
          const offset=foe.body.position.clone().sub(origin).setY(0);
          const along=offset.dot(direction);
          if(struck.has(foe)||along<0||along>front||offset.addScaledVector(direction,-along).length()>range) continue;
          struck.add(foe);
          damage(foe,2.18);
          move(foe,origin,3.12);
        }
      }));
      wave.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'kagura':
    case 'cleave': {
      const timing=slashTiming[form];
      const fire=form==='kagura';
      const distance=Math.max(.95,Math.min(timing.reach,Math.hypot(center.x-origin.x,center.z-origin.z)));
      const point=origin.clone().addScaledVector(direction,distance);
      const strike=schedule(origin,timing.end,stages(timing.beats,(now,index)=>{
        const last=index===2;
        if(last) impact(point);
        if(fire){
          sweep(origin,direction,distance+.48,range,last?.71:.31,
            last?foe=>move(foe,origin,1.85):null);
        }else{
          hit(point,range,last?.74:.27,foe=>{
            if(!strike.group.userData.cleaveContact){
              const offset=foe.body.position.clone().sub(origin);
              strike.group.userData.cleaveContact={
                x:offset.x*-direction.z+offset.z*direction.x,
                distance:offset.dot(direction)
              };
            }
            if(last) move(foe,origin,1.48);
            else slow(foe,now+.16);
          });
        }
      }));
      strike.group.userData.slashReach=distance;
      strike.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'dismantle': {
      const {launch,travel,end,reach}=slashTiming.dismantle;
      const struck=new Set();
      const steps=9;
      const beats=Array.from({length:steps},(_,i)=>launch+travel*(i+1)/steps);
      const contacts=[];
      const cut=schedule(origin,end,stages(beats,(now,index)=>{
        const front=reach*(index+1)/steps;
        for(const foe of nearby(origin,front+range)){
          if(struck.has(foe)) continue;
          const offset=foe.body.position.clone().sub(origin);
          const along=offset.dot(direction);
          if(along<0||along>front||offset.addScaledVector(direction,-along).length()>range) continue;
          struck.add(foe);
          contacts.push({distance:along,x:offset.x*-direction.z+offset.z*direction.x,time:now-time});
          impact(foe.body.position);
          damage(foe,1.26);
        }
      }));
      cut.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      cut.group.userData.slashContacts=contacts;
      break;
    }
    case 'excalibur': {
      const {launch,travel,end,length}=excalibur;
      const struck=new Set(),offset=new Vector3();
      const steps=8;
      const beats=Array.from({length:steps},(_,i)=>launch+travel*(i+1)/steps);
      const slash=schedule(origin,end,stages(beats,(_now,index)=>{
        if(!index) impact(origin);
        const front=length*(index+1)/steps;
        const back=length*index/steps;
        for(const foe of nearby(origin,front+range)){
          if(struck.has(foe)) continue;
          offset.subVectors(foe.body.position,origin);
          const along=offset.dot(direction);
          if(along<back-.35||along>front||offset.addScaledVector(direction,-along).length()>range) continue;
          struck.add(foe);
          damage(foe,1.85);
          move(foe,origin,2.65);
        }
      }));
      slash.group.position.y=origin.y-.20;
      slash.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'kingKong':
    case 'rasenshuriken':
    case 'rasengan': {
      const clock=animeStrikes[form];
      const distance=Math.hypot(center.x-origin.x,center.z-origin.z);
      const reach=Math.max(clock.min,Math.min(clock.reach,distance));
      const originHeight=origin.y-.32;
      const target=origin.clone().addScaledVector(direction,reach).setY(originHeight);
      const contact=(radius,fraction,apply)=>hit(target,radius,fraction,apply);
      const beats=form==='kingKong'?[
        {at:clock.land,run:()=>{
          impact(target);
          sweep(origin,direction,reach+1.2,range*.64,1.56,foe=>move(foe,origin,3.05));
        }}
      ]:form==='rasenshuriken'?stages([clock.land,1.41,1.63,1.85,2.05],(now,index)=>{
        if(!index) impact(target);
        contact(range,index?.22:.55,foe=>{
          if(index===4) move(foe,target,1.35);
          else slow(foe,now+.27);
        });
      }):stages([clock.land,.68,.84],(now,index)=>{
        if(!index) impact(target);
        contact(range,index===2?.69:.25,foe=>{
          if(index===2) move(foe,origin,2.1);
          else slow(foe,now+.17);
        });
      });
      const strike=schedule(origin,clock.end,beats);
      strike.group.position.y=originHeight;
      strike.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      strike.group.userData.strikeReach=reach;
      break;
    }
    case 'kamehameha': {
      const {end,length,hits}=kamehameha;
      const muzzle=origin.clone().addScaledVector(direction,.68);
      muzzle.y-=.30;
      const endpoint=muzzle.clone().addScaledVector(direction,length);
      const offset=new Vector3();
      const beam=schedule(muzzle,end,stages(hits,(now,index)=>{
        const first=index===0,last=index===hits.length-1;
        if(first) impact(muzzle);
        if(last) impact(endpoint);
        for(const foe of nearby(muzzle,length+range)){
          offset.subVectors(foe.body.position,muzzle);
          const along=offset.dot(direction);
          if(along<0||along>length||offset.addScaledVector(direction,-along).length()>range) continue;
          if(last) move(foe,muzzle,1.8);
          else slow(foe,now+.23);
          damage(foe,last?.52:.24);
        }
      }));
      beam.group.position.copy(muzzle);
      beam.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      break;
    }
    case 'shrine': {
      const yaw=Math.atan2(-direction.x,-direction.z);
      const axis=new Vector3(0,1,0),local=new Vector3();
      const final=shrineWaves.at(-1);
      const ritual=area(shrineEnd,shrineWaves.map(wave=>({
        at:wave.time,run:now=>{
          if(wave===final) impact(center);
          for(const foe of nearby(center,range)){
            local.subVectors(foe.body.position,center).applyAxisAngle(axis,-yaw);
            if(!shrineHits(local.x,local.z,range,wave)) continue;
            slow(foe,now+(wave===final?.58:.30));
            damage(foe,wave.power);
          }
        }
      })));
      ritual.group.rotation.y=yaw;
      break;
    }
    case 'infinity': {
      const {open,close,end,beats}=domainTiming;
      const domain=schedule(center,end,stages(beats,(now,index)=>{
        if(index===beats.length-1) impact(center);
        hit(center,range,index===beats.length-1?.62:.17,foe=>{
          if(index===beats.length-1) slow(foe,now+.55);
        });
      }));
      domain.group.rotation.y=Math.atan2(-direction.x,-direction.z);
      domain.move=now=>{
        const elapsed=now-time;
        if(elapsed<open||elapsed>=close) return;
        for(const foe of nearby(center,range)) freeze(foe,now+.13);
      };
      break;
    }
    case 'hollow': {
      const length=Math.max(2.8,Math.min(voidTiming.reach,Math.hypot(center.x-origin.x,center.z-origin.z)));
      center.copy(origin).addScaledVector(direction,length);
      const touched=new Set();
      const lead=Math.min(2.7,length*.38);
      const reach=(at,index)=>({
        at,run:()=>{
          const fraction=(at-voidTiming.launch)/(voidTiming.land-voidTiming.launch);
          const along=lead+(length-lead)*fraction;
          const point=origin.clone().addScaledVector(direction,along);
          for(const foe of nearby(point,range*.72)){
            if(touched.has(foe)) continue;
            touched.add(foe);
            damage(foe,1.05);
          }
          if(index===6){
            impact(center);
            hit(center,range,1.05,foe=>move(foe,center,2.0));
          }
        }
      });
      const samples=Array.from({length:7},(_,i)=>
        reach(i===6?voidTiming.land:voidTiming.launch+(voidTiming.land-voidTiming.launch)*(i+1)/7,i));
      area(voidTiming.end,samples);
      break;
    }
    case 'parallax': {
      const distance=Math.min(extendSpellRange(18),Math.hypot(center.x-origin.x,center.z-origin.z));
      center.copy(origin).addScaledVector(direction,Math.max(3,distance));
      area(1.46,stages(clocks,()=>{
        sweep(origin,direction,Math.max(3,distance)+.55,range,1.07,foe=>move(foe,origin,.65));
      }));
      break;
    }
    case 'fractured': {
      const point=origin.clone().addScaledVector(direction,Math.min(extendSpellRange(3.3),Math.hypot(center.x-origin.x,center.z-origin.z)));
      schedule(point,1.15,stages(clocks,(_now,index)=>{
        hit(point,index?range:range*.69,index?.75:.46,index?foe=>move(foe,point,1.25):null);
      }));
      break;
    }
    case 'silent': {
      const at=origin.clone();
      schedule(at,2.48,stages(clocks,(now,index)=>{
        if(index===0)for(const foe of nearby(at,range)) freeze(foe,now+1.48);
        else hit(at,range,.78,foe=>slow(foe,now+.82));
      }));
      break;
    }
    case 'crosscut':
      area(1.76,stages(clocks,(_now,i)=>hit(center,range,i===3?.42:.26)));
      break;
    case 'spring': {
      const length=Math.min(extendSpellRange(8.5),Math.hypot(center.x-origin.x,center.z-origin.z));
      center.copy(origin).addScaledVector(direction,length);
      area(1.52,stages(clocks,(_now,i)=>{
        hit(center,i===4?range:range*.63,i===4?.50:.18,i===4?foe=>move(foe,origin,2.0):null);
      }));
      break;
    }
    case 'triplet':
      area(1.32,stages(clocks,(_now,i)=>{
        const angle=(i-1)*.22;
        const heading=direction.clone().applyAxisAngle(new Vector3(0,1,0),angle);
        sweep(origin,heading,extendSpellRange(i===1?11.2:8.4),range,i===1?.58:.33);
      }));
      break;
    case 'cloud': {
      const struck=new Set();
      area(1.74,stages(clocks,(now,index)=>{
        if(index===0){
          hit(center,range,.77,foe=>slow(foe,now+.72));
          return;
        }
        const foe=nearest(center,range*1.25).find(candidate=>!struck.has(candidate))??nearest(center,range)[0];
        if(foe){
          const sky=foe.body.position.clone();
          sky.y+=5.1;
          targetAt(sky,foe,now);
          struck.add(foe);
          damage(foe,.31);
        }
      }));
      break;
    }
    case 'heel': {
      const finish=origin.clone().addScaledVector(direction,3.8);
      schedule(finish,1.20,stages(clocks,(_now,i)=>{
        if(i===0) hit(origin,range,.42);
        else sweep(origin,direction,extendSpellRange(6.1),range*.64,.81,foe=>move(foe,origin,1.55));
      }));
      break;
    }
    case 'ember':
      trail(origin,center,time,.35);
      area(1.75,clocks.map((at,i)=>burst(at,i?.12:.83)));
      break;
    case 'frost':
      area(1.26,stages(clocks,now=>hit(center,range,.36,foe=>slow(foe,now+1.5))));
      break;
    case 'wind': {
      const gust=()=>{
        for(const foe of nearby(origin,range)){
          const vector=foe.body.position.clone().sub(origin).setY(0);
          if(vector.lengthSq()>.01&&direction.dot(vector.normalize())<.57) continue;
          move(foe,origin,2.35);
          damage(foe,.79);
        }
      };
      // A cone can damage only what it reaches from the caster.
      schedule(origin,.85,stages(clocks,gust)).group.rotation.y=Math.atan2(direction.x,direction.z);
      break;
    }
    case 'bloom':
      schedule(origin,3.2,stages(clocks,()=>{
        if(Math.hypot(player.x-origin.x,player.z-origin.z)<=range) heal(5);
      }));
      break;
    case 'seal':
      area(2.62,[climax(1.43,1.36)]);
      break;
    case 'well':
    case 'rift': {
      const large=form==='rift';
      const times=large?[.64,.99,1.34,1.69,2.04,2.39]:clocks.slice(0,-1);
      area(large?3.56:2.05,[
        ...stages(times,()=>hit(center,range,large?.13:.15,foe=>move(foe,center,large?-.54:-.74))),
        large?climax(2.72,.60,foe=>move(foe,center,.8)):
          burst(clocks.at(-1),.45,foe=>move(foe,center,2.40))
      ]);
      break;
    }
    case 'funnel': {
      const start=origin.clone().lerp(center,.16);
      const position=start.clone();
      const twister=schedule(start,2.45,stages(clocks,()=>{
        hit(position,range,.18,foe=>move(foe,position,-.42));
      }));
      twister.move=now=>{
        position.copy(start).lerp(center,Math.min(1,(now-time)/1.8));
        twister.group.position.set(position.x,api.floor(position.x,position.z)+.09,position.z);
      };
      break;
    }
    case 'clock':
      schedule(center,2.03,stages(clocks,(now,index)=>{
        if(index===0) for(const foe of nearby(center,range)) freeze(foe,now+1.54);
        else teleport(origin);
      }));
      break;
    case 'blade':
      trail(origin,center,time,.43);
      area(.88,stages(clocks,()=>{
        const length=Math.hypot(center.x-origin.x,center.z-origin.z);
        for(const foe of nearby(origin,length+range)){
          const offset=foe.body.position.clone().sub(origin).setY(0);
          const along=offset.dot(direction);
          if(along>=-range&&along<=length+range&&offset.addScaledVector(direction,-along).length()<=range) damage(foe,1.16);
        }
      }));
      break;
    case 'rock':
      area(2.28,[
        ...stages(clocks.slice(0,-1),()=>{for(const foe of nearby(center,range)) move(foe,center,-.72);}),
        burst(clocks.at(-1),1.43)
      ]);
      break;
    case 'sun':
      area(2.71,[climax(1.45,1.25),burst(1.92,.35)]);
      break;
    case 'dome':
      area(2.8,stages(clocks,now=>{
        hit(center,range,.23,foe=>slow(foe,now+.49));
      }));
      break;
    case 'weight':
      area(2.24,stages(clocks,now=>{
        hit(center,range,.41,foe=>freeze(foe,now+.27));
      }));
      break;
    case 'spear':
      trail(origin.clone().add(new Vector3(0,1.3,0)),center,time,.36);
      area(1.59,[burst(clocks[0],.30),burst(clocks[1],1.0,foe=>slow(foe,time+2.1))]);
      break;
    case 'giant':
      area(2.23,[burst(clocks[0],1.55,foe=>move(foe,center,1.9))]);
      break;
    case 'ward': {
      circle(center,2.02);
      guard(time+clocks[1]);
      break;
    }
    case 'stars':
    case 'dart': {
      const max=form==='stars'?3:1;
      area(1.68,stages(clocks,now=>{
        const targets=nearest(center,range).slice(0,max);
        if(form==='stars'){
          const launcher=origin.clone().add(new Vector3(0,.5,0));
          if(!targets.length) trail(launcher,center.clone().add(new Vector3(0,.65,0)),now,.28);
          for(const foe of targets){
            targetAt(launcher,foe,now);
            damage(foe,.28);
          }
        }else for(const foe of targets){
          targetAt(origin,foe,now);
          damage(foe,.42);
        }
      }));
      break;
    }
    case 'earth': {
      const path=stages(clocks,(now,index)=>{
        const point=origin.clone().lerp(center,(index+1)/5);
        field(point,now,.68);
        hit(point,range,.42,foe=>move(foe,point,.55));
      });
      schedule(center,1.73,path,false);
      break;
    }
    case 'dive': {
      const lift=origin.clone();
      lift.y+=6.4;
      const landing=center.clone().setY(api.floor(center.x,center.z)+1.65);
      const descent=lift.clone();
      teleport(lift);
      trail(lift,landing,time+.35,.60);
      const dive=area(1.94,stages(clocks,()=>{
        teleport(landing);
        hit(center,range,1.45,foe=>slow(foe,time+2.5));
      }));
      dive.move=now=>{
        const progress=(now-time-.35)/.59;
        if(progress>0&&progress<1) teleport(descent.copy(lift).lerp(landing,progress**1.6));
      };
      break;
    }
    case 'bolt':
      area(1.1,stages(clocks,now=>{
        const [first]=nearest(center,range);
        if(!first) return;
        targetAt(origin,first,now);
        const source=first.body.position.clone();
        damage(first,.83);
        for(const foe of nearest(source,range).slice(0,4)){
          if(foe===first) continue;
          targetAt(source,foe,now);
          damage(foe,.46);
        }
      }));
      break;
  }
}
