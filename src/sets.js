import * as T from 'three';
import {timeSpirit} from './time-spirit.js';
import {bonuses} from './set-info.js';
import {part,ring,drop,knight,vines,flames,stream} from './set-art.js';

const V=T.Vector3,tau=2*Math.PI;
const pos=f=>f.body.position;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const nearest=(p,foes)=>foes.reduce((best,f)=>!best||p.distanceToSquared(pos(f))<p.distanceToSquared(pos(best))?f:best,null);
const resistance=f=>f.boss?.5:1;
const angle=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const seconds=n=>Math.max(0,n).toFixed(1)+' 秒';

export function bestArc(p,foes){
  const group=foes.filter(f=>distance(p,pos(f))<=6);
  let best=[],yaw=0;
  for(const enemy of group){
    const start=angle(p,pos(enemy));
    const targets=group.filter(f=>(angle(p,pos(f))-start+tau)%tau<=tau/3+1e-7);
    if(targets.length>best.length){
      best=targets;
      yaw=start+Math.max(...best.map(f=>(angle(p,pos(f))-start+tau)%tau))/2;
    }
  }
  return {targets:best,yaw};
}

export function setupSets({scene,camera,player,foes,terrain,game,heal,hit,notify,gestureMode=()=>false,bound}){
  const root=new T.Group();
  root.name='School effects';
  scene.add(root);
  const status=document.getElementById('setStatus');
  let key,clock,guard,guardAt,armor,armorAt,suit,orbs,regen,charges,reload,dodged;
  let stop,buff,fireHits;
  const used=new Set(),effects=[],crystals=[];
  function group(p){
    const g=new T.Group();root.add(g);
    if(p)g.position.copy(p);
    return g;
  }
  function effect(duration,draw,p){
    const g=group(p);
    effects.push({g,duration,age:0,draw});
    return g;
  }
  function expand(p,r,c,d=.5){
    const g=effect(d,t=>{m.scale.setScalar(.02+t*r);m.material.opacity=1-t;},p);
    const m=ring(g,1,c,.016);
  }
  function feet(p){
    return new V(p.x,terrain.heightAt(p.x,p.z)+.09,p.z);
  }
  function push(f,origin,length){
    if(f.immovable||!foes.includes(f))return;
    const p=pos(f),dir=p.clone().sub(origin).setY(0);
    if(dir.lengthSq()<.001)dir.z=-1;
    dir.setLength(length*(key==='earth'?1:resistance(f))*(1+.15*(f.auraStacks?.earth?.n??0))/10);
    for(let i=0;i<10;i++)terrain.move(p,dir,f.collisionBase??0,f.collisionRadius??.45);
    const r=Math.hypot(p.x,p.z);
    if(r>bound()-1){p.x*=(bound()-1)/r;p.z*=(bound()-1)/r;}
  }
  function critical(f,damage,rolls){
    if(key!=='earth'||!rolls||rolls.has(f))return;
    rolls.add(f);
    if(Math.random()>=.5)return;
    const ndc=pos(f).clone().project(camera);
    const node=document.createElement('span');
    node.className='critical-hit';
    node.textContent='✦ '+Number(damage.toFixed(1));
    node.style.left=(ndc.x+1)*50+'%';node.style.top=(1-ndc.y)*50+'%';
    document.body.append(node);
    node.animate([{transform:'scale(.65)'},{transform:'translateY(-24px) scale(1.3)',offset:.3},
      {transform:'translateY(-76px)',opacity:0}],780).onfinish=()=>node.remove();
    push(f,player,2.5);
    if(!(f.critReady>game.clock)){
      f.critReady=game.clock+2.5;
      f.earthUntil=Math.max(f.earthUntil||0,game.clock+1.5);
    }
    return true;
  }
  function summon(){
    const body=group(feet(player));
    for(let i=0;i<16;i++){
      const p=player.clone().add(new V(1.8*Math.cos(i*2.4),0,1.8*Math.sin(i*2.4)));
      if(Math.hypot(p.x,p.z)<bound()-1&&terrain.canOccupy(p,0,.52,0)){body.position.copy(feet(p));break;}
    }
    guard={body,sword:knight(body),hp:250,position:body.position.clone(),next:clock+5};
    guard.position.y+=1.56;
    guardAt=clock+40;
    expand(body.position,3,0xffcc43);
  }
  function hitGuard(amount){
    if(!guard)return;
    guard.hp-=amount;
    if(guard.hp>0)return;
    const p=guard.body.position.clone();
    drop(guard.body);guard=null;
    expand(p,6,0xffa125);
    for(const f of [...foes])if(distance(pos(f),p)<=6)hit(f,70,key);
    if(clock>=guardAt)summon();
  }
  function patrol(dt){
    if(!guard){if(clock>=guardAt)summon();return;}
    const p=guard.body.position,target=nearest(p,foes);
    if(!target)return;
    const to=pos(target);
    if(distance(to,p)>3.3){
      const dir=to.clone().sub(p).setY(0).normalize();
      terrain.steer(p,dir,4.6*dt,p.y-.09,.48,1);
      p.y=terrain.heightAt(p.x,p.z)+.09;
    }
    guard.position.copy(p);guard.position.y+=1.56;
    const arc=bestArc(p,foes);
    const left=guard.next-clock;
    if(left<4.55)guard.body.rotation.y=arc.targets.length?arc.yaw:angle(p,to);
    guard.sword.rotation.y=left<.55?-1.1*(1-left/.55):left>4.55?Math.sin((5-left)*Math.PI/.45)*1.1:0;
    guard.sword.rotation.x=-.27*Math.max(0,1-left/.55);
    if(left>0)return;
    guard.next=clock+5;
    const slash=effect(.42,t=>{arcMesh.material.opacity=.7*(1-t);},p);
    const arcMesh=part(slash,new T.RingGeometry(.3,6,36,1,Math.PI/6,tau/3),0xffbe35,0,.62,0,true);
    arcMesh.rotation.x=Math.PI/2;slash.rotation.y=arc.yaw;
    for(const f of arc.targets){hit(f,70,key);push(f,p,3);}
  }
  function reflect(damage,f){
    if(key!=='wood'||armor<=0)return damage;
    const overflow=Math.max(0,damage-armor);
    armor=Math.max(0,armor-damage);
    if(foes.includes(f)){
      const a=player.clone().add(new V(0,-.6,0)),b=pos(f).clone();
      const path=new T.CatmullRomCurve3([a,a.clone().lerp(b,.35).add(new V(.42,.76,0)),a.clone().lerp(b,.72).add(new V(-.38,.15,0)),b]);
      const whip=effect(.43,t=>{lash.geometry.setDrawRange(0,Math.floor(Math.min(1,t*3)*32)*36);lash.material.opacity=1-t*t;});
      const lash=part(whip,new T.TubeGeometry(path,32,.078,6),0x76ff57,0,0,0,true);
      for(let i=1;i<8;i++)part(whip,new T.ConeGeometry(.07,.32,5),0x93f538,...path.getPoint(i/8).toArray()).rotation.z=i;
      hit(f,damage,key);
    }
    return overflow;
  }
  function crystal(p){
    if(key!=='water')return;
    const g=group(feet(p));
    const gem=part(g,new T.OctahedronGeometry(.32),0x58dfff,0,.6,0,true);
    gem.scale.y=1.8;
    ring(g,.4,0x57efff,.018);
    crystals.push({g,gem,ttl:15});
  }
  function water(dt){
    if(clock>=regen){heal(5);regen+=5;}
    for(let i=crystals.length-1;i>=0;i--){
      const item=crystals[i],p=item.g.position;
      item.g.rotation.y+=dt*2;item.gem.position.y=.6+.13*Math.sin(clock*4);
      if(!foes.length)continue;
      item.ttl-=dt;
      const picked=distance(player,p)<1.5 && Math.abs(player.y-p.y-1.56)<1.8;
      if(!picked&&item.ttl>0)continue;
      drop(item.g);crystals.splice(i,1);
      if(!picked)continue;
      const a=player.clone().add(new V(0,-.62,0));
      const dir=pos(nearest(a,foes)).clone().sub(a).normalize();
      if(!dir.lengthSq())dir.z=-1;
      const length=terrain.distanceToCover(a,dir,2*bound()+2);
      const jet=effect(.56,t=>{jet.scale.z=Math.min(1,t*6);jet.scale.x=jet.scale.y=1-t*t;});
      stream(jet,a,a.clone().addScaledVector(dir,length),0x35baff,.8);
      for(const f of [...foes]){
        const delta=pos(f).clone().sub(a),along=delta.dot(dir);
        if(along>=0 && along<=length && delta.addScaledVector(dir,-along).length()<=.8+(f.collisionRadius??.44)
          && !terrain.blocks(a,pos(f)))hit(f,20,key);
      }
    }
  }
  function burn(){
    for(const [i,orb] of orbs.entries()){
      const yaw=clock*Math.PI+i*tau/3;
      orb.position.copy(player);orb.position.y+=-.64+.13*Math.sin(yaw*2);
      orb.rotation.y=yaw;
      const center=orb.position.clone().add(new V(1.8*Math.sin(yaw),0,1.8*Math.cos(yaw)));
      for(const f of [...foes]){
        if(clock<(fireHits.get(f)??0)||distance(center,pos(f))>.42+(f.collisionRadius??.44)||Math.abs(center.y-pos(f).y)>1.5)continue;
        fireHits.set(f,clock+2);hit(f,25,key);
      }
    }
  }
  function evade(){
    if(key!=='earth'||dodged||!charges)return;
    dodged=true;
    if(!--charges)reload=clock+15;
    const p=feet(player),struck=new Set(),reach=bound()+Math.hypot(p.x,p.z)+1;
    const wave=effect(1,t=>{
      rim.scale.setScalar(.01+reach*t);
      rim.material.opacity=1-.65*t;
      for(const f of [...foes]){
        if(struck.has(f)||distance(pos(f),p)>reach*t)continue;
        struck.add(f);
        const rocks=effect(.65,u=>{rocks.position.y=base+Math.sin(u*Math.PI)*.78;rocks.scale.setScalar(1-u*u);rocks.rotation.y=u;},feet(pos(f)));
        const base=rocks.position.y;
        for(let j=0;j<9;j++)part(rocks,new T.DodecahedronGeometry(.14+Math.random()*.25),j%2?0xa87246:0xd59659,.68*Math.sin(j*2.4),Math.random()*.5,.68*Math.cos(j*2.4));
        f.quakeUntil=game.clock+3;hit(f,20,key);push(f,p,2);
      }
    },p);
    const rim=ring(wave,1,0xf3a14b,.012);
  }

  function beginStop(locked){
    if(stop||key!=='otherworld'||used.size<6||!foes.length)return false;
    const target=foes.includes(locked)?locked:nearest(player,foes);
    const spirit=group(player);
    const {dial,animate}=timeSpirit(spirit);
    stop={root,caster:player.clone(),elapsed:0,target,spirit,dial,animate,remaining:foes.every(f=>f.boss)?5:10,marked:new Set(),knives:[],cooldown:0};
    used.clear();
    notify('時間支配者 · '+knifeHint()+' · 技能照常施放');
    return true;
  }
  function focus(direction=0){
    if(!foes.includes(stop.target)){
      stop.target=nearest(player,foes.filter(f=>!stop.marked.has(f)))??nearest(player,foes);
    }
    if(direction&&foes.length>1){
      const origin=angle(player,pos(stop.target));
      const arc=f=>(direction*(origin-angle(player,pos(f)))+tau)%tau;
      stop.target=foes.filter(f=>f!==stop.target).sort((a,b)=>arc(a)-arc(b))[0];
    }
    return stop.target;
  }
  function knifeHint(){return gestureMode()?'🤙 維持拇指＋小指連投':'F 投刀';}
  function throwKnife(){
    if(!stop||!foes.length||stop.flight||stop.cooldown>0)return;
    const current=focus();
    const victim=stop.marked.has(current)?nearest(pos(current),foes.filter(f=>!stop.marked.has(f))):current;
    if(!victim)return;
    const blade=group(player);blade.position.y-=.35;
    const tip=part(blade,new T.OctahedronGeometry(1),0xeafaff,0,0,.21,true);
    tip.scale.set(.085,.04,.43);
    part(blade,new T.BoxGeometry(.26,.06,.066),0xffb925,0,0,-.12);
    part(blade,new T.BoxGeometry(.07,.07,.29),0x7c3b22,0,0,-.24);
    part(blade,new T.ConeGeometry(.046,1.04,6),0xffd04e,0,0,-.72,true).rotation.x=-Math.PI/2;
    blade.lookAt(pos(victim));
    stop.flight={victim,blade,start:blade.position.clone(),age:0};
    stop.knives.push(blade);
    stop.cooldown=.30;
  }
  function endStop(settle){
    if(!stop)return;
    const old=stop;stop=null;
    drop(old.spirit);
    old.knives.forEach(drop);
    if(!settle)return;
    buff=clock+10;
    for(const f of old.marked)if(foes.includes(f))hit(f,100,key);
    expand(feet(player),9,0xffd842);
  }
  function frozenStep(dt){
    if(!foes.length){endStop(true);hud();return;}
    focus();
    stop.elapsed+=dt;
    stop.remaining-=dt;
    stop.cooldown-=dt;
    stop.spirit.position.copy(player).add(new V(.84,-1.15,.55));
    stop.spirit.lookAt(pos(stop.target).x,stop.spirit.position.y,pos(stop.target).z);
    stop.animate(stop.elapsed);
    if(stop.flight){
      const k=stop.flight,f=k.victim;
      k.age+=dt;
      k.blade.position.lerpVectors(k.start,pos(f),Math.min(1,k.age/.17));
      if(k.age>=.17){
        if(foes.includes(f))stop.marked.add(f);
        stop.flight=null;
        const next=nearest(pos(f),foes.filter(enemy=>!stop.marked.has(enemy)));
        if(next)stop.target=next;
      }
    }
    if(!stop.target||stop.remaining<=0)endStop(true);
    hud();
  }
  function hud(){
    status.hidden=!key;
    if(!key)return;
    let detail='';
    if(key==='metal')detail='守衛 '+(guard?guard.hp+' / 250':'陣亡')+' · '+(clock>=guardAt?'可再生':seconds(guardAt-clock));
    if(key==='wood')detail='藤甲 '+Math.ceil(armor)+' / 100 · '+seconds(armorAt-clock);
    if(key==='water')detail='回復 '+seconds(regen-clock)+' · 冰晶 '+crystals.length;
    if(key==='fire')detail='火球 3 / 3 · 環繞中';
    if(key==='earth')detail='震波 '+charges+' / 3'+(charges?'':' · '+seconds(reload-clock));
    if(key==='otherworld'){
      detail=stop?'時停 '+seconds(stop.remaining)+' · '+knifeHint():
        used.size===6?'時停就緒 · 使用普通招式':Array.from({length:6},(_,i)=>used.has(i+1)?'✓':i+1).join('  ');
      if(buff>clock)detail+=' · 強化 '+seconds(buff-clock);
    }
    const next=bonuses[key][0]+'\n'+detail;
    if(status.textContent!==next)status.textContent=next;
  }
  function reset(school){
    endStop(false);
    for(const child of [...root.children])drop(child);
    if(guard)guard.hp=0;
    effects.length=crystals.length=0;
    key=school;guard=null;clock=buff=0;
    armor=100;armorAt=25;regen=5;charges=3;reload=0;dodged=false;
    fireHits=new WeakMap();used.clear();
    if(key==='metal')summon();
    if(key==='wood'){suit=group(feet(player));vines(suit);}
    if(key==='fire')orbs=flames(root);
    hud();
  }
  function update(dt){
    if(!key)return;
    clock+=dt;
    if(key==='metal')patrol(dt);
    if(key==='wood'){
      armor=Math.max(0,armor-7*dt);
      if(clock>=armorAt){armorAt+=25;armor=100;}
      suit.position.copy(player);suit.position.y-=1.65;
      suit.rotation.y=.12*Math.sin(clock*2);
      suit.scale.y=Math.min(1,.1+armor*.08,(clock+25-armorAt)*4+.1);
      suit.visible=armor>0;
      suit.children.forEach((m,i)=>{if(m.geometry.type==='OctahedronGeometry')m.visible=i%7<armor*.07;});
    }
    if(key==='water')water(dt);
    if(key==='fire')burn();
    if(key==='earth'&&!charges&&clock>=reload)charges=3;
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i];e.age+=dt;
      e.draw(Math.min(1,e.age/e.duration));
      if(e.age>=e.duration){drop(e.g);effects.splice(i,1);}
    }
    hud();
  }
  return {reset,update,critical,crystal,evade,hitGuard,beginStop,focus,throwKnife,frozenStep,
    get hasCrystal(){return crystals.length>0;},
    get school(){return key;},
    get guardPosition(){return guard?.position;},
    get stop(){return stop;},
    get speed(){return key==='metal'?1.4:buff>clock?1.2:1;},
    get attack(){return key==='fire'?.30:buff>clock?.20:0;},
    receive(amount,f){return reflect(amount,f)*(key==='wood'?.5:key==='fire'?.65:buff>clock?.8:1);},
    guardFor:f=>guard&&distance(pos(f),guard.position)<=30?guard:null,
    ordinary(slot){if(key==='otherworld')used.add(slot);},
    dodge(){dodged=false;},
  };
}
