import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V,Scene,PerspectiveCamera} from 'three';
import {Campaign,arrowId,five} from '../src/campaign.js';
import {setupPrism,piercingShot,rangeToEdge} from '../src/prism.js';
const spells=Object.fromEntries([...five,'otherworld','time','space'].map(category=>[category,{category}]));
spells.spark={category:'fire'};
test('five elements unlock with five slots and any sixth, never with missing schools',()=>{
  for(const sixth of [[],['time'],['space'],['otherworld'],['spark']]){
    const run=Campaign.developerRun(spells,3,[...five,...sixth]);
    assert.equal(run.ultimate,arrowId);
    assert.equal(run.damage,1.2);
    if(sixth.length&&sixth[0]!=='spark')assert.equal(run.cast(sixth[0]),false);
    assert.equal(run.charge,0);
  }
  const run=Campaign.developerRun(spells,3,[...five.slice(0,4),'spark','time']);
  assert.equal(run.ultimate,undefined);
});
test('charge caps per element, shared between slots, and resets after shot',()=>{
  const run=Campaign.developerRun(spells,3,[...five,'spark']);
  for(const id of ['spark','fire','spark'])run.cast(id);
  assert.equal(run.charge,2);
  assert.equal(run.resonance,0);
  assert(!run.cast(arrowId));
  for(const id of [...five,...five])run.cast(id);
  assert.equal(run.charge,10);
  assert.equal(run.resonance,6);
  assert(run.cast(arrowId));
  assert(!run.cast(arrowId));
  assert.deepEqual(run.sectors,[0,0,0,0,0]);
  run.advance(6);
  assert.equal(run.resonance,0);
  assert.equal(run.awake,2);
  run.advance(2);
  assert.equal(run.awake,0);
});
test('swept shot hits each foe once, max two blasts per victim',()=>{
  const foes=[1,2,3,4,5,6].map(x=>({body:{position:new V(x,1,0)},total:0}));
  foes.push({body:{position:new V(3,1,3)},total:0});
  const hits=[];
  const sweep=piercingShot(foes,(f,n)=>f.total+=n,p=>hits.push(p));
  sweep(new V(0,1,0),new V(3,1,0),false);
  sweep(new V(3,1,0),new V(29,1,0),true);
  assert.equal(hits.length,6);
  assert.deepEqual(foes.map(f=>f.total),[1200,1200,1200,1200,1200,1200,600]);
});
test('miss detonates at arena edge and shots terminate at steep angles',()=>{
  const p=new V(0,1,14),d=new V(0,0,-1);
  assert.equal(rangeToEdge(p,d,29),43);
  assert.ok(rangeToEdge(p,new V(.1,-.99,0).normalize(),29)<1.1);
  const hits=[];
  piercingShot([],()=>{},q=>hits.push(q.z))(p,p.clone().addScaledVector(d,43),true);
  assert.deepEqual(hits,[-29]);
});

