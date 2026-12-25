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

test('milk frog alternates planted feet and laughs through the attack release',()=>{
  const type=enemyTypes.warden, frog=createEnemyModel('milkFrog',type);
  const floor=1.34;
  frog.root.position.y=floor+type.height;
  const feet=[-1,1].map(s=>frog.root.getObjectByName('foot'+s));
  const planted=new Set();
  for(let frame=0;frame<60;frame++){
    frog.draw(frame/60,1,0,floor);
    frog.root.updateMatrixWorld(true);
    const heights=feet.map(foot=>new Box3().setFromObject(foot).min.y);
    assert.ok(Math.abs(Math.min(...heights)-floor)<.001);
    planted.add(heights[0]<heights[1]?0:1);
  }
  assert.equal(planted.size,2);
  const mouth=frog.root.getObjectByName('laugh').geometry;
  function opening(){
    mouth.computeBoundingBox();
    return mouth.boundingBox.getSize(new Vector3()).y;
  }
  const closed=opening();
  frog.draw(1,0,.88,floor);
  assert.ok(opening()>closed*5);
  frog.release(1.1);
  frog.draw(1.1,0,0,floor);
  const torso=frog.root.getObjectByName('waddle');
  assert.ok(torso.rotation.x>.45,'laugh bends forward at the hips');
  const wide=opening();
  frog.draw(1.2,0,0,floor);
  assert.ok(opening()<wide && opening()>closed*3);
  frog.draw(2,0,0,floor);
  assert.equal(opening(),closed);
  assert.equal(torso.rotation.x,0);
});

test('black dragon plants diagonal paws and opens its jaw and wings on release',()=>{
  const type=enemyTypes.warden,model=createEnemyModel('blackDragon',type);
  const bone=name=>model.root.getObjectByName(name);
  const floor=1.1;
  model.root.position.y=floor+type.height;
  const paws=['pawforeleg1','pawforeleg-1','pawhaunch1','pawhaunch-1'].map(bone);
  const tail=bone('tail10').getWorldPosition(new Vector3());
  for(const phase of [1,2]){
    for(let i=0;i<30;i++){
      model.draw(i/30,1,0,floor,phase);
      model.root.updateMatrixWorld(true);
      const h=paws.map(paw=>new Box3().setFromObject(paw).min.y);
      assert.ok(Math.abs(Math.min(...h)-floor)<.002);
      assert.ok(Math.abs(h[0]-h[3])<.002 && Math.abs(h[1]-h[2])<.002);
    }
    assert.ok(bone('tail10').getWorldPosition(new Vector3()).distanceTo(tail)>.02);
  }
  model.draw(2,0,0,floor);
  const rest=bone('wing1').rotation.z;
  model.draw(2.5,0,.95,floor);
  assert.ok(bone('wing1').rotation.z>rest+.3);
  model.release(2.6);
  model.draw(2.6,0,0,floor);
  assert.ok(bone('jaw').rotation.x>.8);
  model.draw(3.2,0,0,floor);
  assert.ok(bone('jaw').rotation.x<.1);
});

for(const [id,base,weapon] of [
  ['goblinBlade','blade','cleaver'],['goblinBrute','brute','hammer'],
  ['goblinShooter','shooter','sling'],['goblinOracle','oracle','totem']
]){
  test(id+' stays grounded and keeps the weapon attached through the strike',()=>{
    const type=enemyTypes[base],model=createEnemyModel(id,type),floor=.86;
    model.root.position.y=floor+type.height;
    const tool=model.root.getObjectByName(weapon);
    assert.equal(tool.parent.name,'gobWrist-1');
    assert.ok(model.root.getObjectByName('goblinHead'));
    const rest=tool.getWorldPosition(new Vector3());
    for(let i=0;i<25;i++){
      if(i===16) model.release(.8);
      model.draw(i*.05,i<8?1:0,i>=8&&i<16?(i-7)/8:0,floor);
      model.root.updateMatrixWorld(true);
      const ground=Math.min(...[-1,1].map(side=>
        new Box3().setFromObject(model.root.getObjectByName('ankle'+side)).min.y));
      assert.ok(Math.abs(ground-floor)<.003);
      if(i===15) assert.ok(tool.getWorldPosition(new Vector3()).distanceTo(rest)>.3);
    }
  });
}

