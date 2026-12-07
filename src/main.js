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
import {setupSpellAudio} from './spell-audio.js';
import {setupAbilities} from './abilities.js';

const el = id => document.getElementById(id);
const eyeHeight=1.65;
const arena = makeArena(el('world'));
const {scene,camera,renderer} = arena;
const spellLight=new T.PointLight(0xffffff,0,15,2);
scene.add(spellLight);
const visuals=setupEffects(scene,spellLight);
const terrainMarks=createTerrainMarks(scene);
const spellAudio=setupSpellAudio();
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
const enemyGeometry = new T.IcosahedronGeometry(.63,0);
const boltGeometry = new T.IcosahedronGeometry(.20,1);

let verticalSpeed=0;
let mode='menu', health=100, shield=0, clock=0, last=performance.now(), noticeUntil=0;
let target, lastSpellId;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let graphicsLost=false, frameSuspended=false, lastDrawnMode;
let drawing=false, failedDraws=0, reducedEffects=false;
let lockRequest=0, lockTimeout, lockSince=0, pointerPosition=null;
const cameraInput = setupCamera({emit:cast,onPose:avatar.setPose,accept:()=>!graphicsLost&&!frameSuspended&&!document.hidden&&(mode==='play'||(mode==='menu'&&!loadout.open))});

