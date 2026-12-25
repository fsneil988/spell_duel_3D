import {python,pythonTuple} from './python-runtime.js';
import * as T from 'three';
import {enemyAttacks,enemyTypes} from './encounters.js';
import {vfxTexture} from './vfx-textures.js';
import {radius} from './arena.js';
import {createDuelist} from './duelist.js';
import {createEnemyModel} from './enemy-models.js';

const mutedTint=new Set(['blackDragon','lionGuard','tigerChampion','mahoraga','sukuna']);
const ringNames={ringHook:'赤拳鬥士',ringSlam:'震地力士',ringShot:'氣勁拳手',ringStorm:'雷紋鬥士'};
const cinderNames={cinderPike:'赤纓槍衛',cinderGuard:'赤纓重衛',cinderBolt:'赤纓弩衛',cinderRite:'赤纓祭衛'};
const goblinNames={goblinBlade:'哥布林斧兵',goblinBrute:'哥布林重槌兵',goblinShooter:'哥布林弩手',goblinOracle:'哥布林薩滿'};
const TAU=Math.PI*2;
const forward=new T.Vector3(0,0,1);
function addMesh(group,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return mesh;
}

function glow(group,texture,color){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(texture),color,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(sprite);
  return sprite;
}

function dispose(group){
  group.removeFromParent();
  const geometries=new Set(),materials=new Set();
  group.traverse(object=>{
    if (object.geometry&&!object.isSprite) geometries.add(object.geometry);
    if (object.material) materials.add(object.material);
  });
  for(const geometry of geometries) geometry.dispose();
  for(const material of materials) material.dispose();
}

