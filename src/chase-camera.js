import {Vector3,Ray} from 'three';

export function setupChaseCamera(camera,obstacles) {
  const pivot=new Vector3(), offset=new Vector3(), forward=new Vector3();
  const intersection=new Vector3(), ray=new Ray();
  function follow(player) {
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
    camera.updateMatrixWorld();
  }
  return {follow};
}
