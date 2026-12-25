import {python} from './python-runtime.js';

export const dodgeCooldown=python.DODGE_COOLDOWN;

export function setupPlayerMovement(player,eyeHeight,terrain,arenaRadius=Infinity){
  const physics=terrain?.logic??python.Terrain();
  const movement=python.PlayerMovement(eyeHeight,arenaRadius);
  return {
    reset:()=>movement.reset(),
    setRadius:radius=>{movement.radius=radius;},
    teleport:destination=>movement.teleport(player,destination,physics),
    jump:()=>movement.jump(),
    dodge:(time,direction,yaw)=>movement.dodge(time,direction,yaw),
    dodging:time=>movement.dodging(time),
    dodgeRemaining:time=>movement.dodge_remaining(time),
    get jumpCount(){return movement.jumps;},
    get airborne(){return movement.airborne;},
    update:(time,dt,direction,speed,foes=[])=>movement.update(player,physics,time,dt,direction,speed,foes)
  };
}