test('seventh boss keeps both sabres in hand and strengthens the second swing',()=>{
  const type=enemyTypes.warden,model=createEnemyModel('lionGuard',type);
  const bone=name=>model.root.getObjectByName(name);
  const floor=.83;
  model.root.position.y=floor+type.height;
  for(const s of [-1,1]) assert.equal(bone('crescent'+s).parent,bone('lionArm'+s));
  const swings=[];
  for(const phase of [1,2]){
    for(let i=0;i<36;i++){
      const time=phase*3+i*.035;
      if(i===20) model.release(time);
      model.draw(time,i<10?1:0,i>=10&&i<20?(i-9)/10:0,floor,phase);
      model.root.updateMatrixWorld(true);
      if(i===23) swings.push(bone('crescent1').rotation.x);
      const feet=[-1,1].map(s=>new Box3().setFromObject(bone('ankle'+s)).min.y);
      assert.ok(Math.abs(Math.min(...feet)-floor)<.004);
      for(const name of ['crescent1','crescent-1','lionCape']){
        assert.ok(new Box3().setFromObject(bone(name)).min.y>=floor,name);
      }
    }
  }
  assert.ok(swings[1]>swings[0]+.5);
});

for(const [id,base] of [['cinderPike','blade'],['cinderGuard','brute'],['cinderBolt','shooter'],['cinderRite','oracle']]){
  test(id+' keeps its shield and burning weapon above ground during movement and attacks',()=>{
    const type=enemyTypes[base],model=createEnemyModel(id,type),floor=.83;
    model.root.position.y=floor+type.height;
    const lance=model.root.getObjectByName('emberLance');
    const shield=model.root.getObjectByName('kiteShield');
    const flame=lance.children.find(part=>part.isSprite);
    const idle=flame.scale.x;
    for(let i=0;i<48;i++){
      if(i===32) model.release(i*.04);
      model.draw(i*.04,i<20?1:0,i>=20&&i<32?(i-19)/12:0,floor);
      model.root.updateMatrixWorld(true);
      if(i===31) assert.ok(flame.scale.x>idle);
      for(const bone of [shield,lance]){
        const mesh=bone.getObjectByName('shell');
        const bounds=new Box3().setFromObject(mesh,true);
        assert.ok(bounds.min.y>=floor,bone.name+' frame '+i+' height '+bounds.min.y);
      }
    }
  });
}

test('tiger champion changes lead hands, plants boots and keeps the cape above ground',()=>{
  const type=enemyTypes.warden,model=createEnemyModel('tigerChampion',type);
  const bone=name=>model.root.getObjectByName(name);
  const floor=.86;
  model.root.position.y=type.height+floor;
  for(const phase of [1,2]){
    const lead=phase===1?-1:1;
    for(let i=0;i<40;i++){
      const time=phase*3+i*.042;
      if(i===24) model.release(time);
      model.draw(time,i<12?1:0,i>=12&&i<24?(i-11)/12:0,floor,phase);
      model.root.updateMatrixWorld(true);
      const height=Math.min(...[-1,1].map(s=>new Box3().setFromObject(bone('ankle'+s),true).min.y));
      assert.ok(Math.abs(height-floor)<.003);
      assert.ok(new Box3().setFromObject(bone('championCape'),true).min.y>=floor);
      if(i===26){
        const reach=s=>bone('tigerFist'+s).localToWorld(new Vector3(0,-.367,0)).z;
        assert.ok(reach(lead)>reach(-lead)+.25);
      }
    }
  }
});

for(const [id,base] of [['ringHook','blade'],['ringSlam','brute'],['ringShot','shooter'],['ringStorm','oracle']]){
  test(id+' plants its boots and moves its fists through windup and recovery',()=>{
    const type=enemyTypes[base],model=createEnemyModel(id,type),floor=.86;
    const bone=name=>model.root.getObjectByName(name);
    model.root.position.y=floor+type.height;
    const fists=()=>[-1,1].map(side=>bone('knuckles'+side).getWorldPosition(new Vector3()));
    const rest=fists();
    for(let i=0;i<44;i++){
      if(i===24) model.release(.96);
      model.draw(i*.04,i<12?1:0,i>=12&&i<24?(i-11)/12:0,floor);
      model.root.updateMatrixWorld(true);
      const feet=[-1,1].map(side=>new Box3().setFromObject(bone('ankle'+side),true).min.y);
      assert.ok(Math.abs(Math.min(...feet)-floor)<.004);
      if(i===23||i===26) assert.ok(fists().some((p,j)=>p.distanceTo(rest[j])>.25));
    }
    assert.ok(fists().every((p,j)=>p.distanceTo(rest[j])<.05));
  });
}

