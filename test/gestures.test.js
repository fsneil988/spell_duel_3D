import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classify,GestureSequence,slotSpell,ultimateWindow,ultimateGesture} from '../src/gestures.js';
import {normalizeLoadout,spellPower,spells} from '../src/spells.js';

function gesture(sequence, pose, at) {
  assert.equal(sequence.update(pose,at),undefined);
  return sequence.update(pose,at+130);
}

test('holding a single pose triggers a shield once',()=>{
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'peace',0),1);
  assert.equal(sequence.update('peace',500),undefined);
});

test('six single signs follow the current slots including empty slots',()=>{
  const sequence=new GestureSequence();
  ['peace','fist','open','pinch','point','thumb'].forEach((pose,i)=>{
    assert.equal(gesture(sequence,pose,250*i),i+1);
  });
  assert.equal(slotSpell(['fire','doom'],1),'fire');
  assert.equal(slotSpell(['ice','doom'],1),'ice');
  assert.equal(slotSpell(['ice','doom'],2),undefined);
  assert.equal(slotSpell(['ice','slashes'],7),'slashes');
});

test('three then open triggers only the ultimate',()=>{
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'three',0),undefined);
  sequence.update(null,200);
  assert.equal(gesture(sequence,'open',300),7);
  assert.equal(sequence.update('open',500),undefined);
});

test('the tutorial gesture window matches recognition with the hand in view',()=>{
  assert.equal(ultimateGesture,'伸三指 → 張掌');
  for(const delay of [0,1]){
    const sequence=new GestureSequence();
    gesture(sequence,'three',0);
    for(let t=230;t<ultimateWindow;t+=100) sequence.update('three',t);
    assert.equal(gesture(sequence,'open',ultimateWindow+delay),delay?3:7);
  }
});

test('interrupted or incorrect ultimate sequences never trigger slot seven',()=>{
  const sequence=new GestureSequence();
  gesture(sequence,'three',0);
  assert.equal(gesture(sequence,'fist',300),undefined);
  gesture(sequence,'three',600);
  assert.equal(gesture(sequence,'open',2000),3);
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
  assert.equal(gesture(sequence,'peace',0),1);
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

test('retired otherworld spells are removed from saved loadouts',()=>{
  const retired=['ow_eclipse', 'ow_star_platinum', 'ow_requiem', 'ow_cruel_sun', 'ow_guanyin', 'ow_king_kong', 'ow_rasengan', 'ow_parallax', 'ow_fractured', 'ow_silent', 'ow_lattice', 'ow_spring', 'ow_triplet', 'ow_cloud', 'ow_heel'];
  for(const id of retired) assert.equal(spells[id],undefined);
  assert.deepEqual(normalizeLoadout([...retired,'ow_void','sm_helios','slashes']),['ow_void','sm_helios','slashes']);
});

test('thumb and pinky keep throwing knives while held without taking a spell slot',()=>{
  const p=hand({thumb:true});
  p[3].x=-.85; p[4].x=-1.15;
  p.splice(17,4,...hand({extended:4}).slice(17));
  assert.equal(classify(p),'knife');
  assert.equal(classify(p.map(v=>({...v,x:-v.x}))),'knife');
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,'knife',0),'knife');
  assert.equal(sequence.update('knife',290),'knife');
  gesture(sequence,'other',400);
  assert.equal(gesture(sequence,'knife',600),'knife');
  assert.equal(gesture(sequence,'peace',800),1);
});

test('the ambush gesture has its own action and cannot fire repeatedly while held',()=>{
  const points=hand({extended:1});
  const open=hand({extended:4});
  points.splice(17,4,...open.slice(17));
  const pose=classify(points);
  assert.equal(pose,'ambush');
  const sequence=new GestureSequence();
  assert.equal(gesture(sequence,pose,0),'ambush');
  assert.equal(sequence.update(pose,260),undefined);
});
