import {python,pythonTuple} from './python-runtime.js';

export function castWindup(spell){
  return python.cast_windup(spell.type,spell.poses.length);
}
export function castPose(chargeTime,windup,releaseTime,recoveryTime,struckTime){
  const [charge,thrust,follow,hurt]=pythonTuple(python.cast_pose(chargeTime,windup,releaseTime,recoveryTime,struckTime));
  return {charge,thrust,follow,hurt};
}
