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
