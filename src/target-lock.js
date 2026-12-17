import {Vector3} from 'three';
import {nearestEnemy} from './chase-camera.js';

export function createTargetLock(){
  let current=null,candidate=null,since=0,changed=0,blockedSince=null;
  let startAngle=0,startRadius=0,startHeight=0,turning=false;
  const aim=new Vector3();
  function reset(){
    current=candidate=null;
    blockedSince=null;
    turning=false;
  }
  function update(player,foes,now,blocked,casting=false,direction=0){
    if(!foes.length){reset();return null;}
    const point=f=>f.body.position;
    const angle=p=>Math.atan2(p.x-player.x,player.z-p.z);
    const radius=p=>Math.hypot(p.x-player.x,p.z-player.z);
    function select(next){
      if(next===current) return;
      turning=!!current;
      startAngle=angle(aim);
      startRadius=radius(aim);
      startHeight=aim.y-player.y;
      current=next;
      changed=now;
      candidate=blockedSince=null;
    }
    if(!foes.includes(current)){
      select(nearestEnemy(player,foes));
    }else if(casting){
      candidate=null;
    }else if(direction){
      const origin=angle(point(current));
      let best=Infinity,next=current;
      for(const foe of foes){
        if(foe===current) continue;
        const arc=(direction*(angle(point(foe))-origin)+2*Math.PI)%(2*Math.PI);
        if(arc<best){best=arc;next=foe;}
      }
      select(next);
    }else{
      const hidden=blocked(point(current));
      blockedSince=hidden?(blockedSince??now):null;
      if(hidden&&now-blockedSince>=1.5){
        const visible=foes.filter(f=>!blocked(point(f)));
        if(visible.length) select(nearestEnemy(player,visible));
      }else{
        const nearest=nearestEnemy(player,foes);
        const closer=nearest!==current &&
          player.distanceToSquared(point(nearest))<=.49*player.distanceToSquared(point(current)) &&
          !blocked(point(nearest));
        if(!closer) candidate=null;
        else if(candidate!==nearest){candidate=nearest;since=now;}
        else if(now-changed>=1 && now-since>=.3) select(candidate);
      }
    }
    const end=point(current);
    const t=Math.min(1,(now-changed)/.35);
    if(turning&&t<1){
      // Interpolate the orbit along the shortest arc, including 180-degree turns.
      const k=t*t*(3-2*t),delta=angle(end)-startAngle;
      const a=startAngle+Math.atan2(Math.sin(delta),Math.cos(delta))*k;
      const r=startRadius+(radius(end)-startRadius)*k;
      aim.set(player.x+r*Math.sin(a),player.y+startHeight*(1-k)+end.y*k,player.z-r*Math.cos(a));
    }else{
      turning=false;
      aim.copy(end);
    }
    return current;
  }
  return {reset,update,aim};
}
