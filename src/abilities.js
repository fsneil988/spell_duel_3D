import {ceremonyCue,ceremonyForms,createCeremony} from './ceremony-effects.js';
import {castSmallMagic} from './smallmagic-combat.js';
import {layeredCue,layeredSmallMagic} from './smallmagic-scenes.js';
import {finishTrail} from './spell-finish.js';
import * as T from 'three';
import {radius} from './arena.js';
import {spellPower,spells} from './spells.js';
import {abilityTrail,setupAbilityScene} from './ability-scenes.js';
import {createSummonModel} from './summon-models.js';
import {stageFinish} from './spell-finish.js';

const summons={
  turret:{interval:.85,scale:1.18},
  wolf:{interval:.65,scale:1.15,follow:'hunt'},
  familiar:{interval:1.1,scale:1,follow:'float'},
  guardian:{interval:2,scale:1.10,follow:'escort'},
  healer:{interval:1.75,scale:1,follow:'float'},
  prism:{interval:1.28,scale:1.14},
  wyrm:{interval:1.3,scale:1.12,follow:'float',targets:2},
  beetle:{interval:1.15,scale:1.16,follow:'hunt'},
  jelly:{interval:1.43,scale:1.08,follow:'float',targets:3},
  knight:{interval:1.46,scale:1.17,follow:'escort'}
};
function flatDistance(a,b) {return Math.hypot(a.x-b.x,a.z-b.z);}
function clampFloor(position) {
  const edge=Math.hypot(position.x,position.z);
  if (edge>radius-.15) {
    position.x*=(radius-.15)/edge;
    position.z*=(radius-.15)/edge;
  }
  return position;
}

function segmentDistance(point,start,end) {
  const x=end.x-start.x,z=end.z-start.z;
  const length=x*x+z*z;
  const t=length?Math.max(0,Math.min(1,((point.x-start.x)*x+(point.z-start.z)*z)/length)):0;
  return Math.hypot(point.x-start.x-t*x,point.z-start.z-t*z);
}
function pushFrom(foe,center,length) {
  const pos=foe.body.position;
  const move=pos.clone().sub(center).setY(0).normalize();
  clampFloor(pos.addScaledVector(move,length));
}

