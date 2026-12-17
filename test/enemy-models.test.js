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
