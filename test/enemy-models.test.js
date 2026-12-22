import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {enemyTypes} from '../src/encounters.js';
import {createEnemyModel} from '../src/enemy-models.js';

const features={blade:'katana',shooter:'crossbow',brute:'furnace',oracle:'astrolabe',warden:'glaive'};
for(const [id,type] of Object.entries(enemyTypes)){
  test(id+' has its own articulated equipment and stays above the ground',()=>{
    const a=createEnemyModel(id,type),b=createEnemyModel(id,type);
    const part=a.root.getObjectByName(features[id]);
    assert.ok(part);
    assert.notEqual(a.shell,b.shell);
    const floor=.85;
    a.root.position.set(2,floor+type.height,-1);
    a.root.rotation.y=.62;
    a.draw(0,0,0,floor);
    const initial=part.quaternion.clone();
    let meshes=0,animated=false;
    a.root.traverse(node=>{if(node.isMesh) meshes++;});
    assert.ok(meshes<50,'batch static details by joint');
    for(let i=0;i<=20;i++){
      if(i===17) a.release(i*.14);
      a.impact(i===8?1:0);
      a.draw(i*.14,.9,i>16?0:i/16,floor,2);
      animated ||= !initial.equals(part.quaternion);
      a.root.updateMatrixWorld(true);
      const bounds=new Box3(),v=new Vector3();
      a.root.traverse(node=>{
        if(!node.isMesh) return;
        const pos=node.geometry.attributes.position;
        for(let j=0;j<pos.count;j++) bounds.expandByPoint(v.fromBufferAttribute(pos,j).applyMatrix4(node.matrixWorld));
      });
      assert.ok(bounds.min.y>=floor-.012,'ground clearance '+(bounds.min.y-floor));
      assert.ok(bounds.max.y-floor>1.45*type.scale && bounds.max.y-floor<3.4*type.scale);
    }
    assert.ok(animated);
  });
}

test('first boss grips the sabre and plants each foot through walking and striking',async()=>{
  const {loadDuelist,createDuelist}=await import('../src/duelist.js');
  const asset=await loadDuelist();
  assert.deepEqual(asset.animations.map(clip=>clip.name).sort(),['Idle','Slash','Walk']);
  const type=enemyTypes.warden;
  const a=createDuelist(asset,type),b=createDuelist(asset,type);
  const blade=a.root.getObjectByName('GoldenSabre');
  assert.equal(blade.parent.name,'RightHand');
  assert.notEqual(a.shell,b.shell);
  assert.notEqual(blade.children[0].geometry,b.root.getObjectByName('GoldenSabre').children[0].geometry);
  const feet=['LeftFoot','RightFoot'].map(name=>a.root.getObjectByName(name));
  const lifts=[0,0];
  const initial=blade.quaternion.clone();
  for(let i=0;i<=100;i++){
    const time=i/40,floor=.6+.02*Math.sin(time);
    a.root.position.set(0,type.height+floor,Math.min(time,1.5)*2);
    if(i===80) a.release(time);
    a.draw(time,i<60,i>=60&&i<80?(i-60)/20:0,floor);
    const heights=feet.map(foot=>foot.localToWorld(new Vector3(0,-.09,0)).y-floor);
    assert.ok(Math.abs(Math.min(...heights))<.0001);
    heights.forEach((h,j)=>{lifts[j]=Math.max(lifts[j],h);});
    if(i===79) assert.ok(initial.angleTo(blade.quaternion)>.4);
    if(i%4===0) assert.ok(new Box3().setFromObject(blade,true).min.y>floor);
  }
  assert.ok(lifts.every(h=>h>.1));
});

test('first stage guard moves both weapons and cape panels and keeps the blade above ground',()=>{
  const type=enemyTypes.blade;
  const m=createEnemyModel('reaper',type);
  const parts=['scythe','rapier','train-1','train1'].map(name=>m.root.getObjectByName(name));
  const initial=parts.map(part=>part.quaternion.clone());
  assert.equal(parts[0].parent.name,'arm1');
  assert.equal(parts[1].parent.name,'arm-1');
  m.root.position.y=type.height;
  for(let i=0;i<=48;i++){
    if(i===32) m.release(1);
    m.draw(i/32,i<16?1:0,i>=16&&i<32?(i-16)/16:0,0);
    if(i===8) parts.forEach((part,j)=>assert.ok(!part.quaternion.equals(initial[j])));
    m.root.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(m.root,true);
    assert.ok(bounds.min.y>=-.012,'ground clearance '+bounds.min.y);
  }
});

test('stage two samurai clears his topknot when lifting and returning the spear',()=>{
  const type=enemyTypes.warden;
  const m=createEnemyModel('ronin',type);
  const pole=m.root.getObjectByName('jumonji'),face=m.root.getObjectByName('face');
  assert.equal(pole.parent.name,'grip1');
  assert.equal(m.root.getObjectByName('warFan').parent.name,'grip-1');
  m.root.position.y=type.height;
  for(let i=0;i<=100;i++){
    if(i===50) m.release(1);
    m.draw(i/50,0,i<50?i/50:0,0);
    m.root.updateMatrixWorld(true);
    for(let y=0;y<=.301;y+=.02){
      const p=pole.worldToLocal(face.localToWorld(new Vector3(0,y,0)));
      assert.ok(Math.hypot(p.y,p.z)>(y>.24?.07:.108),'shaft clearance at '+i+' '+y+' '+Math.hypot(p.y,p.z));
    }
    if(i%5===0) assert.ok(new Box3().setFromObject(m.root,true).min.y>=-.012);
  }
});

