import {Vector3} from 'three';
import {nearestEnemy,setupChaseCamera} from './chase-camera.js';

export function createTargetLock(acquire=nearestEnemy){
  let current=null,candidate=null,since=0,changed=0,blockedSince=null;
  let startAngle=0,startRadius=0,startHeight=0,turning=false,arc=0,duration=.35;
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
      const delta=angle(point(next))-startAngle;
      arc=Math.atan2(Math.sin(delta),Math.cos(delta));
      duration=.35+.21*Math.max(0,2*Math.abs(arc)/Math.PI-1);
      current=next;
      changed=now;
      candidate=blockedSince=null;
    }
    if(!foes.includes(current)){
      select(acquire(player,foes));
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
        if(visible.length) select(acquire(player,visible));
      }else if(acquire===nearestEnemy){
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
    const t=Math.min(1,(now-changed)/duration);
    if(turning&&t<1){
      // Unwrap moving targets across the rear seam without reversing the turn.
      const delta=angle(end)-startAngle-arc;
      arc+=Math.atan2(Math.sin(delta),Math.cos(delta));
      const a=startAngle+arc*t*t*(3-2*t);
      // Keep the previous orbit and pitch through the first half of the pan.
      const u=Math.max(0,2*t-1),k=u*u*(3-2*u);
      const r=startRadius+(radius(end)-startRadius)*k;
      aim.set(player.x+r*Math.sin(a),player.y+startHeight*(1-k)+end.y*k,player.z-r*Math.cos(a));
    }else{
      turning=false;
      aim.copy(end);
    }
    return current;
  }
  function lockOn(next,now=0){
    if(!next) return;
    current=next;
    changed=now;
    candidate=blockedSince=null;
    turning=false;
    aim.copy(next.body.position);
  }
  return {reset,lockOn,update,aim};
}

// Evaluate prospective shoulder-camera positions without moving the live camera.
export function createGroupLock(camera,obstacles,random=Math.random){
  let emerging=false,pinned=null;
  const probe=camera.clone(),chase=setupChaseCamera(probe,obstacles);
  const projected=new Vector3();
  const goal=new Vector3();
  function acquire(player,foes){
    if(emerging||foes.length<=2){
      const nearest=nearestEnemy(player,foes);
      const distance=player.distanceToSquared(nearest.body.position);
      const tied=foes.filter(f=>Math.abs(player.distanceToSquared(f.body.position)-distance)<1e-8);
      return tied.length===1?nearest:tied[Math.floor(random()*tied.length)];
    }
    probe.projectionMatrix.copy(camera.projectionMatrix);
    const radius=8;
    function evaluate(delta){
      chase.follow(player,goal.copy(player).add(delta));
      const visible=[];
      let margin=0;
      for(const foe of foes){
        const p=foe.body.position;
        projected.copy(p).project(probe);
        if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1) continue;
        visible.push(foe);
        margin+=1-Math.max(Math.abs(projected.x),Math.abs(projected.y));
      }
      return {visible,margin,delta};
    }
    let best=null;
    const height=foes.reduce((sum,f)=>sum+f.body.position.y,0)/foes.length-player.y;
    for(let i=0;i<36;i++){
      const angle=i*Math.PI/18;
      const view=evaluate(new Vector3(radius*Math.sin(angle),height,-radius*Math.cos(angle)));
      if(!best||view.visible.length>best.visible.length||
        (view.visible.length===best.visible.length&&view.margin>best.margin)) best=view;
    }
    // Anchor the camera to the enemy nearest the winning view's center.
    if(!best.visible.length) return nearestEnemy(player,foes);
    chase.follow(player,goal.copy(player).add(best.delta));
    let target=null,score=Infinity;
    for(const foe of best.visible){
      projected.copy(foe.body.position).project(probe);
      const distance=projected.x**2+projected.y**2;
      if(distance<score){score=distance;target=foe;}
    }
    return target;
  }
  const focus=createTargetLock(acquire);
  function reset(){
    focus.reset();
    emerging=false;
    pinned=null;
  }
  function lockOn(next,now=0){
    if(!next) return;
    pinned=next;
    emerging=false;
    focus.lockOn(next,now);
  }
  return {aim:focus.aim,reset,lockOn,update(player,foes,now,_blocked,casting=false,direction=0){
    camera.updateMatrixWorld();
    const inFrame=foe=>{
      const p=foe.body.position;
      projected.copy(p).project(camera);
      return Math.abs(projected.x)<=1 && Math.abs(projected.y)<=1 &&
        Math.abs(projected.z)<=1;
    };
    if(pinned){
      if(!foes.includes(pinned)||inFrame(pinned)) pinned=null;
    }
    const visible=pinned?[pinned]:foes.filter(inFrame);
    if(!visible.length){
      reset();
      emerging=foes.length>0;
      return null;
    }
    // Cover limits projectile travel, not camera tracking.
    const target=focus.update(player,visible,now,()=>false,casting,direction);
    emerging=false;
    return target;
  }};
}
