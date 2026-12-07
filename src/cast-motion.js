import {MathUtils} from 'three';

export function castWindup(spell){
  const base=spell.type==='ward'?.065:spell.type==='bolt'?.105:.14;
  return base+Math.min(.20,(spell.poses.length-1)*.054);
}

export function castPose(chargeTime,windup,releaseTime,recoveryTime,struckTime){
  const ramp=MathUtils.smoothstep;
  const charge=releaseTime<0?ramp(chargeTime,0,windup):0;
  const thrust=releaseTime>=0?1-ramp(releaseTime,.032,recoveryTime):0;
  const follow=releaseTime>=0?ramp(releaseTime,.025,.095)*(1-ramp(releaseTime,.10,recoveryTime)):0;
  const hurt=1-ramp(struckTime,0,.24);
  return {charge,thrust,follow,hurt};
}
