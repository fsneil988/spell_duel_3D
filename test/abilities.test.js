import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {createEnemyModel} from '../src/enemy-models.js';
import {setupAvatar} from '../src/player-avatar.js';
import {setupCombatFeedback} from '../src/combat-feedback.js';
import {castPose,castWindup} from '../src/cast-motion.js';
import {libraryTemplate,attachLibraryEffect,disposeLibraryEffect,usesOriginalLibraryEffect} from '../src/library-vfx.js';
import {originalExports} from '../src/00gamedevs-imports.js';
import {setupAbilities} from '../src/abilities.js';
import {layeredCue,layeredSmallMagic} from '../src/smallmagic-scenes.js';
import {setupCatalogCombat} from '../src/catalog-combat.js';
import {catalogEffects} from '../src/catalog-exports.js';
import {categories,spellPower,spells} from '../src/spells.js';
import {setupPlayerMovement} from '../src/player-movement.js';
import {setupEnemies} from '../src/enemies.js';
import {enemyAttacks,enemyTypes,stages} from '../src/encounters.js';

test('authored spell effects produce finite transforms and camera cues',()=>{
  const forms=['funnel','cloud','cruelSun','requiem','sagittarius','dismantle'];
  for(const form of forms){
    const spell=Object.values(spells).find(candidate=>candidate.form===form);
    assert.ok(spell,form);
    const root=new Scene();
    const draw=layeredSmallMagic(root,spell,3,new Vector3(0,1.65,5));
    for(const progress of [0,.19,.37,.62,1]){
      draw(progress);
      root.traverse(node=>{
        assert.ok(node.position.toArray().every(Number.isFinite),form);
        assert.ok(node.scale.toArray().every(Number.isFinite),form);
      });
      const cue=layeredCue(spell,progress*3,root);
      assert.ok(cue&&Object.values(cue).every(Number.isFinite),form);
    }
  }
});

