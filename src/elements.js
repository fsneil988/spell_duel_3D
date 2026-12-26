import * as T from 'three';

const lifetime={metal:6,wood:8,water:6,fire:5,earth:8};
export const colors={metal:0xffdb62,wood:0x70ea88,water:0x66dcff,fire:0xff653d,earth:0xe1ad70};
export const elementIcons={metal:'⚡',wood:'🪵',water:'❄️',fire:'🔥',earth:'🪨'};
const source={water:'metal',wood:'water',fire:'wood',earth:'fire',metal:'earth'};
const successors=Object.fromEntries(Object.entries(source).map(([next,prev])=>[prev,next]));
export function reactionHint(f,previous,now){
  const next=successors[previous];
  const aura=f?.auraStacks?.[previous];
  return next && aura?.n>0 && aura.until>now && !(f.reactions?.[next]>now) ? next : null;
}
const reactions={water:'雷霆傳導',wood:'萬物復甦',fire:'野火燎原',earth:'熔岩爆裂',metal:'天雷地動'};
const pos=f=>f.body.position;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const reactionGuide=Object.entries(source).map(([to,from])=>({from,to,name:reactions[to]}));
export const stacks=(f,k)=>f.auraStacks?.[k]?.n??0;

export function setupElements({game,player,foes,terrain,hit,heal,visual,area,notify}){
  const casts=new WeakMap();
  let guard,queued=[],fields=[];
  function add(f,k,count=1){
    const all=f.auraStacks??={};
    const status=all[k]??={n:0,tick:game.clock+1};
    status.n+=count;
    status.until=game.clock+lifetime[k];
    visual(pos(f),colors[k],1.2);
    if(k==='earth')status.n=Math.min(3,status.n);
    if(k==='metal'&&status.n>=3){
      delete all.metal;
      arc(f,3,20,true);
    }
    if(k==='wood'&&status.n>=3){
      delete all.wood;
      damage(f,15,k);
      heal(5);
    }
    if(k==='water'&&status.n>=4){
      delete all.water;
      f.iceUntil=game.clock+(f.boss?1:2);
      visual(pos(f),colors.water,2);
    }
    if(k==='fire'&&status.n>=5){
      delete all.fire;
      burst(pos(f),3,25,k);
    }
  }
  function near(p,r){
    return foes.filter(f=>gap(pos(f),p)<=r);
  }
  function damage(f,n,k){
    if(n>0)queued.push({f,n,k});
  }
  function burst(p,r,n,k){
    visual(p,colors[k],r);
    for(const f of near(p,r))damage(f,n,k);
  }
  function arc(f,count,n,self=false){
    if(self)damage(f,n,'metal');
    const p=pos(f);
    const targets=near(p,8).filter(t=>t!==f).sort((a,b)=>gap(pos(a),p)-gap(pos(b),p));
    for(const t of targets.slice(0,count)){
      visual(p,colors.metal,.8,pos(t));
      damage(t,n,'metal');
    }
  }
  function consume(f,k,n=Infinity){
    const state=f.auraStacks?.[k];
    if(!state)return 0;
    const used=Math.min(n,state.n);
    state.n-=used;
    if(!state.n)delete f.auraStacks[k];
    return used;
  }
  function field(type,p,r,seconds){
    const point=p.clone();
    fields.push({type,point,r,end:game.clock+seconds,next:game.clock+1});
    area(point,r,seconds,colors[type==='pit'?'earth':type==='cold'?'water':type==='mine'?'wood':'fire']);
  }
  function react(f,k){
    const prev=source[k],cooldowns=f.reactions??={};
    if(cooldowns[k]>game.clock||!consume(f,prev,1))return 0;
    cooldowns[k]=game.clock+4;
    notify(reactions[k]);
    visual(pos(f),colors[k],3);
    if(k==='water')arc(f,4,25);
    if(k==='wood')return 2;
    if(k==='fire'){
      burst(pos(f),3,30,k);
      for(const other of near(pos(f),4))if(other!==f)add(other,'fire',2);
    }
    if(k==='earth')field('lava',pos(f),3,4);
    if(k==='metal'){
      damage(f,30,k);
      f.frozenUntil=Math.max(f.frozenUntil||0,game.clock+1);
    }
    return 0;
  }
  function weaken(f,k,value){
    if(!value)return;
    (f.exposure??={})[k]={value,end:game.clock+6};
  }
  function contact(f,id,k,token,direct=true){
    if(direct&&f.iceUntil>game.clock){
      f.iceUntil=0;
      damage(f,30,'water');
    }
    if(!lifetime[k]||!token)return;
    if(!casts.has(token))casts.set(token,{counts:new WeakMap()});
    const cast=casts.get(token);
    const count=(cast.counts.get(f)??0)+1;
    cast.counts.set(f,count);
    const p=pos(f);
    if(id==='platinum'&&count===2&&stacks(f,'metal'))arc(f,1,15);
    if(id==='ironrain'&&count===4)damage(f,8*consume(f,'metal'),k);
    if(id==='fault'&&count===2){crack(f);add(f,k);}
    if(id==='quake'&&count===3){
      crack(f);
      f.launchUntil=game.clock+.65;
      f.earthUntil=Math.max(f.earthUntil||0,f.launchUntil);
    }
    if(count>1&&id!=='aurora'){
      if(id==='rockfall'||id==='sinkhole')crack(f);
      return;
    }
    const prior=stacks(f,k);
    const bonus=react(f,k);
    if(id==='anvil')weaken(f,k,.05*consume(f,k));
    if(id==='mirrorlake')damage(f,8*consume(f,k),k);
    if(id==='redsun')damage(f,7*consume(f,k),k);
    if(id==='acid'||id==='flarerift')weaken(f,k,.03*prior);
    if(id==='snare'&&prior)f.rootUntil=game.clock+(f.boss?.75:1.5);
    if(id==='venom'&&prior&&f.poison)f.poison.until+=3;
    if(id==='sporemine'&&prior&&!cast.mine){
      cast.mine=true;
      field('mine',p,2,4);
    }
    if(id==='nova'&&prior&&!cast.spread){
      cast.spread=true;
      for(const t of near(p,4))if(t!==f)add(t,'fire',prior);
    }
    if(id==='flashfire'&&prior>=3&&!cast.blast){
      cast.blast=true;
      field('blast',p,3,1.25);
    }
    if(id==='gust'&&prior)split(f,2,12,k);
    if(id==='stone'&&(f.frozenUntil>game.clock||f.slow>game.clock||f.rootUntil>game.clock||f.iceUntil>game.clock||f.quakeUntil>game.clock))split(f,3,10,k);
    if(k==='earth'&&['fault','quartz','rockfall','sinkhole','quake','sandfall','meteor'].includes(id))crack(f);
    add(f,k,(id==='spark'||id==='fire'||id==='ice'?2:1)+bonus);
  }
  function crack(f){
    if(stacks(f,'earth')<3)return;
    consume(f,'earth');
    damage(f,25,'earth');
    f.earthUntil=Math.max(f.earthUntil||0,game.clock+1);
  }
  function split(f,count,n,k){
    const p=pos(f),forward=p.clone().sub(player).setY(0).normalize();
    for(let i=0;i<count;i++){
      const dir=forward.clone().applyAxisAngle(new T.Vector3(0,1,0),(i-(count-1)/2)*.55);
      const length=terrain.distanceToCover(p,dir,9);
      const end=p.clone().addScaledVector(dir,length);
      visual(p,colors[k],.5,end);
      for(const t of near(p,length)){
        const delta=pos(t).clone().sub(p),d=delta.dot(dir);
        if(t!==f&&d>0&&delta.addScaledVector(dir,-d).length()<1.15)damage(t,n,k);
      }
    }
  }
  function push(f,p,length,id,k){
    if(f.immovable)return;
    const a=pos(f),dir=a.clone().sub(p).setY(0);
    if(!dir.lengthSq())dir.copy(a).sub(player).setY(0);
    if(!dir.lengthSq())dir.z=1;
    let force=Math.abs(length);
    if((id==='magnet'&&stacks(f,'metal'))||(id==='undertow'&&stacks(f,'water')))force*=1.5;
    if(id==='sinkhole')force*=1+Math.max(0,1-dir.length()/5.4);
    if(f.boss&&k!=='earth')force*=.5;
    if(length<0)force=Math.min(dir.length(),force);
    else force*=1+.15*stacks(f,'earth');
    const start=a.clone();
    dir.setLength(Math.sign(length)*force/12);
    for(let i=0;i<12;i++)terrain.move(a,dir,f.collisionBase??0,f.collisionRadius??.45);
    if(id==='firewheel'&&stacks(f,'fire'))for(const t of [0,.5,1])field('trail',start.clone().lerp(a,t),1,3);
    if(gap(start,a)+.15<force&&(id==='tidal'||id==='rockfall')){
      damage(f,id==='tidal'?20:25,k);
      if(id==='rockfall')f.earthUntil=game.clock+1;
    }
  }
  function block(attacker){
    if(!guard||guard.until<game.clock)return;
    if(guard.id==='brass'&&foes.includes(attacker))add(attacker,'metal',2);
    if(guard.id==='veil')for(const t of near(player,6))add(t,'water');
    guard=null;
  }
  function cast(id,p,r,duration){
    if(id==='brass'||id==='veil')guard={id,until:game.clock+2};
    if(id==='coldpool')field('cold',p,r,duration);
    if(id==='miasma')field('mist',p,r,duration);
    if(id==='emberfield')field('ember',p,r,duration);
    if(id==='meteor')field('pit',p,r,5);
  }
  function death(f){
    for(const zone of fields.slice()){
      if(gap(zone.point,pos(f))>zone.r)continue;
      if(zone.type==='mist'&&stacks(f,'wood'))for(const other of near(pos(f),5))if(other!==f)add(other,'wood');
      if(zone.type==='ember')field('trail',pos(f),2,3);
    }
  }
  function update(){
    const now=game.clock;
    fields=fields.filter(zone=>{
      const {point,r,type}=zone;
      const inside=near(point,r);
      if(type==='mine'&&inside.length&&now>=zone.next){
        burst(point,r,14,'wood');
        return false;
      }
      for(const f of inside){
        if(type==='cold'&&stacks(f,'water'))f.auraStacks.water.until=now+6;
        if(type==='pit')f.pitUntil=now+.15;
        if(now>=zone.next&&['lava','trail','blast'].includes(type))damage(f,type==='blast'?18:8,'fire');
      }
      if(now>=zone.next)zone.next++;
      return zone.end>now;
    });
    for(const f of foes){
      for(const [k,state] of Object.entries(f.auraStacks??{})){
        if(k==='fire'&&now>=state.tick&&state.tick<=state.until){
          damage(f,state.n*2,k);
          state.tick++;
        }
        if(now>=state.until)delete f.auraStacks[k];
      }
      f.elementSpeed=f.rootUntil>now?0:Math.min(f.chill>now?.7:1,f.pitUntil>now?.6:1,1-stacks(f,'water')*(f.boss?.04:.08));
    }
    const hits=queued;
    queued=[];
    for(const {f,n,k} of hits)if(foes.includes(f))hit(f,n,k);
  }
  function suspend(dt){
    if(guard)guard.until+=dt;
    for(const field of fields){field.end+=dt;field.next+=dt;}
    for(const f of foes){
      for(const k of ['iceUntil','earthUntil','frozenUntil','launchUntil','rootUntil','quakeUntil','pitUntil','chill','slow','vulnerableUntil']){
        if(f[k]>game.clock)f[k]+=dt;
      }
      for(const state of Object.values(f.auraStacks??{})){state.tick+=dt;state.until+=dt;}
      for(const state of Object.values(f.exposure??{}))state.end+=dt;
      for(const k in f.reactions)f.reactions[k]+=dt;
    }
  }
  return {contact,update,suspend,block,death,cast,push,crack,
    scale:f=>1+Object.values(f.exposure??{}).reduce((v,e)=>v+(e.end>game.clock?e.value:0),0),
    clear(){fields=[];queued=[];guard=null;}};
}
