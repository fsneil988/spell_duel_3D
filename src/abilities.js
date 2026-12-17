import {makeRockBurst,makeStarBolt,makeTargetMist,makeLifeDrainPulse,makeDrainRay} from './spell-objects.js';
import {attachLibraryEffect,disposeLibraryEffect,usesOriginalLibraryEffect} from './library-vfx.js';
import {ceremonyCue,ceremonyForms,createCeremony} from './ceremony-effects.js';
import {python,pythonTuple} from './python-runtime.js';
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

const summons=JSON.parse(python.summon_catalog());
function flatDistance(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function clampFloor(position){
  python.flat_limit(position,radius-.15);
  return position;
}

function pushFrom(foe,center,length){
  python.push_from(foe,center,length,radius-.15);
}

export function setupAbilities({scene,player,foes,hurt:onHurt,heal,guard,teleport,shortenCooldowns=()=>{},groundHeight=()=>0,distanceToCover=(_origin,_direction,distance)=>distance,onCeremonyImpact=()=>{}}) {
  const active=[],ending=[];
  const state=python.AbilitiesState();
  const callbacks=new WeakMap();
  let sourceId=null;
  function asSpell(id,action){
    const previous=sourceId;
    sourceId=id;
    try {return action();}
    finally {sourceId=previous;}
  }
  function hurt(foe,damage,kind){
    onHurt(foe,damage,spells[sourceId],kind);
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
    if(usesOriginalLibraryEffect(spell,id)){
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
  function ownCallback(group,callback){
    if(!callback) return null;
    const owned=callback.copy();
    if(!callbacks.has(group)) callbacks.set(group,[]);
    callbacks.get(group).push(owned);
    return owned;
  }
  function dispose(group) {
    for(const callback of callbacks.get(group)??[]) callback.destroy();
    callbacks.delete(group);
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
    python.poison_record(foe,time,duration,strength,drain,source??null,
      (until,next,strength,source)=>({until,next,strength,source,drainUntil:0}));
  }
  function trail(id,from,to,now,duration=.25) {
    const spell=spells[id];
    const group=new T.Group();
    group.userData.transientSpell=true;
    if(usesOriginalLibraryEffect(spell,id)){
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
      const moving=python.summon_motion(id,origin,model.root,player,foes,now,dt,time,radius-.15,
        groundHeight,direction=>model.aim?.(direction));
      if(lockedEnemy) face(lockedEnemy);
      const kick=Math.max(0,1-(now-lastAttack)*4);
      model.draw(now,kick,moving);
    };
    item.interval=behavior.interval;
    item.next=time+.42;
    const api={heal,guard,face,hurt:(foe,damage)=>hurt(foe,damage,'summon'),push:pushFrom,
      follow:(time,duration)=>followPlayerEffect(id,time,duration),
      trail:(foe,time,duration)=>trail(id,item.group.position,foe.body.position,time,duration)};
    item.pulse=now=>{
      const location=item.group.position;
      if(python.summon_pulse(id,location,player,now,nearby(location,spell.range),lockedEnemy,
        spellPower(spell).damage,api)) lastAttack=now;
    };
  }
  function cast(id,aim,time,health) {
    const spell=spells[id];
    const power=spellPower(spell).damage;
    if(spell.form){
      const mistTarget=id==='sm_rime'?closestTo(aim,nearby(aim,spell.range)):null;
      python.cast_choreography(spell,mistTarget?.body.position??aim,time,player,power,{
        field:(center,start,duration,beat,show)=>{
          const item=field(id,center,start,duration,null,0,null,player,show);
          item.pulse=ownCallback(item.group,beat);
          trackMist(item,center,mistTarget);
          return item;
        },
        motion:(item,callback)=>{item.move=ownCallback(item.group,callback);},
        metadata:(item,key,encoded)=>{item.group.userData[key]=JSON.parse(encoded);},
        vector:(x,y,z)=>new T.Vector3(x,y,z),
        trail:(from,to,start,duration)=>trail(id,from,to,start,duration),
        nearby,hurt,heal,guard,teleport,push:pushFrom,floor:groundHeight,cover:distanceToCover,impact:position=>onCeremonyImpact(id,position)
      });
      return;
    }
    if(summons[id]) {summon(id,spell,aim,time);return;}
    python.cast_standard(state,id,spell,aim,time,player,health,power,{
      field:(center,start,duration,pulse,interval,end)=>{
        const item=field(id,center,start,duration,null,interval);
        item.pulse=ownCallback(item.group,pulse);
        item.end=ownCallback(item.group,end);
        return item;
      },
      hurt,heal,teleport,nearby,poison,alive:foe=>foes.includes(foe),foes:()=>[...foes],
      push:pushFrom,track:trackMist,clamp:clampFloor,shorten:shortenCooldowns,
      trail:(from,to,start,duration)=>trail(id,from,to,start,duration),
      bind:(item,center,range)=>{
        item.bound=new Set(nearby(center,range));
        item.center=center;
        item.range=range;
      },
      quake:(center,offset,now,range)=>quakeRocks(center,offset,now,range),
      rain:addVenomRain
    });
  }
  function quakeRocks(center,offset,now,range){
    const group=new T.Group();
    group.name='quake-rock-spray';
    group.userData.transientSpell=true;
    group.position.copy(center);
    group.position.x+=Math.sin(offset*9)*.55;
    group.position.z+=Math.cos(offset*9)*.55;
    group.position.y=groundHeight(group.position.x,group.position.z)+.06;
    const burst=makeRockBurst(group,range,{groundHeight});
    scene.add(group);
    active.push({group,start:now,until:now+burst.lifetime,draw:t=>burst.draw(t*burst.lifetime)});
  }
  function addVenomRain(rain,range){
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
      const frames=pythonTuple(python.rain_frame(progress,drops.count,range));
      for(const [i,[x,y,z,stretch]] of frames.entries()){
        origin.position.set(x,y,z);
        origin.scale.set(.72,stretch,.72);
        origin.updateMatrix();
        drops.setMatrixAt(i,origin.matrix);
      }
      drops.instanceMatrix.needsUpdate=true;
    };
  }
  function update(time,dt,health,aimTarget=null) {
    state.sample(time,player,health);
    let drained=false;
    for(const foe of [...foes]){
      if(!foe.poison) continue;
      python.update_poison(foe,time,(victim,damage,source,drain)=>{
        asSpell(source,()=>hurt(victim,damage,'periodic'));
        if(drain){
          heal(2);
          trail('siphon',victim.body.position,player,time,.62);
          drained=true;
        }
      });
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
        }
        try{if(item.end) asSpell(item.id,item.end);}
        finally{if(!ending.includes(item)) dispose(item.group);}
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
      python.constrain_to_circle(foe.body.position,item.center,item.range-.12,radius-.15);
    }
  },speed:time=>state.speed(time),clear(){
    for(const item of active) dispose(item.group);
    for(const item of ending) dispose(item.group);
    active.length=ending.length=0;
    state.clear();
  }};
}
