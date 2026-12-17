import {Vector3,Ray} from 'three';

export function nearestEnemy(player,foes){
  let closest=null,distance=Infinity;
  for(const foe of foes){
    const d=player.distanceToSquared(foe.body.position);
    if(d<distance){closest=foe;distance=d;}
  }
  return closest;
}

export function setupChaseCamera(camera,obstacles) {
  const pivot=new Vector3(), offset=new Vector3(), forward=new Vector3();
  const intersection=new Vector3(), ray=new Ray();
  let previous=null,orbitPitch=0,heldPitch=null;
  function follow(player,point=null,target=null) {
    // Keep both the boom elevation and the actual view pitch across retargets.
    if(!target) heldPitch=null;
    else if(previous && previous!==target) heldPitch=camera.rotation.x;
    previous=target;
    if(point){
      const dx=point.x-player.x,dz=point.z-player.z;
      const horizontal=Math.hypot(dx,dz);
      if(horizontal>.001) camera.rotation.y=Math.atan2(-dx,-dz);
      if(heldPitch===null) orbitPitch=Math.max(-1.18,Math.min(.78,
        Math.atan2(point.y-player.y-.75,Math.max(1.5,horizontal))));
      camera.rotation.x=orbitPitch;
    }
    camera.rotation.z=0;
    camera.getWorldDirection(forward);
    const yaw=camera.rotation.y;
    pivot.copy(player);
    pivot.y+=.32;
    offset.copy(forward).multiplyScalar(-4.9);
    offset.x+=Math.cos(yaw)*.76;
    offset.z-=Math.sin(yaw)*.76;
    offset.y+=.43;
    const desired=offset.length();
    offset.divideScalar(desired);
    let distance=desired;
    if (offset.y<0) distance=Math.min(distance,(pivot.y-.48)/-offset.y);
    ray.set(pivot,offset);
    for (const bounds of obstacles) {
      if (bounds.containsPoint(pivot)||!ray.intersectBox(bounds,intersection)) continue;
      distance=Math.min(distance,Math.max(.26,intersection.distanceTo(pivot)-.18));
    }
    camera.position.copy(pivot).addScaledVector(offset,distance);
    // Recenter after shoulder offset and wall avoidance.
    if(point){
      camera.lookAt(point);
      if(heldPitch!==null) camera.rotation.x=heldPitch;
    }
    camera.updateMatrixWorld();
    return yaw;
  }
  return {follow};
}
