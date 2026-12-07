import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GestureSequence} from '../src/gestures.js';
import {normalizeLoadout,spellPower,spells} from '../src/spells.js';

function gesture(sequence, pose, at) {
  assert.equal(sequence.update(pose,at),undefined);
  return sequence.update(pose,at+130);
}

test('holding a single pose triggers a shield once',()=>{
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'peace',0),'shield');
  assert.equal(sequence.update('peace',500),undefined);
});

test('the two-move combo casts fire and the three-move combo casts ice only',()=>{
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'fist',0),undefined);
  assert.equal(gesture(sequence,'open',300),'fire');
  assert.equal(gesture(sequence,'pinch',600),undefined);
  assert.equal(gesture(sequence,'fist',900),undefined);
  assert.equal(gesture(sequence,'open',1200),'ice');
});

test('expired and interrupted combos do not cast',()=>{
  const sequence=new GestureSequence();
  gesture(sequence,'fist',0);
  assert.equal(gesture(sequence,'open',1500),undefined);
  gesture(sequence,'fist',2000);
  sequence.update(null,2500);
  assert.equal(gesture(sequence,'open',2600),undefined);
});

test('a brief tracking interruption preserves the active combo',()=>{
  const sequence=new GestureSequence();
  gesture(sequence,'pinch',0);
  sequence.update(null,200);
  gesture(sequence,'fist',300);
  assert.equal(gesture(sequence,'open',600),'ice');
});

test('all spell gestures resolve without prematurely casting a shorter skill',()=>{
  for (const [id,spell] of Object.entries(spells)) {
    const sequence=new GestureSequence();
    const results=[];
    let at=0;
    for (const [i,pose] of spell.poses.entries()) {
      if (pose===spell.poses[i-1]) {
        assert.equal(gesture(sequence,'other',at),undefined);
        at+=250;
      }
      results.push(gesture(sequence,pose,at));
      at+=250;
    }
    assert.deepEqual(results,[...Array(spell.poses.length-1).fill(undefined),id]);
  }
});

test('damage and effect layers scale with gesture count and pinch complexity',()=>{
  for (const property of ['damage','layers','size']) {
    assert.ok(spellPower(spells.shield)[property]<spellPower(spells.fire)[property]);
    assert.ok(spellPower(spells.fire)[property]<spellPower(spells.spark)[property]);
    assert.ok(spellPower(spells.spark)[property]<spellPower(spells.ice)[property]);
    assert.ok(spellPower(spells.ice)[property]<spellPower(spells.storm)[property]);
  }
});

test('loaded equipment removes duplicates and unknown skills and respects the limit',()=>{
  const ids=Object.keys(spells);
  assert.deepEqual(normalizeLoadout(['unknown',ids[0],...ids]),ids.slice(0,6));
  assert.deepEqual(normalizeLoadout([]),[]);
});

test('chaos has ten spells and each uses two deliberate holds of its first pose',()=>{
  const chaos=Object.values(spells).filter(spell=>spell.category==='chaos');
  assert.equal(chaos.length,10);
  for (const spell of chaos) assert.equal(spell.poses[0],spell.poses[1]);
});
