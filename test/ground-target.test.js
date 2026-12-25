import {PoolCycle,poolRadius} from '../src/healing-pools.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {createArenaTerrain} from '../src/arena-terrain.js';
import {setupPlayerMovement} from '../src/player-movement.js';
import {groundTarget} from '../src/ground-target.js';
import {radius} from '../src/arena.js';

test('a downward cast uses the arena floor intersection',()=>{
  const point=groundTarget(new Vector3(0,1.57,2),new Vector3(0,-.6,-.8),0);
  assert.ok(Math.abs(point.z)<1e-10);
  assert.equal(point.y,.07);
});

test('sky and horizon aiming still place the spell on the arena floor',()=>{
  for (const aim of [new Vector3(0,1,0),new Vector3(1,0,0),new Vector3(.99,-.01,0)]) {
    const point=groundTarget(new Vector3(19,2,0),aim,0);
    assert.ok(point.toArray().every(Number.isFinite));
    assert.ok(Math.hypot(point.x,point.z)<radius);
    assert.equal(point.y,.07);
  }
});

test('a missed third-person ray falls back from the caster, not the camera',()=>{
  const origin=new Vector3(2,3,8);
  const caster=new Vector3(0,1.65,3);
  const point=groundTarget(origin,new Vector3(0,0,-1),0,caster);
  assert.equal(point.x,0);
  assert.equal(point.y,.07);
  assert.ok(Math.abs(point.z+10.8)<1e-9);
});

test('solid cover blocks rays and movement while a raised platform supplies a target height',()=>{
  const terrain=createArenaTerrain();
  terrain.add(new Box3(new Vector3(-1,0,3),new Vector3(1,2,4)));
  terrain.add(new Box3(new Vector3(4,0,-2),new Vector3(7,1,1)),true);
  const from=new Vector3(0,1,6),to=new Vector3(0,1,1);
  assert.equal(terrain.blocks(from,to),true);
  assert.equal(terrain.blocks(from.clone().setY(3),to.clone().setY(3)),false);
  terrain.move(from,new Vector3(0,0,-4),0,.30);
  assert.ok(from.z>=4.29);
  const target=groundTarget(new Vector3(5,3,0),new Vector3(0,-1,0),0,undefined,terrain);
  assert.equal(target.y,1.07);
});

test('a player cannot walk through a platform side but can land on it after a jump',()=>{
  const terrain=createArenaTerrain();
  terrain.add(new Box3(new Vector3(-2,0,-5),new Vector3(2,.9,-1)),true);
  const position=new Vector3(0,1.65,0);
  const movement=setupPlayerMovement(position,1.65,terrain);
  const forward=new Vector3(0,0,-1);
  for(let i=1;i<=20;i++) movement.update(i*.02,.02,forward,5.8);
  assert.ok(position.z>=-.71);
  movement.jump();
  for(let i=21;i<=80;i++){
    movement.update(i*.02,.02,i<44?forward:new Vector3(),5.8);
  }
  assert.equal(position.y,2.55);
  assert.ok(position.z<-1.3);
});

import {PerspectiveCamera} from 'three';
import {nearestEnemy,setupChaseCamera} from '../src/chase-camera.js';

test('lock centers the closest enemy even behind the player and switches after removal',()=>{
  const camera=new PerspectiveCamera();
  camera.rotation.order='YXZ';
  const player=new Vector3(0,1.65,0);
  const foes=[{body:{position:new Vector3(0,1,-9)}},{body:{position:new Vector3(1,2,2)}}];
  const chase=setupChaseCamera(camera,[new Box3(new Vector3(-3,0,-3),new Vector3(3,5,-1))]);
  while(foes.length){
    const foe=nearestEnemy(player,foes);
    assert.equal(foe,foes.pop());
    chase.follow(player,foe.body.position);
    const point=foe.body.position.clone().project(camera);
    assert.ok(Math.hypot(point.x,point.y)<1e-6);
  }
  assert.equal(nearestEnemy(player,foes),null);
});

import {createTargetLock} from '../src/target-lock.js';
test('lock resists jitter, waits for a sustained advantage and holds during casting',()=>{
  const lock=createTargetLock(),p=new Vector3();
  const a={body:{position:new Vector3(0,0,-10)}},b={body:{position:new Vector3(11,0,0)}};
  const tick=(t,cast=false,dir=0)=>lock.update(p,[a,b],t,()=>false,cast,dir);
  assert.equal(tick(0),a);
  b.body.position.x=9;
  assert.equal(tick(2),a);
  b.body.position.x=7;
  assert.equal(tick(2.1),a);
  assert.equal(tick(2.41),b);
  assert.ok(lock.aim.equals(a.body.position));
  assert.equal(tick(2.8,true,-1),b);
  assert.ok(lock.aim.equals(b.body.position));
  assert.equal(tick(2.9,false,-1),a);
  assert.equal(tick(3),a);
  assert.equal(tick(3.5),a);
  assert.equal(lock.update(p,[b],3.51,()=>false,true),b);
});
test('cover needs 1.5 seconds before lock switches to a visible enemy',()=>{
  const lock=createTargetLock(),p=new Vector3();
  const a={body:{position:new Vector3(0,0,-3)}},b={body:{position:new Vector3(6,0,0)}};
  const tick=t=>lock.update(p,[a,b],t,q=>q===a.body.position);
  assert.equal(tick(0),a);
  assert.equal(tick(.1),a);
  assert.equal(tick(1.5),a);
  assert.equal(tick(1.61),b);
  assert.equal(tick(3),b);
});

