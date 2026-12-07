import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {setupAbilities} from '../src/abilities.js';
import {categories,spells} from '../src/spells.js';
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
  return {scene,player,enemy,abilities,get health(){return health;},get guarded(){return guarded;}};
}

test('every category has exactly ten spells and every new spell advances and cleans up',()=>{
  for(const category of Object.keys(categories)) {
    assert.equal(Object.values(spells).filter(spell=>spell.category===category).length,10);
  }
  for(const [id,spell] of Object.entries(spells)){
    if(spell.type!=='ability') continue;
    const {scene,abilities,enemy}=battle();
    abilities.cast(id,enemy.body.position,0,80);
    assert.ok(scene.children.length,id);
    for(let now=.025;now<12;now+=.025) abilities.update(now,.025,80);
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
