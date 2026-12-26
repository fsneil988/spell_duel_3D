import {setupElements,colors} from './elements.js';
import {battlefield} from './battlefield.js';
import {preview,developerOptions,configure} from './expedition.js';
import {spawnSentry,backTarget} from './ambush.js';
import {drawFreeze} from './freeze-view.js';
import {setupDeveloper} from './developer.js';
import {setupSets} from './sets.js';
import {fullSchool,bonuses} from './set-info.js';
import {setupHealingPools} from './healing-pools.js';
import {loadDuelist} from './duelist.js';
import {setupPrism} from './prism.js';
import {Campaign,arrowId} from './campaign.js';
import {draft} from './draft.js';
let run=null;
import {setupTutorial,LessonRun} from './tutorial.js';
import {slotSpell} from './gestures.js';
import {python,pythonTuple} from './python-runtime.js';
import {setupDeathNote} from './death-note.js';
import {setupUltimates} from './ultimates.js';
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
import {createGroupLock} from './target-lock.js';
import {setupChaseCamera} from './chase-camera.js';
import {groundTarget} from './ground-target.js';
import {createTerrainMarks} from './terrain-marks.js';
import {usesOriginalLibraryEffect} from './library-vfx.js';
import {setupSpellAudio} from './spell-audio.js';
import {setupAbilities} from './abilities.js';
import {createTrainingDummy} from './training-dummy.js';
import {setupExperienceGems} from './experience-gems.js';
import {setupEnemies} from './enemies.js';
import {stages} from './encounters.js';
import {dodgeCooldown,setupPlayerMovement} from './player-movement.js';

const el = id => document.getElementById(id);
const eyeHeight=1.65;
const arena = makeArena(el('world'));
arena.showMenuArtwork(true);
const {scene,camera,renderer,terrain} = arena;
const spellLight=new T.PointLight(0xffffff,0,15,2);
scene.add(spellLight);
const visuals=setupEffects(scene,spellLight);
const terrainMarks=createTerrainMarks(scene);
const spellAudio=setupSpellAudio();
const feedback=setupCombatFeedback(scene,camera);
const pools=setupHealingPools(scene,terrain);
const recovery=document.createElement('span');
recovery.style.cssText='position:fixed;left:53%;top:57%;z-index:4;color:#adffcb;text-shadow:0 0 7px #18df85,0 1px 3px #002917;font:bold 21px system-ui;pointer-events:none;opacity:0';
document.body.append(recovery);
function recover(amount){
  if(prism.active)return;
  const before=game.health;
  if(before<=0||before>=game.max_health) return;
  game.heal(amount);
  recovery.textContent='+'+damageFormat.format(game.health-before);
  recovery.animate([{opacity:0},{opacity:1,offset:.15},{opacity:0,transform:'translateY(-50px)'}],800);
}
const avatar=setupAvatar(scene,eyeHeight);
avatar.setVisible(false);
const chase=setupChaseCamera(camera,arena.cameraObstacles);
const keys = new Set();
const foes = [], shots = [], effects = [];
const player = new T.Vector3();
const look = new T.Vector3();
const movement = new T.Vector3();
const mobility=setupPlayerMovement(player,eyeHeight,terrain,radius);
const game=python.GameState();
const deathNote=setupDeathNote(scene,camera,renderer);
const experienceGems=setupExperienceGems(scene);
const difficultyNames={easy:'簡單',normal:'普通',hard:'困難'};
let survivalHudAt=0;
let stageBossSpawned=false,duelistAsset=null,duelistLoading=false;
let last=performance.now(), noticeUntil=0;
const lock=createGroupLock(camera,arena.cameraObstacles),markerPoint=new T.Vector3();
let locked=null, facingYaw=0;
let target, lastSpellId, dummy=null;
const damageFormat=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const ceremonyOverlay=el('ceremonyOverlay');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let graphicsLost=false, frameSuspended=false, lastDrawnMode;
let drawing=false, failedDraws=0, reducedEffects=false;
let lockRequest=0, lockTimeout, lockSince=0, pointerPosition=null;
const stageSelect=el('stageSelect');
const trainingReport=el('trainingReport');
const spellIds=new Map(Object.entries(spells).map(([id,spell])=>[spell,id]));
let grabbed=false, suspendedTime=0;
const abilityTime=()=>game.clock-suspendedTime;
// Python spell callbacks write control deadlines in player time. Enemies
// compare them to world time, which still advances while aiming.
let abilityClock=false;
function onAbilityClock(callback){
  if(!suspendedTime||abilityClock)return callback();
  const keys=['slow','frozenUntil','earthUntil','vulnerableUntil'];
  const units=foes.slice();
  function shift(delta){
    for(const f of units)for(const key of keys)if(typeof f[key]==='number')f[key]+=delta;
  }
  shift(-suspendedTime);
  abilityClock=true;
  try{return callback();}
  finally{abilityClock=false;shift(suspendedTime);}
}
const cameraInput = setupCamera({
  emit:slot=>castSlot(slot,true),
  onStop:()=>prism.fallback(),
  onPose(name,points,n){
    avatar.setPose(name,points,n);
    if(game.mode==='play')prism.pose(name,points);
  },
  accept:()=>!grabbed&&!deathNote.active&&!graphicsLost&&!frameSuspended&&!document.hidden&&
  (game.mode==='play'||(game.mode==='menu'&&!loadout.open&&!stageSelect.open&&!el("inputChoice").open&&!el("primer").open&&!el("devSetup").open&&!el("draft").open))});


const loadout=setupLoadout(cameraInput.reset);
function chooseInput(next){
  const dialog=el('inputChoice');
  const choose=gesture=>{
    dialog.close();
    if(gesture)cameraInput.start();
    else cameraInput.stop();
    next();
  };
  el('keyboardChoice').onclick=()=>choose(false);
  el('gestureChoice').onclick=()=>choose(true);
  dialog.showModal();
}
function startLesson(current){
  spellAudio.unlock();
  game.difficulty='normal';
  run=current;
  chooseStage();
}
const tutorial=setupTutorial(current=>chooseInput(()=>startLesson(current)),cameraInput);
const world=battlefield({scene,camera,player,foes,shots,terrain,obstacles:arena.cameraObstacles,game,notify,pools,move:mobility,
  hit:(f,n)=>hurt(f,n,{color:0xffb445,key:'terrain'},'terrain'),
  harm:n=>receiveDamage(n,{type:{name:'環境'}}),
  spawn:(id,x,z,modelId)=>enemies.spawn(id,x,z,game.stage,foes.length,game.difficulty,{modelId}),
  remove:removeFoe,warp:p=>mobility.teleport(p)
});
const elements=setupElements({game,player,foes,terrain,heal:recover,visual:world.visual,area:world.area,notify,
  hit:(f,n,key)=>hurt(f,n,{color:colors[key],key},'element')});
