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
  assert.equal(r.damage,1.05);
  assert.equal(r.ultimate,['lances','slashes','rainbow','godblade','doom','death_note'][i]);
  if(r.ultimate){
    assert(!r.cast(r.ultimate));
    const limit=key==='otherworld'?10:6;
    for(let j=0;j<limit-1;j++) assert(r.cast(r.held[0]));
    assert(!r.cast(r.ultimate));
    assert.equal(r.charge,limit-1);
    assert(r.cast(r.held[0]));
    assert(r.cast(r.held[0]));
    assert.equal(r.charge,limit);
    assert(r.cast(r.ultimate));
    assert.equal(r.charge,0);
    assert(!r.cast(r.ultimate));
    r.cast(r.held[0]);
    r.clearStage();
    assert.equal(r.charge,0);
  }
}
const mixed=new Campaign(spells,random);
mixed.stage=3;
mixed.held=[...group('otherworld').slice(0,4),...group('fire').slice(0,2)];
mixed.beginDraft();
assert(mixed.choose(null));
assert.equal(mixed.ultimate,'death_note');
assert.equal(mixed.damage,1);
assert(!mixed.available().includes('death_note'));
mixed.clearStage();
assert(mixed.choose(mixed.offer.find(id=>spells[id].category!=='otherworld'),0));
assert.equal(mixed.ultimate,undefined);
assert(!mixed.cast('death_note'));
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

for(let stage=0;stage<10;stage++){
  for(let count=0;count<=6;count++){
    const selected=group('water').slice(0,count);
    const dev=Campaign.developerRun(spells,stage,selected);
    assert.equal(dev.ultimate,count>=4?'rainbow':undefined);
    assert.equal(dev.developer,true);
    assert.equal(dev.remaining,0);
    assert.equal(dev.points,0);
    assert.deepEqual(dev.held,selected);
    dev.clearStage();
    assert.equal(dev.points,1);
    assert.equal(dev.stage,stage+1);
    assert.equal(dev.remaining,stage===9?0:1);
    if(stage!==9)assert.equal(dev.offer.length,4);
  }
}
assert.throws(()=>Campaign.developerRun(spells,10,[]));
assert.throws(()=>Campaign.developerRun(spells,0,['fire','fire']));
assert.throws(()=>Campaign.developerRun(spells,0,['death_note']));
assert.throws(()=>Campaign.developerRun(spells,0,group('water').slice(0,7)));
