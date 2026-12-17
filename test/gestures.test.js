import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classify,GestureSequence,names} from '../src/gestures.js';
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
    assert.ok(spell.poses.every((pose,index)=>Object.hasOwn(names,pose)&&pose!=='other'&&pose!==spell.poses[index-1]),id);
    const results=spell.poses.map((pose,index)=>gesture(sequence,pose,index*250));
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
  assert.deepEqual(normalizeLoadout(['unknown',ids[0],...ids]),[...ids.slice(0,6),'doom']);
  assert.deepEqual(normalizeLoadout([]),['doom']);
  assert.deepEqual(normalizeLoadout(['vfx_86','vfx_91']),['doom']);
});

function hand({extended=0,thumb=false}={}){
  const points=Array.from({length:21},()=>({x:0,y:0,z:0}));
  const at=(i,x,y,z=0)=>{points[i]={x,y,z};};
  at(0,0,0);
  at(1,-.30,.27);
  at(2,-.53,.54);
  if(thumb){
    at(3,-.52,.88);
    at(4,-.51,1.22);
  }else{
    at(3,-.36,.68);
    at(4,-.20,.78);
  }
  for(const [n,i] of [5,9,13,17].entries()){
    const x=(n-1)*.24;
    at(i,x,1);
    at(i+1,x,1.25);
    if(n<extended){
      at(i+2,x,1.46);
      at(i+3,x,1.69);
    }else{
      at(i+2,x,1.17,.22);
      at(i+3,x,.93,.26);
    }
  }
  return points;
}

test('the new hand signs distinguish a raised thumb and three extended fingers from existing signs',()=>{
  assert.equal(classify(hand({thumb:true})),'thumb');
  assert.equal(classify(hand()),'fist');
  assert.equal(classify(hand({extended:1})),'point');
  assert.equal(classify(hand({extended:2})),'peace');
  assert.equal(classify(hand({extended:3})),'three');
});

test('an unrecognized pose cannot rearm the last held sign',()=>{
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'peace',0),'shield');
  assert.equal(gesture(sequence,'other',260),undefined);
  assert.equal(gesture(sequence,'peace',520),undefined);
});

test('legacy loadouts drop retired spells and keep the order of reclassified spells',()=>{
  assert.deepEqual(normalizeLoadout(['wolf','gust','sm_bloom','venom','fracture','gravity']),
    ['gust','venom','fracture','gravity','doom']);
  for(const id of ['gust','sm_gale','sm_twister','venom','plague']) assert.equal(spells[id].category,'wood');
  assert.equal(spells.fracture.category,spells.gravity.category);
  assert.ok(spells.fracture.chaosEffect);
});
