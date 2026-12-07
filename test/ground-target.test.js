import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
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
  assert.deepEqual(point.toArray(),[0,.07,-9]);
});
