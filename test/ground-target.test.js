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
