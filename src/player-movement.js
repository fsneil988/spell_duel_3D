import {Vector3} from 'three';

export const dodgeCooldown=.88;
const dodgeDuration=.22;
const dodgeSpeed=19;

export function setupPlayerMovement(player,eyeHeight,terrain) {
  const dash=new Vector3();
  const offset=new Vector3();
  const bodyRadius=.30;
  let verticalSpeed=0,jumps=0,dodgeUntil=0,dodgeReady=0;

  function reset() {
    jumps=verticalSpeed=dodgeUntil=dodgeReady=0;
    dash.set(0,0,0);
  }

  return {
    reset,
    onTeleport(){
      verticalSpeed=0;
      if (player.y-eyeHeight<=(terrain?.supports(player,player.y-eyeHeight+.05,bodyRadius)??0)+.05) jumps=0;
    },
    jump(){
      if (jumps===2) return false;
      verticalSpeed=jumps===0?7.3:6.8;
      jumps++;
      return true;
    },
    dodge(time,movement,yaw){
      if (time<dodgeReady) return false;
      if (movement.lengthSq()) dash.copy(movement).normalize();
      else dash.set(-Math.sin(yaw),0,-Math.cos(yaw));
      dodgeUntil=time+dodgeDuration;
      dodgeReady=time+dodgeCooldown;
      return true;
    },
    dodging(time){return time<dodgeUntil;},
    dodgeRemaining(time){return Math.max(0,dodgeReady-time);},
    update(time,dt,movement,speed){
      const dashTime=Math.min(dt,Math.max(0,dodgeUntil-time+dt));
      offset.copy(dash).multiplyScalar(dodgeSpeed*dashTime).addScaledVector(movement,speed*(dt-dashTime));
      const feet=player.y-eyeHeight;
      if (terrain) terrain.move(player,offset,feet,bodyRadius);
      else player.add(offset);
      const floor=terrain?.supports(player,feet+.24,bodyRadius)??0;
      const grounded=floor+eyeHeight;
      if (verticalSpeed||player.y>grounded+.001) {
        verticalSpeed-=19*dt;
        player.y+=verticalSpeed*dt;
      }
      if(player.y<=grounded&&verticalSpeed<=0){
        player.y=grounded;
        jumps=verticalSpeed=0;
      }
      return dashTime?dodgeSpeed:movement.length()*speed;
    }
  };
}
