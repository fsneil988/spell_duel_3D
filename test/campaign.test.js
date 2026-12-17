import assert from 'node:assert/strict';
import {Campaign,schools} from '../src/campaign.js';
import {spells} from '../src/spells.js';
let seed=123;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
const group=key=>Object.keys(spells).filter(id=>spells[id].category===key);
const run=new Campaign(spells,random);
const first=[];
for(let i=0;i<3;i++){
  first.push(...run.offer);
  assert(run.choose(run.offer[0]));
}
assert.equal(new Set(first).size,12);
for(let stage=1;stage<4;stage++){
  run.clearStage();
  assert(run.offer.every(id=>!first.includes(id)));
  assert(run.choose(run.offer[0]));
}
assert.equal(run.held.length,6);
run.clearStage();
const offer=run.offer.slice();
assert(run.refresh());
assert(run.offer.every(id=>!offer.includes(id)));
assert(run.refresh());
assert.equal(run.points,1);
assert(!run.refresh());
assert(run.choose(null));
run.clearStage();
assert.equal(run.price,1);
run.points=7;
const blocked=run.offer[0];
assert(run.choose(null));
run.clearStage();
const old=run.held[1];
assert(!run.choose(blocked,-1,true));
assert.equal(run.points,8);
assert(run.choose(blocked,1,true));
assert(!run.available().includes(old));
assert.equal(run.points,1);
const tied=new Campaign(spells,random);
tied.stage=1;
tied.held=['metal','wood','space','time'].flatMap(key=>group(key).slice(0,1));
assert.deepEqual(['metal','wood','space','time','fire'].map(k=>tied.weight(k)),[2.5,2.5,1,1,1]);
for(const [i,key] of schools.entries()){
  const r=new Campaign(spells,random);
  r.stage=7;
  r.points=5;
  r.held=group(key).slice(0,6);
  r.beginDraft();
  assert(r.choose(null));
  assert.equal(r.damage,1.25);
  assert.equal(r.speed,1.2);
  assert.equal(r.incoming,0.8);
  assert.equal(r.ultimate,['lances','slashes','rainbow','godblade','doom',undefined][i]);
  if(r.ultimate){
    assert(!r.cast(r.ultimate));
    for(let j=0;j<8;j++) assert(r.cast(r.held[0]));
    assert.equal(r.charge,6);
    assert(r.cast(r.ultimate));
    assert.equal(r.charge,0);
    assert(!r.cast(r.ultimate));
    r.cast(r.held[0]);
    r.clearStage();
    assert.equal(r.charge,0);
  }
}
for(let n=0;n<300;n++){
  const r=new Campaign(spells,random);
  for(let stage=0;stage<10;stage++){
    assert.equal(r.stage,stage);
    while(r.remaining){
      while(r.points>=r.price && random()<0.6) assert(r.refresh());
      assert.equal(new Set(r.offer.map(id=>spells[id].category)).size,4);
      assert(r.offer.every(id=>r.available().includes(id)));
      assert(r.choose(r.offer[0],stage%6));
    }
    r.clearStage();
  }
  assert.equal(r.stage,10);
}
