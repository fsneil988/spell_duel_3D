import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {setupCombatFeedback} from '../src/combat-feedback.js';
import {castPose,castWindup} from '../src/cast-motion.js';
import {setupAbilities} from '../src/abilities.js';
import {categories,spellPower,spells} from '../src/spells.js';
import {setupPlayerMovement} from '../src/player-movement.js';
import {setupEnemies} from '../src/enemies.js';
import {enemyAttacks,enemyTypes,stages} from '../src/encounters.js';

function battle() {
  const scene=new Scene();
  const player=new Vector3(0,1.65,0);
  const enemy={hp:200,slow:0,body:{position:new Vector3(0,1,-2)}};
  const foes=[enemy];
  let health=80,guarded=0;
  const abilities=setupAbilities({scene,player,foes,
    hurt:(foe,damage)=>{foe.hp-=damage;},
    heal:amount=>{health+=amount;},
    guard:until=>{guarded=until;},
    teleport:(point,hp)=>{player.copy(point);if(hp!==undefined)health=hp;}
  });
  return {scene,player,enemy,foes,abilities,get health(){return health;},get guarded(){return guarded;}};
}

test('every category has its declared spell count and every special spell advances and cleans up',()=>{
  const counts={element:20,summon:13,poison:10,time:11,space:14,chaos:13,otherworld:17};
  assert.deepEqual(Object.keys(categories).sort(),Object.keys(counts).sort());
  for(const [category,count] of Object.entries(counts)){
    assert.equal(Object.values(spells).filter(spell=>spell.category===category).length,count);
  }
  for(const [id,spell] of Object.entries(spells)){
    if(spell.type!=='ability') continue;
    const {scene,abilities,enemy}=battle();
    abilities.cast(id,enemy.body.position,0,80);
    let showedEffect=scene.children.length>0;
    for(let now=.025;now<12;now+=.025){
      abilities.update(now,.025,80);
      showedEffect ||= scene.children.length>0;
    }
    assert.ok(showedEffect,id);
    assert.equal(scene.children.length,0,id);
  }
});

test('a turret deals damage and a healing summon heals',()=>{
  const state=battle();
  const {enemy,abilities}=state;
  abilities.cast('turret',enemy.body.position,0,80);
  abilities.cast('healer',enemy.body.position,0,80);
  abilities.update(.5,.1,80);
  assert.ok(enemy.hp<200);
  assert.equal(state.health,85);
});

test('time and space spells affect player state, poison ticks, and gate returns to its origin',()=>{
  const state=battle();
  const {enemy,abilities,player}=state;
  abilities.cast('healer',enemy.body.position,0,state.health);
  abilities.cast('guardian',enemy.body.position,0,state.health);
  abilities.update(.5,.1,state.health);
  assert.equal(state.health,85);
  assert.ok(state.guarded>.5);
  abilities.cast('venom',enemy.body.position,1,state.health);
  const impactHp=enemy.hp;
  abilities.update(1.56,.1,state.health);
  assert.ok(enemy.hp<impactHp);
  abilities.cast('stasis',enemy.body.position,2,state.health);
  assert.ok(enemy.frozenUntil>4);
  abilities.cast('haste',enemy.body.position,2,state.health);
  assert.ok(abilities.speed(3)>1);
  const original=player.clone();
  abilities.cast('gate',new Vector3(5,0,0),3,state.health);
  assert.equal(player.x,5);
  for(let tick=31;tick<=60;tick++) abilities.update(tick/10,.1,state.health);
  assert.deepEqual(player.toArray(),original.toArray());
  player.set(4,1.65,2);
  abilities.cast('rewind',enemy.body.position,6.1,state.health);
  assert.deepEqual(player.toArray(),[5,1.65,0]);
});

test('new spatial spells constrain and exchange positions, while borrowing reduces other cooldowns',()=>{
  const scene=new Scene(),player=new Vector3(0,1.65,0);
  const foe={hp:200,slow:0,body:{position:new Vector3(0,1,-2)}};
  const foes=[foe];
  let borrowed;
  const abilities=setupAbilities({scene,player,foes,hurt:(victim,damage)=>{victim.hp-=damage;},
    heal(){},guard(){},teleport:point=>player.copy(point),shortenCooldowns:(...args)=>{borrowed=args;}});
  abilities.cast('borrow',foe.body.position,2,80);
  assert.deepEqual(borrowed,['borrow',2,2]);
  const center=foe.body.position.clone();
  abilities.cast('prison',center,2,80);
  foe.body.position.x=10;
  abilities.constrain(foe);
  assert.ok(foe.body.position.x<=spells.prison.range);
  abilities.update(6,.1,80);
  const before=foe.body.position.clone();
  abilities.cast('swap',before,6,80);
  assert.equal(player.x,before.x);
  assert.equal(player.z,before.z);
  assert.equal(foe.body.position.x,0);
});

