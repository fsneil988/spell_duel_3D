import {tower,magma} from './forge-art.js';
import {masonry,arch,drawMap} from './arena-details.js';
import * as T from 'three';
import {colors} from './elements.js';

const V=T.Vector3;
const pos=f=>f.body.position;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const pick=list=>list[Math.floor(Math.random()*list.length)];
const labels={metal:'⚡',wood:'🪵',water:'❄️',fire:'🔥',earth:'🪨'};
const tau=Math.PI*2;
const polar=(a,r)=>new V(Math.sin(a)*r,0,Math.cos(a)*r);
const amber=0xffcb45,red=0xff364c,green=0x53ffa7;
function dispose(node){
  node.removeFromParent();
  node.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose();});
}
export function battlefield({scene,camera,player,foes,terrain,obstacles,game,notify,hit,harm,spawn,shots,remove,warp,pools,move}){
  const root=new T.Group();
  scene.add(root);
  const tags=new Map(),props=[],boxes=[],ice=[],doors=[],zones=[],animations=[],pads=[];
  const mazeWalls=[];
  const map=document.createElement('canvas');
  map.width=map.height=360;
  map.id='mazeMap';
  map.hidden=true;
  map.setAttribute('aria-label','迷宮地圖 · 同色圓圈相通，箭頭代表你，紅點代表敵人');
  document.getElementById('hud').append(map);
  const status=document.createElement('div');
  status.id='eventStatus';
  document.getElementById('hud').append(status);
  let run,stage,t,phase,limit,damageLog,boundary,nextIce,nextBolt,nextRise,nextCharge,nextWave,nextDoom,nextSpawn,nextStorm;
  let goblin,portalReady,invincible,slow,slide=new V(),lava,hotUntil,lastTick,charge,iceBrake,warning;
  function mesh(shape,color,p,alpha=1){
    const object=new T.Mesh(shape,new T.MeshBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,side:T.DoubleSide}));
    object.position.copy(p);
    root.add(object);
    return object;
  }
  function floor(p){return terrain.heightAt(p.x,p.z);}
  function disk(p,r,color,alpha=.22){
    const at=new V(p.x,floor(p)+.09,p.z);
    const node=mesh(new T.CircleGeometry(r,64),color,at,alpha);
    node.rotation.x=-Math.PI/2;
    const edge=new T.Mesh(new T.RingGeometry(r*.965,r,64),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    node.add(edge);
    return node;
  }
  function area(p,r,duration,color){
    const node=disk(p,r,color);
    animations.push({node,duration,age:0});
  }
  function visual(p,color,r,end){
    // Element-specific particles share a single draw call per impact.
    if(!end&&Object.values(colors).includes(color)){
      const points=[];
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        const q=polar(a,i%2?.42:.72);
        if(color===colors.wood)q.multiplyScalar(Math.abs(Math.sin(3*a)));
        q.y=color===colors.fire?Math.random()*1.5:color===colors.earth?Math.random()*.45:Math.sin(a*4)*.22;
        points.push(q);
      }
      const sparks=new T.Points(new T.BufferGeometry().setFromPoints(points),
        new T.PointsMaterial({color,size:.12,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      sparks.position.copy(p);
      root.add(sparks);
      animations.push({node:sparks,age:0,duration:.46,expand:true});
    }
    const ring=mesh(new T.TorusGeometry(r,.038,6,48),color,p,.9);
    ring.rotation.x=Math.PI/2;
    animations.push({node:ring,age:0,duration:.46,expand:true});
    if(end){
      const pts=[p.clone()];
      for(let i=1;i<8;i++)pts.push(p.clone().lerp(end,i/8).add(new V(Math.random()-.5,Math.random()-.5,0)));
      pts.push(end.clone());
      const bolt=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.065,5),color,p.clone().setScalar(0),.95);
      animations.push({node:bolt,age:0,duration:.32});
    }
  }
  function box(x,z,w,d,h,color,walk=false){
    const p=new V(x,h/2,z);
    const node=mesh(new T.BoxGeometry(w,h,d),color,p);
    node.material.dispose();
    node.material=new T.MeshStandardMaterial({color,roughness:.74,metalness:.14});
    masonry(node,w,h,d,walk,stage);
    const bounds=new T.Box3().setFromCenterAndSize(p,new V(w,h,d));
    terrain.add(bounds,walk);
    obstacles.push(bounds);
    const item={node,bounds,walk};
    boxes.push(item);
    return item;
  }
  function dropBox(item){
    terrain.remove(item.bounds,item.walk);
    const i=obstacles.indexOf(item.bounds);
    if(i>=0)obstacles.splice(i,1);
    boxes.splice(boxes.indexOf(item),1);
    dispose(item.node);
  }
  function prop(kind,p,color,hp){
    const column=kind==='柱';
    const item=column?box(p.x,p.z,2,2,5,0x675a87):null;
    const node=item?.node??(kind==='寶箱'
      ?mesh(new T.BoxGeometry(1.6,1.2,1.3),color,new V(p.x,1.4,p.z))
      :tower(kind,p,color));
    if(!node.parent)root.add(node);
    const base=disk(p,1.65,color);
    const f={kind,body:node,item,base,hp,maxHp:hp,color,prop:true,type:{name:kind},collisionRadius:1};
    props.push(f);
    return f;
  }
  function breakable(f,n){
    if(!props.includes(f))return;
    f.hp-=n;
    visual(pos(f),f.color,1);
    if(f.hp>0)return;
    props.splice(props.indexOf(f),1);
    dispose(f.base);
    if(f.item)dropBox(f.item);else dispose(f.body);
    if(f.kind==='柱'){
      visual(pos(f),amber,4);
      for(const enemy of [...foes])if(gap(pos(enemy),pos(f))<=4)hit(enemy,40);
      for(let i=0;i<8;i++){
        const rock=mesh(new T.DodecahedronGeometry(.23+Math.random()*.3),0x776589,pos(f).clone().add(polar(i,1.3)));
        rock.position.y=.13;
      }
    }else if(f.kind==='寶箱'){
      run.free=true;
      notify('遺失的卷軸 · 下次選卡可免費刷新一次');
    }else run.broken.add(f.kind);
  }
  function strike(p,n,r=1.6,enemy=false){
    for(const f of [...props])if((!enemy||f.item)&&gap(pos(f),p)<=r+.95)breakable(f,n);
  }
  function altar(i){
    prop(['力量','守護','雷霆'][i],new V([-11,11,0][i],0,[3,3,-16][i]),[red,0x539bff,0xc670ff][i],180);
  }
  function has(kind){return props.some(f=>f.kind===kind);}
  function reset(current,index){
    for(const item of [...boxes])dropBox(item);
    for(const o of [...root.children])dispose(o);
    for(const node of tags.values())node.remove();
    tags.clear();
    for(const list of [props,ice,doors,zones,animations,pads,mazeWalls])list.length=0;
    status.textContent='';
    run=current;
    stage=run&&!run.lesson?index:-1;
    t=phase=portalReady=invincible=slow=hotUntil=lastTick=iceBrake=0;
    limit=29;damageLog={};warning='';
    charge=goblin=boundary=lava=null;
    slide.setScalar(0);
    nextIce=13;nextBolt=3.5;nextRise=9;nextCharge=7;
    nextWave=nextDoom=nextSpawn=nextStorm=Infinity;
    if(stage===4||stage===9){
      const count=stage===4?6:4;
      for(let i=0;i<count;i++)prop('柱',polar((i+.5)*tau/count,11),amber,150);
    }
    map.hidden=stage!==5;
    if(stage===5){
      const pattern=pick([-1,0,1]);
      const wall=(x,z,w,d)=>mazeWalls.push(box(x,z,w,d,4.5,0x302943));
      for(const side of [-1,1]){
        // Staggered central passages, with open routes around both ends.
        wall(6*side,3*side,1,12);
        wall(9*side,9*side,7,1);
        wall(11*side,-6*side,1,10);
        wall(7*side,-16*side,10,1);
        wall(-1*side,6*side,6,1);
        wall((15+pattern)*side,0,1,5);
        for(const sign of [-1,1]){
          // Closed backs and side walls leave a single entrance toward the middle.
          wall(19*side,13*sign,8,1);
          for(const x of [15.5,22.5])wall(x*side,9*sign,1,8);
        }
        const a=new V(19*side,0,10),b=new V(-19*side,0,-10);
        const color=side>0?0x55edff:0xff77ea;
        for(const [from,to] of [[a,b],[b,a]]){
          const {group,swirl}=arch(root,from,color);
          if(from.z>0)group.rotation.y=Math.PI;
          doors.push({from,to,group,swirl,pad:disk(from,1.65,color),tint:'#'+color.toString(16)});
        }
      }
    }
    if(stage===6){
      for(const s of [-1,1]){
        box(16*s,-4,8,12,3.2,0x8cc6e6,true);
        for(let i=0;i<16;i++)box((4.25+i*.5)*s,-4,.51,6,.2*(i+1),0x90b5cc,true);
        for(const z of [6,-15])ice.push({node:disk(new V(8*s,0,z),5.5,0x80ddff,.45),until:0});
      }
    }
    if(stage===7){
      const height=2.1;
      box(0,0,11,11,height,0x463e58,true);
      for(const s of [-1,1]){
        box(17*s,0,7,9,height,0x463e58,true);
        box(0,17*s,9,7,height,0x463e58,true);
        box(9.5*s,0,8,3.6,height,0x745455,true);
        box(0,9.5*s,3.6,8,height,0x745455,true);
        for(let i=0;i<10;i++){
          const distance=5.5+(i+.5)*.5;
          const rise=height*(10-i)/10;
          box(distance*s,3.6,.5,3.2,rise,0x745455,true);
          box(-3.6,distance*s,3.2,.5,rise,0x745455,true);
        }
      }
      lava=magma();
      root.add(lava);
    }
    if(stage===8){run.broken=new Set();for(let i=0;i<3;i++)altar(i);}
    if(run?.event==='scroll')prop('寶箱',new V(0,0,8),amber,40);
  }
  function start(){
    if(run?.event==='gold'){
      goblin=spawn('blade',0,7,'goblinBlade');
      if(goblin){
        goblin.flee=true;
        goblin.hp=goblin.maxHp=55;
        goblin.body.traverse(o=>{if(o.material?.color)o.material.color.setHex(amber);});
      }
    }
  }
  function dead(f){
    if(f===goblin){
      run.points+=2;goblin=null;
      notify('黃金哥布林 · +2 點');
    }
    if(stage===5&&f.boss)for(const other of foes)if(other!==f&&other.boss)other.enraged=true;
    if(stage===9&&f.boss){
      f.ramming=false;
      nextWave=nextDoom=nextSpawn=nextStorm=Infinity;
      charge=null;
    }
  }
  function transition(f,next){
    f.ramming=false;
    phase=next;
    charge=null;
    if(boundary)dispose(boundary);
    limit=29*(phase===2?.8:.65);
    boundary=mesh(new T.RingGeometry(limit,30,96),red,new V(0,.1,0),.45);
    boundary.rotation.x=-Math.PI/2;
    nextSpawn=nextStorm=Infinity;
    if(phase===2){
      nextSpawn=t+15;nextStorm=t+18;
      notify('第二階段 · 戰場收縮，注意召兵與災害');
    }else{
      f.enraged=true;
      nextDoom=t+16;nextWave=t+5;
      pools.reset(limit,3);
      notify('第三階段 · 跳過震波，進入綠圈');
    }
  }
  function clearMaze(){
    // Leave temporary spell walls and other battlefield effects intact.
    for(const wall of mazeWalls)dropBox(wall);
    mazeWalls.length=0;
    for(const {group,pad} of doors){
      dispose(group);
      dispose(pad);
    }
    doors.length=0;
    portalReady=invincible=0;
    map.hidden=true;
  }
  function bosses(list){
    if(stage===8){
      const lost=[0,1,2].filter(i=>!has(['力量','守護','雷霆'][i]));
      if(lost.length)altar(pick(lost));
    }
    phase=1;nextCharge=t+6;
    if(stage===9&&run.phase>1){
      list[0].hp=list[0].maxHp*(run.phase===2?.7:.35);
      transition(list[0],run.phase);
    }
  }
  function phaseDamage(f,execution){
    if(stage!==9||!f.boss||phase>=3)return;
    const threshold=f.maxHp*(phase===1?.7:.35);
    if(execution||f.hp<=threshold){
      f.hp=threshold;
      transition(f,phase+1);
    }
  }
  function thermal(k,p,r){
    if(k==='fire')for(const patch of ice)if(gap(p,patch.node.position)<5.5+r)patch.until=t+6;
    if(k==='water')for(const zone of zones){
      if(zone.type==='熔岩'&&gap(p,zone.p)<r+zone.r){
        zone.cooled=true;
        zone.node.visible=false;
        area(zone.p,zone.r,5,0xb9edff);
      }
    }
    if(stage===7&&k==='water'&&hotUntil>t&&floor(p)<.15){
      const node=disk(p,2.6,0xb9edff,.96);
      node.position.y=.18;
      pads.push({node,end:t+5});
    }
  }
  function wall(p){
    if(gap(player,p)<2.5)p=player.clone().add(new V(0,0,-3));
    if(foes.some(f=>gap(pos(f),p)<2.4)){
      const dir=p.clone().sub(player).setY(0).normalize();
      p=p.clone().addScaledVector(dir,-2.5);
    }
    if(gap(player,p)<1.5||foes.some(f=>gap(pos(f),p)<1.3))return;
    const longX=Math.abs(p.z-player.z)>Math.abs(p.x-player.x);
    const item=box(p.x,p.z,longX?4:.6,longX ? .6 : 4,2.7,0xbe915b);
    item.end=t+4;
  }
  function hazard(type,p,r,delay,n){
    const node=disk(p,r,amber);
    zones.push({type,p:p.clone(),r,node,due:t+delay,n});
  }
  function safe(p,feet=floor(p)){
    return pads.some(a=>gap(a.node.position,p)<2.6)||feet>=lava.position.y;
  }
  function avoid(f,dt){
    if(f.frozenUntil>game.clock||f.rootUntil>game.clock||charge?.f===f&&charge.started)return;
    if(f.modelId==='tigerChampion'&&f.plan)return;
    // A raised deck needs a jump. Walking into its side cannot clear the lip.
    if(stage===7&&f.modelId==='tigerChampion'&&lava.position.y>0&&!safe(pos(f))&&!f.escape){
      const start=pos(f).clone();
      const end=start.clone();
      if(Math.abs(end.x)<Math.abs(end.z)){
        end.x=0;
        end.z=T.MathUtils.clamp(end.z,-19,19);
      }else{
        end.z=0;
        end.x=T.MathUtils.clamp(end.x,-19,19);
      }
      end.y=floor(end)+f.type.height;
      f.escape={start,end,age:0};
    }
    if(f.escape){
      const leap=f.escape;
      leap.age+=dt;
      const fraction=Math.min(1,leap.age/.85);
      pos(f).lerpVectors(leap.start,leap.end,fraction);
      pos(f).y+=4*Math.sin(fraction*Math.PI);
      f.evading=true;
      if(fraction===1)f.escape=null;
      return;
    }
    const p=pos(f);
    const paths=[];
    for(const shot of shots){
      // Fast wind blades outrun predictive dodging. Physical collision still applies.
      if(shot.id==='gust')continue;
      const a=shot.visual.group.position;
      const dir=shot.velocity.clone().normalize();
      const along=p.clone().sub(a).dot(dir);
      if(along<2||along>shot.velocity.length()*.45)continue;
      const target=a.clone().addScaledVector(dir,along);
      if(gap(p,target)<1.4)paths.push(target);
    }
    const danger=q=>{
      let score=0;
      for(const point of paths)score+=Math.max(0,1.6-gap(q,point));
      for(const prop of props)if(prop.item&&prop.hp<55)score+=Math.max(0,4.5-gap(q,pos(prop)));
      for(const z of zones){
        const dist=gap(q,z.p);
        if(z.type==='doom')continue;
        score+=Math.max(0,z.r+1.5-dist);
      }
      if(lava&&lava.position.y>0&&!safe(q)){
        const x=Math.abs(q.x),z=Math.abs(q.z);
        score+=Math.min(Math.hypot(x,Math.max(0,z-19)),Math.hypot(z,Math.max(0,x-19)))+1;
      }
      if(gap(q,new V())>limit-1)score+=10;
      return score;
    };
    let best=danger(p);
    if(!best)return;
    let step;
    for(let i=0;i<16;i++){
      const d=polar(tau*i/16,1);
      const q=p.clone().add(d);
      if(!terrain.canOccupy(q,f.collisionBase??0,f.collisionRadius,.25))continue;
      const score=danger(q);
      if(score<best){best=score;step=d;}
    }
    if(step){
      terrain.move(p,step.multiplyScalar(6*dt*(f.elementSpeed??1)),f.collisionBase,f.collisionRadius);
      f.evading=true;
    }
  }
  function disaster(kind){
    hazard(kind,player,kind==='雷擊'?2.6:4,2,kind==='冰錐'?10:18);
    for(let i=0;i<4;i++)hazard(kind,polar(Math.random()*tau,Math.random()*(limit-4)),3.2,2,kind==='冰錐'?10:18);
  }
  function hazards(dt,boss){
    if(stage===6&&t>=nextIce){nextIce+=15;disaster('冰錐');}
    if(stage===8&&has('雷霆')&&t>=nextBolt){nextBolt=t+5;hazard('雷擊',player,2.7,1.5,18);}
    if(lava){
      if(t>=nextRise){hotUntil=t+8;nextRise+=12;}
      const remaining=hotUntil-t;
      lava.userData.animate(t,remaining);
      for(const pad of pads)pad.node.position.y=Math.max(.18,lava.position.y+.06);
      if(remaining>0&&remaining<=5&&lastTick<=t){
        lastTick=t+1;
        if(!safe(player,player.y-1.65)&&!move.airborne)harm(8);
        for(const f of [...foes])if(!f.escape&&!safe(pos(f),f.collisionBase))hit(f,8);
      }
    }
    if(boss&&stage===9){
      if(t>=nextSpawn){nextSpawn+=15;for(const x of [-6,6])spawn('blade',x,3,'blade');}
      if(t>=nextStorm){nextStorm+=20;disaster(pick(['冰錐','熔岩','雷擊','崩裂']));}
      if(t>=nextWave){
        nextWave=t+8;
        const wave=mesh(new T.RingGeometry(.8,1,72),amber,pos(boss).clone().setY(.17),.86);
        wave.rotation.x=-Math.PI/2;
        animations.push({node:wave,duration:3,age:0,wave:true});
      }
      if(t>=nextDoom){
        nextDoom+=20;
        const a=Math.random()*tau;
        const safeSpots=[polar(a,9),polar(a+Math.PI,9)];
        for(const p of safeSpots)area(p,4,4,green);
        zones.push({type:'doom',safeSpots,due:t+4,n:50,p:new V(),r:limit,node:disk(new V(),limit,red,.13)});
      }
    }
    for(const f of foes)if(f.boss){f.evading=false;avoid(f,dt);}
    for(let i=zones.length-1;i>=0;i--){
      const z=zones[i];
      if(z.cooled){zones.splice(i,1);dispose(z.node);continue;}
      if(z.due-t<.42){z.node.material.color.setHex(red);z.node.children[0].material.color.setHex(red);}
      if(z.due>t)continue;
      if(z.type==='熔岩'&&(z.ticks??0)<3){
        z.ticks=(z.ticks??0)+1;
        z.due+=1;
        z.n=8;
      }else{
        zones.splice(i,1);
        dispose(z.node);
      }
      if(z.safeSpots){
        if(!z.safeSpots.some(p=>gap(player,p)<=4))harm(z.n);
        continue;
      }
      if(z.type==='冰錐'){
        const spike=mesh(new T.ConeGeometry(.76,4.3,6),0xafeaff,z.p.clone().setY(floor(z.p)+1.6),.88);
        animations.push({node:spike,duration:.7,age:0});
      }else if(z.type==='崩裂'){
        for(let j=0;j<7;j++){
          const p=z.p.clone().add(polar(tau*j/7,1.65));
          const rock=mesh(new T.DodecahedronGeometry(.8),0xc3815c,p.setY(.4));
          animations.push({node:rock,duration:.8,age:0});
        }
      }
      visual(z.p,red,z.r,z.type==='雷擊'?z.p.clone().setY(9):null);
      if(gap(player,z.p)<=z.r){
        harm(z.n);
        if(z.type==='冰錐')slow=t+2;
      }
      for(const f of [...foes])if(gap(pos(f),z.p)<=z.r){
        if(z.type==='冰錐')f.chill=game.clock+2;
        hit(f,z.n);
      }
    }
  }
  function ram(boss,dt){
    if(!boss||!foes.includes(boss)||!(stage===4||stage===9&&phase===1))return;
    if(!charge&&t>=nextCharge&&!boss.plan&&boss.frozenUntil<=game.clock){
      const dir=player.clone().sub(pos(boss)).setY(0).normalize();
      charge={f:boss,dir,start:t+1.2,end:t+2.2};
      for(let i=1;i<=8;i++)area(pos(boss).clone().addScaledVector(dir,i*3),1.5,1.2,amber);
      nextCharge=t+12;
    }
    if(!charge)return;
    boss.ramming=true;
    if(t<charge.start)return;
    const p=pos(boss);
    charge.started=true;
    if(boss.frozenUntil<=game.clock||!boss.frozenUntil)terrain.move(p,charge.dir.clone().multiplyScalar(24*dt),boss.collisionBase,boss.collisionRadius);
    const pillar=props.find(f=>f.item&&gap(pos(f),p)<2.6);
    if(pillar){
      breakable(pillar,150);
      boss.earthUntil=game.clock+3;
    }
    if(!charge.hit&&gap(player,p)<2.1){harm(25);charge.hit=true;}
    if(pillar||t>=charge.end||Math.hypot(p.x,p.z)>limit-1){boss.ramming=false;charge=null;}
  }
  function update(dt,suspended=false){
    if(suspended){
      if(slow>t)slow+=dt;
      if(invincible>t)invincible+=dt;
    }
    t+=dt;
    for(const item of [...boxes])if(item.end<=t)dropBox(item);
    for(let i=pads.length-1;i>=0;i--)if(t>=pads[i].end)dispose(pads.splice(i,1)[0].node);
    for(let i=animations.length-1;i>=0;i--){
      const a=animations[i];
      a.age+=dt;
      if(a.expand){a.node.scale.setScalar(.2+a.age*2);a.node.material.opacity=1-a.age/a.duration;}
      if(a.wave){
        const r=a.age*14;
        a.node.scale.setScalar(r);
        if(!a.hit&&Math.abs(gap(a.node.position,player)-r)<.95){
          a.hit=true;
          if(!move.airborne)harm(20);
        }
      }
      if(a.age>=a.duration)dispose(animations.splice(i,1)[0].node);
    }
    if(!run||stage<0)return;
    const boss=foes.find(f=>f.boss);
    if(goblin){
      const p=pos(goblin);
      if(t>=15){remove(goblin);goblin=null;notify('哥布林逃走了');}
      else{
        const d=p.clone().sub(player).setY(0).normalize();
        if(Math.hypot(p.x,p.z)>23)d.set(-p.z,0,p.x).normalize().addScaledVector(p,-.02);
        terrain.move(p,d.multiplyScalar(dt*4.5),goblin.collisionBase,.48);
      }
    }
    for(const door of doors)if(!suspended&&t>=portalReady&&gap(player,door.from)<1.55){
      const exit=door.to.clone();
      exit.z-=Math.sign(exit.z)*5.35;
      if(!warp(exit.setY(1.65)))continue;
      camera.rotation.set(-.17,exit.z>0?0:Math.PI,0);
      portalReady=t+4;
      invincible=t+.5;
      break;
    }
    for(const patch of ice)patch.node.visible=patch.until<=t;
    for(const door of doors){
      door.swirl.rotation.z=t*1.5;
      door.swirl.material.opacity=portalReady>t ? .09 : .36+.12*Math.sin(t*4);
    }
    for(const f of props)f.body.userData.animate?.(t);
    if(run.hazards!==false)hazards(dt,boss);
    else for(const f of foes)if(f.boss){f.evading=false;avoid(f,dt);}
    ram(boss,dt);
    if(stage===9&&phase>1)for(const p of [player,...foes.map(pos)]){
      const distance=Math.hypot(p.x,p.z);
      if(distance>limit-.7){p.x*=(limit-.7)/distance;p.z*=(limit-.7)/distance;}
    }
    const z=zones.find(item=>item.safeSpots)??zones[0];
    warning=z?(z.type==='doom'?'毀滅 · 進入綠圈':z.type)+' '+Math.max(0,z.due-t).toFixed(1)+' 秒':'';
    if(hotUntil>t)warning=hotUntil-t>5?'熔岩上升 '+(hotUntil-t-5).toFixed(1)+' 秒':'熔岩 · 前往石橋';
    if(stage===9&&boss)warning='第 '+phase+' 階段　'+warning;
    if(goblin)warning='哥布林 '+Math.ceil(15-t)+' 秒';
    if(stage===5&&boss)warning=linked(boss)?'雙生羈絆 · 減傷 20%':boss.enraged?'狂怒 · 攻速 +20%':'羈絆解除';
    if(stage===5&&portalReady>t)warning+=" 傳送冷卻 "+Math.ceil(portalReady-t)+" 秒";
    if(run.developer){
      const stats=Object.entries(damageLog).map(([k,n])=>labels[k]+' '+Math.round(n)).join(' ');
      warning+=(warning?' ｜ ':'')+'元素傷害 '+(stats||'0');
    }
    if(status.textContent!==warning)status.textContent=warning;
  }
  function movement(input,dt,dodge){
    if(dodge)iceBrake=t+.45;
    if(t<iceBrake||!ice.some(i=>i.node.visible&&gap(player,i.node.position)<5.5)){
      slide.copy(input);return input;
    }
    return slide.lerp(input,1-Math.exp(-dt*2.6));
  }
  function linked(f){return stage===5&&f.boss&&foes.some(o=>o!==f&&o.boss&&gap(pos(f),pos(o))<8);}
  function draw(){
    if(mazeWalls.length)drawMap(map,player,camera.rotation.y,boxes,doors,foes,portalReady-t);
    const visible=new Set();
    for(const f of [...foes,...props]){
      const a=f.auraStacks??{};
      if(!f.prop&&!f.flee&&!Object.keys(a).length&&!(f.iceUntil>game.clock))continue;
      const p=pos(f).clone();
      p.y+=f.prop?(f.body.userData.animate?2.85:1.5):1.55;
      p.project(camera);
      if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)continue;
      visible.add(f);
      let node=tags.get(f);
      if(!node){
        node=document.createElement('div');node.className='elementTag';
        document.body.append(node);tags.set(f,node);
      }
      node.style.transform='translate(-50%,-100%) translate('+Math.round((1+p.x)*innerWidth/2)+'px,'+Math.round((1-p.y)*innerHeight/2)+'px)';
      const html=(f.prop?f.kind+' '+Math.ceil(f.hp):f.flee?'黃金哥布林':'')+
        (f.maxHp?'<i style="width:'+Math.max(0,Math.min(100,f.hp/f.maxHp*100))+'%"></i>':'')+
        (f.iceUntil>game.clock?'凍結 ':'')+Object.entries(a).map(([k,s])=>'<b style="color:#'+colors[k].toString(16)+';opacity:'+Math.min(1,Math.max(.3,s.until-game.clock))+'">'+labels[k]+s.n+'</b>').join(' ');
      if(node.dataset.html!==html){node.innerHTML=html;node.dataset.html=html;}
    }
    for(const [f,node] of tags)if(!visible.has(f)){node.remove();tags.delete(f);}
  }
  return {get edge(){return limit;},get maze(){return mazeWalls.length>0;},clearMaze,props,reset,start,update,draw,bosses,dead,phaseDamage,area,visual,thermal,wall,strike,movement,
    addDamage(k,n){damageLog[k]=(damageLog[k]??0)+n;},
    speed:()=> (slow>t?.7:1)*(1+(run?.haste??0)),
    protected:f=>f.portalShield>t,
    defense:f=>(has('守護')?.75:1)*(linked(f)?.8:1),
    attack:()=>invincible>t?0:has('力量')?1.25:1,
    reward:()=>stage===8&&run.broken.size<3?1:0};
}
