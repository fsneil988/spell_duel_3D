import {setupCatalogCombat} from './catalog-combat.js';
import {extendSpellRange,projectileLifetime} from './spell-range.js';
import {setupCombatFeedback} from './combat-feedback.js';
import {castWindup} from './cast-motion.js';
import * as T from 'three';
import {makeArena,radius} from './arena.js';
import {setupCamera} from './camera.js';
import {spellPower,spells} from './spells.js';
import {setupLoadout} from './loadout.js';
import {setupEffects} from './effects.js';
import {setupAvatar} from './player-avatar.js';
import {setupChaseCamera} from './chase-camera.js';
import {groundTarget} from './ground-target.js';
import {createTerrainMarks} from './terrain-marks.js';
import {usesOriginalLibraryEffect} from './library-vfx.js';
import {setupSpellAudio} from './spell-audio.js';
import {setupAbilities} from './abilities.js';
import {createTrainingDummy} from './training-dummy.js';
import {setupEnemies} from './enemies.js';
import {stages} from './encounters.js';
import {dodgeCooldown,setupPlayerMovement} from './player-movement.js';

const el = id => document.getElementById(id);
const eyeHeight=1.65;
const arena = makeArena(el('world'));
const {scene,camera,renderer,terrain} = arena;
const spellLight=new T.PointLight(0xffffff,0,15,2);
scene.add(spellLight);
const visuals=setupEffects(scene,spellLight);
const terrainMarks=createTerrainMarks(scene);
const spellAudio=setupSpellAudio();
const feedback=setupCombatFeedback(scene,camera);
const avatar=setupAvatar(scene,eyeHeight);
avatar.setVisible(false);
const chase=setupChaseCamera(camera,arena.cameraObstacles);
const keys = new Set();
const foes = [], shots = [], effects = [], releases = [];
const cooldowns = {};
const direction = new T.Vector3();
const player = new T.Vector3();
const look = new T.Vector3();
const movement = new T.Vector3();
const mobility=setupPlayerMovement(player,eyeHeight,terrain);
let stageIndex=0;
let mode='menu', health=100, shield=0, clock=0, last=performance.now(), noticeUntil=0;
let target, lastSpellId, dummy=null;
const damageFormat=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const ceremonyOverlay=el('ceremonyOverlay');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let graphicsLost=false, frameSuspended=false, lastDrawnMode;
let drawing=false, failedDraws=0, reducedEffects=false;
let lockRequest=0, lockTimeout, lockSince=0, pointerPosition=null;
const stageSelect=el('stageSelect');
const cameraInput = setupCamera({emit:cast,onPose:avatar.setPose,accept:()=>!graphicsLost&&!frameSuspended&&!document.hidden&&
  (mode==='play'||(mode==='menu'&&!loadout.open&&!stageSelect.open))});

const loadout=setupLoadout(cameraInput.reset);
const abilities=setupAbilities({scene,player,foes,hurt,groundHeight:terrain.heightAt,distanceToCover:terrain.distanceToCover,
  onCeremonyImpact:(id,point)=>{
    presentSpell('ceremony-impact-audio',()=>spellAudio.play(id,true));
    if(!usesOriginalLibraryEffect(spells[id]))
      presentSpell('ceremony-impact-mark',()=>terrainMarks.add(id,point,0,terrain.heightAt(point.x,point.z)));
  },
  heal:amount=>{health=Math.min(100,health+amount);},
  shortenCooldowns:(source,time,amount)=>{
    for(const id of loadout.ids){
      if(id!==source&&cooldowns[id]>time) cooldowns[id]=Math.max(time,cooldowns[id]-amount);
    }
  },
  guard:until=>{shield=Math.max(shield,until);},
  teleport:(position,hp)=>{
    const feet=Math.max(0,position.y-eyeHeight);
    if(terrain.canOccupy(position,feet,.30,.24)){
      player.copy(position);
      player.y=Math.max(eyeHeight+(terrain.supports(player,feet+.24,.30)),player.y);
      mobility.onTeleport();
    }
    if(hp!==undefined) health=hp;
    chase.follow(player);
  }
});

const catalog=setupCatalogCombat({scene,terrain,foes,hurt,
  impact:spell=>presentSpell('catalog-impact-audio',()=>spellAudio.play('vfx_'+spell.number,true))
});