test('a triggered spore mine deals its burst once and leaves a poison effect',()=>{
  const {enemy,abilities}=battle();
  abilities.cast('sporemine',enemy.body.position,0,80);
  abilities.update(.27,.03,80);
  const afterBurst=enemy.hp;
  assert.ok(afterBurst<200);
  assert.ok(enemy.poison);
  abilities.update(.30,.03,80);
  assert.equal(enemy.hp,afterBurst);
});

test('player mobility caps jumps at two until landing and gates directional dodges',()=>{
  const player=new Vector3(0,1.65,0);
  const move=new Vector3();
  const controller=setupPlayerMovement(player,1.65);
  assert.equal(controller.jump(),true);
  controller.update(.02,.02,move,5.8);
  assert.equal(controller.jump(),true);
  assert.equal(controller.jump(),false);
  for(let step=2;step<100;step++) controller.update(step*.02,.02,move,5.8);
  assert.equal(player.y,1.65);
  assert.equal(controller.jump(),true);
  assert.equal(controller.dodge(2,new Vector3(1,0,0),0),true);
  assert.equal(controller.dodging(2.1),true);
  controller.update(2.1,.1,move,5.8);
  assert.ok(player.x>1.8);
  assert.equal(controller.dodging(2.25),false);
  assert.equal(controller.dodge(2.5,move,0),false);
  assert.equal(controller.dodge(3,move,0),true);
  controller.update(3.1,.1,move,5.8);
  assert.ok(player.z<0);
});

test('five encounters add pressure and each enemy has a defined attack',()=>{
  assert.equal(stages.length,5);
  let previous=0;
  for(const stage of stages){
    const hp=stage.enemies.reduce((sum,[id])=>sum+enemyTypes[id].hp,0);
    assert.ok(hp>previous,stage.name);
    previous=hp;
  }
  for(const enemy of Object.values(enemyTypes)){
    for(const attack of enemy.attacks) assert.ok(enemyAttacks[attack]);
  }
});

test('enemy attacks telegraph, resolve, and dispose their scene objects',()=>{
  for(const [id,distance] of [['blade',1.8],['shooter',7],['brute',2.5],['oracle',9],['warden',8]]){
    const scene=new Scene();
    const player=new Vector3(0,1.65,distance);
    const foes=[];
    let hits=0;
    const enemies=setupEnemies({scene,player,foes,receiveDamage:()=>hits++,constrain(){}});
    const foe=enemies.spawn(id,0,0,0,0);
    enemies.update(.25,.025,foe);
    assert.ok(foe.marker,id);
    assert.equal(hits,0,id);
    for(let time=.275;time<2;time+=.025) enemies.update(time,.025,foe);
    assert.ok(hits>0,id);
    enemies.remove(foe);
    enemies.clear();
    assert.equal(scene.children.length,0,id);
  }
});

test('Small Magic spells resolve delayed damage, healing, and shielding on their own schedules',()=>{
  const {abilities,enemy,player}=battle();
  abilities.cast('sm_detonate',enemy.body.position,0,80);
  abilities.update(.9,.025,80);
  assert.equal(enemy.hp,200);
  abilities.update(1.47,.025,80);
  assert.ok(enemy.hp<200);

  const state=battle();
  state.abilities.cast('sm_bloom',state.player,0,80);
  state.abilities.update(.25,.025,80);
  assert.equal(state.health,85);
  state.player.set(15,1.65,15);
  state.abilities.update(.85,.025,85);
  assert.equal(state.health,85);
  state.abilities.cast('sm_bulwark',player,1,85);
  assert.ok(state.guarded>2.8);
});


test('cast poses wind up, release, and recover independently of impact feedback',()=>{
  const windup=castWindup(spells.meteor);
  assert.ok(windup>castWindup(spells.shield));
  assert.ok(castPose(windup*.72,windup,-1,.33,1).charge>.5);
  assert.equal(castPose(windup,windup,0,.33,1).thrust,1);
  assert.ok(castPose(windup,windup,.14,.33,1).follow>0);
  assert.equal(castPose(windup,windup,.5,.33,1).follow,0);
});

test('heavy hits briefly slow time while weak or reduced-motion hits do not',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  camera.position.z=5;
  const feedback=setupCombatFeedback(scene,camera);
  const contact=new Vector3();
  feedback.hit(contact,4,spells.snare);
  assert.equal(feedback.step(.016,false),.016);
  feedback.hit(contact,65,spells.meteor);
  assert.ok(feedback.step(.016,false)<.016);
  assert.equal(feedback.step(.016,true),.016);
  assert.ok(feedback.cue(false).shake>0);
  assert.deepEqual(feedback.cue(true),{shake:0,fov:0});
  feedback.draw();
  assert.ok(scene.children.some(object=>object.visible&&object.isInstancedMesh));
  feedback.clear();
  assert.ok(scene.children.every(object=>!object.visible));
});

