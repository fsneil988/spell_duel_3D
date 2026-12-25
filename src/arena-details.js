import * as T from 'three';

// Batch the masonry per obstacle, so a collapsing pillar can still be removed independently.
export function masonry(parent,w,h,d,walk,stage){
  const ice=stage===6,forge=stage===7;
  const stone=ice?0x709cb4:forge?0x564551:0x504966;
  const trim=ice?0xc5eeff:forge?0xde9850:0xb39c77;
  const dark=ice?0x35587d:0x282337;
  const blocks=[];
  function add(x,y,z,a,b,c,tint){
    blocks.push({x,y,z,a,b,c,tint});
  }
  const top=h/2;
  if(walk){
    const rim=Math.min(.13,w*.14,d*.14);
    for(const side of [-1,1]){
      add(0,top+.018,side*(d-rim)/2,w,.045,rim,trim);
      add(side*(w-rim)/2,top+.018,0,rim,.045,d-2*rim,trim);
    }
    if(Math.min(w,d)>1){
      for(let x=1.4;x<w-.2;x+=1.4)add(x-w/2,top+.005,0,.025,.014,d,dark);
      for(let z=1.4;z<d-.2;z+=1.4)add(0,top+.005,z-d/2,w,.014,.025,dark);
      for(const x of [-1,1])for(const z of [-1,1]){
        add(x*(w/2-.23),top+.045,z*(d/2-.23),.45,.09,.45,dark);
        add(x*(w/2-.23),top+.1,z*(d/2-.23),.22,.035,.22,trim);
      }
    }
    if(h<.4||Math.min(w,d)<1){
      add(0,top-.065,0,w+.015,.055,d+.015,dark);
    }
  }
  if(!walk||Math.min(w,d)>1){
    const rows=Math.max(2,Math.round(h/.65));
    for(const side of [-1,1])for(const alongX of [true,false]){
      const width=alongX?w:d;
      const depth=alongX?d:w;
      const count=Math.ceil(width/1.85);
      for(let row=0;row<rows;row++){
        const n=count+(row%2);
        for(let i=0;i<n;i++){
          const u=width*((i+.5)/n-.5);
          const v=side*(depth/2+.022);
          const tint=new T.Color(stone).multiplyScalar(.78+.11*((i+row*3)%5));
          add(alongX?u:v,h*((row+.5)/rows-.5),alongX?v:u,alongX?width/n-.035:.065,h/rows-.035,alongX?.065:width/n-.035,tint);
        }
      }
      if(width>3)for(let u=-width/2+.25;u<width/2;u+=3.6){
        const v=side*(depth/2+.05);
        add(alongX?u:v,0,alongX?v:u,alongX?.28:.18,h,alongX?.18:.28,dark);
      }
    }
    add(0,-top+.11,0,w+.23,.22,d+.23,dark);
    add(0,top-.15,0,w+.25,.23,d+.25,dark);
    add(0,top-.31,0,w+.19,.075,d+.19,trim);
    if(!walk)add(0,top+.025,0,w+.12,.12,d+.12,trim);
  }
  const pieces=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.68,metalness:.18}),blocks.length);
  const matrix=new T.Matrix4();
  blocks.forEach(({x,y,z,a,b,c,tint},i)=>{
    pieces.setMatrixAt(i,matrix.makeScale(a,b,c).setPosition(x,y,z));
    pieces.setColorAt(i,new T.Color(tint));
  });
  parent.add(pieces);
}

export function arch(root,p,color){
  const group=new T.Group();
  root.add(group);
  group.position.copy(p);
  group.position.y=1.85;
  function part(geometry,tint,opacity=1){
    const material=opacity===1?new T.MeshStandardMaterial({color:tint,metalness:.55,roughness:.38}):
      new T.MeshBasicMaterial({color:tint,side:T.DoubleSide,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
    const node=new T.Mesh(geometry,material);
    group.add(node);
    return node;
  }
  part(new T.TorusGeometry(1.81,.23,8,36),0x443656);
  part(new T.TorusGeometry(1.58,.085,8,64),color,.96);
  part(new T.TorusGeometry(2.04,.035,8,64),color,.82);
  const swirl=part(new T.CircleGeometry(1.56,64),color,.28);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const jewel=part(new T.OctahedronGeometry(.16),color,.92);
    jewel.position.set(Math.sin(a)*1.82,Math.cos(a)*1.82,.23);
    jewel.rotation.z=-a;
    jewel.scale.y=1.6;
  }
  for(let i=0;i<4;i++){
    const arc=part(new T.TorusGeometry(.65+i*.24,.028,6,36,4.1),color,.7);
    arc.position.z=.06;
    swirl.add(arc);
    arc.rotation.z=i*1.7;
  }
  return {group,swirl};
}

export function drawMap(canvas,player,yaw,boxes,doors,foes,remaining){
  const ctx=canvas.getContext('2d');
  ctx.setTransform(6,0,0,6,180,180);
  ctx.clearRect(-30,-30,60,60);
  function dot(p,r,color){
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(p.x,p.z,r,0,Math.PI*2);
    ctx.fill();
  }
  dot({x:0,z:0},29,'#161128df');
  ctx.fillStyle='#998cac';
  for(const {bounds:{min,max}} of boxes)ctx.fillRect(min.x,min.z,max.x-min.x,max.z-min.z);
  for(const f of foes){
    const post=f.sentry;
    if(post&&!post.landing){
      ctx.save();
      ctx.translate(post.anchor.x,post.anchor.z);
      ctx.rotate(Math.atan2(post.dz,post.dx));
      ctx.fillStyle=post.high?'#ffd581':'#ff9177';
      ctx.beginPath();
      ctx.moveTo(1.85,0);
      ctx.lineTo(-.85,1.05);
      ctx.lineTo(-.85,-1.05);
      ctx.fill();
      ctx.restore();
    }else dot(f.body.position,f.boss?1.15:.7,'#ff7967');
  }
  for(const door of doors){
    dot(door.from,1.75,door.tint);
    dot(door.from,1,remaining>0?'#726478':'#151027');
  }
  ctx.save();
  ctx.translate(player.x,player.z);
  ctx.rotate(-yaw);
  ctx.fillStyle='#fff4b5';
  ctx.beginPath();
  ctx.moveTo(0,-2.25);ctx.lineTo(1.4,1.5);ctx.lineTo(0,.9);ctx.lineTo(-1.4,1.5);
  ctx.fill();
  ctx.restore();
}
