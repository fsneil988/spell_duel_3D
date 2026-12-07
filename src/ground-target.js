import {extendSpellRange} from './spell-range.js';
import {Vector3} from 'three';
import {radius} from './arena.js';

export function groundTarget(origin,aim,yaw,caster=origin,terrain) {
  const height=.07;
  const maximum=extendSpellRange(25);
  const minimumPitch=-.002;
  const time=aim.y<minimumPitch ? (height-origin.y)/aim.y : Infinity;
  const hit=Number.isFinite(time)&&time>=0&&time<=maximum;
  const horizontal=new Vector3(aim.x,0,aim.z);
  if (horizontal.lengthSq()<.0001) horizontal.set(-Math.sin(yaw),0,-Math.cos(yaw));
  const terrainHit=terrain?.groundHit(origin,aim,maximum);
  const center=terrainHit??(hit?origin.clone().addScaledVector(aim,time):
    caster.clone().addScaledVector(horizontal.normalize(),extendSpellRange(12)));
  const distance=Math.hypot(center.x,center.z);
  if (distance>radius-.45) center.multiplyScalar((radius-.45)/distance);
  center.y=(terrain?.heightAt(center.x,center.z)??0)+height;
  return center;
}
