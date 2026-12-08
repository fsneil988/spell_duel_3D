import {makeRockBurst,makeStarBolt,makeTargetMist,makeLifeDrainPulse,makeDrainRay} from './spell-objects.js';
import {attachLibraryEffect,disposeLibraryEffect,usesOriginalLibraryEffect} from './library-vfx.js';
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

const originalTrails={
  turret:'arc-ray', familiar:'arc-ray', prism:'arc-ray', wyrm:'venom-stream',
  wolf:'azure-sweep', knight:'azure-sweep', beetle:'shockwave', jelly:'arc-ray',
  sm_starfall:'arc-ray', sm_fork:'arc-ray', sm_javelin:'arc-ray',
  sm_cinder:'fireball', siphon:'soul-siphon', plague:'venom-stream'
};

const drainOffset=new T.Vector3(0,-.55,0);
const mistColors={sm_rime:0xa7dbff,miasma:0x7abb60,plague:0x9fcc70};

const summons={
  turret:{interval:.85,scale:1.18},
  wolf:{interval:.65,scale:1.15,follow:'hunt'},
  familiar:{interval:1.1,scale:1,follow:'float',orbit:0},
  guardian:{interval:2,scale:1.10,follow:'escort',orbit:0},
  healer:{interval:1.75,scale:1,follow:'float',orbit:Math.PI/2},
  prism:{interval:1.28,scale:1.14},
  wyrm:{interval:1.3,scale:1.12,follow:'float',orbit:Math.PI,targets:2},
  beetle:{interval:1.15,scale:1.16,follow:'hunt'},
  jelly:{interval:1.43,scale:1.08,follow:'float',orbit:Math.PI*1.5,targets:3},
  knight:{interval:1.46,scale:1.17,follow:'escort',orbit:Math.PI}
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
  if(foe.immovable) return;
  const pos=foe.body.position;
  const move=pos.clone().sub(center).setY(0).normalize();
  clampFloor(pos.addScaledVector(move,length));
}

