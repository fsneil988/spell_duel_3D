import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {setupElements,stacks,reactionHint} from '../src/elements.js';
import {preview} from '../src/expedition.js';

function battle(){
  const game={clock:0};
  const foes=[1,2].map(x=>({body:{position:new Vector3(x,1,0)}}));
  const hits=[],notices=[],heals=[];
  const engine=setupElements({game,foes,player:new Vector3(),terrain:{},
    hit:(f,n,k)=>hits.push([foes.indexOf(f),n,k]),notify:n=>notices.push(n),heal:n=>heals.push(n),
    visual(){},area(){}});
  function cast(k,id='default',token=new WeakSet(),target=foes[0]){
    engine.contact(target,id,k,token);
    engine.update();
  }
  return {game,foes,engine,hits,notices,heals,cast};
}
test('single cast counts once per victim, including periodic hits',()=>{
  const {foes,cast,engine,game}=battle();
  const token=new WeakSet();
  for(const f of foes)for(let i=0;i<4;i++)cast('fire','emberfield',token,f);
  for(const f of foes)assert.equal(stacks(f,'fire'),1);
  game.clock=6;engine.update();
  assert.equal(stacks(foes[0],'fire'),0);
});
test('charge, blossom, shatter and burn are resolved once',()=>{
  const {foes,cast,hits,heals,engine,game}=battle();
  cast('metal','spark');cast('metal');
  assert.deepEqual(hits,[[0,20,'metal'],[1,20,'metal']]);
  for(let i=0;i<3;i++)cast('wood');
  assert.deepEqual(heals,[5]);
  const token=new WeakSet();
  for(let i=0;i<3;i++)cast('water','aurora',token);
  cast('water');
  assert.equal(foes[0].iceUntil,2);
  cast('fire','fire');
  assert.deepEqual(hits.at(-1),[0,30,'water']);
  game.clock=1;engine.update();
  assert.deepEqual(hits.at(-1),[0,4,'fire']);
  cast('fire','fire');cast('fire');
  assert.deepEqual(hits.slice(-2),[[0,25,'fire'],[1,25,'fire']]);
});
test('all five directed reactions have separate four-second cooldowns',()=>{
  const names=new Set();
  for(const [a,b] of [['metal','water'],['water','wood'],['wood','fire'],['fire','earth'],['earth','metal']]){
    const {game,cast,notices,engine}=battle();
    cast(a);cast(b);
    assert.equal(notices.length,1);
    names.add(notices[0]);
    const length=notices.length;
    cast(a);cast(b);assert.equal(notices.length,length);
    game.clock+=9;
    engine.update();
    cast(a);cast(b);
    assert.equal(notices.length,2);
  }
  assert.equal(names.size,5);
});
test('early stages go straight to draft without random events',()=>{
  for(let stage=0;stage<4;stage++){
    let played=false;
    preview({stage,random:()=>assert.fail('unexpected event')},()=>played=true);
    assert.equal(played,true);
  }
});

test('reaction hints follow the target, aura expiration and per-target cooldown',()=>{
  for(const [from,to] of Object.entries({metal:'water',water:'wood',wood:'fire',fire:'earth',earth:'metal'})){
    const {cast,foes}=battle();
    cast(from);
    assert.equal(reactionHint(foes[0],from,0),to);
    assert.equal(reactionHint(foes[1],from,0),null);
    assert.equal(reactionHint(foes[0],from,9),null);
    cast(to);
    cast(from);
    assert.equal(reactionHint(foes[0],from,1),null);
    assert.equal(reactionHint(foes[0],from,4),to);
  }
});
