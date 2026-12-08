import * as T from 'three';
import {python,pythonTuple} from './python-runtime.js';

const capacity=180;

export function setupExperienceGems(scene){
  const gems=[];
  const geometry=new T.OctahedronGeometry(.24);
  const material=new T.MeshStandardMaterial({
    color:0xffffff,emissive:0x247399,emissiveIntensity:.9,metalness:.3,roughness:.18
  });
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name='experience-gems';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  scene.add(mesh);
  const pose=new T.Object3D();
  const color=new T.Color();

  function drop(position,value,groundHeight=0){
    if(gems.length>=capacity){
      let closest=gems[0];
      for(const gem of gems){
        if(gem.position.distanceToSquared(position)<closest.position.distanceToSquared(position)) closest=gem;
      }
      closest.value+=value;
      return;
    }
    gems.push({position:new T.Vector3(position.x,groundHeight+.28,position.z),speed:0,value});
  }

  function update(player,time,dt){
    let collected=0;
    for(let i=gems.length-1;i>=0;i--){
      const gem=gems[i];
      const [speed,pickedUp]=pythonTuple(python.experience_motion(gem.position,player,gem.speed,dt));
      gem.speed=speed;
      if(pickedUp){
        collected+=gem.value;
        gems[i]=gems[gems.length-1];
        gems.pop();
      }
    }
    for(const [index,gem] of gems.entries()){
      pose.position.copy(gem.position);
      pose.position.y+=gem.speed?0:Math.sin(time*4+gem.position.x)*.075;
      pose.rotation.set(.28,time*2+gem.position.z,0);
      pose.scale.setScalar(gem.value>=75?1.58:gem.value>=20?1.25:1);
      pose.updateMatrix();
      mesh.setMatrixAt(index,pose.matrix);
      mesh.setColorAt(index,color.setHex(gem.value>=75?0xff6d9c:gem.value>=20?0x87ffc3:0x80dfff));
    }
    mesh.count=gems.length;
    if(gems.length){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
    return collected;
  }

  return {drop,update,clear(){gems.length=mesh.count=0;}};
}