const enemies=setupEnemies({scene,foes,player,receiveDamage,constrain:abilities.constrain,terrain});

function receiveDamage(damage,attacker) {
  if (mobility.dodging(clock)) {
    notify('成功閃避');
    return;
  }
  if (shield>clock) {
    feedback.hit(player.clone().add(new T.Vector3(0,-.33,0)),11,spells.shield,false);
    presentSpell('guard-contact',()=>spellAudio.contact(11));
    notify('護盾擋下攻擊');
    return;
  }
  feedback.hit(player.clone().add(new T.Vector3(0,-.46,0)),damage,{color:0xff6584});
  avatar.struck();
  presentSpell('enemy-contact',()=>spellAudio.contact(damage));
  health=Math.max(0,health-damage);
  notify(attacker+'命中 · −'+damage);
}

function notify(message) {
  el('notice').textContent=message;
  noticeUntil=performance.now()+1800;
}
function setMode(next,pauseText) {
  const previous=mode;
  mode=next;
  keys.clear();
  pointerPosition=null;
  if(next!=='play') cancelLockRequest();
  updatePointerStatus();
  if (previous!==next) cameraInput.reset();
  document.body.classList.toggle('play',mode!=='menu');
  avatar.setVisible(mode!=='menu');
  el('menu').hidden=mode!=='menu';
  el('hud').hidden=mode==='menu';
  el('aim').hidden=mode!=='play';
  el('practiceButton').hidden=mode==='menu';
  el('trainingEquip').hidden=!dummy||mode!=='play';
  el('overlay').hidden=mode==='menu'||mode==='play';
  if (el('overlay').hidden) return;
  const copy={
    paused:dummy?['訓練暫停',pauseText??'點擊繼續以返回訓練場。','繼續訓練']:
      ['戰鬥暫停',pauseText??'點擊繼續以返回戰鬥。','繼續戰鬥'],
    win:['第 '+(stageIndex+1)+' 關通過',stages[stageIndex].name+' · '+stages[stageIndex].setting,'重玩本關'],
    lose:['你被守衛擊倒了','第 '+(stageIndex+1)+' 關 · '+stages[stageIndex].name,'重試本關']
  }[mode];
  [el('overlayTitle').textContent,el('overlayText').textContent,el('resume').textContent]=copy;
  el('pickStage').hidden=Boolean(dummy)||mode==='paused';
}
function removeFoe(foe,defeated=false) {
  if (foe===dummy) {
    scene.remove(dummy.body);
    dummy.dispose();
  } else enemies.remove(foe,defeated);
  foes.splice(foes.indexOf(foe),1);
}
function reset(session='battle') {
  for (const foe of [...foes]) removeFoe(foe);
  dummy=null;
  loadout.endTraining();
  enemies.clear();
  mobility.reset();
  feedback.clear();
  arena.selectStage(session==='battle'?stageIndex:null);
  for (const shot of shots) shot.visual.remove();
  visuals.clear();
  terrainMarks.clear();
  abilities.clear();
  catalog.clear();
  avatar.reset();
  for (const effect of effects) disposeEffect(effect);
  shots.length=effects.length=releases.length=0;
  reducedEffects=false;
  failedDraws=0;
  health=100;
  clock=shield=0;
  target=null;
  lastSpellId=null;
  for (const key of Object.keys(spells)) cooldowns[key]=0;
  player.set(0,eyeHeight,14);
  camera.rotation.set(-.17,0,0);
  chase.follow(player);
  avatar.update(player,0,0,0);
  if (session==='training') {
    dummy=createTrainingDummy();
    scene.add(dummy.body);
    foes.push(dummy);
    loadout.startTraining();
  } else if (session==='battle') {
    for (const [index,[id,x,z]] of stages[stageIndex].enemies.entries()) {
      enemies.spawn(id,x,z,stageIndex,index);
    }
  }
  el('enemies').hidden=Boolean(dummy);
  el('stage').hidden=Boolean(dummy);
  el('stage').textContent='第 '+(stageIndex+1)+' / '+stages.length+' 關 · '+stages[stageIndex].name;
  el('dummyStats').hidden=!dummy;
  updateTrainingStats();
  updateHud();
}
function updatePointerStatus() {
  const unlocked=mode==='play'&&!graphicsLost&&!document.hidden&&document.pointerLockElement!==surface;
  el('lookMode').hidden=!unlocked;
  el('relock').hidden=!unlocked;
  el('relock').disabled=Boolean(lockRequest);
  el('lookMode').textContent=lockRequest
    ? '正在鎖定滑鼠…'
    : '移動滑鼠轉向 · 點擊遊戲畫面可鎖定滑鼠';
}
function cancelLockRequest() {
  clearTimeout(lockTimeout);
  lockRequest=0;
}
function requestMouseLock() {
  if (mode!=='play'||graphicsLost||lockRequest||document.hidden||document.pointerLockElement===surface) return;
  const requestId=performance.now()+1;
  lockRequest=requestId;
  updatePointerStatus();
  const releaseRequest=()=>{
    if (lockRequest!==requestId) return;
    cancelLockRequest();
    updatePointerStatus();
  };
  lockTimeout=setTimeout(releaseRequest,1200);
  try {
    const request=surface.requestPointerLock();
    request?.catch(releaseRequest);
  } catch {releaseRequest();}
}
function enterBattle() {
  if (graphicsLost||document.hidden) return;
  if (frameSuspended) {
    frameSuspended=false;
    failedDraws=0;
    lastDrawnMode=undefined;
    el('graphicsStatus').textContent='';
  }
  setMode('play');
  requestMouseLock();
}
function finish(result) {
  abilities.clearCeremonies();
  setMode(result);
  if (document.pointerLockElement) document.exitPointerLock();
}
function updateTrainingStats() {
  if (!dummy) return;
  el('lastDamage').textContent=damageFormat.format(dummy.lastDamage);
  el('totalDamage').textContent=damageFormat.format(dummy.totalDamage);
  el('hitCount').textContent=damageFormat.format(dummy.hits);
}
function updateHud() {
  el('health').value=health;
  el('hp').textContent=health;
  const remaining=mobility.dodgeRemaining(clock);
  el('dodgeMeter').value=dodgeCooldown-remaining;
  el('dodgeStatus').textContent=remaining?'冷卻 '+remaining.toFixed(1)+' 秒':'就緒';
  if (!dummy) el('enemies').textContent='剩餘守衛 '+foes.length;
  for (const id of loadout.ids) {
    el(id+'-cd').style.width=Math.max(0,(cooldowns[id]-clock)/spells[id].cooldown)*100+'%';
  }
}
function presentSpell(step,show) {
  try {return show();}
  catch (error) {
    console.warn('Spell presentation failed:',lastSpellId,step,error);
    return null;
  }
}
function pulse(position,color,size,duration) {
  const geometry=new T.RingGeometry(.9,1,48);
  const material=new T.MeshBasicMaterial({color,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false});
  const mesh=new T.Mesh(geometry,material);
  mesh.userData.transientSpell=true;
  mesh.position.copy(position);
  mesh.position.y=terrain.heightAt(position.x,position.z)+.075;
  mesh.rotation.x=-Math.PI/2;
  scene.add(mesh);
  effects.push({mesh,size,duration,age:0});
}
function disposeEffect(effect) {
  scene.remove(effect.mesh);
  effect.mesh.material.dispose();
  effect.mesh.geometry.dispose();
}
function hurt(foe,damage,spell) {
  if (!(damage>0)||!foes.includes(foe)) return;
  const dealt=damage*((foe.vulnerableUntil??0)>clock?1.4:1);
  foe.flash=.18;
  feedback.hit(foe.body.position,dealt,spell);
  presentSpell('spell-contact',()=>spellAudio.contact(dealt));
  foe.model?.impact(1);
  if (foe===dummy) {
    dummy.record(dealt);
    updateTrainingStats();
    return;
  }
  foe.hp-=dealt;
  if (foe.hp<=0) {
    const position=foe.body.position;
    removeFoe(foe,true);
    presentSpell('guard-defeat',()=>pulse(position,0xff7797,2,.35));
  }
}
function findTarget() {
  camera.getWorldDirection(look);
  let best=.982, selected=null;
  const reach=extendSpellRange(26);
  for (const foe of foes) {
    direction.subVectors(foe.body.position,player);
    if (direction.lengthSq()>reach*reach||direction.dot(look)<.22) continue;
    direction.subVectors(foe.body.position,camera.position);
    const angle=direction.normalize().dot(look);
    if (angle>best&&!terrain.blocks(camera.position,foe.body.position)) {best=angle;selected=foe;}
  }
  return selected;
}
function damageArea(position,range,spell,except) {
  for (const foe of [...foes]) {
    const point=foe.body.position;
    if (foe===except || Math.hypot(point.x-position.x,point.z-position.z)>range) continue;
    const origin=position.clone();
    origin.y=Math.max(origin.y,terrain.heightAt(origin.x,origin.z)+.45);
    if(terrain.blocks(origin,point)) continue;
    if (spell.slow) foe.slow=Math.max(foe.slow,clock+spell.slow);
    if (spell.poison) abilities.poison(foe,clock,spell.poison,4,false,'snare');
    hurt(foe,spellPower(spell).damage,spell);
  }
}
function cast(id) {
  const spell=spells[id];
  if (mode==='menu') {notify('辨識成功 · '+spell.name);return;}
  if (mode!=='play') return;
  if (!loadout.ids.includes(id)) {notify(spell.name+'未裝備');return;}
  if (!dummy) {
    if (cooldowns[id]>clock) {notify(spell.name+'冷卻中');return;}
    cooldowns[id]=clock+spell.cooldown;
  }
  notify(spell.name);
  lastSpellId=id;
  const buildup=castWindup(spell);
  presentSpell('cast-pose',()=>avatar.cast(id,buildup));
  presentSpell('cast-audio',()=>spellAudio.play(id));
  releases.push({id,at:clock+buildup});
}
function release(id) {
  const spell=spells[id];
  avatar.release(id);
  avatar.update(player,camera.rotation.y,0,0);
  feedback.release(spellPower(spell).damage);
  target=findTarget();
  if (spell.type==='bolt') {
    const position=avatar.castOrigin();
    const aimPoint=target?.body.position ?? camera.position.clone().addScaledVector(look,25);
    look.subVectors(aimPoint,position).normalize();
    const velocity=look.clone().multiplyScalar(spell.speed??22);
    const visual=presentSpell('projectile-create',()=>visuals.projectile(id,velocity))??{
      group:new T.Group(),animate(){},remove(){}
    };
    visual.group.position.copy(position);
    shots.push({id,visual,spell,velocity,life:projectileLifetime});
    return;
  }
  const center=target?.body.position.clone()??groundTarget(camera.position,look,camera.rotation.y,player,terrain);
  if(spell.type==='catalog'){
    presentSpell('catalog-vfx',()=>catalog.cast(spell,avatar.castOrigin(),center,look));
    return;
  }
  if(spell.type==='ability'){
    abilities.cast(id,center,clock,health);
    return;
  }
  const floor=terrain.heightAt(center.x,center.z);
  if (id==='meteor') {
    visuals.impact(id,center,spell.range,{floor,onLand:()=>{
      damageArea(center,spell.range,spell);
      presentSpell('impact-audio',()=>spellAudio.play(id,true));
    }});
    return;
  }
  if (spell.type==='ward') shield=clock+1.8;
  visuals.impact(id,center,spell.range,{
    floor,
    source:avatar.castOrigin(),
    heading:spell.type==='wave'?camera.getWorldDirection(new T.Vector3()):null
  });
  damageArea(center,spell.range,spell);
  if(!usesOriginalLibraryEffect(spell))
    presentSpell('impact-mark',()=>terrainMarks.add(id,center,0,floor));
  presentSpell('impact-audio',()=>spellAudio.play(id,true));
}
function readMovement() {
  const yaw=camera.rotation.y;
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const sideways=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  return movement.set(Math.cos(yaw)*sideways-Math.sin(yaw)*forward,0,
    -Math.sin(yaw)*sideways-Math.cos(yaw)*forward).normalize();
}
function update(dt) {
  clock+=dt;
  const yaw=camera.rotation.y;
  const speed=mobility.update(clock,dt,readMovement(),5.8*abilities.speed(clock));
  const range=Math.hypot(player.x,player.z);
  if (range>radius) {player.x*=radius/range;player.z*=radius/range;}
  chase.follow(player);
  avatar.update(player,yaw,speed,dt);
  for (let i=releases.length-1;i>=0;i--) {
    if (clock<releases[i].at) continue;
    const [{id}]=releases.splice(i,1);
    release(id);
  }
  target=findTarget();
  abilities.update(clock,dt,health,target);
  catalog.update(dt,clock);
  dummy?.update(dt);
  if(target&&!foes.includes(target)) target=findTarget();
  el('aim').classList.toggle('target',Boolean(target));
  enemies.update(clock,dt,target);
  for (let i=shots.length-1;i>=0;i--) {
    const shot=shots[i];
    shot.life-=dt;
    const position=shot.visual.group.position;
    const origin=position.clone();
    const heading=shot.velocity.clone().normalize();
    const travel=shot.velocity.length()*dt;
    const cover=terrain.distanceToCover(origin,heading,travel);
    const blocked=cover<travel;
    position.addScaledVector(heading,cover);
    const trajectory=new T.Line3(origin,position);
    const hit=blocked?null:foes.find(foe=>trajectory.closestPointToPoint(foe.body.position,true,direction)
      .distanceToSquared(foe.body.position)<.95);
    if (!hit&&!blocked&&shot.life>0&&position.y>-.1) {
      if (!shot.visualFailed) {
        shot.visualFailed=presentSpell('projectile-animation',()=>{
          shot.visual.animate(projectileLifetime-shot.life);
          return true;
        })!==true;
        if (shot.visualFailed) shot.visual.group.visible=false;
      }
      continue;
    }

    shots.splice(i,1);
    const {id,spell,velocity}=shot;
    if (hit) {
      hurt(hit,spellPower(spell).damage,spell);
      if (spell.blast) damageArea(position,spell.blast,spell,hit);
    }
    const playedImpact=shot.visual.hit&&!shot.visualFailed&&presentSpell('impact-effect',()=>{
      shot.visual.hit(projectileLifetime-shot.life,heading.clone().negate(),terrain.heightAt(position.x,position.z));
      return true;
    });
    if(!playedImpact){
      presentSpell('projectile-cleanup',()=>shot.visual.remove());
      presentSpell('impact-effect',()=>visuals.impact(id,position,spell.blast,{heading:velocity,floor:terrain.heightAt(position.x,position.z)}));
    }
    if(blocked) feedback.hit(position,6,spell,false);
    if (hit) {
      if(!usesOriginalLibraryEffect(spell))
        presentSpell('impact-mark',()=>terrainMarks.add(id,position,-Math.atan2(velocity.z,velocity.x),terrain.heightAt(position.x,position.z)));
      presentSpell('impact-audio',()=>spellAudio.play(id,true));
    }
  }
  for (let i=effects.length-1;i>=0;i--) {
    const effect=effects[i];
    effect.age+=dt;
    const fraction=effect.age/effect.duration;
    effect.mesh.material.opacity=Math.max(0,.65*(1-fraction));
    effect.mesh.scale.setScalar(effect.size*Math.max(.14,fraction));
    if (fraction>=1) {disposeEffect(effect);effects.splice(i,1);}
  }
  visuals.update(dt);
  terrainMarks.update(dt);
  updateHud();
  if (health===0) finish('lose');
  else if (!dummy&&foes.length===0) finish('win');
}