const abilities=setupAbilities({scene,player,foes,hurt,elementPush:elements.push,groundHeight:terrain.heightAt,distanceToCover:terrain.distanceToCover,
  onCeremonyImpact:(id,point)=>{
    presentSpell('ceremony-impact-audio',()=>spellAudio.play(id,true));
    if(!usesOriginalLibraryEffect(spells[id],id))
      presentSpell('ceremony-impact-mark',()=>terrainMarks.add(id,point,0,terrain.heightAt(point.x,point.z)));
  },
  heal:amount=>game.heal(amount),
  shortenCooldowns:(source,_time,amount)=>game.shorten(source,amount),
  guard:until=>game.guard(until+suspendedTime),
  teleport:(position,hp)=>{
    mobility.teleport(position);
    arena.syncTerrain(player);
    if(hp!==undefined&&!run?.developer&&!run?.lesson) game.health=hp;
    trackEnemy();
  }
});

const ultimates=setupUltimates({scene,terrain,foes,hurt,player,receiveDamage,
  impact:spell=>presentSpell('ultimates-impact-audio',()=>spellAudio.play(spellIds.get(spell),true))
});

let trainingSets=false, motionClock=0;
const sets=setupSets({scene,camera,player,foes,terrain,game,heal:recover,notify,bound:()=>radius,
  hit:(f,n,key)=>hurt(f,n,{color:0xffce61,key},'set')});
const prism=setupPrism({scene,camera,renderer,player,avatar,foes,world,hurt,
  consume(){run.cast(arrowId);loadout.meter(run);},
  done(){keys.clear();trackEnemy();}
});
function equipSets(){
  const ids=run?.held??(dummy&&trainingSets?loadout.ids.slice(0,-1):[]);
  const school=fullSchool(ids,spells);
  sets.reset(school);
  game.max_health=(run?.unity?140:school==='water'?180:100)+(run?.life??0);
  game.health=game.max_health;
  el('health').max=game.max_health;
  pools.reset(run||school==='water'?radius:0,school==='water'?5:3);
  el('testSet').textContent=trainingSets?'套裝開啟':'套裝關閉';
  el('testSet').setAttribute('aria-pressed',String(trainingSets));
  el('testTrigger').hidden=!dummy||!school;
  if(dummy&&trainingSets&&!school)notify('請裝備同流派六招');
}
function onGrab(active){
  grabbed=active;
  keys.clear();
  cameraInput.reset();
  mobility.teleport(player);
}
const enemies=setupEnemies({scene,foes,player,receiveDamage,sceneryHit:world.strike,onGrab,ultimates,guardFor:sets.guardFor,hitGuard:sets.hitGuard,constrain:abilities.constrain,terrain});

function receiveDamage(damage,attacker) {
  if(prism.active)return false;
  damage*=world.attack()*(run?.unity?.75:1);
  if(!damage)return;
  if (mobility.dodging(motionClock)) {
    tutorial.record('dodge');
    sets.evade();
    notify('成功閃避');
    return;
  }
  if (game.shield>game.clock) {
    elements.block(attacker);
    feedback.hit(player.clone().add(new T.Vector3(0,-.33,0)),11,spells.shield,false);
    presentSpell('guard-contact',()=>spellAudio.contact(11));
    notify('護盾擋下攻擊');
    return;
  }
  damage=Number(sets.receive(damage,attacker).toFixed(2));
  feedback.hit(player.clone().add(new T.Vector3(0,-.46,0)),damage,{color:0xff6584});
  avatar.struck();
  presentSpell('enemy-contact',()=>spellAudio.contact(damage));
  if(run?.developer||run?.lesson){
    notify((attacker.type?.name??'敵人')+'命中 · 免扣血');
    // Developer immunity preserves hit confirmation for the tiger grab and slam.
    return true;
  }
  const previousHealth=game.health;
  game.damage(damage);
  notify((attacker.type?.name??'木樁')+'命中 · −'+damage);
  return game.health>0 && game.health<previousHealth;
}