test('delayed ability impacts retain the spell that caused them',()=>{
  const scene=new Scene(),player=new Vector3(0,1.65,0);
  const foe={body:{position:new Vector3(0,1,-2)},hp:250,slow:0};
  const sources=[];
  const abilities=setupAbilities({scene,player,foes:[foe],hurt:(_foe,_damage,spell)=>sources.push(spell),
    heal(){},guard(){},teleport(){}});
  abilities.cast('quake',foe.body.position,0,100);
  abilities.cast('borrow',player,.13,100);
  abilities.update(.23,.02,100);
  assert.deepEqual(sources,[spells.quake]);
});


test('the redistributed spells keep their saved IDs, and the new category spans six inspirations',()=>{
  assert.equal(Object.keys(spells).filter(id=>id.startsWith('sm_')).length,22);
  assert.equal(spells.sm_helios.category,'otherworld');
  assert.equal(spells.sm_still.category,'time');
  const otherworld=Object.values(spells).filter(spell=>spell.category==='otherworld');
  for(const [inspiration,count] of Object.entries({'咒術迴戰':7,'海賊王':5,'七龍珠超':1,'火影忍者':2,'七大罪':1,'烙印勇士':1})){
    assert.equal(otherworld.filter(spell=>spell.inspiration===inspiration).length,count);
  }
});

test('otherworld attacks respect their own release beats and apply area control',()=>{
  const state=battle();
  state.abilities.cast('ow_parallax',state.enemy.body.position,0,80);
  state.abilities.update(.82,.02,80);
  assert.equal(state.enemy.hp,200);
  state.abilities.update(.85,.03,80);
  assert.ok(state.enemy.hp<200);
  state.abilities.cast('ow_silent',state.enemy.body.position,1,80);
  state.abilities.update(1.42,.02,80);
  assert.ok(state.enemy.frozenUntil>2.8);
});


test('虛式 waits for fusion, then strikes the flight path and the landing area',()=>{
  const scene=new Scene(),player=new Vector3(0,1.65,0);
  const along={body:{position:new Vector3(0,1,-6)},hp:400,slow:0};
  const landing={body:{position:new Vector3(0,1,-14)},hp:400,slow:0};
  const miss={body:{position:new Vector3(6,1,-7)},hp:400,slow:0};
  const contacts=[];
  const abilities=setupAbilities({scene,player,foes:[along,landing,miss],
    hurt:(foe,damage)=>{foe.hp-=damage;},heal(){},guard(){},teleport(){},
    onCeremonyImpact:id=>contacts.push(id)});
  abilities.cast('ow_void',landing.body.position,0,100);
  for(let t=.02;t<1.24;t+=.02) abilities.update(t,.02,100);
  assert.equal(along.hp,400);
  assert.ok(abilities.ceremony(.93)?.shadow>0);
  for(let t=1.24;t<1.81;t+=.02) abilities.update(t,.02,100);
  assert.ok(along.hp<400);
  assert.equal(contacts.length,0);
  const before=landing.hp;
  for(let t=1.81;t<2.13;t+=.02) abilities.update(t,.02,100);
  assert.ok(landing.hp<before);
  assert.equal(miss.hp,400);
  assert.deepEqual(contacts,['ow_void']);
  abilities.update(4,.02,100);
  assert.equal(scene.children.length,0);
});


test('無量空處 holds enemies inside, releases enemies that leave and restores the scene',()=>{
  const scene=new Scene(),player=new Vector3(0,1.65,0);
  const captive={body:{position:new Vector3(0,1,-3)},hp:500,slow:0};
  const entrant={body:{position:new Vector3(10,1,0)},hp:500,slow:0};
  const impacts=[];
  const abilities=setupAbilities({scene,player,foes:[captive,entrant],
    hurt:(foe,damage)=>{foe.hp-=damage;},heal(){},guard(){},teleport(){},
    onCeremonyImpact:id=>impacts.push(id)});
  abilities.cast('ow_infinity',new Vector3(0,0,-14),0,100);
  abilities.update(.44,.03,100);
  assert.equal(captive.frozenUntil,undefined);
  for(let t=.47;t<1;t+=.02) abilities.update(t,.02,100);
  assert.ok(captive.frozenUntil>1);
  assert.ok(captive.hp<500);
  assert.equal(entrant.hp,500);
  entrant.body.position.x=3;
  captive.body.position.z=-11;
  abilities.update(1.04,.04,100);
  assert.ok(entrant.frozenUntil>1.04);
  for(let t=1.06;t<3.6;t+=.02) abilities.update(t,.02,100);
  assert.ok(captive.frozenUntil<1.2);
  assert.ok(entrant.frozenUntil<3.6);
  assert.ok(entrant.hp<500);
  assert.deepEqual(impacts,['ow_infinity']);
  abilities.update(4.2,.02,100);
  assert.equal(scene.children.length,0);
  assert.equal(abilities.ceremony(4.2),null);
});