test('character boots follow the collision floor during motion',()=>{
  const scene=new Scene();
  const avatar=setupAvatar(scene,1.65);
  const lowestContact=root=>{
    const contacts=[];
    root.traverse(part=>{
      if(part.name==='sole-contact') contacts.push(part.getWorldPosition(new Vector3()).y);
    });
    return Math.min(...contacts);
  };
  for(const airborne of [false,true]){
    const floor=airborne?2.4:.65;
    for(let frame=0;frame<30;frame++){
      avatar.update(new Vector3(0,1.65+floor,0),frame*.03,4,.016,airborne);
      assert.ok(Math.abs(lowestContact(scene.getObjectByName('player-avatar'))-floor)<1e-6);
    }
  }
  for(const [id,type] of Object.entries(enemyTypes)){
    if(id==='oracle') continue;
    const model=createEnemyModel(id,type);
    model.root.position.y=type.height+.8;
    for(let frame=0;frame<30;frame++){
      model.draw(frame*.04,1,.8,.8);
      assert.ok(Math.abs(lowestContact(model.root)-.8)<1e-6,id);
    }
  }
});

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
  const counts={element:21,summon:13,poison:10,time:11,space:14,chaos:13,otherworld:29,catalog:22};
  assert.deepEqual(Object.keys(categories).sort(),Object.keys(counts).sort());
  for(const [category,count] of Object.entries(counts)){
    assert.equal(Object.values(spells).filter(spell=>spell.category===category).length,count);
  }
  for(const [id,spell] of Object.entries(spells)){
    if(spell.type!=='ability') continue;
    const {scene,abilities,enemy}=battle();
    abilities.cast(id,enemy.body.position,0,80);
    let showedEffect=scene.children.length>0;
    const visualDeadline=usesOriginalLibraryEffect(spell)?20:12;
    for(let now=.025;now<visualDeadline;now+=.025){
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

test('ten encounters add pressure and each enemy has a defined attack',()=>{
  assert.equal(stages.length,10);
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


test('the redistributed spells keep their saved IDs, and the new category spans thirteen inspirations',()=>{
  assert.equal(Object.keys(spells).filter(id=>id.startsWith('sm_')).length,22);
  assert.equal(spells.sm_helios.category,'element');
  assert.equal(spells.sm_still.category,'time');
  const otherworld=Object.values(spells).filter(spell=>spell.category==='otherworld');
  for(const [inspiration,count] of Object.entries({'咒術迴戰':9,'鬼滅之刃':2,'七大罪':1,'獵人':1,'海賊王':5,'七龍珠超':1,'火影忍者':2,'Fate/Zero':1,'BLEACH':2,'JOJO':2,'聖鬥士星矢':1,'刀劍神域':1,'東京喰種':1})){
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
  const captive={body:{position:new Vector3(0,1,-13)},hp:500,slow:0};
  const entrant={body:{position:new Vector3(10,1,-14)},hp:500,slow:0};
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
  captive.body.position.z=-3;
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
  const far=target(.4,1.35,-24);
  const side=target(2,1.35,-5);
  const high=target(0,4,-5);
  const behind=target(0,1.35,2);
  const outside=target(0,1.35,-27);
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

test('Excalibur travels forward and only hits each target once',()=>{
  const {scene,enemy,foes,abilities}=battle();
  function target(x,z){return {hp:500,body:{position:new Vector3(x,1,z)}};}
  const far=target(.6,-18),side=target(4,-5),behind=target(0,3);
  foes.push(far,side,behind);
  abilities.cast('ow_excalibur',enemy.body.position,0,100);
  abilities.update(.95,.016,100);
  assert.equal(enemy.hp,200);
  abilities.update(1.04,.016,100);
  const damage=Math.round(spellPower(spells.ow_excalibur).damage*1.85);
  assert.equal(enemy.hp,200-damage);
  assert.equal(far.hp,500);
  for(let time=1.06;time<1.8;time+=.02) abilities.update(time,.02,100);
  assert.equal(far.hp,500-damage);
  assert.equal(enemy.hp,200-damage);
  assert.equal(side.hp,500);
  assert.equal(behind.hp,500);
  abilities.update(3,.016,100);
  assert.equal(scene.children.length,0);
});

test('kagura sweeps three times, dismantle travels, and cleave requires close range',()=>{
  for(const [id,distance,times,hits] of [
    ['ow_kagura',4,[.44,.70,.98],3],
    ['ow_dismantle',10,[.32,.38,.42,.47,.53,.58,.63,.68,.73],1],
    ['ow_cleave',2,[.40,.51,.64],3],
    ['ow_cleave',8,[.40,.51,.64],0]
  ]){
    const {scene,enemy,foes,abilities}=battle();
    enemy.body.position.z=-distance;
    enemy.hp=500;
    const side={hp:500,body:{position:new Vector3(5,1,-distance)}};
    foes.push(side);
    let changed=0,previous=enemy.hp;
    abilities.cast(id,enemy.body.position,0,100);
    abilities.update(.25,.01,100);
    assert.equal(enemy.hp,500);
    for(const time of times){
      abilities.update(time,.016,100);
      if(previous!==enemy.hp) changed++;
      previous=enemy.hp;
    }
    assert.equal(changed,hits,id);
    assert.equal(side.hp,500,id);
    abilities.update(3,.016,100);
    assert.equal(scene.children.length,0,id);
  }
});


test('black coffin confines its square and Mugetsu travels along its lane',()=>{
  const {scene,enemy,foes,abilities}=battle();
  const target=(x,z)=>({hp:500,body:{position:new Vector3(x,1,z)}});
  const corner=target(3.8,-5.8),outside=target(4.4,-2);
  foes.push(corner,outside);
  abilities.cast('ow_black_coffin',enemy.body.position,0,100);
  const panels=scene.getObjectByName('ow_black_coffin-spell').children
    .filter(part=>part.name==='coffin-wall-panel');
  assert.equal(panels.length,32);
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    assert.equal(panels.filter(panel=>panel.rotation.y===angle).length,8);
  }
  abilities.update(.33,.02,100);
  assert.ok(panels.some(panel=>panel.visible));
  assert.ok(panels.some(panel=>!panel.visible));
  abilities.update(.69,.02,100);
  assert.ok(corner.frozenUntil>.69);
  assert.ok(corner.hp<500);
  assert.equal(outside.hp,500);
  abilities.update(1.37,.02,100);
  const crushed=corner.hp;
  abilities.update(1.84,.02,100);
  assert.ok(corner.hp<crushed);
  assert.ok(corner.frozenUntil<=1.83);
  abilities.update(3,.02,100);
  assert.equal(scene.children.length,0);

  const far=target(0,-29);
  foes.push(far);
  abilities.cast('ow_mugetsu',far.body.position,3,100);
  abilities.update(4.10,.02,100);
  assert.equal(far.hp,500);
  for(let time=4.12;time<5;time+=.02) abilities.update(time,.02,100);
  assert.equal(far.hp,500-Math.round(spellPower(spells.ow_mugetsu).damage*2.18));
  assert.equal(outside.hp,500);
  abilities.update(6,.02,100);
  assert.equal(scene.children.length,0);
});

test('Cruel Sun explodes at range and Guanyin lands three separate palms',()=>{
  for(const [id,distance,beats] of [
    ['ow_cruel_sun',16,[1.25,1.58,1.96]],
    ['ow_guanyin',8,[.86,1.18,1.56]]
  ]){
    const {scene,enemy,foes,abilities}=battle();
    enemy.body.position.z=-distance;
    enemy.immovable=true;
    const side={hp:500,body:{position:new Vector3(7,1,-distance)}};
    foes.push(side);
    abilities.cast(id,enemy.body.position,0,100);
    abilities.update(beats[0]-.13,.02,100);
    assert.equal(enemy.hp,200);
    for(const time of beats){
      const hp=enemy.hp;
      abilities.update(time,.02,100);
      assert.ok(enemy.hp<hp,id);
    }
    assert.equal(side.hp,500);
    abilities.update(4,.02,100);
    assert.equal(scene.children.length,0);
  }
});

test('Compass Needle stays at the aim point and counters each new windup only once',()=>{
  const {scene,player,enemy,abilities}=battle();
  const aim=new Vector3(0,0,-10);
  enemy.body.position.z=-11;
  abilities.cast('ow_compass',aim,0,100);
  abilities.update(.46,.02,100);
  assert.equal(enemy.hp,200);
  enemy.plan={};
  enemy.windup=1.3;
  abilities.update(.52,.02,100);
  const hit=enemy.hp;
  assert.ok(hit<200);
  abilities.update(.62,.02,100);
  assert.equal(enemy.hp,hit);
  player.x=12;
  enemy.plan={};
  enemy.windup=2.9;
  abilities.update(.72,.02,100);
  assert.ok(enemy.hp<hit);
  const sensor=scene.getObjectByName('ow_compass-spell');
  assert.equal(sensor.position.x,aim.x);
  assert.equal(sensor.position.z,aim.z);
  const second=enemy.hp;
  enemy.body.position.z=0;
  enemy.plan={};
  abilities.update(.83,.02,100);
  assert.equal(enemy.hp,second);
  abilities.update(4,.02,100);
  assert.equal(scene.children.length,0);
});

test('Star Platinum rushes seven times and Requiem resets a captured action once',()=>{
  const {enemy,abilities}=battle();
  enemy.immovable=true;
  enemy.hp=900;
  abilities.cast('ow_star_platinum',enemy.body.position,0,100);
  const damage=spellPower(spells.ow_star_platinum).damage;
  for(const at of [.35,.47,.59,.71,.83,.95,1.14]) abilities.update(at,.016,100);
  assert.equal(enemy.hp,900-6*Math.round(damage*.19)-Math.round(damage*.61));
  abilities.update(2,.016,100);

  enemy.immovable=false;
  const before=enemy.body.position.clone();
  abilities.cast('ow_requiem',before,2,100);
  abilities.update(2.46,.016,100);
  enemy.body.position.x+=1.25;
  enemy.plan={};
  enemy.windup=3.4;
  abilities.update(3.10,.016,100);
  assert.ok(enemy.body.position.equals(before));
  assert.equal(enemy.windup,0);
  assert.ok(enemy.attack>3.10);
  const afterReset=enemy.hp;
  abilities.update(3.35,.016,100);
  assert.ok(enemy.hp<afterReset);
});

test('Sagittarius hits the nearest aligned foe and stops at solid cover',()=>{
  for(const blocked of [false,true]){
    const scene=new Scene(),player=new Vector3(0,1.65,0);
    const near={body:{position:new Vector3(0,1.25,-6)}};
    const far={body:{position:new Vector3(0,1.25,-14)}};
    const hits=[];
    const abilities=setupAbilities({scene,player,foes:[far,near],
      hurt:foe=>hits.push(foe),heal(){},guard(){},teleport(){},
      distanceToCover:(_from,_direction,length)=>blocked?4:length});
    abilities.cast('ow_sagittarius',far.body.position,0,100);
    abilities.update(.72,.01,100);
    assert.deepEqual(hits,[]);
    for(let time=.74;time<1.52;time+=.02) abilities.update(time,.02,100);
    assert.deepEqual(hits,blocked?[]:[near]);
    abilities.update(3,.016,100);
    assert.equal(scene.children.length,0);
  }
});

test('Eclipse counts all 27 cuts and Kagune strikes four times at its chosen reach',()=>{
  const eclipse=[...Array.from({length:26},(_,i)=>.43+i*.054),1.91];
  for(const [id,distance,beats] of [
    ['ow_eclipse',5.6,eclipse],['ow_kagune',8,[.58,.84,1.12,1.52]]
  ]){
    const {scene,enemy,foes,abilities}=battle();
    enemy.body.position.z=-distance;
    enemy.hp=3000;
    const missed={hp:500,body:{position:new Vector3(5,1,-distance)}};
    foes.push(missed);
    abilities.cast(id,enemy.body.position,0,100);
    abilities.update(beats[0]-.08,.016,100);
    assert.equal(enemy.hp,3000);
    for(const at of beats){
      const hp=enemy.hp;
      abilities.update(at+.004,.016,100);
      assert.ok(enemy.hp<hp,id);
    }
    assert.equal(missed.hp,500);
    abilities.update(4,.016,100);
    assert.equal(scene.children.length,0);
  }
});


test('existing standard spells use a library visual and the standalone categories own their effects',()=>{
  const scene=new Scene();
  for(const [id,spell] of Object.entries(spells)){
    if(spell.category==='otherworld'||spell.category==='catalog'){
      assert.equal(libraryTemplate(id),undefined);
      assert.equal(attachLibraryEffect(scene,id,spell),null);
      continue;
    }
    assert.ok(libraryTemplate(id),id);
    const animate=attachLibraryEffect(scene,id,spell,{duration:1.8});
    animate(.7);
    assert.ok(scene.children.length>=1,id);
    disposeLibraryEffect(scene);
    assert.equal(scene.children.length,0,id);
  }
});


test('representative element, summon and poison skills keep the original template settings',()=>{
  for(const id of ['aurora','sm_bloom','miasma']){
    const {scene,abilities,enemy}=battle();
    const original=originalExports[libraryTemplate(id)]();
    const sample=group=>{
      const meshes=[];
      group.traverse(object=>{
        if(!object.isMesh&&!object.isPoints) return;
        const uniforms=object.material.uniforms;
        meshes.push([object.scale.toArray(),object.material.color?.getHex(),
          uniforms?.uColor?.value?.getHex(),uniforms?.uDensity?.value]);
      });
      return meshes;
    };
    abilities.cast(id,enemy.body.position,0,80);
    const group=scene.getObjectByName(id+'-spell');
    assert.equal(group.children.filter(child=>child.name===original.group.name).length,1,id);
    assert.equal(group.children[0].name,original.group.name,id);
    assert.deepEqual(sample(group.children[0]),sample(original.group),id);
    original.dispose();
    abilities.clear();
    assert.equal(scene.children.length,0,id);
  }
});


test('frost wave mounts both the original frost ring and ground ice eruption',()=>{
  const scene=new Scene();
  const draw=attachLibraryEffect(scene,'ice',spells.ice);
  assert.deepEqual(scene.children.map(group=>group.name),['frost-field','ground-freeze-study']);
  draw(.8);
  assert.ok(scene.children.every(group=>group.visible));
  disposeLibraryEffect(scene);
  assert.equal(scene.children.length,0);
  assert.equal(libraryTemplate('tidal'),'tidal-surge');
  assert.equal(libraryTemplate('meteor'),'meteor-strike');
});


test('ground quake damage and rock spray are anchored at the distant target',()=>{
  const {scene,abilities,enemy,foes}=battle();
  enemy.body.position.set(0,1,-12);
  const nearbyCaster={hp:200,body:{position:new Vector3(0,1,-1)}};
  foes.push(nearbyCaster);
  abilities.cast('quake',enemy.body.position,0,80);
  abilities.update(.22,.022,80);
  assert.ok(enemy.hp<200);
  assert.equal(nearbyCaster.hp,200);
  assert.ok(scene.getObjectByName('quake-rock-spray').position.z<-11);
  assert.ok(scene.getObjectByName('rock-spray').isInstancedMesh);
  abilities.update(.78,.022,80);
  assert.equal(scene.children.filter(group=>group.name==='quake-rock-spray').length,2);
  abilities.clear();
  assert.equal(scene.children.length,0);
});

test('formerly caster-centered attacks and stasis affect the aimed area',()=>{
  for(const id of ['tidal','echo','repulse','stasis']){
    const {enemy,foes,abilities}=battle();
    enemy.body.position.set(0,1,-14);
    const byCaster={hp:200,slow:0,body:{position:new Vector3(0,1,-1)}};
    foes.push(byCaster);
    abilities.cast(id,enemy.body.position,0,80);
    if(id==='stasis'){
      assert.ok(enemy.frozenUntil>0);
      assert.equal(byCaster.frozenUntil,undefined);
    }else{
      assert.ok(enemy.hp<200,id);
      assert.equal(byCaster.hp,200,id);
    }
    abilities.clear();
  }
});

test('escort and floating summons follow the player and face the live target between attacks',()=>{
  for(const id of ['familiar','guardian','healer','wyrm','jelly','knight']){
    const {scene,abilities,player,enemy,foes}=battle();
    enemy.body.position.set(9,1,-12);
    const other={hp:500,body:{position:new Vector3(-8,1,-9)}};
    foes.push(other);
    abilities.cast(id,enemy.body.position,0,80);
    const model=scene.getObjectByName(id+'-summon');
    const origin=model.parent.position;
    assert.equal(origin.distanceToSquared(new Vector3(player.x,.09,player.z)),0,id);
    for(const [now,x,locked] of [[.1,3,enemy],[.2,6,other],[.3,9,other]]){
      player.x=x;
      abilities.update(now,.02,80,locked);
      assert.ok(Math.hypot(origin.x-player.x,origin.z-player.z)<1.3,id);
      const expected=Math.atan2(origin.x-locked.body.position.x,origin.z-locked.body.position.z);
      assert.ok(Math.abs(model.rotation.y-expected)<1e-6,id);
    }
    const lastYaw=model.rotation.y;
    foes.pop();
    abilities.update(.35,.02,80,other);
    assert.equal(model.rotation.y,lastYaw,id);
  }
});

test('a following familiar prioritizes the locked enemy, while a turret stays at the cast point',()=>{
  const {scene,abilities,player,enemy,foes}=battle();
  const locked={hp:200,body:{position:new Vector3(0,1,-6)}};
  foes.push(locked);
  abilities.cast('familiar',locked.body.position,0,80);
  abilities.cast('turret',new Vector3(10,0,-12),0,80);
  player.x=1;
  abilities.update(.46,.02,80,locked);
  assert.ok(locked.hp<200);
  assert.equal(enemy.hp,200);
  const turret=scene.getObjectByName('turret-summon').parent;
  assert.equal(turret.position.x,10);
  assert.equal(turret.position.z,-12);
});

test('guardian and healer pulse visuals follow the player while fading',()=>{
  for(const id of ['guardian','healer']){
    const {scene,abilities,player,enemy}=battle();
    abilities.cast(id,enemy.body.position,0,80);
    abilities.update(.43,.02,80);
    const pulse=scene.children.find(group=>group.name===id+'-spell'&&!group.getObjectByName(id+'-summon'));
    assert.ok(pulse,id);
    for(const [time,x,z] of [[.70,3,-3],[1.10,4,-4],[1.40,5,-5]]){
      player.set(x,1.65,z);
      abilities.update(time,.02,80);
      assert.equal(pulse.position.x,x,id);
      assert.equal(pulse.position.z,z,id);
    }
    abilities.clear();
    assert.equal(scene.children.length,0,id);
  }
});

test('spring bloom stays where the player cast it, and the giant turns toward its victim',()=>{
  const {scene,abilities,player,enemy}=battle();
  abilities.cast('sm_bloom',new Vector3(10,1,-10),0,80);
  const bloom=scene.getObjectByName('sm_bloom-spell');
  assert.equal(bloom.position.x,player.x);
  assert.equal(bloom.position.z,player.z);
  player.x=3;
  enemy.body.position.set(-2,1,-7);
  abilities.cast('sm_avenger',new Vector3(0,0,-7),0,80);
  abilities.update(.7,.02,80,enemy);
  assert.equal(bloom.position.x,0);
  const giant=scene.getObjectByName('sm_avenger-summon');
  const origin=giant.getWorldPosition(new Vector3());
  const victim=enemy.body.position;
  assert.equal(giant.rotation.y,Math.atan2(origin.x-victim.x,origin.z-victim.z));
});

test('starfall launches a visible bolt even without a target',()=>{
  const {scene,abilities,foes}=battle();
  foes.length=0;
  abilities.cast('sm_starfall',new Vector3(0,0,-8),0,80);
  abilities.update(.24,.02,80);
  const bolt=scene.getObjectByName('starfall-crossbow-bolt');
  assert.ok(bolt?.visible);
  abilities.update(.37,.02,80);
  assert.ok(bolt.position.z<-2);
  abilities.update(.54,.02,80);
  assert.equal(bolt.visible,false);
});

test('mist spells appear at the enemy and follow it while applying their effects',()=>{
  for(const id of ['sm_rime','miasma','plague']){
    const {scene,abilities,enemy}=battle();
    enemy.body.position.set(1,1,-12);
    abilities.cast(id,new Vector3(0,0,-11),0,80);
    const spell=scene.getObjectByName(id+'-spell');
    assert.equal(spell.position.z,-12,id);
    enemy.body.position.set(-2,1,-15);
    abilities.update(.46,.03,80);
    assert.equal(spell.position.x,-2,id);
    assert.equal(spell.position.z,-15,id);
    assert.ok(spell.getObjectByName('target-mist').visible,id);
    if(id==='sm_rime'){
      assert.ok(enemy.hp<200,id);
      assert.ok(enemy.slow>.46,id);
    }else assert.ok(enemy.poison?.until>.46,id);
    abilities.clear();
    assert.equal(scene.children.length,0,id);
  }
});

test('siphon healing starts a pulse that stays on the moving player',()=>{
  const state=battle();
  const {scene,player,abilities,enemy}=state;
  abilities.cast('siphon',enemy.body.position,0,80);
  const firstRay=scene.getObjectByName('siphon-ray');
  assert.ok(firstRay.getObjectByName('siphon-ray-core').visible);
  assert.equal(scene.getObjectByName('siphon-recovery'),undefined);
  abilities.update(.56,.02,80);
  const pulse=scene.getObjectByName('siphon-recovery');
  assert.ok(pulse);
  assert.equal(state.health,82);
  player.set(3,2.2,4);
  enemy.body.position.set(-2,1,-3);
  abilities.update(.8,.02,82);
  const ray=scene.getObjectByName('siphon-ray');
  assert.notEqual(ray,firstRay);
  const tip=ray.getObjectByName('siphon-ray-end').getWorldPosition(new Vector3());
  assert.deepEqual(tip.toArray(),[3,player.y-.55,4]);
  assert.deepEqual(ray.position.toArray(),[-2,1.2,-3]);
  assert.equal(pulse.position.x,3);
  assert.equal(pulse.position.z,4);
  assert.equal(pulse.position.y,player.y-.55);
  abilities.update(1.20,.02,82);
  assert.equal(pulse.parent,null);
});


test('00GameDevs category covers every requested number with its own export',()=>{
  const skills=Object.values(spells).filter(spell=>spell.category==='catalog');
  assert.deepEqual(skills.map(s=>s.number),[65,66,70,...Array.from({length:13},(_,i)=>73+i),...Array.from({length:6},(_,i)=>87+i)]);
  assert.equal(new Set(skills.map(s=>s.asset)).size,22);
  for(const spell of skills){
    assert.equal(typeof catalogEffects[spell.asset],'function',spell.name);
  }
});

test('catalog strikes honor the authored impact time and projectiles stop at cover',()=>{
  const {scene,enemy,foes,player}=battle();
  enemy.body.position.set(0,1,-8);
  const sidelined={hp:200,body:{position:new Vector3(8,1,-8)}};
  foes.push(sidelined);
  let cover=Infinity;
  const hits=[];
  const combat=setupCatalogCombat({scene,foes,hurt:(foe,amount,spell)=>hits.push([foe,spell.number]),
    terrain:{heightAt:()=>0,blocks:()=>false,distanceToCover:(_origin,_direction,length)=>Math.min(cover,length)}});
  const target=enemy.body.position.clone();
  const facing=new Vector3(0,0,-1);
  combat.cast(spells.vfx_66,player,target,facing);
  combat.update(.08,.08);
  assert.equal(hits.length,0);
  combat.update(.10,.18);
  assert.deepEqual(hits,[[enemy,66]]);
  cover=4;
  combat.cast(spells.vfx_70,player,target,facing);
  for(let i=0;i<40;i++) combat.update(.05,.23+i*.05);
  assert.deepEqual(hits,[[enemy,66]]);
  cover=Infinity;
  combat.cast(spells.vfx_70,player,target,facing);
  for(let i=0;i<40;i++) combat.update(.05,2.23+i*.05);
  assert.deepEqual(hits,[[enemy,66],[enemy,70]]);
  combat.clear();
  assert.equal(scene.children.length,0);
});
