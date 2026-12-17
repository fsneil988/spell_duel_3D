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