export function setupAbilities({scene,player,foes,hurt:onHurt,heal,guard,teleport,shortenCooldowns=()=>{},groundHeight=()=>0,distanceToCover=(_origin,_direction,distance)=>distance,onCeremonyImpact=()=>{}}) {
  const active=[],ending=[],history=[];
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
    if(usesOriginalLibraryEffect(spell)){
      // Keep the exported beam's native length and point it toward the selected target.
      const aim=group.position.clone().sub(source??player).setY(0);
      if(aim.lengthSq()<.001) aim.set(0,0,-1);
      const end=new T.Vector3(0,.75,0);
      const start=end.clone().addScaledVector(aim.normalize(),-4.8);
      const options=id==='sm_rime'?{color:'#8ae8ff'}:id==='rupture'?{color:'#a6e97b'}:undefined;
      const library=attachLibraryEffect(group,id,spell,{duration,beam:{start,end},options});
      if(id==='tidal'){
        // The export rolls along local +Z and its water line sits at local Y=-1.3.
        group.rotation.y=Math.atan2(aim.x,aim.z);
        group.position.addScaledVector(aim,-Math.min(2.4,flatDistance(center,player)*.6));
        group.position.y=groundHeight(group.position.x,group.position.z)+1.33;
      }
      const mist=mistColors[id]?makeTargetMist(group,mistColors[id],range,id==='miasma'):null;
      mist?.(0);
      const libraryDelay=id==='sm_helios'?1.45:id==='sm_detonate'?1.43:0;
      const delayed=libraryDelay?group.children.slice():[];
      for(const child of delayed) child.visible=false;
      let libraryStarted=!libraryDelay;
      function drawLibrary(elapsed){
        if(elapsed<libraryDelay) return;
        if(!libraryStarted){
          libraryStarted=true;
          for(const child of delayed) child.visible=true;
        }
        library(elapsed-libraryDelay);
      }
      drawLibrary.finished=library.finished;
      const authored=id==='sm_helios'||id==='sm_detonate'?createCeremony(group,spell,duration,source):
        id==='sm_anchor'||id==='sm_bloom'?layeredSmallMagic(group,spell,duration,source):null;
      authored?.(0);
      const eruptions=id==='sm_obelisks'?makeRockBurst(group,range*.82,{count:16,groundHeight}):null;
      const giant=id==='sm_avenger'?createSummonModel('knight'):null;
      let move;
      if(giant){
        const direction=new T.Vector3();
        const position=new T.Vector3();
        giant.root.name='sm_avenger-summon';
        giant.root.scale.setScalar(3.15);
        giant.root.position.addScaledVector(aim,-2.1);
        giant.aim(aim);
        group.add(giant.root);
        move=(_time,_dt,locked)=>{
          const targets=nearby(center,range);
          if(!targets.length) return;
          position.copy(giant.root.position).add(group.position);
          const victim=targets.includes(locked)?locked:targets.reduce((closest,foe)=>
            flatDistance(foe.body.position,position)<flatDistance(closest.body.position,position)?foe:closest);
          direction.subVectors(victim.body.position,position).setY(0);
          if(direction.lengthSq()>.001) giant.aim(direction);
        };
      }
      scene.add(group);
      return {group,library:drawLibrary,model:giant?.root,move,draw:t=>{
        const elapsed=t*duration;
        drawLibrary(elapsed);
        authored?.(t);
        mist?.(t);
        eruptions?.draw(elapsed);
        if(giant){
          giant.root.position.y=-1.8*Math.max(0,1-elapsed*2);
          giant.draw(elapsed,Math.max(0,1-Math.abs(elapsed-1.32)*3),false);
        }
      }};
    }
    const color=spell.color;
    const isLayered=Boolean(spell.form);
    const ceremony=isLayered&&ceremonyForms.has(spell.form);
    const drawShape=ceremony?createCeremony(group,spell,duration,source):
      isLayered?layeredSmallMagic(group,spell,duration,source):setupAbilityScene(group,id,color,range);
    const library=attachLibraryEffect(group,id,spell,{duration});
    const persistent=duration>=2;
    const extent=summons[id]?Math.min(range,2.35):range;
    const drawFinish=isLayered||library?null:stageFinish(group,id,color,extent,duration,{persistent});
    function draw(t) {
      drawShape(t);
      drawFinish?.(t);
      library?.(t*duration);
    }
    draw(0);
    scene.add(group);
    return {group,draw,ceremony:isLayered?spell:null};
  }
  function dispose(group) {
    disposeLibraryEffect(group);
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
  function followPlayerEffect(id,time,duration){
    const effect=field(id,player,time,duration);
    effect.followEffect=()=>{
      effect.group.position.set(player.x,groundHeight(player.x,player.z)+.09,player.z);
    };
  }
  function trackMist(item,center,foe){
    if(!foe) return;
    // Preserve the last location if the enemy is defeated while the mist is still visible.
    item.followEffect=()=>{
      if(foes.includes(foe)) center.copy(foe.body.position);
      item.group.position.set(center.x,groundHeight(center.x,center.z)+.09,center.z);
    };
  }
  function closestTo(center,candidates){
    return candidates.reduce((closest,foe)=>!closest||
      flatDistance(foe.body.position,center)<flatDistance(closest.body.position,center)?foe:closest,null);
  }
  function drainPulse(time){
    const group=new T.Group();
    group.name='siphon-recovery';
    group.userData.transientSpell=true;
    const draw=makeLifeDrainPulse(group);
    const followEffect=()=>group.position.copy(player).add(drainOffset);
    followEffect();
    draw(0);
    scene.add(group);
    active.push({group,start:time,until:time+.62,draw,followEffect});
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
    const spell=spells[id];
    const group=new T.Group();
    group.userData.transientSpell=true;
    if(usesOriginalLibraryEffect(spell)){
      const template=originalTrails[id];
      if(!template) return;
      const projectile=template==='fireball';
      const heading=to.clone().sub(from);
      group.position.copy(from);
      if(projectile){
        group.position.y+=.6;
        group.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),heading.clone().normalize());
      }
      const beam={start:new T.Vector3(0,.5,0),end:heading.clone()};
      const options=['turret','wyrm','plague'].includes(id)?{color:'#'+spell.color.toString(16).padStart(6,'0')}:undefined;
      const library=attachLibraryEffect(group,id,spell,{template,heading,beam,options,projectile,stopAfter:duration+.14});
      if(!projectile&&!['arc-ray','venom-stream','soul-siphon'].includes(template)) group.position.copy(to);
      const drawBolt=id==='sm_starfall'?makeStarBolt(group,from,to):null;
      const drawRay=id==='siphon'?makeDrainRay(group):null;
      drawBolt?.(0);
      scene.add(group);
      const item={group,start:now,until:now+duration,library,draw:t=>{
        library(t*duration);
        drawBolt?.(t);
        drawRay?.(t,beam.end);
      }};
      if(drawRay){
        group.name='siphon-ray';
        item.library=null;
        item.followEffect=()=>{
          group.position.copy(from).y+=.20;
          beam.start.set(0,0,0);
          beam.end.subVectors(to,group.position).add(drainOffset);
          library.setEndpoints(beam.start,beam.end);
        };
        item.followEffect();
        drawRay(0,beam.end);
      }
      if(projectile){
        item.library=null;
        item.move=time=>{
          const progress=(time-now)/duration;
          group.position.copy(from).lerp(to,progress);
          group.position.y+=.6;
        };
      }
      active.push(item);
      return;
    }
    const draw=spell.form?finishTrail(group,id,from,to):abilityTrail(group,id,from,to,spell.color);
    draw(0);
    scene.add(group);
    active.push({group,start:now,until:now+duration,draw});
  }
  function summon(id,spell,center,time) {
    const behavior=summons[id];
    const follow=behavior.follow;
    const accompaniesPlayer=follow==='float'||follow==='escort';
    const item=field(id,accompaniesPlayer?player:center,time,spell.duration);
    const model=createSummonModel(id);
    model.root.name=id+'-summon';
    model.root.scale.setScalar(behavior.scale);
    item.group.add(model.root);
    item.model=model.root;
    let lastAttack=-Infinity;
    let lockedEnemy=null;
    const aimDirection=new T.Vector3();
    function face(foe){
      aimDirection.subVectors(foe.body.position,item.group.position).setY(0);
      if(aimDirection.lengthSq()<.0001) return;
      if(model.aim) model.aim(aimDirection);
      else if(accompaniesPlayer) model.root.rotation.y=Math.atan2(-aimDirection.x,-aimDirection.z);
    }
    item.move=(now,dt,aimTarget)=>{
      const origin=item.group.position;
      lockedEnemy=accompaniesPlayer&&foes.includes(aimTarget)?aimTarget:null;
      let moving=false;
      if(follow==='hunt'){
        const closest=[...foes].sort((a,b)=>flatDistance(a.body.position,origin)-flatDistance(b.body.position,origin))[0];
        if(closest){
          const aim=closest.body.position.clone().sub(origin).setY(0);
          moving=aim.length()>1.05;
          if(moving) origin.addScaledVector(aim.clone().normalize(),dt*6.5);
          model.aim?.(aim);
        }
      }else if(accompaniesPlayer){
        const phase=(now-time)*(follow==='escort'?1.2:2.05)+behavior.orbit;
        origin.x=player.x+Math.cos(phase)*1.25;
        origin.z=player.z+Math.sin(phase)*1.25;
        model.root.position.y=follow==='escort'?0:1.38+Math.sin(now*6)*.19;
        moving=true;
      }
      clampFloor(origin);
      origin.y=groundHeight(origin.x,origin.z)+.09;
      if(lockedEnemy) face(lockedEnemy);
      const kick=Math.max(0,1-(now-lastAttack)*4);
      model.draw(now,kick,moving);
    };
    item.interval=behavior.interval;
    item.next=time+.42;
    item.pulse=now=>{
      if(id==='healer') {
        heal(5);
        lastAttack=now;
        followPlayerEffect(id,now,.64);
        return;
      }
      if(id==='guardian') {
        guard(now+.63);
        lastAttack=now;
        followPlayerEffect(id,now,.63);
        return;
      }
      if(id==='knight'&&flatDistance(item.group.position,player)<2) guard(now+.36);
      const victims=nearby(item.group.position,spell.range).sort((a,b)=>{
        if(a===lockedEnemy) return -1;
        if(b===lockedEnemy) return 1;
        return flatDistance(a.body.position,item.group.position)-flatDistance(b.body.position,item.group.position);
      });
      for(const foe of victims.slice(0,behavior.targets??(id==='prism'?2:1))){
        lastAttack=now;
        if(!lockedEnemy) face(foe);
        trail(id,item.group.position,foe.body.position,now,['wolf','knight','beetle'].includes(id)?.32:.22);
        if(id==='beetle') pushFrom(foe,item.group.position,1.8);
        if(id==='jelly') foe.slow=Math.max(foe.slow,now+.82);
        hurt(foe,Math.round(spellPower(spell).damage*(id==='wolf'?.36:.23)));
      }
    };
  }
  function cast(id,aim,time,health) {
    const spell=spells[id];
    const power=spellPower(spell).damage;
    if(spell.form){
      const mistTarget=id==='sm_rime'?closestTo(aim,nearby(aim,spell.range)):null;
      castSmallMagic(spell,mistTarget?.body.position??aim,time,player,power,{
        field:(center,start,duration,beat,show)=>{
          const item=field(id,center,start,duration,beat,0,null,player,show);
          trackMist(item,center,mistTarget);
          return item;
        },
        trail:(from,to,start,duration)=>trail(id,from,to,start,duration),
        nearby,hurt,heal,guard,teleport,push:pushFrom,floor:groundHeight,cover:distanceToCover,impact:position=>onCeremonyImpact(id,position)
      });
      return;
    }
    if(summons[id]) {summon(id,spell,aim,time);return;}
    const center=aim.clone();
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
        const event=field(id,center,time,spell.duration,now=>{
          if(id==='quake'){
            const group=new T.Group();
            group.name='quake-rock-spray';
            group.userData.transientSpell=true;
            group.position.copy(event.group.position);
            const offset=event.next-time;
            group.position.x+=Math.sin(offset*9)*.55;
            group.position.z+=Math.cos(offset*9)*.55;
            group.position.y=groundHeight(group.position.x,group.position.z)+.06;
            const burst=makeRockBurst(group,spell.range*.83,{groundHeight});
            scene.add(group);
            active.push({group,start:now,until:now+burst.lifetime,draw:t=>burst.draw(t*burst.lifetime)});
          }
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
        for(const foe of targets()){
          poison(foe,time,spell.duration,5,true);
          trail(id,foe.body.position,player,time,.62);
        }
        break;
      case 'plague': {
        const candidates=targets();
        const seed=closestTo(center,candidates.filter(foe=>foe.poison?.until>time))??closestTo(center,candidates);
        if(seed){
          poison(seed,time,spell.duration,5);
          center.copy(seed.body.position);
        }
        const cloud=field(id,center,time,spell.duration,now=>{
          if(!seed||!foes.includes(seed)||!seed.poison) return;
          for(const foe of nearby(seed.body.position,spell.range)) {
            if(foe===seed) continue;
            poison(foe,now,2.25,5);
            trail(id,seed.body.position,foe.body.position,now,.38);
          }
        },.69);
        trackMist(cloud,center,seed);
        break;
      }
      case 'venomrain': {
        const rain=field(id,center,time,spell.duration,now=>{
          for(const foe of targets()){
            poison(foe,now,2.2,5);
            hurt(foe,Math.round(power*.11));
          }
        },.44);
        const drops=new T.InstancedMesh(new T.IcosahedronGeometry(.1,1),
          new T.MeshStandardMaterial({color:0xb9e95a,emissive:0x487d12,emissiveIntensity:1.25,roughness:.24}),48);
        drops.frustumCulled=false;
        drops.count=0;
        const origin=new T.Object3D();
        rain.group.add(drops);
        rain.model=drops;
        const draw=rain.draw;
        rain.draw=progress=>{
          draw(progress);
          drops.count=48;
          for(let i=0;i<drops.count;i++){
            const a=i*2.39996,r=Math.sqrt((i+.5)/drops.count)*spell.range*.84;
            const phase=(progress*4+i*.173)%1;
            origin.position.set(Math.cos(a)*r,4.8*(1-phase*phase),Math.sin(a)*r);
            origin.scale.set(.72,1+phase*2.8,.72);
            origin.updateMatrix();
            drops.setMatrixAt(i,origin.matrix);
          }
          drops.instanceMatrix.needsUpdate=true;
        };
        break;
      }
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
      case 'miasma': {
        const target=closestTo(center,targets());
        if(target) center.copy(target.body.position);
        const cloud=field(id,center,time,spell.duration,now=>{
          for(const foe of targets()) poison(foe,now,1.7,4);
        },.37);
        trackMist(cloud,center,target);
        break;
      }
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
        field(id,center,time,spell.duration);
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
  function update(time,dt,health,aimTarget=null) {
    if(time>=nextSample){
      nextSample=time+.10;
      history.push({time,position:player.clone(),health});
      while(history.length>1&&history[0].time<time-2.18) history.shift();
    }
    let drained=false;
    for(const foe of [...foes]){
      const status=foe.poison;
      if(!status) continue;
      if(time>status.until){foe.poison=null;continue;}
      if(time>=status.next){
        status.next=time+.55;
        asSpell(status.source,()=>hurt(foe,status.strength));
        if(status.drainUntil>time){
          heal(2);
          trail('siphon',foe.body.position,player,time,.62);
          drained=true;
        }
      }
    }
    if(drained) drainPulse(time);
    for(let i=ending.length-1;i>=0;i--){
      const item=ending[i];
      item.followEffect?.();
      item.library(time-item.start);
      if(item.library.finished()){
        dispose(item.group);
        ending.splice(i,1);
      }
    }
    for(let i=active.length-1;i>=0;i--){
      const item=active[i];
      item.followEffect?.();
      if(time>=item.until){
        active.splice(i,1);
        if(item.library&&!item.library.finished()){
          item.draw(1);
          if(item.model) item.model.visible=false;
          ending.push(item);
        }else dispose(item.group);
        if(item.end) asSpell(item.id,item.end);
        continue;
      }
      if(time<item.start) continue;
      item.move?.(time,dt,aimTarget);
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
      const {form,range}=item.ceremony;
      if(form==='infinity'&&flatDistance(player,item.group.position)>range) continue;
      const cue=ceremonyForms.has(form)?ceremonyCue(form,time-item.start):layeredCue(item.ceremony,time-item.start,item.group);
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
    for(const item of ending) dispose(item.group);
    active.length=ending.length=history.length=0;
    hasteUntil=nextSample=0;
  }};
}