for(const [model,id,weapon] of [['ashigaru','blade','katana'],['ashigaruBow','shooter','crossbow']]){
  test(model+' moves its weapon and skirt plates without sinking into the floor',()=>{
    const type=enemyTypes[id],m=createEnemyModel(model,type);
    const arm=m.root.getObjectByName(weapon),panel=m.root.getObjectByName('kusazuri0');
    const initial=arm.quaternion.clone(),rest=panel.quaternion.clone();
    for(let i=0;i<32;i++){
      const floor=i*.01;
      m.root.position.y=type.height+floor;
      if(i===22) m.release(i/30);
      m.draw(i/30,i<12?1:0,i>=12&&i<22?(i-12)/10:0,floor);
      if(i===4) assert.ok(!rest.equals(panel.quaternion));
      if(i===22) assert.ok(!initial.equals(arm.quaternion));
      m.root.updateMatrixWorld(true);
      assert.ok(new Box3().setFromObject(m.root,true).min.y>=floor-.012);
    }
  });
}

test('stage three raider carries a dagger through both attack phases',()=>{
  const type=enemyTypes.warden,m=createEnemyModel('raider',type);
  m.root.position.y=type.height;
  const knife=m.root.getObjectByName('dagger');
  assert.equal(knife.parent.name,'arm-1');
  const skins=m.root.getObjectsByProperty('name','tattoos');
  assert.equal(skins.length,5);
  for(const mesh of skins){
    for(const value of mesh.geometry.attributes.uv.array) assert.ok(value>=0&&value<=1);
  }
  const cuts=[];
  for(const phase of [1,2]){
    for(let i=0;i<=36;i++){
      const time=phase+i/40;
      if(i===16) m.release(time);
      m.draw(time,i<10?1:0,i<16?i/16:0,0,phase);
      m.root.updateMatrixWorld(true);
      if(i===19) cuts.push(knife.quaternion.clone());
      assert.ok(new Box3().setFromObject(knife,true).min.y>0);
    }
  }
  assert.ok(cuts[0].angleTo(cuts[1])>.5);
});

for(const [model,id] of [['northAxe','blade'],['northMaul','brute'],['northBow','shooter']]){
  test(model+' holds its weapon with both hands throughout the attack',()=>{
    const type=enemyTypes[id],m=createEnemyModel(model,type);
    const weapon=m.root.getObjectByName(id==='shooter'?'fieldBow':'greatAxe');
    const initial=weapon.quaternion.clone();
    for(let i=0;i<=40;i++){
      const floor=i*.008;
      m.root.position.y=floor+type.height;
      if(i===24) m.release(i/36);
      m.draw(i/36,i<12?1:0,i>=12&&i<24?(i-12)/12:0,floor);
      m.root.updateMatrixWorld(true);
      if(i===22) assert.ok(initial.angleTo(weapon.quaternion)>.05);
      for(const s of [-1,1]){
        const hand=m.root.getObjectByName('haftGrip'+s).getWorldPosition(new Vector3());
        const wrist=m.root.getObjectByName('bracer'+s).localToWorld(new Vector3(0,.315,0));
        assert.ok(hand.distanceTo(wrist)<.0001);
      }
      assert.ok(new Box3().setFromObject(m.root,true).min.y>=floor-.012);
    }
  });
}

test('fourth boss alternates unarmed lead fists by phase and stays grounded',()=>{
  const type=enemyTypes.warden;
  const m=createEnemyModel('martial',type);
  const fists=[-1,1].map(s=>m.root.getObjectByName('fist'+s));
  assert.ok(m.root.getObjectByName('portrait'));
  for(const name of ['glaive','katana','dagger','jumonji','greatAxe']){
    assert.equal(m.root.getObjectByName(name),undefined);
  }
  for(const phase of [1,2]){
    for(let i=0;i<=36;i++){
      const time=phase+i/40,floor=.014*i;
      m.root.position.y=type.height+floor;
      if(i===16) m.release(time);
      m.draw(time,i<10?1:0,i<16?i/16:0,floor,phase);
      m.root.updateMatrixWorld(true);
      if(i===19){
        const tips=fists.map(f=>f.getWorldPosition(new Vector3()).z);
        assert.ok(tips[phase-1]>tips[2-phase]+.2);
      }
      if(i%3===0) assert.ok(new Box3().setFromObject(m.root,true).min.y>=floor-.012);
    }
  }
});

for(const [model,id] of [['shadowGuard','brute'],['shadowDart','shooter'],['shadowSeal','oracle']]){
  test(model+' has a closed hood, a sheathed sword and articulated guard',()=>{
    const type=enemyTypes[id],m=createEnemyModel(model,type);
    const hood=m.root.getObjectByName('hood');
    assert.equal(hood.getObjectByName('portrait'),undefined);
    const face=hood.getObjectByName('shell');
    assert.equal(face.material.map,null);
    const pos=face.geometry.attributes.position;
    let tip=0;
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)>.06&&pos.getY(i)<.09) tip=Math.max(tip,pos.getZ(i));
    }
    assert.ok(tip>.128,'nose projects beyond the smooth face');
    assert.equal(hood.children.some(part=>part.isGroup),false);
    assert.equal(m.root.getObjectByName('sheathedBlade').parent.name,'torso');
    const hand=m.root.getObjectByName('palm-1'),rest=hand.getWorldPosition(new Vector3());
    for(let i=0;i<32;i++){
      const floor=.012*i;
      m.root.position.y=type.height+floor;
      if(i===20) m.release(i/32);
      m.draw(i/32,i<10?1:0,i>=10&&i<20?(i-10)/10:0,floor);
      m.root.updateMatrixWorld(true);
      if(i===23) assert.ok(hand.getWorldPosition(new Vector3()).z>rest.z+.12);
      if(i%4===0) assert.ok(new Box3().setFromObject(m.root,true).min.y>=floor-.012);
    }
  });
}