function notify(message) {
  el('notice').textContent=message;
  noticeUntil=performance.now()+1800;
}
function setMode(next,pauseText) {
  const previous=game.mode;
  game.mode=next;
  if(next!=='play'){ambushPrompt.hidden=true;prism.interrupt();}
  el('retryLesson').hidden=!run?.lesson||next!=='paused';
  el('lesson').hidden=next!=='play'||!tutorial.active;
  keys.clear();
  pointerPosition=null;
  if(next!=='play') cancelLockRequest();
  updatePointerStatus();
  if (previous!==next) cameraInput.reset();
  document.body.classList.toggle('play',game.mode!=='menu');
  arena.showMenuArtwork(game.mode==='menu');
  avatar.setVisible(game.mode!=='menu');
  el('menu').hidden=game.mode!=='menu';
  el('hud').hidden=game.mode==='menu';
  el('aim').hidden=game.mode!=='play';
  el('lockMarker').hidden=true;
  el('practiceButton').hidden=game.mode==='menu';
  el('testTrigger').hidden=!dummy||!sets.school||game.mode!=='play';
  el('testSet').hidden=el('trainingEquip').hidden=!dummy||game.mode!=='play';
  el('overlay').hidden=game.mode==='menu'||game.mode==='play';
  if (el('overlay').hidden) return;
  const copy={
    paused:dummy?['訓練暫停',pauseText??'點擊繼續以返回訓練場。','繼續訓練']:
      ['戰鬥暫停',pauseText??'點擊繼續以返回戰鬥。','繼續戰鬥'],
    win:['第 '+(game.stage+1)+' 關通過',stages[game.stage].name+' · '+stages[game.stage].setting,'重玩本關'],
    lose:game.session==='endless'
      ?['無盡模式結束','存活 '+formatClock(game.clock)+' · 等級 '+pythonTuple(game.survival_status())[0],'再次挑戰']
      :['你被守衛擊倒了','第 '+(game.stage+1)+' 關 · '+stages[game.stage].name,'重試本關']
  }[game.mode];
  [el('overlayTitle').textContent,el('overlayText').textContent,el('resume').textContent]=copy;
  if(run && game.mode!=='paused'){
    const won=game.mode==='win', done=run.stage===stages.length;
    if(run.lesson&&run.stage===4){
      el('overlayTitle').textContent='教學完成';
      el('overlayText').textContent='已完成移動、閃避、大招、刷新與六件套試煉。';
      el('resume').textContent='開始正式闖關';
      el('retryLesson').hidden=false;
      return;
    }
    if(done) el('overlayTitle').textContent='十關全破';
    if(won) el('overlayText').textContent+=' · +'+(1+world.reward())+' 點（共 '+run.points+' 點）';
    el('resume').textContent=won&&!done?'下一關 · 選招':run.developer?'重新設定測試':'重新闖關';
  }
}
function removeFoe(foe,defeated=false) {
  if (foe===dummy) {
    scene.remove(dummy.body);
    dummy.dispose();
  } else enemies.remove(foe,defeated);
  foes.splice(foes.indexOf(foe),1);
}
const stageBossModels={1:'ronin',2:'raider',3:'martial',4:'blackDragon',6:'lionGuard',7:'tigerChampion',8:'rimuru',[stages.length-1]:'milkFrog'};
const twinBossWave=[['mahoraga',-4,-8],['sukuna',4,-12]];
const stageModels=[
  {blade:'reaper'},
  {blade:'ashigaru',shooter:'ashigaruBow'},
  {blade:'northAxe',brute:'northMaul',shooter:'northBow'},
  {brute:'shadowGuard',shooter:'shadowDart',oracle:'shadowSeal'},
  {blade:'goblinBlade',brute:'goblinBrute',shooter:'goblinShooter',oracle:'goblinOracle'},
  {blade:'gojoBlade',brute:'gojoBrute',shooter:'gojoShooter',oracle:'gojoOracle'},
  {blade:'cinderPike',brute:'cinderGuard',shooter:'cinderBolt',oracle:'cinderRite'},
  {blade:'ringHook',brute:'ringSlam',shooter:'ringShot',oracle:'ringStorm'},
  {blade:'zegion',brute:'zegion',shooter:'zegion',oracle:'zegion'},
  {blade:'milkDragon',brute:'niuLai',shooter:'meituan',oracle:'meituanStorm'}
];
function reset(session='battle',lesson=false) {
  prism.clear();
  suspendedTime=0;
  tutorial.clear();
  sets.reset(null);
  grabbed=false;
  motionClock=0;
  trainingSets=false;
  deathNote.clear();
  lock.reset();
  stageBossSpawned=false;
  locked=null;
  for (const foe of [...foes]) removeFoe(foe);
  dummy=null;
  loadout.endTraining();
  if(session!=='battle')run=null;
  loadout.campaign(run);
  enemies.clear();
  experienceGems.clear();
  mobility.reset();
  feedback.clear();
  elements.clear();
  world.reset(null,-1);
  arena.selectStage(session==='battle'?game.stage:session==='endless'?'endless':null);
  mobility.setRadius(radius);
  for (const shot of shots) shot.visual.remove();
  visuals.clear();
  terrainMarks.clear();
  abilities.clear();
  ultimates.clear();
  avatar.reset();
  for (const effect of effects) disposeEffect(effect);
  shots.length=effects.length=0;
  reducedEffects=false;
  failedDraws=0;
  game.reset(session);
  if(run)world.reset(run,game.stage);

  recovery.getAnimations().forEach(animation=>animation.cancel());
  target=null;
  lastSpellId=null;
  player.set(0,eyeHeight+terrain.heightAt(0,14),14);
  arena.syncTerrain(player);
  camera.rotation.set(-.17,0,0);
  chase.follow(player);
  avatar.update(player,0,0,0);
  if (session==='training') {
    dummy=createTrainingDummy();
    scene.add(dummy.body);
    foes.push(dummy);
    loadout.startTraining(lesson);
  } else if (session==='battle'&&!run?.direct) {
    for (const [index,[id,x,z]] of JSON.parse(game.roster()).entries()) {
      const modelId=stageModels[game.stage]?.[id]??id;
      if(world.maze){
        spawnSentry(index,(sx,sz)=>enemies.spawn(id,sx,sz,game.stage,index,game.difficulty,{modelId}));
      }else if(game.stage===6&&id==='shooter')enemies.spawn(id,index%2?16:-16,-4+index%4,game.stage,index,game.difficulty,{modelId});
      else enemies.spawn(id,x,z,game.stage,index,game.difficulty,{modelId});
    }
  }
  equipSets();
  world.start();
  trackEnemy();
  el('enemies').hidden=Boolean(dummy);
  el('stage').hidden=Boolean(dummy);
  el('stage').textContent=(run?.developer?'開發者 · 免扣血 ｜ ':'')+(session==='endless'?'無盡模式':
    '第 '+(game.stage+1)+' / '+stages.length+' 關 · '+stages[game.stage].name)+' · '+difficultyNames[game.difficulty];
  if(run?.lesson)el('stage').textContent='教學 '+(game.stage+1)+' / 4 · 免扣血 · 冷卻減半';
  el('dummyStats').hidden=!dummy;
  el('survivalHud').hidden=session!=='endless';
  survivalHudAt=0;
  updateTrainingStats();
  updateHud();
}
function updatePointerStatus() {
  const unlocked=game.mode==='play'&&!graphicsLost&&!document.hidden&&document.pointerLockElement!==surface;
  el('lookMode').hidden=!unlocked;
  el('relock').hidden=!unlocked;
  el('relock').disabled=Boolean(lockRequest);
  el('lookMode').textContent=lockRequest
    ? '正在鎖定滑鼠…'
    : world.maze?'A / D 轉向 · W / S 前進後退':'自動追蹤敵群 · 無敵人時可用滑鼠轉向';
}
function cancelLockRequest() {
  clearTimeout(lockTimeout);
  lockRequest=0;
}
function requestMouseLock() {
  if (game.mode!=='play'||graphicsLost||lockRequest||document.hidden||document.pointerLockElement===surface) return;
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
  if(run?.unity&&!run.unityShown){
    setMode('paused');
    el('overlay').hidden=true;
    lastDrawnMode=undefined;
    const dialog=el('prismIntro');
    dialog.querySelector('b').textContent=cameraInput.active
      ?'伸三指 → 張掌啟動，握拳移動瞄準，再張掌射出。'
      :'短按 7 進入瞄準，移動滑鼠，再按 7 射出。也可長按 7，瞄準後放開射出。飛行期間維持 5% 慢動作。';
    dialog.oncancel=e=>e.preventDefault();
    dialog.querySelector('button').onclick=()=>{
      dialog.close();run.unityShown=true;enterBattle();
    };
    dialog.showModal();
    return;
  }
  setMode('play');
  if(prism.phase==='aim')avatar.setVisible(false);
  requestMouseLock();
}
function finish(result) {
  if(run && result==='win'){
    run.points+=world.reward();
    run.clearStage();
  }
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
function showBoss(foe,prefix){
  el(prefix+'Name').textContent=foe.type.name;
  el(prefix+'Hp').textContent=Math.max(0,Math.ceil(foe.hp))+' / '+foe.maxHp;
  el(prefix+'Health').max=foe.maxHp;
  el(prefix+'Health').value=Math.max(0,foe.hp);
}

function updateHud() {
  el('health').value=game.health;
  el('hp').textContent=damageFormat.format(game.health)+' / '+game.max_health;
  const remaining=mobility.dodgeRemaining(motionClock);
  el('dodgeMeter').value=dodgeCooldown-remaining;
  el('dodgeStatus').textContent=remaining?'冷卻 '+remaining.toFixed(1)+' 秒':'就緒';
  const boss=foes.find(foe=>foe.boss);
  const partner=game.session==='battle'&&game.stage===5&&boss
    ?foes.find(foe=>foe.boss&&foe!==boss):null;
  el('bossBar').hidden=!boss;
  el('bossPartner').hidden=!partner;
  if(boss) showBoss(boss,'boss');
  if(partner) showBoss(partner,'partner');
  if(!dummy) el('enemies').textContent=partner?'雙首領 · 剩餘 2 名':boss
    ?'首領 '+boss.type.name+' · '+Math.max(0,Math.ceil(boss.hp))+' / '+boss.maxHp
    :'剩餘守衛 '+foes.length;
  if(game.session==='endless'&&game.clock>=survivalHudAt){
    const [level,xp,required,nextBoss]=pythonTuple(game.survival_status());
    el('survivalTime').textContent='存活 '+formatClock(game.clock);
    el('survivalLevel').textContent=`等級 ${level} · 經驗 ${xp} / ${required} · 傷害 +${(level-1)*10}%`;
    el('survivalXP').max=required;
    el('survivalXP').value=xp;
    el('survivalBoss').textContent=(foes.some(foe=>foe.boss)?'首領在場 · ':'')+'下次首領 '+formatClock(Math.ceil(nextBoss-game.clock));
    survivalHudAt=game.clock+.20;
  }
  for (const id of (run ? run.held : loadout.ids)) {
    el(id+'-cd').style.width=(game.cooldown(id)/(spells[id].cooldown*(run?.lesson ? .5 : run?.unity ? .8 : 1)))*100+'%';
  }
}
function formatClock(seconds){
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds)%60).padStart(2,'0');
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
function hurt(foe,damage,spell,kind='direct',rolls) {
  if (!(damage>0)||!foes.includes(foe)||world.protected(foe)) return;
  const fixed=kind==='prism'||kind==='set'||kind==='terrain'||kind==='ambush';
  if(run?.lesson){
    if(fixed&&spell.key===run.lesson)tutorial.record('set');
    if(foe.boss){
      const valid=game.stage===1?spell===spells[run.ultimate]:fixed&&spell.key===run.lesson;
      if(!valid)return;
      damage=foe.hp;
    }
  }
  if(kind==='set')damage*=world.defense(foe);
  const multiplier=((run?.damage??game.damage_multiplier())+sets.attack+(run?.power??0)+(run?.resonance??0)*.03)*elements.scale(foe)*world.defense(foe);
  if(!fixed&&kind!=='element'&&spell.type!=='ultimate'){
    elements.contact(foe,spellIds.get(spell),spell.category,rolls,kind!=='periodic');
  }
  const finishing=run?.lesson&&foe.boss;
  const dealt=fixed||finishing?damage:python.damage_enemy(foe,damage*multiplier,abilityClock?abilityTime():game.clock,foe===dummy);
  if((fixed||finishing)&&foe!==dummy) foe.hp-=damage;
  if(spell.execution&&foe!==dummy&&!run?.lesson)foe.hp=0;
  if(kind==='element')world.addDamage(spell.key,dealt);
  if(!fixed&&kind!=='element'&&sets.critical(foe,dealt,rolls))elements.crack(foe);
  if(kind==='set'&&spell.key==='earth')elements.crack(foe);
  world.phaseDamage(foe,spell.execution);
  foe.flash=.18;
  feedback.hit(foe.body.position,dealt,spell);
  presentSpell('spell-contact',()=>spellAudio.contact(dealt));
  foe.model?.impact(1);
  if (foe===dummy) {
    dummy.record(dealt,game.clock,spell.key??spellIds.get(spell)??'unknown',kind,loadout.ids);
    updateTrainingStats();
    return;
  }
  if (foe.hp<=0) {
    const position=foe.body.position;
    if(game.session==='endless'){
      const reward=python.experience_reward(foe.id,foe.strength,foe.difficulty);
      experienceGems.drop(position,reward,terrain.heightAt(position.x,position.z));
    }
    elements.death(foe);
    world.dead(foe);
    sets.crystal(position);
    removeFoe(foe,true);
    presentSpell('guard-defeat',()=>pulse(position,0xff7797,2,.35));
  }
}
function trackEnemy(direction=0){
  if(prism.active)return;
  if(world.maze){
    facingYaw=chase.follow(player);
    const visible=[...foes,...world.props].filter(f=>!f.item&&!terrain.blocks(player,f.body.position));
    locked=lock.update(player,visible,game.clock,null,false,direction);
    return;
  }
  if(sets.stop&&foes.length){
    locked=sets.focus(direction);
    facingYaw=chase.follow(player,locked.body.position,locked);
    return;
  }
  const casting=game.casting || abilities.casting();
  locked=lock.update(player,world.props.length?[...foes,...world.props.filter(f=>!f.item)]:foes,game.clock,null,casting,direction);
  facingYaw=chase.follow(player,locked?lock.aim:null,locked);
}
function showLock(){
  const marker=el('lockMarker');
  marker.hidden=true;
  if(!locked||game.mode!=='play') return;
  markerPoint.copy(locked.body.position).project(camera);
  if(Math.abs(markerPoint.z)>1||Math.abs(markerPoint.x)>1||Math.abs(markerPoint.y)>1) return;
  marker.style.left=(markerPoint.x+1)*50+'%';
  marker.style.top=(1-markerPoint.y)*50+'%';
  marker.hidden=false;
}
function findTarget(projectile=false) {
  camera.getWorldDirection(look);
  if(locked?.prop&&world.props.includes(locked))return locked;
  if(!locked||!foes.includes(locked)) return null;
  const point=locked.body.position;
  return player.distanceToSquared(point)<=extendSpellRange(26)**2 &&
    (projectile||!terrain.blocks(camera.position,point))?locked:null;
}
function damageArea(position,range,spell,except,rolls=new WeakSet()) {
  const targets=[...foes];
  python.damage_area(targets,position,range,targets.indexOf(except),terrain.logic,foe=>{
    if (spell.slow) foe.slow=Math.max(foe.slow,game.clock+spell.slow);
    if (spell.poison) abilities.poison(foe,abilityTime(),spell.poison,4,false,'snare',rolls);
    hurt(foe,spellPower(spell).damage,spell,'direct',rolls);
  });
}
const ambushPrompt=document.createElement('div');
ambushPrompt.id='ambushPrompt';
ambushPrompt.hidden=true;
ambushPrompt.setAttribute('role','status');
document.body.append(ambushPrompt);
function stealthTarget(){
  if(!world.maze||game.mode!=='play'||grabbed||deathNote.active)return null;
  return backTarget(foes,player,terrain,python.PLAYER_RADIUS*2);
}
function jumpRequired(f){
  return f.sentry.high&&(!mobility.airborne||mobility.jumpCount===0);
}
function showAmbush(){
  const f=stealthTarget();
  ambushPrompt.hidden=!f;
  if(!f)return;
  const input=cameraInput.active?'🤘 伸出食指與小指':'R';
  const message=jumpRequired(f)?'牆上伏兵 · 按空白鍵起跳，再用 '+input+' 偷襲':
    (f.sentry.high?'空中偷襲':'背後偷襲')+'　'+input+'　·　一擊擊殺';
  if(ambushPrompt.textContent!==message)ambushPrompt.textContent=message;
}
function ambush(){
  const f=stealthTarget();
  if(!f||jumpRequired(f))return;
  pulse(f.body.position.clone(),0xffda74,2,.35);
  hurt(f,f.hp,{color:0xffda74},'ambush');
  ambushPrompt.hidden=true;
  notify('偷襲成功');
}
function castSlot(slot,gesture=false){
  if(prism.active||el('prismIntro').open)return;
  if(slot===7&&run?.unity&&game.mode==='play'){
    if(grabbed||deathNote.active)return;
    if(run.charge!==10)return notify('五行充能 '+run.charge+'/10');
    keys.clear();
    prism.begin(gesture,locked);
    locked=null;lock.reset();
    return;
  }
  if(slot==='ambush')return ambush();
  const id=slotSpell(loadout.ids,slot);
  if(id) cast(id);
  else notify('欄位 '+slot+' 尚未裝備技能');
}
function cast(id) {
  if(grabbed||prism.active||id===arrowId) return;
  const spell=spells[id];
  if (game.mode==='menu') {notify('辨識成功 · '+spell.name);return;}
  if (game.mode!=='play') return;
  if (!loadout.ids.includes(id)) {notify(spell.name+'未裝備');return;}
  if(deathNote.active) return;
  if(spell.type!=='ultimate'&&sets.beginStop(locked)){
    cameraInput.reset();
    return;
  }
  const ultimate=run && id===run.ultimate;
  if(ultimate&&run.lesson&&game.stage===1&&!stageBossSpawned&&run.charge===run.chargeLimit)return notify('大招已保留給試煉首領');
  if(ultimate && run.charge<run.chargeLimit){
    notify('大招充能 '+run.charge+'/'+run.chargeLimit);
    return;
  }
  if(spell.execution){
    if(locked?.prop)locked=foes.find(f=>f.boss)??foes[0];
    if(!locked||!foes.includes(locked)) return notify('請先鎖定敵人');
    if(!deathNote.ready) return notify(deathNote.retry()?'正在重新載入 Ryuk，請稍後再施放':'模型載入中');
    if(!game.begin_cast(id,ultimate?0:spell.cooldown*(run?.lesson ? .5 : run?.unity ? .8 : 1))) return notify('死亡筆記本冷卻中');
    const victim=locked;
    keys.clear();
    cameraInput.reset();
    tutorial.record('ultimate');
    deathNote.start(victim,()=>{
      presentSpell('execution-audio',()=>spellAudio.play(id,true));
      hurt(victim,victim===dummy?720:Math.max(1,victim.hp),spell);
    });
    if(ultimate){run.cast(id);loadout.meter(run);}
    return;
  }
  const buildup=castWindup(spell);
  if(!game.queue_cast(id,ultimate?0:spell.cooldown*(run?.lesson ? .5 : run?.unity ? .8 : 1),buildup)){
    if(run?.lesson)notify(spell.name+' 冷卻中 · 觀察技能下方橫條，試試其他招式');
    else notify(spell.name+'冷卻中');
    return;
  }
  if(run){
    run.cast(id);
    loadout.meter(run);
    if(run.lesson&&run.charge===run.chargeLimit)tutorial.charged();
  }
  if(spell.type!=='ultimate')sets.ordinary(loadout.ids.indexOf(id)+1);
  notify(spell.name);
  lastSpellId=id;
  presentSpell('cast-pose',()=>avatar.cast(id,buildup));
  presentSpell('cast-audio',()=>spellAudio.play(id));
}
function release(id) {
  const spell=spells[id];
  tutorial.record(spell.type==='ultimate'?'ultimate':'spell');
  avatar.release(id);
  avatar.update(player,facingYaw,0,0);
  feedback.release(spellPower(spell).damage);
  target=findTarget(spell.type==='bolt');
  if (spell.type==='bolt') {
    const position=avatar.castOrigin();
    if(terrain.blocks(player,position)) position.copy(player);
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
  if(spell.type==='ultimate'){
    world.strike(center,spellPower(spell).damage,spell.range??4);
    presentSpell('ultimates-vfx',()=>ultimates.cast(spell,center));
    return;
  }
  const reach=spell.range??2;
  world.strike(center,spellPower(spell).damage,reach);
  world.thermal(spell.category,center,reach);
  if(id!=='meteor')elements.cast(id,center,reach,spell.duration);
  if(id==='sandwall')world.wall(center);
  if(spell.type==='ability'){
    onAbilityClock(()=>abilities.cast(id,center,abilityTime(),game.health));
    return;
  }
  const floor=terrain.heightAt(center.x,center.z);
  if (id==='meteor') {
    visuals.impact(id,center,spell.range,{floor,onLand:()=>{
      elements.cast(id,center,reach,spell.duration);
      damageArea(center,spell.range,spell);
      presentSpell('impact-audio',()=>spellAudio.play(id,true));
    }});
    return;
  }
  if (spell.type==='ward') game.guard(game.clock+1.8);
  visuals.impact(id,center,spell.range,{
    floor,
    source:avatar.castOrigin(),
    heading:spell.type==='wave'?camera.getWorldDirection(new T.Vector3()):null
  });
  damageArea(center,spell.range,spell);
  if(!usesOriginalLibraryEffect(spell,id))
    presentSpell('impact-mark',()=>terrainMarks.add(id,center,0,floor));
  presentSpell('impact-audio',()=>spellAudio.play(id,true));
}
function readMovement() {
  const yaw=locked&&!world.maze?facingYaw:camera.rotation.y;
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const sideways=world.maze?0:Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  return movement.set(Math.cos(yaw)*sideways-Math.sin(yaw)*forward,0,
    -Math.sin(yaw)*sideways-Math.cos(yaw)*forward).normalize();
}
function update(dt) {
  const suspended=prism.active;
  if(world.maze&&!grabbed&&!suspended){
    const turn=Number(keys.has('KeyA'))-Number(keys.has('KeyD'));
    camera.rotation.y+=turn*2.65*dt;
  }
  if(suspended){
    suspendedTime+=dt;
    elements.suspend(dt);
  }else{
    motionClock+=dt;
    const before=run?.resonance;
    run?.advance(dt);
    if(before!==run?.resonance)loadout.meter(run);
  }
  game.tick(dt,suspended);
  if(!sets.stop)world.update(dt,suspended);
  if(!suspended){elements.update();sets.update(dt);}
  const pace=run?.unity?(run.awake>0?1.5:1.2):1;
  const speed=grabbed||suspended?0:mobility.update(motionClock,dt,world.movement(readMovement(),dt,mobility.dodging(motionClock)),5.8*pace*abilities.speed(abilityTime())*sets.speed*world.speed(),foes);
  if(tutorial.active&&speed>0&&readMovement().lengthSq()>0) tutorial.record('move');
  arena.syncTerrain(player);
  if(!suspended&&(run||sets.school==='water')) pools.update(dt,player,eyeHeight,!mobility.airborne,recover);
  if(game.session==='endless') spawnSurvivalEnemies();
  trackEnemy();
  avatar.update(player,facingYaw,speed,dt,mobility.airborne);
  avatar.setCameraDistance(camera,player);
  for(let id=game.pop_release();id;id=game.pop_release()) release(id);
  target=findTarget();
  if(!suspended)onAbilityClock(()=>abilities.update(abilityTime(),dt,game.health,target));
  ultimates.update(dt,game.clock);
  dummy?.update(dt);
  if(target&&!foes.includes(target)) target=findTarget();
  const wasGrabbed=grabbed;
  if(sets.stop) enemies.pause(game.clock,dt);
  else enemies.update(game.clock,dt,target);
  if(grabbed||wasGrabbed) avatar.update(player,facingYaw,0,0,grabbed);
  for (let i=shots.length-1;i>=0;i--) {
    const shot=shots[i];
    const position=shot.visual.group.position;
    const result=python.step_player_projectile(shot,position,foes,terrain.logic,dt);
    const blocked=result===-2;
    const hit=foes[result]??null;
    const object=world.props.find(f=>f.body.position.distanceTo(position)<1.25);
    if(blocked||object||hit){
      world.strike(position,spellPower(shot.spell).damage,shot.spell.blast??.5);
      world.thermal(shot.spell.category,position,shot.spell.blast??1);
    }
    if (!object&&!hit&&!blocked&&shot.life>0&&position.y>-.1) {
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
      const rolls=new WeakSet();
      hurt(hit,spellPower(spell).damage,spell,'direct',rolls);
      if (spell.blast) damageArea(position,spell.blast,spell,hit,rolls);
    }
    const playedImpact=shot.visual.hit&&!shot.visualFailed&&presentSpell('impact-effect',()=>{
      shot.visual.hit(projectileLifetime-shot.life,velocity.clone().normalize().negate(),terrain.heightAt(position.x,position.z));
      return true;
    });
    if(!playedImpact){
      presentSpell('projectile-cleanup',()=>shot.visual.remove());
      presentSpell('impact-effect',()=>visuals.impact(id,position,spell.blast,{heading:velocity,floor:terrain.heightAt(position.x,position.z)}));
    }
    if(blocked) feedback.hit(position,6,spell,false);
    if (hit) {
      if(!usesOriginalLibraryEffect(spell,id))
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
  if(sets.stop) sets.frozenStep(dt);
  trackEnemy();
  target=findTarget();
  if(!suspended)showLock();
  if(world.maze&&!suspended)showAmbush();
  el('aim').classList.toggle('target',Boolean(target));
  visuals.update(dt);
  terrainMarks.update(dt);
  if(game.session==='endless'&&game.health>0){
    const collected=experienceGems.update(player,game.clock,dt);
    if(collected){
      if(game.gain_experience(collected)){
        notify('升級！生命全滿 · 傷害提升');
        presentSpell('level-up',()=>pulse(player,0x81eaff,3,.55));
      }
      survivalHudAt=0;
    }
  }
  if(run?.lesson){
    tutorial.update(foes,game.clock,mobility.dodgeRemaining(motionClock)<=0);
    if(!foes.length&&tutorial.needsPractice){
      for(const x of [-3,3])enemies.spawn('blade',x,5,0,foes.length,'normal');
    }
    if(!tutorial.needsBoss&&!tutorial.needsPractice)stageBossSpawned=true;
    if(game.stage===3&&run.lesson==='water'&&foes.some(f=>f.boss)&&!sets.hasCrystal){
      sets.crystal(player);
    }
  }
  if(!suspended&&game.session==='battle'&&!tutorial.needsPractice&&!foes.length&&!stageBossSpawned&&!(game.stage===0&&duelistLoading)){
    // Clear the collision map before validating the twin bosses' spawn positions.
    if(world.maze){
      world.clearMaze();
      ambushPrompt.hidden=true;
      lock.reset();
      updatePointerStatus();
    }
    // Keep the last metal lesson in sword range even when the guard is behind cover.
    const guard=run?.lesson==='metal'&&game.stage===3?sets.guardPosition:null;
    const wave=game.stage===5?twinBossWave:[[stageBossModels[game.stage]??'warden',guard?guard.x+2:0,guard?.z??-11]];
    const strength=(1.9+game.stage*.11)*(wave.length===2 ? .7 : 1);
    const bosses=wave.map(([modelId,x,z],i)=>enemies.spawn('warden',x,z,game.stage,i,game.difficulty,
      {strength,boss:true,duelist:game.stage===0?duelistAsset:null,modelId}));
    if(game.stage===0) for(const boss of bosses) if(boss) boss.firstBoss=true;
    if(bosses.every(Boolean)){
      stageBossSpawned=true;
      world.bosses(bosses);
      chase.follow(player);
      if(!world.maze)lock.revealBoss(bosses[0],game.clock);
      trackEnemy();
      notify('首領現身 · '+bosses.map(foe=>foe.type.name).join('、'));
    }else{
      // Retry the entire wave if one spawn was obstructed.
      for(const foe of bosses) if(foe) removeFoe(foe);
    }
  }
  updateHud();
  const result=game.outcome(game.session==='battle'&&!stageBossSpawned?1:foes.length);
  if(result&&!suspended) finish(result);
}

function spawnSurvivalEnemies(){
  for(let i=foes.length-1;i>=0;i--){
    const foe=foes[i];
    if(!foe.boss&&foe.body.position.distanceToSquared(player)>72**2) removeFoe(foe);
  }
  const roster=game.next_spawns(foes.length,player.x,player.z);
  if(!roster) return;
  for(const [index,[id,x,z,strength,boss]] of JSON.parse(roster).entries()){
    const foe=enemies.spawn(id,x,z,0,index,game.difficulty,{strength,boss});
    if(foe&&boss) notify('首領現身 · 裂隙領主');
  }
  survivalHudAt=0;
}

const stageList=el('stageList');
function chooseStage(){
  const quit=()=>{reset('menu');setMode('menu');};
  if(run.developer){run.direct=false;run.phase=1;run.event='';}
  preview(run,()=>draft(run,stages[run.stage],()=>{
    game.stage=run.stage;
    reset();
    if(run.lesson)tutorial.begin(run,enterBattle,()=>el('home').click());
    else enterBattle();
  },quit),quit);
}
el('beginCampaign').onclick=()=>{
  if(graphicsLost) return;
  spellAudio.unlock();
  game.difficulty=selectedDifficulty();
  stageSelect.close();
  prepareDuelist();
  run=new Campaign(spells);
  chooseStage();
};
function prepareDuelist(){
  if(duelistAsset||duelistLoading)return;
  duelistLoading=true;
  loadDuelist().then(asset=>{duelistAsset=asset;}).catch(error=>{
    console.error('Duelist load failed',error);
    notify('第一關首領模型載入失敗，暫時使用裂隙領主');
  }).finally(()=>{duelistLoading=false;});
}
developerOptions();
const openDeveloper=setupDeveloper(stages,(stage,difficulty,ids)=>{
  if(graphicsLost)return;
  spellAudio.unlock();
  if(stage===0)prepareDuelist();
  game.difficulty=difficulty;
  run=Campaign.developerRun(spells,stage,ids);
  game.stage=stage;
  configure(run);
  preview(run,()=>{reset();enterBattle();},()=>{reset('menu');setMode('menu');});
});
el('developer').onclick=()=>{el('modeDialog').close();cameraInput.reset();chooseInput(openDeveloper);};
function selectedDifficulty(){
  return stageSelect.querySelector('input[name="difficulty"]:checked').value;
}
function openStageSelect(endless=false){
  cameraInput.reset();
  stageList.hidden=endless;
  el('stageSelectTitle').textContent=endless?'無盡模式':'開始闖關';
  el('endlessDescription').hidden=el('beginEndless').hidden=!endless;
  stageSelect.showModal();
}
el('modeSelect').onclick=()=>el('modeDialog').showModal();
el('start').onclick=()=>chooseInput(()=>openStageSelect());
el('endlessStart').onclick=()=>{el('modeDialog').close();chooseInput(()=>openStageSelect(true));};
el('beginEndless').onclick=()=>{
  if(graphicsLost) return;
  spellAudio.unlock();
  game.difficulty=selectedDifficulty();
  stageSelect.close();
  reset('endless');
  enterBattle();
};
el('trainingStart').onclick=()=>{el('modeDialog').close();chooseInput(()=>{spellAudio.unlock();reset('training');enterBattle();});};
el('resetDamage').onclick=()=>{
  if (!dummy) return;
  dummy.resetDamage();
  updateTrainingStats();
};
const damageKinds={set:'套裝',direct:'技能命中',periodic:'毒傷',summon:'召喚物'};
const number=value=>damageFormat.format(value);
const spellName=id=>spells[id]?.name??bonuses[id]?.[0]??'未歸類技能';
function reportRows(id,rows,empty){
  el(id).replaceChildren(...(rows.length?rows:[empty]).map(line=>{
    const item=document.createElement('li');
    item.textContent=line;
    return item;
  }));
}
function drawTrainingReport(){
  const report=dummy.report();
  el('trainingSummary').textContent=
    `總傷害 ${number(report.damage)} · 命中 ${report.hits} 次 · 平均 DPS ${report.duration?number(report.dps):'—'}（首末次命中相隔 ${number(report.duration)} 秒）`;
  el('trainingDamageKinds').textContent=Object.entries(damageKinds)
    .map(([kind,name])=>name+' '+number(report.kinds[kind]??0)).join(' · ');
  reportRows('trainingSources',report.sources.map(([id,damage,hits])=>
    `${spellName(id)} · ${number(damage)} 傷害 · ${hits} 次`),'尚無命中紀錄');
  reportRows('trainingTimeline',report.timeline.map(([time,id,kind,damage])=>
    `+${number(time)} 秒 · ${spellName(id)} · ${damageKinds[kind]} · ${number(damage)} 傷害`),'尚無命中紀錄');
  const comparison=dummy.comparison();
  reportRows('trainingComparison',['A','B'].map(slot=>{
    const run=comparison[slot];
    if(!run) return slot+' 尚未儲存';
    const equipment=run.configurations.length===1?run.configurations[0].map(spellName).join('、'):'混合配置';
    return `${slot} · ${equipment} · ${number(run.damage)} 傷害 · ${run.hits} 次 · DPS ${run.duration?number(run.dps):'—'}`;
  }), '');
  el('saveTrainingA').disabled=el('saveTrainingB').disabled=!report.hits;
}
function openTrainingReport(){
  if(!dummy||game.mode!=='play') return;
  keys.clear();
  setMode('paused');
  if(document.pointerLockElement===surface) document.exitPointerLock();
  drawTrainingReport();
  trainingReport.showModal();
}
el('openTrainingReport').onclick=openTrainingReport;
trainingReport.addEventListener('close',()=>{
  if(dummy&&game.mode==='paused') setMode(graphicsLost||document.hidden?'paused':'play');
});
for(const slot of ['A','B']) el('saveTraining'+slot).onclick=()=>{
  dummy.saveRun(slot);
  drawTrainingReport();
};
function openTrainingEquipment() {
  if (!dummy||sets.stop||game.mode!=='play') return;
  setMode('paused');
  if (document.pointerLockElement===surface) document.exitPointerLock();
  loadout.openTraining(()=>{
    if(trainingSets)equipSets();
    updateHud();
    setMode(graphicsLost||document.hidden?'paused':'play');
  });
}
el('trainingEquip').onclick=openTrainingEquipment;
el('testSet').onclick=()=>{
  if(!dummy||sets.stop||game.mode!=='play')return;
  trainingSets=!trainingSets;
  equipSets();
  updateHud();
};
el('testTrigger').onclick=()=>{
  if(!dummy||game.mode!=='play'||sets.stop)return;
  if(sets.school==='water'){
    game.damage(20);
    sets.crystal(player);
  }else if(sets.school==='earth'){
    sets.dodge();sets.evade();
  }else if(sets.school==='metal')sets.hitGuard(70);
  else if(sets.school==='otherworld') notify('依序施放六招後再使用普通招式');
  else receiveDamage(20,dummy);
};
el('retryLesson').onclick=()=>{
  const school=run.lesson;
  reset('menu');
  setMode('menu');
  startLesson(new LessonRun(school));
};
el('resume').onclick=()=>{
  if(run?.lesson&&run.stage===4){
    el('home').click();
    el('start').click();
    return;
  }
  spellAudio.unlock();
  if(run && game.mode!=='paused'){
    if(game.mode==='lose'||run.stage===stages.length){
      if(run.developer){
        reset('menu');
        setMode('menu');
        openDeveloper();
        return;
      }
      run=new Campaign(spells);
    }
    chooseStage();
    return;
  }
  if(game.mode!=='paused') reset('endless');
  enterBattle();
};
el('relock').onclick=requestMouseLock;
el('sound').onclick=event=>{
  const button=event.currentTarget;
  const muted=button.getAttribute('aria-pressed')!=='true';
  button.setAttribute('aria-pressed',String(muted));
  button.querySelector('span').textContent=muted?'開啟音效':'靜音';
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
  el('learn').disabled=el('developer').disabled=el('trainingStart').disabled=el('start').disabled=el('endlessStart').disabled=el('resume').disabled=true;
  el('graphicsStatus').textContent='3D 畫面暫時中斷，恢復後會接續戰鬥。';
});
surface.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false;
  failedDraws=0;
  frameSuspended=false;
  lastDrawnMode=undefined;
  el('learn').disabled=el('developer').disabled=el('trainingStart').disabled=el('start').disabled=el('endlessStart').disabled=el('resume').disabled=false;
  el('graphicsStatus').textContent='';
  updatePointerStatus();
  notify('3D 畫面已恢復');
});
document.addEventListener('pointerlockchange',()=>{
  pointerPosition=null;
  cancelLockRequest();
  if (document.pointerLockElement===surface) {
    if (game.mode!=='play'||document.hidden) document.exitPointerLock();
    else lockSince=performance.now();
  }
  updatePointerStatus();
});
document.addEventListener('pointerlockerror',()=>{
  cancelLockRequest();
  updatePointerStatus();
});
function turnView(dx,dy) {
  if(prism.active)return prism.mouse(dx,dy);
  if(grabbed||deathNote.active) return;
  if(world.maze||locked) return;
  camera.rotation.y-=dx*.0021;
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.0021,-1.18,.78);
  chase.follow(player);
}
document.addEventListener('mousemove',event=>{
  if (game.mode!=='play'||graphicsLost||document.hidden) return;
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
  if(deathNote.active) return;
  if(game.mode!=='play') return;

  if(event.code==='KeyY'&&dummy){
    if(!event.repeat) openTrainingReport();
    return;
  }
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
  if (grabbed||graphicsLost||document.hidden) return;
  if(prism.active){
    if(event.code==='Digit7'&&!event.repeat)prism.press();
    return;
  }
  if(event.code==='KeyR'&&world.maze){
    if(!event.repeat)ambush();
    return;
  }
  if(event.code==='KeyF'&&sets.stop){
    if(!event.repeat)sets.throwKnife();
    return;
  }
  if(event.code==='KeyQ'||event.code==='KeyE'){
    if(!event.repeat){
      const before=locked;
      trackEnemy(event.code==='KeyQ'?-1:1);
      if(locked&&locked!==before)tutorial.record('switch');
    }
    return;
  }
  keys.add(event.code);
  if (event.code==='Space') {
    event.preventDefault();
    if (!event.repeat&&mobility.jump()) tutorial.record('jump');
  }
  if (event.code==='ShiftLeft'||event.code==='ShiftRight') {
    if (!event.repeat&&mobility.dodge(motionClock,readMovement(),locked?facingYaw:camera.rotation.y)) {
      pulse(player,0x88e6ff,2.15,.28);
      sets.dodge();
      avatar.dodge();
      if(tutorial.slow)tutorial.record('dodge');
    }
  }
  const slot=/^Digit([1-7])$/.exec(event.code);
  if(slot&&!event.repeat) castSlot(Number(slot[1]));
});
addEventListener('keyup',event=>{
  keys.delete(event.code);
  if(event.code==='Digit7'&&game.mode==='play')prism.release();
});
addEventListener('blur',()=>{
  prism.interrupt();
  keys.clear();
  pointerPosition=null;
});
document.addEventListener('visibilitychange',()=>{
  keys.clear();
  pointerPosition=null;
  last=performance.now();
  if (document.hidden) {prism.interrupt();cameraInput.reset();cancelLockRequest();}
  updatePointerStatus();
});
function animate(now) {
  const elapsed=(now-last)/1000;
  const dt=Math.min(.12,elapsed);
  last=now;
  if(deathNote.active){
    try{deathNote.update(dt);}
    catch(error){
      deathNote.clear();
      console.error('Death Note failed',error);
      notify('演出中斷');
    }
    return;
  }
  if(game.mode==='menu') {
    player.set(0,eyeHeight+.22,0);
    avatar.setVisible(true);
    avatar.update(player,0,0,dt,false,1.48);
    const portrait=camera.aspect<1;
    camera.position.set(.12,portrait?4.9:3.65,portrait?13:10.9);
    camera.lookAt(0,portrait?.65:1.72,0);
  }
  const gentle=reducedMotion.matches||reducedEffects;
  const active=game.mode==='play'||game.mode==='win'||game.mode==='lose';
  const motionDt=prism.active?dt*.05:(active?feedback.step(dt,gentle):dt)*tutorial.timeScale;
  const steps=Math.ceil(motionDt/.035);
  for(let step=0;step<steps && game.mode==='play';step++) update(motionDt/steps);
  // Keep cinematic timing on slow GPUs, but limit jumps after long stalls.
  const shotDt=prism.active&&prism.phase!=='aim'?Math.min(elapsed,.3):dt;
  if(game.mode==='play'||game.mode==='win')prism.update(shotDt,motionDt,run,gentle);
  if (game.mode==='win') {ultimates.update(dt,game.clock);visuals.update(dt);terrainMarks.update(dt);enemies.updateEffects(dt);}
  if (noticeUntil && now>=noticeUntil) {el('notice').textContent='';noticeUntil=0;}
  if (!graphicsLost && (game.mode!=='paused' || lastDrawnMode!==game.mode)) {
    drawing=true;
    if(!reducedEffects) feedback.draw();
    if (reducedEffects) {
      scene.traverse(object=>{if (object.userData.transientSpell) object.visible=false;});
    }
    const cue=sets.stop||game.mode==='menu'||reducedEffects?null:abilities.ceremony(abilityTime());
    const castLight=cue&&gentle?{...cue,flash:cue.flash*.31,shake:0,fov:0}:cue;
    const impact=feedback.cue(gentle);
    const renderCue={shake:Math.min(1.95,impact.shake+(castLight?.shake??0)),
      fov:Math.min(8,impact.fov+(castLight?.fov??0))};
    ceremonyOverlay.style.opacity=String(castLight?Math.min(.84,castLight.shadow*.68+castLight.flash*.23):0);
    if(castLight) ceremonyOverlay.style.setProperty('--ceremony-tint','#'+castLight.color.toString(16).padStart(6,'0'));
    arena.setStorm(game.mode==='menu'||reducedEffects?0:visuals.stormIntensity*(gentle?.35:1),castLight);
    document.body.classList.toggle('time-stop',!!sets.stop);
    arena.draw(now,sets.stop||prism.active?null:renderCue,sets.stop?
      (r,c)=>drawFreeze(r,c,scene,foes,sets.stop):ultimates.render);
    if(game.mode==='play')world.draw();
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
    lastDrawnMode=game.mode;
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
    if (game.mode==='play') {
      const reason=drawing?'3D 畫面連續無法繪製。':'戰鬥更新發生錯誤。';
      const spell=lastSpellId?'最近施法：'+spells[lastSpellId].name+'。':'';
      const detail=error instanceof Error ? error.name+'：'+error.message.slice(0,110) : '';
      setMode('paused',[reason,spell,detail].filter(Boolean).join(' '));
    }
    if (document.pointerLockElement===surface) document.exitPointerLock();
    el('graphicsStatus').textContent=game.mode==='paused'
      ? (drawing?'繪圖重試未成功。可點擊繼續，再試一次。':'戰鬥更新中斷。可點擊繼續重試。')
      : '遊戲畫面中斷。請重新進入競技場。';
  }
}
requestAnimationFrame(frame);