test('伏魔御廚子 damages the signaled blade arcs and leaves gaps between them',()=>{
  const scene=new Scene(),player=new Vector3(0,1.65,8);
  const center=new Vector3(0,1,0);
  const onLine={body:{position:center.clone()},hp:500,slow:0};
  const inGap={body:{position:new Vector3(2,1,0)},hp:500,slow:0};
  const onArc={body:{position:new Vector3(.35,1,5)},hp:500,slow:0};
  const outside={body:{position:new Vector3(0,1,9)},hp:500,slow:0};
  const impacts=[];
  const abilities=setupAbilities({scene,player,foes:[onLine,onArc,inGap,outside],
    hurt:(foe,damage)=>{foe.hp-=damage;},heal(){},guard(){},teleport(){},
    onCeremonyImpact:id=>impacts.push(id)});
  abilities.cast('ow_shrine',center,0,100);
  abilities.update(.66,.02,100);
  assert.equal(onLine.hp,500);
  abilities.update(.72,.02,100);
  assert.ok(onLine.hp<500);
  assert.ok(onArc.hp<500);
  assert.equal(inGap.hp,500);
  for(let t=.74;t<3.92;t+=.02) abilities.update(t,.02,100);
  assert.ok(onLine.hp<400);
  assert.equal(outside.hp,500);
  assert.deepEqual(impacts,['ow_shrine']);
  abilities.update(4.20,.02,100);
  assert.equal(scene.children.length,0);
});

test('龜派氣功 charges, pierces five times, and ends with knockback',()=>{
  const {scene,enemy,foes,abilities}=battle();
  const target=(x,y,z)=>({hp:200,slow:0,body:{position:new Vector3(x,y,z)}});
  const far=target(.4,1.35,-17);
  const side=target(2,1.35,-5);
  const high=target(0,4,-5);
  const behind=target(0,1.35,2);
  const outside=target(0,1.35,-24);
  foes.push(far,side,high,behind,outside);
  abilities.cast('ow_kamehameha',enemy.body.position,0,100);
  abilities.update(.96,.016,100);
  assert.ok(Number.isFinite(abilities.ceremony(.96).fov));
  assert.equal(enemy.hp,200);
  const damage=spellPower(spells.ow_kamehameha).damage;
  for(const time of [1.03,1.26,1.49,1.72]) abilities.update(time,.016,100);
  assert.equal(enemy.hp,200-Math.round(damage*.24)*4);
  assert.equal(far.hp,enemy.hp);
  assert.equal(enemy.body.position.z,-2);
  abilities.update(1.89,.016,100);
  assert.equal(enemy.hp,200-Math.round(damage*.24)*4-Math.round(damage*.52));
  assert.ok(enemy.body.position.z<-2);
  assert.ok([side,high,behind,outside].every(foe=>foe.hp===200));
  abilities.update(3,.016,100);
  assert.equal(scene.children.length,0);
});

test('the three anime strikes use distinct timing, range, and hit patterns',()=>{
  for(const [id,distance,times,hits,knockback] of [
    ['ow_king_kong',9,[.85],1,true],
    ['ow_rasenshuriken',12,[1.20,1.42,1.64,1.86,2.06],5,false],
    ['ow_rasengan',2,[.56,.69,.85],3,true],
    ['ow_rasengan',7,[.56,.69,.85],0,false]
  ]){
    const scene=new Scene(),player=new Vector3(0,1.65,0);
    const target={body:{position:new Vector3(0,1,-distance)},slow:0};
    const side={body:{position:new Vector3(6,1,-distance)},slow:0};
    const struck=[];
    const abilities=setupAbilities({scene,player,foes:[target,side],
      hurt:foe=>struck.push(foe),heal(){},guard(){},teleport(){}});
    abilities.cast(id,target.body.position,0,100);
    abilities.update(times[0]-.09,.016,100);
    assert.deepEqual(struck,[],id);
    for(const time of times) abilities.update(time,.016,100);
    assert.deepEqual(struck,Array(hits).fill(target),id);
    if(knockback) assert.ok(target.body.position.z<-distance,id);
    abilities.update(3,.016,100);
    assert.equal(scene.children.length,0,id);
  }
});