test('tap latches aim, hold releases, and flyby cuts to a perpendicular visual-only replay',t=>{
  const original=globalThis.document;
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
  globalThis.document={
    createElement:()=>({lastElementChild:{}}),
    body:{append(){},classList:{add(){},remove(){}}}
  };
  const camera=new PerspectiveCamera();
  camera.rotation.order='YXZ';
  const scene=new Scene();
  let consumed=0,strikes=0,damage=0;
  const prism=setupPrism({
    scene,camera,player:new V(0,1.65,14),foes:[{body:{position:new V(0,1.65,9)}}],world:{edge:29,strike(){strikes++;}},
    renderer:{getDrawingBufferSize(v){v.set(800,600);}},
    avatar:{setVisible(){}},hurt(f,n){damage+=n;},consume(){consumed++;},done(){}
  });
  const tick=n=>{for(let i=0;i<n;i++)prism.update(.05,.0025,null,true);};
  prism.begin(false,null);
  prism.release();
  tick(100);
  assert.equal(prism.phase,'aim');
  assert.equal(consumed,0);
  prism.mouse(20,-10);
  assert.notEqual(camera.rotation.y,0);
  prism.press();
  prism.release();
  assert.equal(consumed,1);
  const forward=camera.getWorldDirection(new V());
  const originalFov=camera.fov;
  tick(2);
  const spectator=camera.position.clone();
  assert.ok(camera.getWorldDirection(new V()).dot(forward)<-.9);
  tick(36);
  assert.equal(prism.phase,'flight');
  assert.ok(camera.position.distanceTo(spectator)<1e-5);
  assert.ok(camera.getWorldDirection(new V()).dot(forward)>.9);
  tick(4);
  assert.equal(prism.phase,'replay');
  assert.equal(strikes,1);
  assert.equal(damage,900);
  for(let i=0;i<15;i++){
    tick(1);
    assert.ok(Math.abs(camera.getWorldDirection(new V()).dot(forward))<1e-6);
  }
  tick(1);
  assert.equal(prism.phase,'return');
  assert.equal(strikes,1);
  assert.equal(damage,900);
  assert.equal(consumed,1);
  tick(11);
  assert.equal(camera.fov,originalFov);
  assert.equal(prism.active,false);
  prism.begin(false,null);
  tick(15);
  prism.release();
  assert.equal(prism.phase,'flight');
  assert.equal(consumed,2);
  prism.clear();
  // Near-wall shots still get the full pass, then a shorter replay.
  prism.begin(false,{body:{position:new V(0,1.65,29)}});
  tick(15);
  prism.release();
  tick(41);
  assert.equal(prism.phase,'flight');
  tick(1);
  assert.equal(prism.phase,'replay');
  tick(8);
  assert.equal(prism.phase,'return');
  prism.clear();
  prism.begin(false,null);
  tick(15);
  prism.interrupt();
  prism.release();
  assert.equal(prism.phase,'aim');
  prism.clear();
});


test('boss close-up defers impact, tracks the head, and never replays damage',t=>{
  const original=globalThis.document;
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
  globalThis.document={createElement:()=>({lastElementChild:{}}),
    body:{append(){},classList:{add(){},remove(){}}}};
  for(const distance of [1.3,12]){
    const camera=new PerspectiveCamera(62,1.5);
    const player=new V(0,1.65,14);
    const bosses=[distance,distance+8].map(d=>({
      boss:true,collisionRadius:1,collisionHeight:3.5,body:{position:new V(0,1.65,14-d)},damage:0
    }));
    const prism=setupPrism({scene:new Scene(),camera,player,avatar:{setVisible(){}},foes:bosses,
      renderer:{getDrawingBufferSize(v){v.set(800,600);}},world:{edge:29,strike(){}},
      hurt(f,n){f.damage+=n;},consume(){},done(){}});
    const tick=n=>{for(let i=0;i<n;i++)prism.update(.05,.0025,null,false);};
    prism.begin(false,bosses[0]);
    tick(10);prism.release();
    tick(20);
    assert.ok(camera.position.z>bosses[0].body.position.z&&camera.position.z<player.z);
    tick(22);
    assert.equal(prism.phase,'focus');
    tick(23);
    assert.equal(prism.phase,'focus');
    assert.equal(bosses[0].damage,0);
    tick(1);
    assert.equal(prism.phase,'pierce');
    tick(1);
    assert.equal(bosses[0].damage,900);
    tick(6);
    assert.equal(prism.phase,'replay');
    assert.equal(bosses[1].damage,900);
    tick(30);
    assert.equal(prism.active,false);
    assert.deepEqual(bosses.map(f=>f.damage),[900,900]);
    assert.equal(camera.fov,62);
    prism.begin(false,bosses[0]);tick(10);prism.release();tick(45);
    prism.clear();
    assert.equal(prism.active,false);
    assert.equal(camera.fov,62);
    prism.begin(false,bosses[0]);prism.mouse(700,0);tick(10);prism.release();tick(42);
    assert.equal(prism.phase,'replay');
    prism.clear();
  }
});
