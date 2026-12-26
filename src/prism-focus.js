import {Vector3 as V,Line3,MathUtils} from 'three';

// Eye-line offsets in each animated joint's local space.
const faces={
  ronin:['face',.10,.10],raider:['skull',.12,.11],martial:['head',.10,.105],
  blackDragon:['dragonHead',.065,.42],mahoraga:['facetedHead',.01,.19],
  sukuna:['markedHead',.025,.17],lionGuard:['lionHelm',0,.18],
  tigerChampion:['tigerMask',0,.2],rimuru:['slimeLord',-.045,.19],
  warden:['crown',0,.16]
};

export function facePoint(f){
  const body=f.body;
  if(f.modelId==='milkFrog'&&f.model?.mouthOrigin)
    return f.model.mouthOrigin().add(new V(0,.18,0));
  if(f.firstBoss){
    const mesh=body.getObjectByName?.('Head_face');
    if(mesh?.geometry){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      return mesh.localToWorld(mesh.geometry.boundingBox.getCenter(new V()));
    }
  }
  const [joint,y,z]=faces[f.modelId]??faces.warden;
  const bone=body.getObjectByName?.(joint);
  if(bone)return bone.localToWorld(new V(0,y,z));
  return body.position.clone().add(new V(0,(f.collisionHeight??3)*.28,0));
}

export function contact(segment,f){
  const center=f.body.position;
  const t=segment.distanceSq()?segment.closestPointToPointParameter(center,true):0;
  const p=segment.at(t,new V());
  const r=(f.collisionRadius??.65)+.28;
  if(Math.hypot(p.x-center.x,p.z-center.z)<=r&&Math.abs(p.y-center.y)<=(f.collisionHeight??2)*.5+.25)
    return {t,p,f};
}

export function firstBoss(foes,origin,dir,end,world){
  const line=new Line3(origin,origin.clone().addScaledVector(dir,end));
  let hit;
  for(const f of foes){
    if(!f.boss||world.protected?.(f))continue;
    const next=contact(line,f);
    if(next&&(!hit||next.t<hit.t))hit=next;
  }
  if(!hit)return null;
  const distance=hit.t*end;
  const gap=Math.min(.8,distance*.42);
  return {foe:hit.f,distance,gap,stop:distance-gap,offset:new V()};
}

// Match speed at both cuts. Spend 550 ms within the central 16% of the shot.
export function passProgress(t){
  if(t<.8){
    const u=1-t/.8;
    return .42-u*(.42*u+(1-u)*.8*.16/.55);
  }
  if(t<1.35)return .42+(t-.8)*.16/.55;
  const u=Math.min(1,(t-1.35)/.75);
  return .58+u*(.42*u+(1-u)*.75*.16/.55);
}

export function focusCamera(camera,face,dir,side,up,progress){
  const center=face.clone().addScaledVector(dir,-.32+.18*progress);
  const distance=1.71-.31*progress;
  camera.position.copy(center).addScaledVector(dir,-distance*.5)
    .addScaledVector(side,distance*Math.sqrt(.75)).addScaledVector(up,.08);
  camera.lookAt(center);
}

// The curved visual correction never changes the underlying piercing ray.
export function correctedTip(origin,dir,distance,focus){
  const point=origin.clone().addScaledVector(dir,distance);
  if(!focus)return point;
  const {stop,offset}=focus;
  const weight=distance<stop?MathUtils.smoothstep(distance,stop*.35,stop):
    1-MathUtils.smoothstep(distance,focus.distance+1,focus.distance+5);
  return point.addScaledVector(offset,weight);
}