function rune(group,color,extent,angle){
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},charge:{value:0},arc:{value:angle},opacityScale:{value:1}},
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec3 tint;
      uniform float charge,arc,opacityScale;
      void main(){
        vec2 p=vUv*2.-1.;
        float r=length(p);
        float a=atan(p.x,-p.y+.0001);
        float sector=1.-smoothstep(arc-.09,arc,abs(a));
        float edge=exp(-abs(r-.94)*59.);
        float blades=pow(.5+.5*cos(a*22.+r*19.),10.);
        float sweep=exp(-abs(r-charge*.93)*29.);
        float opacity=(edge*.72+sweep*.52+(.10+blades*.11)*(1.-smoothstep(.87,.94,r)))*sector;
        vec3 color=mix(tint,vec3(1.,.9,.78),edge*.47+sweep*.32);
        gl_FragColor=vec4(color,opacity*(.44+charge*.56)*opacityScale);
        #include <colorspace_fragment>
      }
    `,
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  });
  const mesh=addMesh(group,new T.PlaneGeometry(extent*2,extent*2),material);
  mesh.rotation.x=-Math.PI/2;
  return material.uniforms;
}

function attackArt(kind,group,color,range){
  if(kind==='slash'){
    const blade=glow(group,'slash',color);
    blade.position.set(0,.85,range*.5);
    blade.scale.set(range*2,range*1.07,1);
    const arc=Array.from({length:2},(_,i)=>{
      const material=new T.MeshBasicMaterial({color:i?color:0xffe5d8,transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false});
      const curve=new T.CatmullRomCurve3(Array.from({length:18},(_,n)=>{
        const angle=(n/17-.5)*2.1;
        return new T.Vector3(Math.sin(angle)*range*.80,1.0+i*.23+angle*.35,Math.cos(angle)*range*.80);
      }));
      return addMesh(group,new T.TubeGeometry(curve,22,.032+i*.045,6,false),material);
    });
    return t=>{
      blade.material.rotation=.80-t*1.85;
      blade.material.opacity=Math.sin(Math.PI*t);
      for(const [i,band] of arc.entries()){
        band.scale.setScalar(.49+t*.59);
        band.rotation.y=-.31+t*.57;
        band.material.opacity=Math.sin(Math.PI*t)*(i?.61:.98);
      }
    };
  }
  if(kind==='storm'){
    const paths=Array.from({length:3},(_,branch)=>{
      const points=Array.from({length:9},(_,i)=>{
        const t=i/8,spread=Math.sin(Math.PI*t)*(.38+branch*.27);
        return new T.Vector3(Math.sin(i*2.28+branch)*spread,7.7*t,
          Math.cos(i*2.68+branch)*spread);
      });
      const material=new T.MeshBasicMaterial({color:branch===0?0xfff1ff:color,transparent:true,
        depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
      return addMesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.039+branch*.016,6,false),material);
    });
    const flash=glow(group,'flash',color);
    flash.position.y=.28;
    return t=>{
      for(const [i,bolt] of paths.entries()){
        bolt.material.opacity=(1-t)**2*(.59+.41*Math.sin(t*39+i));
        bolt.rotation.y=t*1.6+i*.64;
      }
      flash.scale.setScalar(.95+t*4.7);
      flash.material.opacity=(1-t)**2;
    };
  }
  if(kind==='slam'){
    const outer=rune(group,color,range,Math.PI+.10);
    const inner=rune(group,0xffa25c,range*.73,Math.PI+.10);
    group.children[1].position.y=.025;
    const flash=glow(group,'flash',color);
    flash.position.y=.36;
    return t=>{
      outer.charge.value=t;
      inner.charge.value=t*.82;
      outer.opacityScale.value=inner.opacityScale.value=1-t;
      group.scale.setScalar(.24+t*.82);
      flash.scale.setScalar(2.4+t*3);
      flash.material.opacity=(1-t)**2;
    };
  }
  const burst=glow(group,'spark',color);
  burst.position.y=.18;
  return t=>{burst.scale.setScalar(.7+t*2.5);burst.material.opacity=1-t;};
}

function effectGroup(scene,position){
  const group=new T.Group();
  group.position.copy(position);
  group.userData.transientSpell=true;
  scene.add(group);
  return group;
}

export function setupEnemies({scene,foes,player,receiveDamage,constrain,terrain,guardFor=()=>null,hitGuard=()=>{}}){
  const shots=[],effects=[];
  const physics=terrain?.logic??python.Terrain();
  let now=0;

  function spawn(id,x,z,stage,index,difficulty='normal',{strength=1,boss=false,duelist=null,modelId=id}={}){
    const type=duelist?{...enemyTypes[id],name:'緋髮劍姬',color:0xffb739}:
      modelId.startsWith('gojo')?{...enemyTypes[id],name:'五條悟'}:
      ringNames[modelId]?{...enemyTypes[id],name:ringNames[modelId]}:
      cinderNames[modelId]?{...enemyTypes[id],name:cinderNames[modelId]}:
      goblinNames[modelId]?{...enemyTypes[id],name:goblinNames[modelId]}:
      modelId==='mahoraga'?{...enemyTypes[id],name:'魔虛羅',color:0xe4c260}:
      modelId==='sukuna'?{...enemyTypes[id],name:'兩面宿儺',color:0xee4565}:
      modelId==='tigerChampion'?{...enemyTypes[id],name:'金虎拳王',color:0xffba41}:
      modelId==='lionGuard'?{...enemyTypes[id],name:'赤鬃獅王',color:0xff9045}:
      modelId==='blackDragon'?{...enemyTypes[id],name:'黑曜翼龍',color:0xe48542}:
      modelId==='milkFrog'?{...enemyTypes[id],name:'奶蛙',color:0xffbd38}:
      modelId==='ronin'?{...enemyTypes[id],name:'黑羽槍聖',color:0x454960}:
      modelId==='raider'?{...enemyTypes[id],name:'霜紋獵刃',color:0x518394}:
      modelId==='martial'?{...enemyTypes[id],name:'玄衣拳宗',color:0x45647c}:enemyTypes[id];
    const [collisionRadius,collisionHeight]=pythonTuple(python.enemy_footprint(id));
    const point=python.enemy_spawn_position(physics,id,x,z,radius-1,foes,player);
    if(!point) return null;
    const [spawnX,ground,spawnZ]=pythonTuple(point);
    const model=duelist?createDuelist(duelist,type):createEnemyModel(modelId,type);
    const body=model.root;
    body.position.set(spawnX,type.height+ground,spawnZ);
    scene.add(body);
    const [hp,attack,side]=pythonTuple(python.spawn_stats(id,stage,index,difficulty,strength));
    const attackStrength=strength*(1+stage*.037);
    const foe={id,modelId,type,model,body,hp,maxHp:hp,difficulty,strength,attackStrength,boss,phase:1,attack:now+attack,side,
      collisionRadius,collisionHeight,collisionBase:ground,
      windup:0,slow:0,flash:0,sequence:0,plan:null,marker:null};
    // All spell stuns use absolute deadlines. Scale only new durations, never
    // re-apply resistance when a shorter effect retains a previous deadline.
    if(boss){
      let until=0;
      Object.defineProperty(foe,'frozenUntil',{
        get:()=>until,
        set:end=>{if(end!==until)until=end<=now?end:Math.max(until,now+(end-now)*.5);}
      });
    }
    foes.push(foe);
    return foe;
  }

  function clearMarker(foe){
    if(foe.marker) dispose(foe.marker.group);
    foe.marker=null;
  }
  function remove(foe,defeated=false){
    clearMarker(foe);
    if(!defeated){
      dispose(foe.body);
      return;
    }
    const group=foe.body;
    group.name='defeated-'+foe.id;
    group.userData.transientSpell=true;
    const material=new T.MeshBasicMaterial({color:0xfff7f0,transparent:true,depthWrite:false,toneMapped:false});
    const oldMaterials=new Set();
    group.traverse(object=>{
      if(!object.material) return;
      oldMaterials.add(object.material);
      object.material=material;
      if(object.isSprite) object.visible=false;
    });
    for(const old of oldMaterials) old.dispose();
    const base=group.scale.x;
    const height=group.position.y;
    effects.push({group,time:0,duration:.21,draw(t){
      material.opacity=(1-t)**2;
      group.position.y=height-.10*t;
      group.scale.set(base*(1-.12*t),base*(1+.15*t),base*(1-.12*t));
    }});
  }

  function hitEffect(kind,position,color,range,yaw=0){
    const group=effectGroup(scene,position);
    group.rotation.y=yaw;
    const draw=attackArt(kind,group,color,range);
    effects.push({group,draw,time:0,duration:kind==='storm'?.62:.37});
    draw(.02);
  }

  function launch(foe,plan,spread){
    const origin=foe.body.position.clone().addScaledVector(plan.direction,.65);
    if(physics.blocks(foe.body.position,origin)) origin.copy(foe.body.position);
    const velocity=new T.Vector3(...pythonTuple(python.projectile_velocity(origin,plan.target,plan.kind,spread)));
    const group=effectGroup(scene,origin);
    group.name='enemy-projectile-'+plan.kind;
    group.quaternion.setFromUnitVectors(forward,velocity.clone().normalize());
    const metal=new T.MeshStandardMaterial({color:plan.kind==='orb'?0x9fb4c5:0xe8a3d3,
      emissive:foe.type.color,emissiveIntensity:.64,roughness:.30,metalness:.45});
    const tip=addMesh(group,plan.kind==='orb'?new T.ConeGeometry(.13,.39,6):new T.OctahedronGeometry(.25),metal);
    tip.rotation.x=Math.PI/2;
    tip.position.z=.22;
    if(plan.kind==='orb'){
      const shaft=addMesh(group,new T.CylinderGeometry(.04,.056,.67,6),metal);
      shaft.rotation.x=Math.PI/2;
      shaft.position.z=-.14;
    }else{
      addMesh(group,new T.TorusGeometry(.25,.028,6,18),metal).rotation.y=.55;
    }
    const core=glow(group,'flash',foe.type.color);
    core.scale.setScalar(.95);
    const tail=Array.from({length:4},(_,i)=>{
      const part=glow(group,i===0?'spark':'trace',foe.type.color);
      part.scale.set(.47-i*.06,.72-i*.09,1);
      part.position.z=-.24-i*.32;
      part.material.opacity=.85-i*.16;
      return part;
    });
    shots.push({foe,guard:plan.guard,group,velocity,life:1.85,damage:plan.attack.damage,label:foe.type.name,color:foe.type.color,core,tail});
  }

  function aim(foe,kind,direction,guard){
    const victim=guard?.position??player;
    const [delay,damage,spreads]=pythonTuple(python.attack_profile(kind,foe.phase,foe.difficulty,foe.attackStrength));
    const attack={...enemyAttacks[kind],delay,damage};
    const origin=foe.body.position.clone();
    const target=victim.clone();
    [origin.y,target.y]=pythonTuple(python.attack_heights(kind,origin,victim,physics));
    const floor=kind==='storm'?target:origin;
    const group=effectGroup(scene,floor);
    group.rotation.y=Math.atan2(direction.x,direction.z);
    let charge;
    if(kind==='orb'||kind==='barrage'){
      const spark=glow(group,'flash',foe.type.color);
      spark.position.y=foe.type.height;
      charge=t=>{spark.scale.setScalar(.6+t*1.44);spark.material.opacity=.43+t*.55;};
    } else {
      const uniform=rune(group,foe.type.color,attack.range,kind==='slash'?1.03:Math.PI+.11);
      charge=t=>{uniform.charge.value=t;};
    }
    foe.marker={group,charge};
    foe.plan={guard,kind,attack,spreads,phase:foe.phase,origin,target,direction:direction.clone()};
  }

  function fire(foe){
    foe.model.release(now);
    const plan=foe.plan;
    const {kind,attack,origin,target,direction}=plan;
    if(kind==='orb'||kind==='barrage'){
      for(const spread of plan.spreads) launch(foe,plan,spread);
      hitEffect('orb',foe.body.position,foe.type.color,1);
    }else{
      const center=kind==='storm'?target:origin;
      hitEffect(kind,center,foe.type.color,attack.range,Math.atan2(direction.x,direction.z));
      const guard=plan.guard?.hp>0?plan.guard:null;
      if(python.attack_hits(kind,origin,center,direction,guard?.position??player,physics)){
        if(guard) hitGuard(attack.damage);
        else receiveDamage(attack.damage,foe);
      }
    }
    clearMarker(foe);
    foe.plan=null;
    python.finish_attack(foe,kind,now,plan.phase,foe.difficulty);
  }

  function updateFoe(foe,dt,selected){
    const {body,type,model}=foe;
    if(foe.id==='warden') foe.phase=python.enemy_phase(foe.id,foe.hp,foe.maxHp);
    const guard=guardFor(foe);
    const [action,cancelled,yaw,dx,dz,moving,charge,frozen,turn]=pythonTuple(
      python.step_enemy(foe,guard?.position??player,foes,physics,now,dt,Boolean(foe.plan),foe.plan?.attack.delay??0,foe.difficulty));
    if(cancelled){
      clearMarker(foe);
      foe.plan=null;
    }
    if(turn&&!frozen) body.rotation.y=yaw;
    if(!frozen && foe.plan) foe.marker?.charge(charge);
    if(action==='fire') fire(foe);
    else if(action) aim(foe,action,new T.Vector3(dx,0,dz),guard);
    constrain(foe);
    python.flat_limit(body.position,radius-1);
    foe.flash=Math.max(0,foe.flash-dt);
    const hit=Math.pow(foe.flash/.18,1.28);
    model.impact(hit);
    model.shell.emissive.setHex(foe.flash?0xffffff:frozen?0xcab5ff:foe.poison?0x7bc743:foe.phase===2?0xff305d:type.color);
    model.shell.emissiveIntensity=hit>0 ? .28+hit*2.6 : foe.plan ? .19 : foe===selected ? .083 : foe.phase===2||frozen||foe.poison ? .12 : .012;
    // Avoid washing out the bosses' skin and scale colours under targeting glow.
    if(foe.boss && !hit && !frozen && !foe.poison && mutedTint.has(foe.modelId)) model.shell.emissiveIntensity*=.056;
    if((body.name.startsWith('enemy-goblin')||body.name.startsWith('enemy-cinder')||body.name.startsWith('enemy-ring')||body.name.startsWith('enemy-gojo')) && !hit && !frozen && !foe.poison) model.shell.emissiveIntensity*=.15;
    model.aura.material.opacity=foe.plan ? .36 : foe===selected ? .28 : .16;
    const windup=foe.plan?T.MathUtils.clamp(1-(foe.windup-now)/foe.plan.attack.delay,0,1):0;
    model.draw(now,moving,windup,foe.collisionBase,foe.phase);
  }

  function updateShots(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i];
      const {group}=shot;
      const guard=shot.guard?.hp>0?shot.guard:null;
      const result=python.step_projectile(shot,guard?.position??player,physics,dt,radius);
      if(result===2){if(guard) hitGuard(shot.damage);else receiveDamage(shot.damage,shot.foe);}
      if(result){
        hitEffect('orb',group.position,shot.color,1);
        dispose(group);
        shots.splice(i,1);
        continue;
      }
      shot.core.material.rotation+=dt*5;
      shot.core.scale.setScalar(.92+.12*Math.sin(shot.life*23));
      for(const [n,part] of shot.tail.entries()) part.material.rotation=shot.life*3.5+n*.21;
    }
  }

  function updateEffects(dt){
    for(let i=effects.length-1;i>=0;i--){
      const effect=effects[i];
      effect.time+=dt;
      if(effect.time>=effect.duration){
        dispose(effect.group);
        effects.splice(i,1);
      }else effect.draw(effect.time/effect.duration);
    }
  }

  return {
    spawn,remove,updateEffects,
    pause(time,dt){
      // Player time advances, so defer absolute enemy deadlines by the same amount.
      now=time;
      for(const foe of foes){
        if(!foe.id)continue;
        foe.attack+=dt;
        if(foe.windup)foe.windup+=dt;
      }
    },
    update(time,dt,selected){
      now=time;
      for(const foe of [...foes]) if(foe.id&&foes.includes(foe)) updateFoe(foe,dt,selected);
      updateShots(dt);
      updateEffects(dt);
    },
    clear(){
      for(const {group} of [...shots,...effects]) dispose(group);
      shots.length=effects.length=0;
      now=0;
    }
  };
}
