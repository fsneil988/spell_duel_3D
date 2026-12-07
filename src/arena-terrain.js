import * as T from 'three';

export function createArenaTerrain() {
  const obstacles=[];
  const ray=new T.Ray();
  const hit=new T.Vector3();
  const candidate=new T.Vector3();
  const probe=new T.Vector3();
  const stride=new T.Vector3();
  const detours=new T.Vector3();

  function heightAt(x,z,ceiling=Infinity) {
    let result=0;
    for(const {box,walkable} of obstacles){
      if(walkable&&box.max.y<=ceiling&&box.max.y>result&&
        x>=box.min.x&&x<=box.max.x&&z>=box.min.z&&z<=box.max.z) result=box.max.y;
    }
    return result;
  }

  function supports(position,feet,radius){
    let height=0;
    for(const {box,walkable} of obstacles){
      if(walkable&&box.max.y<=feet&&position.x>box.min.x-radius&&position.x<box.max.x+radius&&
        position.z>box.min.z-radius&&position.z<box.max.z+radius) height=Math.max(height,box.max.y);
    }
    return height;
  }

  function free(position,feet,radius,step){
    for(const {box,walkable} of obstacles){
      if(feet>=box.max.y-(walkable?step:0)-.015) continue;
      if(position.x>box.min.x-radius&&position.x<box.max.x+radius&&
        position.z>box.min.z-radius&&position.z<box.max.z+radius) return false;
    }
    return true;
  }

  function move(position,offset,feet,radius,step=.24){
    const parts=Math.max(1,Math.ceil(Math.hypot(offset.x,offset.z)/.25));
    const x=offset.x/parts,z=offset.z/parts;
    let feetHeight=feet;
    for(let i=0;i<parts;i++){
      candidate.copy(position);
      candidate.x+=x;
      if(free(candidate,feetHeight,radius,step)) position.x=candidate.x;
      candidate.copy(position);
      candidate.z+=z;
      if(free(candidate,feetHeight,radius,step)) position.z=candidate.z;
      feetHeight=Math.max(feetHeight,supports(position,feetHeight+step,radius));
    }
  }

  function distanceToCover(origin,heading,limit){
    ray.set(origin,heading);
    let nearest=limit;
    for(const {box} of obstacles){
      if(ray.intersectBox(box,hit)){
        const distance=origin.distanceTo(hit);
        nearest=Math.min(nearest,distance);
      }
    }
    return nearest;
  }

  return {
    obstacles,heightAt,supports,move,canOccupy:free,
    clear(){obstacles.length=0;},
    add(box,walkable=false){obstacles.push({box,walkable});},
    steer(position,direction,distance,feet,radius,side){
      stride.copy(direction).multiplyScalar(distance);
      probe.copy(position).addScaledVector(direction,Math.min(1.15,Math.abs(distance)+.66)*Math.sign(distance));
      if(distance&& !free(probe,feet,radius,.48)){
        detours.set(direction.z*side,0,-direction.x*side);
        probe.copy(position).addScaledVector(detours,.78);
        if(!free(probe,feet,radius,.48)) detours.negate();
        stride.copy(detours).multiplyScalar(Math.abs(distance));
      }
      move(position,stride,feet,radius,.48);
    },
    distanceToCover,
    blocks(from,to){
      const length=from.distanceTo(to);
      if(length<.0001) return false;
      stride.subVectors(to,from).normalize();
      return distanceToCover(from,stride,length)<length-.025;
    },
    groundHit(origin,heading,limit){
      if(heading.y>=-.002) return null;
      let distance=(.07-origin.y)/heading.y;
      if(distance<0||distance>limit) distance=Infinity;
      for(const {box,walkable} of obstacles){
        if(!walkable) continue;
        const t=(box.max.y+.07-origin.y)/heading.y;
        if(t<0||t>limit||t>=distance) continue;
        probe.copy(origin).addScaledVector(heading,t);
        if(probe.x>=box.min.x&&probe.x<=box.max.x&&probe.z>=box.min.z&&probe.z<=box.max.z) distance=t;
      }
      if(!Number.isFinite(distance)) return null;
      const cover=distanceToCover(origin,heading,distance);
      return origin.clone().addScaledVector(heading,cover<distance?Math.max(0,cover-.14):distance);
    }
  };
}