const loadout=setupLoadout(cameraInput.reset);
const abilities=setupAbilities({scene,player,foes,hurt,
  heal:amount=>{health=Math.min(100,health+amount);},
  shortenCooldowns:(source,time,amount)=>{
    for(const id of loadout.ids){
      if(id!==source&&cooldowns[id]>time) cooldowns[id]=Math.max(time,cooldowns[id]-amount);
    }
  },
  guard:until=>{shield=Math.max(shield,until);},
  teleport:(position,hp)=>{
    player.copy(position);
    player.y=Math.max(eyeHeight,player.y);
    verticalSpeed=0;
    if(hp!==undefined) health=hp;
    chase.follow(player);
  }
});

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
  el('overlay').hidden=mode==='menu'||mode==='play';
  if (el('overlay').hidden) return;
  const copy={
    paused:['戰鬥暫停',pauseText??'點擊繼續以返回戰鬥。','繼續戰鬥'],
    win:['裂隙已封印','你擊退了所有守衛。','再戰一場'],
    lose:['你被守衛擊倒了','可以先練習手勢，或重新挑戰。','重新挑戰']
  }[mode];
  [el('overlayTitle').textContent,el('overlayText').textContent,el('resume').textContent]=copy;
}
function removeFoe(foe) {
  scene.remove(foe.body);
  foe.body.material.dispose();
  foe.eye.material.dispose();
  foes.splice(foes.indexOf(foe),1);
}
function spawn(x,z) {
  const body=new T.Mesh(enemyGeometry,new T.MeshStandardMaterial({color:0x514058,emissive:0x551030,emissiveIntensity:.3,flatShading:true}));
  body.scale.set(.9,1.32,.96);
  body.position.set(x,1,z);
  const eye=new T.Mesh(boltGeometry,new T.MeshBasicMaterial({color:0xff627e}));
  eye.scale.set(1.12,.55,.5);
  eye.position.set(0,.1,.55);
  body.add(eye);
  scene.add(body);
  foes.push({body,eye,hp:85,attack:0,windup:0,slow:0,flash:0});
}
function reset() {
  for (const foe of [...foes]) removeFoe(foe);
  for (const shot of shots) shot.visual.remove();
  visuals.clear();
  terrainMarks.clear();
  abilities.clear();
  avatar.reset();
  for (const effect of effects) disposeEffect(effect);
  shots.length=effects.length=releases.length=0;
  reducedEffects=false;
  failedDraws=0;
  health=100;
  clock=shield=verticalSpeed=0;
  target=null;
  lastSpellId=null;
  for (const key of Object.keys(spells)) cooldowns[key]=0;
  player.set(0,eyeHeight,14);
  camera.rotation.set(-.17,0,0);
  chase.follow(player);
  avatar.update(player,0,0,0);
  spawn(0,1);
  spawn(-6,-5);
  spawn(7,-9);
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
  setMode(result);
  if (document.pointerLockElement) document.exitPointerLock();
}
function updateHud() {
  el('health').value=health;
  el('hp').textContent=health;
  el('enemies').textContent='剩餘守衛 '+foes.length;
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
  mesh.position.y=.075;
  mesh.rotation.x=-Math.PI/2;
  scene.add(mesh);
  effects.push({mesh,size,duration,age:0});
}
function disposeEffect(effect) {
  scene.remove(effect.mesh);
  effect.mesh.material.dispose();
  effect.mesh.geometry.dispose();
}
function hurt(foe,damage) {
  if (!foes.includes(foe)) return;
  foe.hp-=damage*((foe.vulnerableUntil??0)>clock?1.4:1);
  foe.flash=.18;
  if (foe.hp<=0) {
    const position=foe.body.position;
    removeFoe(foe);
    presentSpell('guard-defeat',()=>pulse(position,0xff7797,2,.35));
  }
}
function findTarget() {
  camera.getWorldDirection(look);
  let best=.982, selected=null;
  for (const foe of foes) {
    direction.subVectors(foe.body.position,player);
    if (direction.lengthSq()>26*26||direction.dot(look)<.22) continue;
    direction.subVectors(foe.body.position,camera.position);
    const angle=direction.normalize().dot(look);
    if (angle>best) {best=angle;selected=foe;}
  }
  return selected;
}
function damageArea(position,range,spell,except) {
  for (const foe of [...foes]) {
    const point=foe.body.position;
    if (foe===except || Math.hypot(point.x-position.x,point.z-position.z)>range) continue;
    if (spell.slow) foe.slow=Math.max(foe.slow,clock+spell.slow);
    if (spell.poison) abilities.poison(foe,clock,spell.poison,4);
    hurt(foe,spellPower(spell).damage);
  }
}
function cast(id) {
  const spell=spells[id];
  if (mode==='menu') {notify('辨識成功 · '+spell.name);return;}
  if (mode!=='play') return;
  if (!loadout.ids.includes(id)) {notify(spell.name+'未裝備');return;}
  if (cooldowns[id]>clock) {notify(spell.name+'冷卻中');return;}
  cooldowns[id]=clock+spell.cooldown;
  notify(spell.name);
  lastSpellId=id;
  presentSpell('cast-pose',()=>avatar.cast(id));
  presentSpell('cast-audio',()=>spellAudio.play(id));
  const buildup=(spell.poses.length-1)*.095;
  if (buildup) releases.push({id,at:clock+buildup});
  else release(id);
}
function release(id) {
  const spell=spells[id];
  if(spell.type==='ability'){
    const target=findTarget();
    camera.getWorldDirection(look);
    const center=target?.body.position.clone()??groundTarget(camera.position,look,camera.rotation.y,player);
    abilities.cast(id,center,clock,health);
    return;
  }
  if (spell.type==='bolt') {
    target=findTarget();
    camera.getWorldDirection(look);
    const position=avatar.castOrigin();
    const aimPoint=target?.body.position ?? camera.position.clone().addScaledVector(look,25);
    look.subVectors(aimPoint,position).normalize();
    const velocity=look.clone().multiplyScalar(spell.speed??22);
    const visual=presentSpell('projectile-create',()=>visuals.projectile(id,velocity))??{
      group:new T.Group(),animate(){},remove(){}
    };
    visual.group.position.copy(position);
    shots.push({id,visual,spell,velocity,life:1.5});
    return;
  }
  let center=player;
  if (spell.type==='strike') {
    target=findTarget();
    camera.getWorldDirection(look);
    center=target ? target.body.position.clone() : groundTarget(camera.position,look,camera.rotation.y,player);
  }
  if (id==='meteor') {
    visuals.impact(id,center,spell.range,{onLand:()=>{
      damageArea(center,spell.range,spell);
      presentSpell('impact-mark',()=>terrainMarks.add(id,center));
      presentSpell('impact-audio',()=>spellAudio.play(id,true));
    }});
    return;
  }
  if (spell.type==='ward') shield=clock+1.8;
  visuals.impact(id,center,spell.range,{
    follow:spell.type==='ward'?player:null,
    source:spell.type==='strike'?avatar.castOrigin():null,
    heading:spell.type==='wave'?camera.getWorldDirection(new T.Vector3()):null
  });
  damageArea(center,spell.range,spell);
  presentSpell('impact-mark',()=>terrainMarks.add(id,center));
  presentSpell('impact-audio',()=>spellAudio.play(id,true));
}
function update(dt) {
  clock+=dt;
  const yaw=camera.rotation.y;
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const sideways=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  movement.set(Math.cos(yaw)*sideways-Math.sin(yaw)*forward,0,-Math.sin(yaw)*sideways-Math.cos(yaw)*forward);
  const speed=5.8*abilities.speed(clock);
  player.addScaledVector(movement.normalize(),dt*speed);
  if (verticalSpeed || player.y>eyeHeight) {
    verticalSpeed-=19*dt;
    player.y+=verticalSpeed*dt;
    if (player.y<=eyeHeight) {
      player.y=eyeHeight;
      verticalSpeed=0;
    }
  }
  const range=Math.hypot(player.x,player.z);
  if (range>radius) {player.x*=radius/range;player.z*=radius/range;}
  chase.follow(player);
  avatar.update(player,yaw,movement.length()*speed,dt);
  for (let i=releases.length-1;i>=0;i--) {
    if (clock<releases[i].at) continue;
    const [{id}]=releases.splice(i,1);
    release(id);
  }
  abilities.update(clock,dt,health);
  target=findTarget();
  el('aim').classList.toggle('target',Boolean(target));
  for (const foe of foes) {
    const position=foe.body.position;
    direction.set(player.x-position.x,0,player.z-position.z);
    const distance=direction.length();
    foe.body.rotation.y=Math.atan2(direction.x,direction.z);
    if ((foe.frozenUntil??0)>clock) {
      if(foe.windup) foe.windup+=dt;
      foe.attack+=dt;
      foe.body.material.emissive.setHex(0xe4b74e);
      foe.body.material.emissiveIntensity=.8;
      continue;
    }
    position.y=1+Math.sin(clock*4+position.x)*.12;
    if (foe.windup) {
      if (clock>=foe.windup) {
        foe.windup=0;
        foe.attack=clock+.95;
        if (distance<2.45 && player.y<eyeHeight+.85) {
          if (shield>clock) notify('護盾擋下攻擊');
          else {health=Math.max(0,health-18);notify('受到守衛攻擊');}
        }
      }
    } else if (distance>1.75) {
      position.addScaledVector(direction.normalize(),dt*(foe.slow>clock?.68:2.45));
      for (const other of foes) if(other!==foe) {
        direction.set(position.x-other.body.position.x,0,position.z-other.body.position.z);
        if(direction.lengthSq()<1.25) position.addScaledVector(direction.normalize(),dt*2);
      }
    } else if (clock>=foe.attack) {foe.windup=clock+.55;}
    abilities.constrain(foe);
    foe.flash=Math.max(0,foe.flash-dt);
    foe.eye.material.color.setHex(foe.windup?0xffd389:0xff627e);
    foe.body.material.emissive.setHex(foe.flash?0xff8844:foe.windup?0xff542c:foe.poison?0x69b32e:foe.slow>clock?0x277ac9:target===foe?0xaa632b:0x551030);
    foe.body.material.emissiveIntensity=foe.flash||foe.windup?1.2:target===foe?1:.42;
  }
  for (let i=shots.length-1;i>=0;i--) {
    const shot=shots[i];
    shot.life-=dt;
    const position=shot.visual.group.position;
    position.addScaledVector(shot.velocity,dt);
    const hit=foes.find(foe=>foe.body.position.distanceToSquared(position)<.95);
    if (!hit&&shot.life>0) {
      if (!shot.visualFailed) {
        shot.visualFailed=presentSpell('projectile-animation',()=>{
          shot.visual.animate(1.5-shot.life);
          return true;
        })!==true;
        if (shot.visualFailed) shot.visual.group.visible=false;
      }
      continue;
    }

    shots.splice(i,1);
    const {id,spell,velocity}=shot;
    if (hit) {
      hurt(hit,spellPower(spell).damage);
      if (spell.blast) damageArea(position,spell.blast,spell,hit);
    }
    presentSpell('projectile-cleanup',()=>shot.visual.remove());
    presentSpell('impact-effect',()=>visuals.impact(id,position,spell.blast,{heading:velocity}));
    if (hit) {
      presentSpell('impact-mark',()=>terrainMarks.add(id,position,-Math.atan2(velocity.z,velocity.x)));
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
  else if (foes.length===0) finish('win');
}

el('start').onclick=()=>{spellAudio.unlock();reset();enterBattle();};
el('resume').onclick=()=>{spellAudio.unlock();if(mode!=='paused') reset();enterBattle();};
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
  setMode('menu');
};
el('practiceButton').onclick=()=>{
  if(document.pointerLockElement) document.exitPointerLock();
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
  el('start').disabled=el('resume').disabled=true;
  el('graphicsStatus').textContent='3D 畫面暫時中斷，恢復後會接續戰鬥。';
});
surface.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false;
  failedDraws=0;
  frameSuspended=false;
  lastDrawnMode=undefined;
  el('start').disabled=el('resume').disabled=false;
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
  if (event.code==='KeyP'||event.code==='Escape') {
    if (event.repeat) return;
    setMode('paused','已手動暫停，點擊繼續返回戰鬥。');
    if (document.pointerLockElement===surface) document.exitPointerLock();
    return;
  }
  if (graphicsLost||document.hidden) return;
  keys.add(event.code);
  if (event.code==='Space') {
    event.preventDefault();
    if (!event.repeat && player.y===eyeHeight && verticalSpeed===0) verticalSpeed=7.3;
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
  const steps=Math.ceil(dt/.035);
  for(let step=0;step<steps && mode==='play';step++) update(dt/steps);
  if (mode==='win') {visuals.update(dt);terrainMarks.update(dt);}
  if (noticeUntil && now>=noticeUntil) {el('notice').textContent='';noticeUntil=0;}
  if (!graphicsLost && (mode!=='paused' || lastDrawnMode!==mode)) {
    drawing=true;
    if (reducedEffects) {
      scene.traverse(object=>{if (object.userData.transientSpell) object.visible=false;});
    }
    arena.setStorm(mode==='menu'||reducedEffects?0:visuals.stormIntensity*(reducedMotion.matches?.35:1));
    arena.draw(now);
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