test('sixth stage bosses have independent animated rigs and planted feet',()=>{
  const type=enemyTypes.warden;
  for(const [id,feature] of [['mahoraga','eightSpokes'],['sukuna','sealArm1']]){
    const model=createEnemyModel(id,type);
    const bone=name=>model.root.getObjectByName(name);
    model.root.position.y=type.height+.43;
    const rest=bone(feature).quaternion.clone();
    for(let i=0;i<30;i++){
      if(i===20) model.release(1);
      model.draw(i*.05,i<10?1:0,i>=10&&i<20?(i-9)/10:0,.43,i<15?1:2);
      model.root.updateMatrixWorld(true);
      const feet=[-1,1].map(s=>new Box3().setFromObject(bone('ankle'+s),true).min.y);
      assert.ok(Math.abs(Math.min(...feet)-.43)<.004);
      if(i===22) assert.ok(rest.angleTo(bone(feature).quaternion)>.1);
    }
  }
});

for(const [id,base] of [['gojoBlade','blade'],['gojoBrute','brute'],['gojoShooter','shooter'],['gojoOracle','oracle']]){
  test(id+' plants its boots and returns to the two-finger stance after casting',()=>{
    const type=enemyTypes[base],model=createEnemyModel(id,type),floor=.86;
    model.root.position.y=floor+type.height;
    const bone=name=>model.root.getObjectByName(name);
    assert.ok(bone('blindfold'));
    const hand=()=>bone('signHand').getWorldPosition(new Vector3());
    const rest=hand();
    for(let i=0;i<44;i++){
      if(i===24) model.release(.96);
      model.draw(i*.04,i<12?1:0,i>=12&&i<24?(i-11)/12:0,floor);
      model.root.updateMatrixWorld(true);
      const feet=[-1,1].map(s=>new Box3().setFromObject(bone('ankle'+s),true).min.y);
      assert.ok(Math.abs(Math.min(...feet)-floor)<.004);
      if(i===26) assert.ok(hand().distanceTo(rest)>.24);
    }
    assert.ok(hand().distanceTo(rest)<.04);
  });
}

for(const [id,base] of [['milkDragon','blade'],['niuLai','brute'],['meituan','shooter'],['meituanStorm','oracle']]){
  test(id+' moves, attacks and lands on the stage floor',()=>{
    const type=enemyTypes[base],model=createEnemyModel(id,type);
    const bone=name=>model.root.getObjectByName(name);
    const floor=.86;
    model.root.position.y=floor+type.height;
    const paw=bone('paw-1'),rest=paw.quaternion.clone();
    let lifted=false;
    for(let i=0;i<42;i++){
      if(i===24) model.release(.96);
      model.draw(i*.04,i<12?1:0,i>=12&&i<24?(i-11)/12:0,floor);
      model.root.updateMatrixWorld(true);
      const feet=[-1,1].map(s=>new Box3().setFromObject(bone('step'+s),true).min.y);
      assert.ok(Math.min(...feet)>=floor-.001);
      if(i<12 && Math.max(...feet)>floor+.05) lifted=true;
      if(i===23) assert.ok(rest.angleTo(paw.quaternion)>.1);
      if(i>=12) assert.ok(Math.abs(Math.min(...feet)-floor)<.002);
    }
    assert.ok(lifted);
    assert.ok(rest.angleTo(paw.quaternion)<.001);
  });
}

for(const id of ['milkEgg','milkDog','milkBean','littleFrog','milkMouse']){
  test(id+' laughs from a moving mouth and returns to rest',()=>{
    const model=createEnemyModel(id,enemyTypes.shooter);
    const rest=model.mouthOrigin();
    model.release(1);
    model.draw(1.1,0,0);
    const laughing=model.mouthOrigin();
    assert.ok(laughing.distanceTo(rest)>.01);
    model.draw(2*Math.PI/3,0,0); // Compare at the same point in the breathing cycle.
    assert.ok(model.mouthOrigin().distanceTo(rest)<.001);
  });
}

test('Zegion animates the claws for each stage nine combat role',()=>{
  for(const role of ['blade','brute','shooter','oracle']){
    const model=createEnemyModel('zegion',enemyTypes[role]);
    const claw=model.root.getObjectByName('chitin1');
    const rest=claw.quaternion.clone();
    model.draw(.75,1,1);
    assert.ok(rest.angleTo(claw.quaternion)>.5);
    model.release(.75);
    model.draw(.85,0,0);
    assert.ok(rest.angleTo(claw.quaternion)>.25);
  }
});

test('Rimuru keeps both eyes aligned to the head while casting',()=>{
  const model=createEnemyModel('rimuru',enemyTypes.warden);
  model.draw(.3,0,1);
  for(const side of [-1,1]){
    const eye=model.root.getObjectByName('amberEye'+side);
    assert.equal(eye.parent.name,'slimeLord');
    assert.ok(eye.rotation.y*side>0);
  }
});