const stageList=el('stageList');
for(const [index,stage] of stages.entries()){
  const button=document.createElement('button');
  button.type='button';
  button.className='stage-choice';
  button.style.setProperty('--stage-accent',stage.accent);
  button.innerHTML='<span class="stage-number">第 '+(index+1)+' 關</span><strong>'+stage.name+
    '</strong><span>'+stage.setting+'</span><small>'+stage.detail+'</small>';
  button.onclick=()=>{
    if(graphicsLost) return;
    spellAudio.unlock();
    stageSelect.close();
    stageIndex=index;
    reset();
    enterBattle();
  };
  stageList.append(button);
}
function openStageSelect(){
  cameraInput.reset();
  stageSelect.showModal();
}
el('start').onclick=openStageSelect;
el('pickStage').onclick=()=>{
  reset('menu');
  setMode('menu');
  openStageSelect();
};
el('trainingStart').onclick=()=>{spellAudio.unlock();reset('training');enterBattle();};
el('resetDamage').onclick=()=>{
  if (!dummy) return;
  dummy.lastDamage=dummy.totalDamage=dummy.hits=0;
  updateTrainingStats();
};
function openTrainingEquipment() {
  if (!dummy||mode!=='play') return;
  setMode('paused');
  if (document.pointerLockElement===surface) document.exitPointerLock();
  loadout.openTraining(()=>{
    updateHud();
    setMode(graphicsLost||document.hidden?'paused':'play');
  });
}
el('trainingEquip').onclick=openTrainingEquipment;
el('resume').onclick=()=>{
  spellAudio.unlock();
  if(mode!=='paused') reset();
  enterBattle();
};
el('relock').onclick=requestMouseLock;
el('sound').onclick=event=>{
  const button=event.currentTarget;
  const muted=button.getAttribute('aria-pressed')!=='true';
  button.setAttribute('aria-pressed',String(muted));
  button.textContent=muted?'開啟音效':'靜音';
  spellAudio.setMuted(muted);
  if(!muted) spellAudio.unlock();
};
el('home').onclick=()=>{
  frameSuspended=false;
  if (!graphicsLost) el('graphicsStatus').textContent='';
  reset('menu');
  setMode('menu');
};
el('practiceButton').onclick=()=>{
  if(document.pointerLockElement) document.exitPointerLock();
  reset('menu');
  setMode('menu');
  if(!cameraInput.active) cameraInput.start();
};
const surface=renderer.domElement;
surface.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  graphicsLost=true;
  cameraInput.reset();
  keys.clear();
  pointerPosition=null;
  cancelLockRequest();
  updatePointerStatus();
  el('trainingStart').disabled=el('start').disabled=el('resume').disabled=true;
  el('graphicsStatus').textContent='3D 畫面暫時中斷，恢復後會接續戰鬥。';
});
surface.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false;
  failedDraws=0;
  frameSuspended=false;
  lastDrawnMode=undefined;
  el('trainingStart').disabled=el('start').disabled=el('resume').disabled=false;
  el('graphicsStatus').textContent='';
  updatePointerStatus();
  notify('3D 畫面已恢復');
});
document.addEventListener('pointerlockchange',()=>{
  pointerPosition=null;
  cancelLockRequest();
  if (document.pointerLockElement===surface) {
    if (mode!=='play'||document.hidden) document.exitPointerLock();
    else lockSince=performance.now();
  }
  updatePointerStatus();
});
document.addEventListener('pointerlockerror',()=>{
  cancelLockRequest();
  updatePointerStatus();
});
function turnView(dx,dy) {
  camera.rotation.y-=dx*.0021;
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.0021,-1.18,.78);
  chase.follow(player);
}
document.addEventListener('mousemove',event=>{
  if (mode!=='play'||graphicsLost||document.hidden) return;
  if (document.pointerLockElement===surface) {
    if (performance.now()-lockSince<120 && Math.hypot(event.movementX,event.movementY)>80) return;
    turnView(event.movementX,event.movementY);
    return;
  }
  if (event.target!==surface) {
    pointerPosition=null;
    return;
  }
  const previous=pointerPosition;
  pointerPosition={x:event.clientX,y:event.clientY};
  if (previous) turnView(pointerPosition.x-previous.x,pointerPosition.y-previous.y);
});
surface.addEventListener('mouseleave',()=>{pointerPosition=null;});
surface.addEventListener('pointerdown',event=>{
  if (event.button===0) requestMouseLock();
});
addEventListener('keydown',event=>{
  if(mode!=='play') return;
  if (event.code==='KeyT'&&dummy) {
    if (!event.repeat) openTrainingEquipment();
    return;
  }
  if (event.code==='KeyP'||event.code==='Escape') {
    if (event.repeat) return;
    setMode('paused');
    if (document.pointerLockElement===surface) document.exitPointerLock();
    return;
  }
  if (graphicsLost||document.hidden) return;
  keys.add(event.code);
  if (event.code==='Space') {
    event.preventDefault();
    if (!event.repeat) mobility.jump();
  }
  if (event.code==='ShiftLeft'||event.code==='ShiftRight') {
    if (!event.repeat&&mobility.dodge(clock,readMovement(),camera.rotation.y)) {
      pulse(player,0x88e6ff,2.15,.28);
      avatar.dodge();
    }
  }
  const slot=/^Digit([1-6])$/.exec(event.code);
  const spell=slot && loadout.ids[Number(slot[1])-1];
  if (spell&&!event.repeat) cast(spell);
});
addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',()=>{
  keys.clear();
  pointerPosition=null;
});
document.addEventListener('visibilitychange',()=>{
  keys.clear();
  pointerPosition=null;
  last=performance.now();
  if (document.hidden) {cameraInput.reset();cancelLockRequest();}
  updatePointerStatus();
});
function animate(now) {
  const dt=Math.min(.12,(now-last)/1000);
  last=now;
  if(mode==='menu') {
    camera.position.set(9+Math.sin(now*.00025)*2,6.0,17.5);
    camera.lookAt(-2,1,-6);
  }
  const gentle=reducedMotion.matches||reducedEffects;
  const active=mode==='play'||mode==='win'||mode==='lose';
  const motionDt=active?feedback.step(dt,gentle):dt;
  const steps=Math.ceil(motionDt/.035);
  for(let step=0;step<steps && mode==='play';step++) update(motionDt/steps);
  if (mode==='win') {catalog.update(dt,clock);visuals.update(dt);terrainMarks.update(dt);enemies.updateEffects(dt);}
  if (noticeUntil && now>=noticeUntil) {el('notice').textContent='';noticeUntil=0;}
  if (!graphicsLost && (mode!=='paused' || lastDrawnMode!==mode)) {
    drawing=true;
    if(!reducedEffects) feedback.draw();
    if (reducedEffects) {
      scene.traverse(object=>{if (object.userData.transientSpell) object.visible=false;});
    }
    const cue=mode==='menu'||reducedEffects?null:abilities.ceremony(clock);
    const castLight=cue&&gentle?{...cue,flash:cue.flash*.31,shake:0,fov:0}:cue;
    const impact=feedback.cue(gentle);
    const renderCue={shake:Math.min(1.95,impact.shake+(castLight?.shake??0)),
      fov:Math.min(8,impact.fov+(castLight?.fov??0))};
    ceremonyOverlay.style.opacity=String(castLight?Math.min(.84,castLight.shadow*.68+castLight.flash*.23):0);
    if(castLight) ceremonyOverlay.style.setProperty('--ceremony-tint','#'+castLight.color.toString(16).padStart(6,'0'));
    arena.setStorm(mode==='menu'||reducedEffects?0:visuals.stormIntensity*(gentle?.35:1),castLight);
    arena.draw(now,renderCue,catalog.render);
    drawing=false;
    if (failedDraws) {
      failedDraws=0;
      el('graphicsStatus').textContent=reducedEffects?'已採用簡化特效，戰鬥繼續。':'';
      if (reducedEffects) {
        setTimeout(()=>{
          if (!graphicsLost&&!frameSuspended && el('graphicsStatus').textContent==='已採用簡化特效，戰鬥繼續。') {
            el('graphicsStatus').textContent='';
          }
        },2600);
      }
    }
    lastDrawnMode=mode;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (frameSuspended||graphicsLost||document.hidden) {last=now;return;}
  drawing=false;
  try {
    animate(now);
  } catch (error) {
    const phase=drawing?'draw':'update';
    console.error('Game frame failed:',{phase,lastSpellId},error);
    if (drawing&&!graphicsLost&&failedDraws<2) {
      failedDraws++;
      reducedEffects ||= failedDraws===2;
      el('graphicsStatus').textContent='3D 繪製中斷，正在自動重試…';
      try {arena.reduceRenderLoad();}
      catch (resizeError) {console.warn('Could not reduce render resolution:',resizeError);}
      return;
    }
    if (graphicsLost) return;
    frameSuspended=true;
    if (mode==='play') {
      const reason=drawing?'3D 畫面連續無法繪製。':'戰鬥更新發生錯誤。';
      const spell=lastSpellId?'最近施法：'+spells[lastSpellId].name+'。':'';
      const detail=error instanceof Error ? error.name+'：'+error.message.slice(0,110) : '';
      setMode('paused',[reason,spell,detail].filter(Boolean).join(' '));
    }
    if (document.pointerLockElement===surface) document.exitPointerLock();
    el('graphicsStatus').textContent=mode==='paused'
      ? (drawing?'繪圖重試未成功。可點擊繼續，再試一次。':'戰鬥更新中斷。可點擊繼續重試。')
      : '遊戲畫面中斷。請重新進入競技場。';
  }
}
requestAnimationFrame(frame);