export function setupAbilities({scene,player,foes,hurt:onHurt,heal,guard,teleport,shortenCooldowns=()=>{},groundHeight=()=>0,onCeremonyImpact=()=>{}}) {
  const active=[],history=[];
  let hasteUntil=0,nextSample=0,sourceId=null;
  function asSpell(id,action){
    const previous=sourceId;
    sourceId=id;
    try {return action();}
    finally {sourceId=previous;}
  }
  function hurt(foe,damage){
    onHurt(foe,damage,spells[sourceId]);
  }
  function createVisual(id,center,range,duration,source,show) {
    const group=new T.Group();
    group.name=id+'-spell';
    group.position.set(center.x,groundHeight(center.x,center.z)+.09,center.z);
    group.userData.transientSpell=true;
    const spell=spells[id];
    if(!show){
      group.visible=false;
      return {group,draw(){}};
    }
    const color=spell.color;
    const isLayered=Boolean(spell.form);
    const ceremony=isLayered&&ceremonyForms.has(spell.form);
    const drawShape=ceremony?createCeremony(group,spell,duration,source):
      isLayered?layeredSmallMagic(group,spell,duration,source):setupAbilityScene(group,id,color,range);
    const persistent=duration>=2;
    const extent=summons[id]?Math.min(range,2.35):range;
    const drawFinish=isLayered?null:stageFinish(group,id,color,extent,duration,{persistent});
    function draw(t) {
      drawShape(t);
      drawFinish?.(t);
    }
    draw(0);
    scene.add(group);
    return {group,draw,ceremony:isLayered?spell:null};
  }
  function dispose(group) {
    scene.remove(group);
    const geometries=new Set(),materials=new Set();
    group.traverse(object=>{
      if(object.isInstancedMesh) object.dispose();
      if(object.geometry&&!object.isSprite) geometries.add(object.geometry);
      if(object.material) materials.add(object.material);
    });
    for(const geometry of geometries) geometry.dispose();
    for(const material of materials) material.dispose();
  }
  function field(id,center,time,duration,pulse=null,interval=0,end=null,source=null,show=true) {
    const spell=spells[id];
    const visual=createVisual(id,center,spell.range||1.8,duration,source,show);
    const item={...visual,id,start:time,until:time+duration,next:time,pulse,interval,end};
    active.push(item);
    return item;
  }
  function nearby(center,range) {
    return foes.filter(foe=>flatDistance(foe.body.position,center)<=range);
  }
  function poison(foe,time,duration,strength,drain=false,source=sourceId) {
    if (!foes.includes(foe)) return;
    const previous=foe.poison;
    if (previous&&previous.until>time) {
      previous.until=Math.max(previous.until,time+duration);
      if(strength>=previous.strength&&source) previous.source=source;
      previous.strength=Math.max(previous.strength,strength);
    } else {
      foe.poison={until:time+duration,next:time+.55,strength,source,drainUntil:0};
    }
    if(drain) foe.poison.drainUntil=time+duration;
  }
  function trail(id,from,to,now,duration=.25) {
    const group=new T.Group();
    group.userData.transientSpell=true;
    const spell=spells[id];
    const draw=spell.form?finishTrail(group,id,from,to):abilityTrail(group,id,from,to,spell.color);
    draw(0);
    scene.add(group);
    active.push({group,start:now,until:now+duration,draw});
  }
  function summon(id,spell,center,time) {
    const behavior=summons[id];
    const follow=behavior.follow;
    const start=follow?player:center;
    const item=field(id,start,time,spell.duration);
    const model=createSummonModel(id);
    model.root.name=id+'-summon';
    model.root.scale.setScalar(behavior.scale);
    item.group.add(model.root);
    let lastAttack=-Infinity;
    item.move=(now,dt)=>{
      const origin=item.group.position;
      let moving=false;
      if(follow==='hunt'){
        const closest=[...foes].sort((a,b)=>flatDistance(a.body.position,origin)-flatDistance(b.body.position,origin))[0];
        if(closest){
          const aim=closest.body.position.clone().sub(origin).setY(0);
          moving=aim.length()>1.05;
          if(moving) origin.addScaledVector(aim.clone().normalize(),dt*6.5);
          model.aim?.(aim);
        }
      }else if(follow){
        const phase=now*(follow==='escort'?1.2:2.05);
        origin.x=player.x+Math.cos(phase)*1.25;
        origin.z=player.z+Math.sin(phase)*1.25;
        model.root.position.y=follow==='escort'?0:1.38+Math.sin(now*6)*.19;
        model.root.rotation.y=phase;
      }
      const kick=Math.max(0,1-(now-lastAttack)*4);
      model.draw(now,kick,moving);
      clampFloor(origin);
      origin.y=groundHeight(origin.x,origin.z)+.09;
    };
    item.interval=behavior.interval;
    item.next=time+.42;
    item.pulse=now=>{
      if(id==='healer') {
        heal(5);
        lastAttack=now;
        field(id,player,now,.64);
        return;
      }
      if(id==='guardian') {
        guard(now+.63);
        lastAttack=now;
        field(id,player,now,.63);
        return;
      }
      if(id==='knight'&&flatDistance(item.group.position,player)<2) guard(now+.36);
      const victims=nearby(item.group.position,spell.range).sort((a,b)=>
        flatDistance(a.body.position,item.group.position)-flatDistance(b.body.position,item.group.position));
      for(const foe of victims.slice(0,behavior.targets??(id==='prism'?2:1))){
        lastAttack=now;
        model.aim?.(foe.body.position.clone().sub(item.group.position));
        trail(id,item.group.position,foe.body.position,now,['wolf','knight','beetle'].includes(id)?.32:.22);
        if(id==='beetle') pushFrom(foe,item.group.position,1.8);
        if(id==='jelly') foe.slow=Math.max(foe.slow,now+.82);
        hurt(foe,Math.round(spellPower(spell).damage*(id==='wolf'?.36:.23)));
      }
    };
  }
  function summonEclipse(id,spell,time,power,heading) {
    const duration=10.8,center=player.clone();
    const item=field(id,center,time,duration,null,0,null,player);
    if(heading?.lengthSq()>.001) item.group.rotation.y=Math.atan2(-heading.x,-heading.z);
    const up=new T.Vector3(0,1,0),yaw=item.group.rotation.y;
    const guardians=Array.from({length:10},(_,index)=>{
      const model=createSummonModel('eclipse');
      model.root.name='eclipse-ally-'+(index+1);
      const angle=index*Math.PI*2/10,spread=8.2+(index%3)*1.1;
      const homeX=Math.sin(angle)*spread,homeZ=-Math.cos(angle)*spread;
      model.root.scale.setScalar(index%4===0?1.02:.88);
      model.root.position.set(homeX,-1.55,homeZ);
      item.group.add(model.root);
      return {model,nextAttack:time+1.0+index*.075,lastAttack:-Infinity,index,homeX,homeZ,riseAt:time+.18+index*.075};
    });
    item.move=(now,dt)=>{
      const base=item.group.position;
      for(const unit of guardians){
        const {model,index}=unit;
        const rise=T.MathUtils.smoothstep(now,unit.riseAt,unit.riseAt+.90);
        const world=model.root.position.clone().setY(0).applyAxisAngle(up,yaw).add(base);
        world.y=groundHeight(world.x,world.z)+.09;
        if(rise<1){
          model.draw(now,0,false);
          model.root.position.y=-1.55*(1-rise);
          continue;
        }
        const [foe]=foes.slice().sort((a,b)=>
          flatDistance(a.body.position,world)-flatDistance(b.body.position,world));
        let moving=false;
        if(foe){
          const heading=foe.body.position.clone().sub(world).setY(0);
          const distance=heading.length();
          if(distance>.01) model.aim?.(heading.clone().applyAxisAngle(up,-yaw));
          if(distance>1.32){
            const step=Math.min(distance-1.22,dt*2.35);
            if(step>0){world.addScaledVector(heading.normalize(),step);clampFloor(world);moving=true;}
          }
          if(distance<1.9&&now>=unit.nextAttack){
            unit.nextAttack=now+1.24+index*.09;
            unit.lastAttack=now;
            trail(id,world,foe.body.position,now,.32);
            asSpell(id,()=>hurt(foe,Math.max(1,Math.round(power*.21))));
          }
        }else{
          const restX=unit.homeX,restZ=unit.homeZ;
          const dx=restX-model.root.position.x,dz=restZ-model.root.position.z;
          const distance=Math.hypot(dx,dz);
          if(distance>.10){
            const step=Math.min(distance,dt*1.7);
            model.root.position.x+=dx/distance*step;
            model.root.position.z+=dz/distance*step;
            world.copy(model.root.position).applyAxisAngle(up,yaw).add(base);
            moving=distance>.28;
          }
        }
        const local=world.sub(base).applyAxisAngle(up,-yaw);
        model.root.position.x=local.x;
        model.root.position.z=local.z;
        const kick=Math.max(0,1-(now-unit.lastAttack)*4.2);
        model.draw(now,kick,moving);
      }
    };
  }
  function cast(id,aim,time,health) {
    const spell=spells[id];
    const power=spellPower(spell).damage;
    if(spell.form){
      castSmallMagic(spell,aim,time,player,power,{
        field:(center,start,duration,beat,show)=>field(id,center,start,duration,beat,0,null,player,show),
        trail:(from,to,start,duration)=>trail(id,from,to,start,duration),
        nearby,hurt,heal,guard,teleport,push:pushFrom,floor:groundHeight,impact:position=>onCeremonyImpact(id,position),
        summonEclipse:(aim,heading)=>summonEclipse(id,spell,time,power,heading)
      });
      return;
    }
    if(summons[id]) {summon(id,spell,aim,time);return;}
    const centered=['stasis','rewind','haste','echo','repulse','borrow','afterimage','tidal'].includes(id);
    const center=(centered?player:aim).clone();
    const targets=()=>nearby(center,spell.range);
    switch(id) {
      case 'tidal':
        field(id,center,time,spell.duration);
        for(const foe of targets()) {
          pushFrom(foe,center,2.2);
          foe.slow=Math.max(foe.slow,time+1.7);
          hurt(foe,Math.round(power*.63));
        }
        break;
      case 'quake':
      case 'aurora': {
        const spacing=id==='quake'?.52:.43;
        const event=field(id,center,time,spell.duration,()=>{
          for(const foe of targets()){
            hurt(foe,Math.round(power*(id==='quake'?.34:.37)));
            if (id==='aurora') foe.slow=Math.max(foe.slow,event.next+.31);
          }
        },spacing);
        event.next=time+.21;
        break;
      }
      case 'sporemine': {
        const mine=field(id,center,time,spell.duration,now=>{
          const victims=targets();
          if(!victims.length) return;
          mine.until=now+.01;
          field(id,center,now,.86);
          for(const foe of victims) {
            poison(foe,now,3.6,6);
            hurt(foe,Math.round(power*.38));
          }
        },.16);
        mine.next=time+.26;
        break;
      }
      case 'siphon':
        field(id,center,time,.92);
        for(const foe of targets()) {
          poison(foe,time,spell.duration,5,true);
          trail(id,foe.body.position,player,time,.5);
        }
        break;
      case 'plague': {
        const seed=targets().find(foe=>foe.poison?.until>time)??targets()[0];
        if(seed) poison(seed,time,spell.duration,5);
        field(id,center,time,spell.duration,now=>{
          if(!seed||!foes.includes(seed)||!seed.poison) return;
          for(const foe of nearby(seed.body.position,spell.range)) {
            if(foe===seed) continue;
            poison(foe,now,2.25,5);
            trail(id,seed.body.position,foe.body.position,now,.38);
          }
        },.69);
        break;
      }
      case 'venomrain':
        field(id,center,time,spell.duration,now=>{
          for(const foe of targets()){
            poison(foe,now,2.2,5);
            hurt(foe,Math.round(power*.11));
          }
        },.44);
        break;
      case 'sandfall':
        field(id,center,time,spell.duration);
        for(const foe of targets()){
          foe.windup=0;
          foe.attack=Math.max(foe.attack??0,time+spell.duration);
          hurt(foe,Math.round(power*.36));
        }
        break;
      case 'borrow':
        field(id,center,time,spell.duration);
        shortenCooldowns(id,time,2);
        break;
      case 'fasttick':
        field(id,center,time,spell.duration);
        for(const foe of targets()){
          const status=foe.poison;
          if(!status||status.until<=time) continue;
          const ticks=Math.min(4,1+Math.floor((status.until-status.next)/.55));
          if(ticks<=0) continue;
          status.until-=ticks*.55;
          hurt(foe,ticks*status.strength);
          if(status.drainUntil>time) heal(ticks*2);
          if(status.until<=time) foe.poison=null;
        }
        break;
      case 'afterimage':
        field(id,center,time,spell.duration,null,0,()=>{
          if(flatDistance(player,center)<=spell.range){
            heal(18);
            field(id,center,time+spell.duration,.55);
          }
        });
        break;
      case 'swap': {
        const foe=targets().sort((a,b)=>flatDistance(a.body.position,center)-flatDistance(b.body.position,center))[0];
        const origin=player.clone();
        field(id,origin,time,spell.duration);
        if(!foe) break;
        const destination=foe.body.position.clone();
        teleport(destination.setY(origin.y));
        foe.body.position.set(origin.x,foe.body.position.y,origin.z);
        trail(id,origin,destination,time,.40);
        field(id,destination,time,spell.duration);
        break;
      }
      case 'mirror':
      case 'tunnel': {
        const origin=player.clone();
        const direction=center.clone().sub(origin).setY(0);
        if(direction.length()>9) direction.setLength(9);
        const destination=clampFloor(origin.clone().add(direction));
        field(id,origin,time,spell.duration);
        field(id,destination,time,spell.duration);
        trail(id,origin,destination,time,.5);
        for(const foe of [...foes]){
          if(segmentDistance(foe.body.position,origin,destination)<=spell.range)
            hurt(foe,Math.round(power*(id==='mirror'?.69:.56)));
        }
        if(id==='tunnel') teleport(destination);
        break;
      }
      case 'prison': {
        const cage=field(id,center,time,spell.duration);
        cage.bound=new Set(targets());
        cage.center=center;
        cage.range=spell.range;
        for(const foe of cage.bound) hurt(foe,Math.round(power*.32));
        break;
      }
      case 'venom':
      case 'acid':
      case 'paralytic':
        field(id,center,time,.85);
        for(const foe of targets()) {
          if(id==='acid') foe.vulnerableUntil=time+spell.duration;
          if(id==='paralytic') foe.frozenUntil=Math.max(foe.frozenUntil??0,time+spell.duration);
          poison(foe,time,spell.duration||3,id==='venom'?7:4);
          hurt(foe,Math.round(power*.28));
        }
        break;
      case 'miasma':
        field(id,center,time,spell.duration,now=>{
          for(const foe of targets()) poison(foe,now,1.7,4);
        },.37);
        break;
      case 'rupture':
        field(id,center,time,.85);
        for(const foe of targets()){
          const poisoned=foe.poison?.until>time;
          foe.poison=null;
          hurt(foe,Math.round(power*(poisoned?1.25:.30)));
        }
        break;
      case 'stasis':
        field(id,center,time,spell.duration);
        for(const foe of targets()) foe.frozenUntil=Math.max(foe.frozenUntil??0,time+spell.duration);
        break;
      case 'rewind': {
        const sample=history.find(entry=>entry.time>=time-2)??{position:player,health};
        field(id,center,time,.75);
        teleport(sample.position,sample.health);
        trail(id,center,player,time,.48);
        field(id,player,time,.88);
        break;
      }
      case 'haste': {
        hasteUntil=time+spell.duration;
        const aura=field(id,center,time,spell.duration);
        aura.move=()=>aura.group.position.set(player.x,.09,player.z);
        break;
      }
      case 'dilation':
        field(id,center,time,spell.duration,now=>{
          for(const foe of targets()) foe.slow=Math.max(foe.slow,now+.54);
        },.30);
        break;
      case 'echo':
        field(id,center,time,spell.duration,null,0,()=>{
          field(id,center,time+spell.duration,.62);
          for(const foe of targets()) hurt(foe,Math.round(power*.55));
        });
        for(const foe of targets()) hurt(foe,Math.round(power*.55));
        break;
      case 'prophecy':
        field(id,center,time,spell.duration,null,0,()=>{
          field(id,center,time+spell.duration,.72);
          for(const foe of targets()) hurt(foe,power);
        });
        break;
      case 'blink':
      case 'gate': {
        const origin=player.clone();
        const displacement=center.clone().sub(player).setY(0);
        if(displacement.length()>8) displacement.setLength(8);
        const destination=clampFloor(player.clone().add(displacement));
        field(id,origin,time,id==='gate'?spell.duration:.65,null,0,id==='gate'?()=>{
          const departure=player.clone();
          teleport(origin);
          trail(id,departure,origin,time+spell.duration,.40);
          field(id,origin,time+spell.duration,.7);
          for(const foe of nearby(origin,spell.range)) hurt(foe,Math.round(power*.5));
        }:null);
        teleport(destination);
        trail(id,origin,player,time,.36);
        field(id,player,time,.68);
        break;
      }
      case 'gravity':
        field(id,center,time,spell.duration,()=>{
          for(const foe of targets()){
            const pos=foe.body.position;
            const pull=center.clone().sub(pos).setY(0);
            if(pull.length()>1) pos.addScaledVector(pull.normalize(),1.18);
            hurt(foe,Math.round(power*.16));
          }
        },.49);
        break;
      case 'repulse':
        field(id,center,time,.9);
        for(const foe of targets()){
          const pos=foe.body.position;
          const away=pos.clone().sub(center).setY(0);
          pos.addScaledVector(away.normalize(),2.8);
          clampFloor(pos);
          hurt(foe,Math.round(power*.69));
        }
        break;
    }
  }
  function update(time,dt,health) {
    if(time>=nextSample){
      nextSample=time+.10;
      history.push({time,position:player.clone(),health});
      while(history.length>1&&history[0].time<time-2.18) history.shift();
    }
    for(const foe of [...foes]){
      const status=foe.poison;
      if(!status) continue;
      if(time>status.until){foe.poison=null;continue;}
      if(time>=status.next){
        status.next=time+.55;
        asSpell(status.source,()=>hurt(foe,status.strength));
        if(status.drainUntil>time) heal(2);
      }
    }
    for(let i=active.length-1;i>=0;i--){
      const item=active[i];
      if(time>=item.until){
        active.splice(i,1);
        dispose(item.group);
        if(item.end) asSpell(item.id,item.end);
        continue;
      }
      if(time<item.start) continue;
      item.move?.(time,dt);
      if(item.pulse&&time>=item.next){
        item.next=time+item.interval;
        asSpell(item.id,()=>item.pulse(time));
      }
      item.draw((time-item.start)/(item.until-item.start));
    }
  }
  return {cast:(id,aim,time,health)=>asSpell(id,()=>cast(id,aim,time,health)),update,poison,ceremony(time){
    let frame=null,score=0;
    for(const item of active){
      if(!item.ceremony||!item.group.visible||time<item.start||time>=item.until) continue;
      const {form}=item.ceremony;
      const cue=ceremonyForms.has(form)?ceremonyCue(form,time-item.start):layeredCue(item.ceremony,time-item.start);
      if(!cue) continue;
      const intensity=cue.shadow+cue.flash+cue.shake;
      if(intensity>score){score=intensity;frame=cue;}
    }
    return frame;
  },clearCeremonies(){
    for(let i=active.length-1;i>=0;i--){
      if(!active[i].ceremony) continue;
      dispose(active[i].group);
      active.splice(i,1);
    }
  },constrain(foe){
    for(const item of active){
      if(!item.bound?.has(foe)) continue;
      const position=foe.body.position;
      const edge=item.range-.12;
      const offset=position.clone().sub(item.center).setY(0);
      if(offset.lengthSq()>edge*edge){
        offset.setLength(edge);
        position.x=item.center.x+offset.x;
        position.z=item.center.z+offset.z;
        clampFloor(position);
      }
    }
  },speed:time=>time<hasteUntil?1.55:1,clear(){
    for(const item of active) dispose(item.group);
    active.length=history.length=0;
    hasteUntil=nextSample=0;
  }};
}
