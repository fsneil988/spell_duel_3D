import {Vector3} from 'three';
import {radius} from './arena.js';

export function groundTarget(origin,aim,yaw,caster=origin) {
  const height=.07;
  const maximum=25;
  const minimumPitch=-.002;
  const time=aim.y<minimumPitch ? (height-origin.y)/aim.y : Infinity;
  const hit=Number.isFinite(time)&&time>=0&&time<=maximum;
  const horizontal=new Vector3(aim.x,0,aim.z);
  if (horizontal.lengthSq()<.0001) horizontal.set(-Math.sin(yaw),0,-Math.cos(yaw));
  const center=hit ? origin.clone().addScaledVector(aim,time) : caster.clone().addScaledVector(horizontal.normalize(),12);
  const distance=Math.hypot(center.x,center.z);
  if (distance>radius-.45) center.multiplyScalar((radius-.45)/distance);
  center.y=height;
  return center;
}