import {createGroupLock} from '../src/target-lock.js';
test('camera prefers a distant crowd to a lone close enemy and holds through casting',()=>{
  const camera=new PerspectiveCamera(62,1.6,.06,140);
  camera.rotation.order='YXZ';
  const lock=createGroupLock(camera,[]),p=new Vector3(0,1.65,0);
  const foe=(x,z)=>({body:{position:new Vector3(x,1,z)}});
  const lone=foe(0,6),group=[foe(-6,-12),foe(0,-12),foe(6,-12)];
  const foes=[lone,...group];
  assert.ok(group.includes(lock.update(p,foes,0,()=>false)));
  setupChaseCamera(camera,[]).follow(p,lock.aim);
  for(const enemy of group){
    const q=enemy.body.position.clone().project(camera);
    assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1);
  }
  const before=lock.aim.clone();
  foes.push(foe(-1,12),foe(1,12),foe(2,12));
  lock.update(p,foes,2,()=>false,true);
  assert.ok(before.distanceTo(lock.aim)<1e-6);
});

test('group acquisition drops offscreen targets but tracks through cover',()=>{
  const lock=createGroupLock(new PerspectiveCamera(62,1.6,.06,140),[]);
  const player=new Vector3(0,1.65,0);
  const foes=[-3,0,3].map(x=>({body:{position:new Vector3(x,1,-9)}}));
  const tick=(t,d=0)=>lock.update(player,foes,t,()=>false,false,d);
  const selected=tick(0);
  selected.body.position.set(15,2,8);
  const replacement=tick(1);
  assert.notEqual(replacement,selected);
  assert.equal(tick(3),replacement);
  const manual=tick(4,1);
  assert.notEqual(manual,selected);
  assert.notEqual(manual,replacement);
  assert.equal(tick(8),manual);
  foes.splice(foes.indexOf(manual),1);
  assert.notEqual(tick(9),manual);
  assert.equal(lock.update(player,foes,10,()=>true),replacement);
});

test('rear switch preserves camera height and pitch through and after switching to a higher target',()=>{
  const camera=new PerspectiveCamera();
  camera.rotation.order='YXZ';
  const chase=setupChaseCamera(camera,[]),lock=createTargetLock((_,targets)=>targets[0]);
  const player=new Vector3(0,1.65,0);
  const foes=[{body:{position:new Vector3(0,1,-3)}},{body:{position:new Vector3(0,4,10)}}];
  function tick(t,d=0){
    const target=lock.update(player,foes,t,()=>false,false,d);
    chase.follow(player,lock.aim,target);
  }
  tick(0);
  const y=camera.position.y,pitch=camera.rotation.x;
  tick(1,1);
  for(let i=1;i<=100;i++){
    foes[1].body.position.x=i%2?.02:-.02;
    tick(1+i*.01);
    assert.ok(Math.abs(camera.position.y-y)<1e-6);
    assert.ok(Math.abs(camera.rotation.x-pitch)<1e-6);
  }
  tick(2.1);
  assert.ok(lock.aim.equals(foes[1].body.position));
});

test('cover never interrupts a lock or rerolls a tie',()=>{
  const camera=new PerspectiveCamera(62,1.6,.06,140);
  let rolls=0;
  const lock=createGroupLock(camera,[],()=>{rolls++;return .9;});
  const player=new Vector3();
  const a={body:{position:new Vector3(-3,0,-8)}},b={body:{position:new Vector3(3,0,-7)}};
  const tick=(t,hidden=[])=>lock.update(player,[a,b],t,p=>hidden.includes(p));
  const both=[a.body.position,b.body.position];
  assert.equal(tick(0,both),b);
  assert.equal(tick(.1),b);
  assert.equal(rolls,0);
  assert.equal(tick(.15,[b.body.position]),b);
  assert.equal(tick(.2,[a.body.position]),b);
  assert.equal(tick(.3,both),b);
  lock.reset();
  b.body.position.z=-8;
  assert.equal(tick(.4),b);
  for(let i=1;i<=60;i++) assert.equal(tick(.4+i/60),b);
  assert.equal(rolls,1);
});

test('healing crystals restore 20 once per pickup and respawn at ten seconds',()=>{
  const terrain=createArenaTerrain();
  terrain.add(new Box3(new Vector3(-5,0,-5),new Vector3(5,4,5)));
  let seed=42;
  const cycle=new PoolCycle(terrain,()=> (seed=seed*16807%2147483647)/2147483647);
  cycle.reset(29);
  assert.equal(poolRadius,.88);
  const old=cycle.sites;
  const p=old[0].clone();
  let hp=0;
  const step=(dt,on=true)=>cycle.advance(dt,p,on,n=>hp+=n);
  p.y=4;
  step(.5,false);
  assert.equal(hp,0);
  p.y=0;
  step(.5);
  assert.equal(hp,20);
  assert.equal(cycle.sites.length,2);
  step(1);
  assert.equal(hp,20);
  p.copy(old[0]);
  step(8);
  assert.equal(hp,40);
  assert.notDeepEqual(old,cycle.sites);
  for(let i=0;i<100;i++){
    assert.equal(cycle.sites.length,3);
    for(const a of cycle.sites){
      assert.ok(terrain.canOccupy(a,0,poolRadius,0));
      assert.ok(a.length()+poolRadius<29);
      for(const b of cycle.sites) if(a!==b) assert.ok(a.distanceTo(b)>2*poolRadius);
    }
    step(10);
  }
  cycle.reset(0);
  assert.equal(cycle.sites.length,0);
  cycle.reset(29);
  p.copy(cycle.sites[0]);
  hp=0;
  for(let i=0;i<600;i++) step(1/60);
  assert.equal(hp,20);
});
