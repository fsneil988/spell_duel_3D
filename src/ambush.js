import {Vector3} from 'three';

// x, z, facing x/z. A raised sentry looks across the short axis of its wall.
const posts=[
  [4.1,10.8,1,0],
  [-4.1,-10.8,-1,0],
  [6,3,1,0,true],
  [9,-12.8,1,0],
  [-6,-3,-1,0,true],
  [-9,12.8,-1,0],
  [1,-6,0,-1,true],
  [-1,6,0,1,true],
  [13.6,14.6,-1,0]
];
export function spawnSentry(index,spawn){
  const [x,z,dx,dz,high=false]=posts[index];
  // Spawn beside the wall first so the ground spawn validator sees free space.
  const f=spawn(x+dx*(high?2:0),z+dz*(high?2:0));
  if(!f)return;
  const base=high?4.5:0;
  const anchor=new Vector3(x,base+f.type.height,z);
  f.sentry={anchor,dx,dz,high};
  f.collisionBase=base;
  f.body.position.copy(anchor);
  f.body.rotation.y=Math.atan2(dx,dz);
}

export function sight(post,player,terrain,width){
  const {anchor,dx,dz,high}=post;
  const x=player.x-anchor.x,z=player.z-anchor.z;
  const forward=x*dx+z*dz;
  const lateral=Math.abs(x*dz-z*dx);
  if(high){
    // The wall is one unit thick. Check sight from the lip, excluding the supporting wall.
    if(Math.abs(forward)<.5||Math.abs(forward)>.5+width*2||lateral>width*1.5)return;
    const edge=anchor.clone().addScaledVector(new Vector3(dx,0,dz),Math.sign(forward)*.56);
    edge.y=player.y;
    if(terrain.blocks(edge,player))return;
  }else{
    const distance=Math.hypot(x,z);
    if(distance>(forward>0?9:2.65)||Math.abs(forward)<distance*.5)return;
    if(terrain.blocks(anchor,player))return;
  }
  return forward>0?'alert':'behind';
}

export function updateSentry(f,player,terrain,width,now,dt,guard=null){
  const post=f.sentry;
  const {anchor,dx,dz,high}=post;
  const p=f.body.position;
  if(!post.landing){
    p.copy(anchor);
    if(f.frozenUntil>now)return true;
    const seesGuard=guard?.hp>0&&sight(post,guard.position,terrain,width)==='alert';
    if(!seesGuard&&sight(post,player,terrain,width)!=='alert')return true;
    if(!high){
      f.sentry=null;
      f.attack=now+.35;
      return false;
    }
    post.landing=anchor.clone().addScaledVector(new Vector3(dx,0,dz),2.7);
    post.landing.y=f.type.height;
    post.elapsed=0;
  }
  if(f.frozenUntil>now)return true;
  post.elapsed+=dt;
  const t=Math.min(1,post.elapsed/.58);
  p.lerpVectors(anchor,post.landing,t);
  p.y+=1.6*Math.sin(Math.PI*t);
  f.collisionBase=p.y-f.type.height;
  if(t===1){
    f.sentry=null;
    f.attack=now+.25;
  }
  return true;
}

export function backTarget(foes,player,terrain,width){
  let closest=null,range=Infinity;
  for(const f of foes){
    if(!f.sentry||f.sentry.landing)continue;
    const p=f.sentry.anchor;
    const distance=Math.hypot(player.x-p.x,player.z-p.z);
    if(distance<range&&sight(f.sentry,player,terrain,width)==='behind'){
      closest=f;
      range=distance;
    }
  }
  return closest;
}
