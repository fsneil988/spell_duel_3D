import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3,Group,PerspectiveCamera} from 'three';
import {bestArc,setupSets} from '../src/sets.js';
import {fullSchool} from '../src/set-info.js';

const enemy=(x,z)=>{const body=new Group();body.position.set(x,1,z);return {body};};
const status={};
globalThis.document={getElementById:()=>status};
function battle(...foes){
  const player=new Vector3(0,1.65,0),scene=new Scene(),hits=[],heals=[];
  const terrain={heightAt:()=>0,canOccupy:()=>true,steer(){},move(){},
    blocks:()=>false,distanceToCover:()=>50};
  const set=setupSets({player,scene,terrain,foes,game:{clock:0},camera:new PerspectiveCamera(),
    heal:n=>heals.push(n),hit:(f,n)=>hits.push([f,n]),notify(){},bound:()=>29});
  return {set,hits,heals,terrain,foes};
}
test('only six matching school skills enable passives',()=>{
  const ids=['a','b','c','d','e','f'];
  const spells=Object.fromEntries(ids.map(id=>[id,{category:'earth'}]));
  assert.equal(fullSchool(ids,spells),'earth');
  assert.equal(fullSchool(ids.slice(1),spells),null);
  spells.a.category='time';
  assert.equal(fullSchool(ids,spells),null);
});
test('guard uses densest arc, hits and explodes, banks a single respawn',()=>{
  const f=enemy(2,2);f.boss=true;
  const {set,hits}=battle(f);
  assert.equal(bestArc(new Vector3(),[enemy(1,2),enemy(-1,2),enemy(0,1),enemy(0,-2)]).targets.length,3);
  set.reset('metal');assert.equal(set.speed,1.4);
  const guard=set.guardFor(f);
  assert.equal(guard.hp,250);
  set.update(5);set.hitGuard(250);
  assert.deepEqual(hits,[[f,70],[f,70]]);
  assert.equal(set.guardFor(f),null);
  set.update(35);assert.equal(set.guardFor(f).hp,250);
  set.update(41);set.hitGuard(250);assert.equal(set.guardFor(f).hp,250);
});
test('armor reflects before mitigation, decays and regenerates',()=>{
  const f=enemy(0,3),{set,hits}=battle(f);
  set.reset('wood');set.update(10);
  assert.equal(set.receive(10,f),0);
  assert.equal(set.receive(50,f),15);
  assert.equal(set.receive(10,f),5);
  assert.deepEqual(hits,[[f,10],[f,50]]);
  set.update(15);assert.equal(set.receive(100,f),0);
});
test('crystals wait for a target, pierce once each and stop at cover',()=>{
  const {set,hits,heals,terrain,foes}=battle();
  set.reset('water');set.crystal(new Vector3());set.update(5);
  assert.deepEqual(heals,[5]);
  terrain.distanceToCover=()=>8;
  foes.push(enemy(0,3),enemy(0,6),enemy(0,9));
  set.update(.1);set.update(.1);
  assert.deepEqual(hits,[[foes[0],20],[foes[1],20]]);
});
test('all orbiting flames share the two second gate',()=>{
  const f=enemy(0,1.8),{set,hits}=battle(f);
  set.reset('fire');
  set.update(.01);set.update(2/3);set.update(2/3);
  assert.equal(hits.length,1);set.update(.68);
  assert.deepEqual(hits,[[f,25],[f,25]]);
  assert.equal(set.receive(30,f),19.5);
  assert.equal(set.attack,.3);
});
test('only three waves per cycle and one wave per dodge',()=>{
  const f=enemy(0,3),{set,hits}=battle(f);
  set.reset('earth');
  for(let i=0;i<4;i++){set.dodge();set.evade();set.evade();set.update(1);}
  assert.equal(hits.length,3);set.update(15);
  set.dodge();set.evade();set.update(1);assert.equal(hits.length,4);
});
test('freeze consumes six distinct slots, chains nearest, settles once and expires',()=>{
  const a=enemy(0,5),b=enemy(0,6),c=enemy(1,0);
  const {set,hits,foes}=battle(a,b,c);
  set.reset('otherworld');
  for(const slot of [1,1,2,3,4,5])set.ordinary(slot);
  assert(!set.beginStop(a));set.ordinary(6);assert(set.beginStop(a));
  assert.equal(set.stop.remaining,10);
  set.throwKnife();set.frozenStep(.31);
  assert.equal(set.stop.target,b);assert.equal(hits.length,0);
  set.throwKnife();set.frozenStep(.31);set.frozenStep(10);
  assert.deepEqual(hits,[[a,100],[b,100]]);
  assert.equal(set.speed,1.2);assert.equal(set.receive(50,a),40);
  assert(!set.beginStop(a));set.update(10);assert.equal(set.attack,0);
  foes.length=1;a.boss=true;
  for(let i=1;i<=6;i++)set.ordinary(i);
  assert(set.beginStop(a));assert.equal(set.stop.remaining,5);
  set.throwKnife();set.frozenStep(.2);
  assert(set.stop.marked.has(a));assert(set.stop.remaining>4);
  set.throwKnife();assert.equal(set.stop.flight,null);
  set.frozenStep(.31);set.throwKnife();assert.equal(set.stop.flight,null);
  set.frozenStep(4.5);assert.equal(set.stop,null);
  assert.equal(hits.length,3);
});

test('full duration after marking everyone, no repeated knives or nested stops',()=>{
  const a=enemy(0,5),b=enemy(2,6);
  const {set,hits}=battle(a,b);
  set.reset('otherworld');
  for(let i=1;i<=6;i++)set.ordinary(i);
  set.beginStop(a);set.throwKnife();set.focus(1);set.frozenStep(.31);
  assert(set.stop.marked.has(a));
  set.throwKnife();set.frozenStep(.31);
  for(let i=1;i<=6;i++)set.ordinary(i);
  assert(!set.beginStop(a));
  set.throwKnife();assert.equal(set.stop.flight,null);
  set.frozenStep(9.3);assert(set.stop);assert.equal(hits.length,0);
  set.frozenStep(.1);
  assert.deepEqual(hits,[[a,100],[b,100]]);
});
test('spells can kill the victim in flight or before settlement',()=>{
  const a=enemy(0,5),b=enemy(0,6);
  const {set,hits,foes}=battle(a,b);
  set.reset('otherworld');
  for(let i=1;i<=6;i++)set.ordinary(i);
  set.beginStop(a);set.throwKnife();foes.shift();
  set.frozenStep(.31);assert.equal(set.stop.target,b);
  assert.equal(set.stop.marked.size,0);
  set.throwKnife();set.frozenStep(.31);
  foes.shift();set.frozenStep(.02);
  assert.equal(set.stop,null);assert.deepEqual(hits,[]);
});
