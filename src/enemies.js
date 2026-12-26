import {bossUltimateScale,bossUltimates} from './ultimates.js';
import {python,pythonTuple} from './python-runtime.js';
import * as T from 'three';
import {updateSentry} from './ambush.js';
import {enemyAttacks,enemyTypes} from './encounters.js';
import {vfxTexture} from './vfx-textures.js';
import {radius} from './arena.js';
import {createDuelist} from './duelist.js';
import {createEnemyModel} from './enemy-models.js';

const rimuruInterval=7;
const tigerJumpInterval=2.5;
const martialDashSpeed=85*(2/3);
const FIRST_BOSS_SLASH_RANGE=4.2;
const FIRST_BOSS_SLASH_ARC=1.52;
const FIRST_BOSS_SLASH_DOT=Math.cos(FIRST_BOSS_SLASH_ARC);
const FLURRY_SPHERE_RANGE=6.2;
const FLURRY_SPHERE_DURATION=.54;
const FLURRY_BLADE_PAD=.65;
const FLURRY_BLADE_ICD=.45;
const mutedTint=new Set(['blackDragon','lionGuard','tigerChampion','mahoraga','sukuna']);
const frogFriends={milkEgg:'奶蛋',milkDog:'奶狗',milkBean:'奶豆',littleFrog:'小奶蛙',milkMouse:'奶鼠'};
const mascotNames={...frogFriends,milkDragon:'奶龍',niuLai:'牛來',meituan:'美團袋鼠',meituanStorm:'美團袋鼠'};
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

function crescentGeometry(radius,arcAngle,width,segments=14){
  const positions=new Float32Array((segments+1)*2*3),indices=[];
  for(let i=0;i<=segments;i++){
    const u=i/segments,angle=(u-.5)*arcAngle,taper=Math.sin(u*Math.PI);
    const sx=Math.sin(angle),sz=Math.cos(angle),outerR=radius,innerR=radius-width*taper,base=i*6;
    positions[base]=sx*outerR;positions[base+1]=0;positions[base+2]=sz*outerR-radius;
    positions[base+3]=sx*innerR;positions[base+4]=0;positions[base+5]=sz*innerR-radius;
    if(i<segments){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,b,c,b,d,c);}
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
}

const sphereBurstDirs=Array.from({length:18},(_,i)=>{
  const y=1-(i/17)*2,r=Math.sqrt(Math.max(0,1-y*y)),theta=i*2.399963229728653;
  return new T.Vector3(Math.cos(theta)*r,y*.88,Math.sin(theta)*r).normalize();
});

function distanceToArenaEdge(origin,direction,limit){
  const len=Math.hypot(direction.x,direction.z);
  if(!len) return 0;
  const nx=direction.x/len,nz=direction.z/len,b=origin.x*nx+origin.z*nz;
  const c=origin.x*origin.x+origin.z*origin.z-limit*limit,disc=b*b-c;
  return disc<=0?0:Math.max(0,-b+Math.sqrt(disc));
}

function lineMarker(group,color,length,width){
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},charge:{value:0},uLength:{value:length}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform vec3 tint;uniform float charge,uLength;void main(){
      float across=abs(vUv.x*2.-1.),along=1.-vUv.y,body=1.-smoothstep(.88,1.,across);
      float rail=exp(-abs(across-.91)*44.)*body;
      float startCap=exp(-along*max(18.,uLength*3.2))*body;
      float endCap=exp(-abs(along-1.)*max(24.,uLength*4.2))*body;
      float centerLine=exp(-across*28.)*.24*body;
      float sweep=exp(-abs(along-charge*.98)*max(14.,uLength*2.2))*body;
      float fill=(along<=charge?.18:.06)*body,density=max(6.,uLength*.95);
      float chevron=pow(.5+.5*cos((along*density+across*.85-charge*max(3.2,density*.32))*6.28318),14.)*(1.-smoothstep(.56,.90,across));
      float opacity=rail*.85+startCap*.45+endCap*.85+centerLine+sweep*.78+fill+chevron*(.22+charge*.34);
      vec3 col=mix(tint,vec3(1.,.93,.82),clamp(rail*.45+sweep*.62+endCap*.5+chevron*.28,0.,1.));
      gl_FragColor=vec4(col,clamp(opacity,0.,1.)*(.48+charge*.52));
      #include <colorspace_fragment>
    }`,
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  });
  const mesh=addMesh(group,new T.PlaneGeometry(width,1),material);
  mesh.rotation.x=-Math.PI/2;
  const setLength=value=>{
    const safe=Math.max(.5,value);
    mesh.scale.set(1,safe,1);mesh.position.set(0,.02,safe*.5);material.uniforms.uLength.value=safe;
  };
  setLength(length);
  return {uniforms:material.uniforms,setLength};
}

function attackArt(kind,group,color,range,arc=1.05){
  if(kind==='flurrySphere'){
    const outerGeom=crescentGeometry(.92,2.05,.24),coreGeom=crescentGeometry(.92,1.88,.10);
    const outerMat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const coreMat=new T.MeshBasicMaterial({color:0xfff6e2,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const blades=sphereBurstDirs.map((dir,i)=>{
      const holder=new T.Group();holder.quaternion.setFromUnitVectors(forward,dir);
      const blade=new T.Group(),roll=i*1.17;blade.rotation.z=roll;
      addMesh(blade,outerGeom,outerMat);
      const core=addMesh(blade,coreGeom,coreMat);core.position.set(0,.001,.015);
      holder.add(blade);group.add(holder);
      return {blade,roll,spin:(i%2?1:-1)*(.9+(i%3)*.35)};
    });
    const shellMat=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(color)},opacity:{value:1}},
      vertexShader:'varying vec3 vNormal;varying vec3 vView;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader:`varying vec3 vNormal;varying vec3 vView;uniform vec3 tint;uniform float opacity;void main(){float fres=pow(1.-abs(dot(vNormal,vView)),2.4);vec3 col=mix(tint,vec3(1.,.95,.85),fres*.65);gl_FragColor=vec4(col,fres*opacity*.55);
        #include <colorspace_fragment>
      }`,
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    const shell=addMesh(group,new T.SphereGeometry(1,20,14),shellMat),flash=glow(group,'flash',color);
    return t=>{
      const ease=1-(1-t)**2.6,fade=Math.min(1,t*7)*(1-t)**1.35,dist=.32+ease*range,scale=.52+ease*1.15;
      for(const item of blades){item.blade.position.z=dist;item.blade.scale.set(scale,1,scale);item.blade.rotation.z=item.roll+t*item.spin;}
      outerMat.opacity=fade*.88;coreMat.opacity=fade;shell.scale.setScalar(.45+ease*range*.82);
      shellMat.uniforms.opacity.value=(1-t)**1.6;flash.scale.setScalar(1.3+t*3.4);flash.material.opacity=(1-t)**2.8;
    };
  }
  if(kind==='slash'||kind==='lionSlash'){
    const wide=kind==='lionSlash';
    const blade=glow(group,'slash',color);
    blade.position.set(0,.85,range*.5);
    blade.scale.set(range*2,range*1.07,1);
    const arcMeshes=Array.from({length:2},(_,i)=>{
      const material=new T.MeshBasicMaterial({color:i?color:0xffe5d8,transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false});
      const curve=new T.CatmullRomCurve3(Array.from({length:18},(_,n)=>{
        const span=wide?T.MathUtils.degToRad(enemyAttacks.lionSlash.arcDegrees):arc*2;
        const angle=(n/17-.5)*span;
        return new T.Vector3(Math.sin(angle)*range*.80,1.0+i*.23+angle*.35,Math.cos(angle)*range*.80);
      }));
      return addMesh(group,new T.TubeGeometry(curve,22,.032+i*.045,6,false),material);
    });
    return t=>{
      blade.material.rotation=.80-t*1.85;
      blade.material.opacity=Math.sin(Math.PI*t);
      for(const [i,band] of arcMeshes.entries()){
        band.scale.setScalar(wide?.85+.4*Math.sin(Math.PI*t):.49+t*.59);
        band.rotation.y=wide?0:-.31+t*.57;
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

export function setupEnemies({scene,foes,player,receiveDamage,sceneryHit=()=>{},onGrab=()=>{},ultimates,constrain,terrain,guardFor=()=>null,hitGuard=()=>{}}){
  const shots=[],effects=[];
  const physics=terrain?.logic??python.Terrain();
  let now=0;

  function spawn(id,x,z,stage,index,difficulty='normal',{strength=1,campaignBoss=false,boss=false,duelist=null,modelId=id}={}){
    const type=duelist?{...enemyTypes[id],name:'緋髮劍姬',color:0xffb739}:
      mascotNames[modelId]?{...enemyTypes[id],name:mascotNames[modelId]}:
      modelId.startsWith('gojo')?{...enemyTypes[id],name:'五條悟'}:
      ringNames[modelId]?{...enemyTypes[id],name:ringNames[modelId]}:
      cinderNames[modelId]?{...enemyTypes[id],name:cinderNames[modelId]}:
      goblinNames[modelId]?{...enemyTypes[id],name:goblinNames[modelId]}:
      modelId==='mahoraga'?{...enemyTypes[id],name:'魔虛羅',color:0xe4c260}:
      modelId==='sukuna'?{...enemyTypes[id],name:'兩面宿儺',color:0xee4565}:
      modelId==='tigerChampion'?{...enemyTypes[id],name:'金虎拳王',color:0xffba41}:
      modelId==='lionGuard'?{...enemyTypes[id],name:'赤鬃獅王',color:0xff9045}:
      modelId==='blackDragon'?{...enemyTypes[id],name:'黑曜翼龍',color:0xe48542}:
      modelId==='zegion'?{...enemyTypes[id],name:'塞奇恩',color:0x77dfff}:
      modelId==='rimuru'?{...enemyTypes[id],name:'利姆路',color:0x61ccff}:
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
    const [hp,attack,side]=pythonTuple(python.spawn_stats(id,stage,index,difficulty,strength,campaignBoss));
    const attackStrength=strength*(1+stage*.037);
    const foe={id,modelId,stage,laugher:modelId==='milkFrog'||Boolean(frogFriends[modelId]),type,model,body,hp,maxHp:hp,difficulty,strength,attackStrength,boss,phase:1,attack:now+attack,side,
      collisionRadius,collisionHeight,collisionBase:ground,
      windup:0,slow:0,flash:0,sequence:0,plan:null,marker:null};
    // All spell stuns use absolute deadlines. Scale only new durations, never
    // re-apply resistance when a shorter effect retains a previous deadline.
    let until=0;
    Object.defineProperty(foe,'frozenUntil',{
      get:()=>Math.max(until,foe.earthUntil||0,foe.iceUntil||0),
      set:end=>{
        if(end===foe.frozenUntil)return;
        until=end<=now?end:Math.max(until,now+(end-now)*(boss?.5:1));
      }
    });
    if(modelId==='rimuru') foe.attack=now+rimuruInterval;
    if(modelId==='tigerChampion') foe.attack=now+tigerJumpInterval;
    foes.push(foe);
    return foe;
  }

  function clearMarker(foe){
    if(foe.marker) dispose(foe.marker.group);
    foe.marker=null;
  }
  function remove(foe,defeated=false){
    if(foe.plan?.grab) onGrab(false);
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

  function hitEffect(kind,position,color,range,yaw=0,arc=1.05,onStep=null){
    const group=effectGroup(scene,position);
    group.rotation.y=yaw;
    const draw=attackArt(kind,group,color,range,arc);
    effects.push({group,draw,time:0,duration:kind==='storm'?.62:kind==='flurrySphere'?FLURRY_SPHERE_DURATION:.37,onStep});
    draw(.02);
  }

  function spawnFlurryWave(foe,yaw){
    const origin=foe.body.position.clone();
    const bladeDamage=Math.max(8,Math.round((foe.dash?.damage??24)*.35));
    let previousRadius=.32,hit=false;
    hitEffect('flurrySphere',origin,foe.type.color,FLURRY_SPHERE_RANGE,yaw,1.05,t=>{
      const currentRadius=.32+(1-(1-t)**2.6)*FLURRY_SPHERE_RANGE;
      const dist=Math.hypot(player.x-origin.x,(player.y-.63)-origin.y,player.z-origin.z);
      if(!hit&&now>=(foe.bladeHitUntil??0)&&dist>=previousRadius-FLURRY_BLADE_PAD&&dist<=currentRadius+FLURRY_BLADE_PAD){
        receiveDamage(bladeDamage,foe);
        foe.bladeHitUntil=now+FLURRY_BLADE_ICD;
        hit=true;
      }
      previousRadius=currentRadius;
    });
  }

  function summonFriends(foe){
    const wave=foe.waves??0;
    const threshold=[.5,.25,.125][wave];
    if(!threshold||foe.hp<=0||foe.hp>foe.maxHp*threshold||foe.frozenUntil>now||foe.nextWave>now) return;
    const pos=foe.body.position;
    const roster=Object.keys(frogFriends);
    for(let i=foe.pendingFriend??0;i<roster.length;i++){
      const angle=TAU*(i+.33*wave)/roster.length;
      const friend=spawn('shooter',pos.x+5*Math.sin(angle),pos.z+5*Math.cos(angle),
        foe.stage,i,foe.difficulty,{modelId:roster[i],strength:.46});
      if(!friend){
        foe.pendingFriend=i;
        foe.nextWave=now+.25;
        return;
      }
      friend.attack=now+.85+i*.38;
      const point=friend.body.position.clone().setY(friend.collisionBase+.1);
      hitEffect('slam',point,0xffcf48,1.5);
    }
    foe.pendingFriend=0;
    foe.waves=wave+1;
    foe.nextWave=now+1.1;
  }

  function laughWave(foe,plan){
    const origin=foe.model.mouthOrigin();
    if(physics.blocks(foe.body.position,origin)) origin.copy(foe.body.position);
    const velocity=plan.target.clone().sub(origin).normalize().multiplyScalar(foe.boss?16:12);
    const group=effectGroup(scene,origin);
    group.name='laugh-wave';
    group.userData.source=foe.modelId;
    group.quaternion.setFromUnitVectors(forward,velocity.clone().normalize());
    for(let i=0;i<3;i++){
      const ring=addMesh(group,new T.TorusGeometry(1,.042,8,56),new T.MeshBasicMaterial({
        color:i?0xffb72e:0xfff8cc,transparent:true,depthWrite:false,opacity:1-.22*i}));
      ring.position.z=-i*.38;
    }
    shots.push({foe,group,velocity,life:5,age:0,sonic:true,damage:plan.attack.damage,color:0xffbc2a});
  }

  function launch(foe,plan,spread){
    const origin=plan.muzzle?.clone()??foe.body.position.clone().addScaledVector(plan.direction,.65);
    if(physics.blocks(foe.body.position,origin)) origin.copy(foe.body.position);
    const velocity=new T.Vector3(...pythonTuple(python.projectile_velocity(origin,plan.target,plan.kind,spread)));
    if(plan.dart) velocity.setLength(29);
    if(plan.muzzle) velocity.setLength(16);
    const group=effectGroup(scene,origin);
    group.name='enemy-projectile-'+plan.kind;
    group.quaternion.setFromUnitVectors(forward,velocity.clone().normalize());
    const metal=new T.MeshStandardMaterial({color:plan.kind==='orb'?0x9fb4c5:0xe8a3d3,
      emissive:foe.type.color,emissiveIntensity:.64,roughness:.30,metalness:.45});
    if(plan.muzzle){
      addMesh(group,new T.SphereGeometry(.155,16,12),new T.MeshBasicMaterial({color:0xffefa2}));
      addMesh(group,new T.TorusGeometry(.185,.028,8,24),metal);
    }else if(plan.hammer){
      group.name='enemy-projectile-hammer';
      velocity.setLength(19);
      const grip=new T.MeshStandardMaterial({color:0x582e1b,roughness:.8});
      const steel=new T.MeshStandardMaterial({color:0x334456,metalness:.65,roughness:.35});
      addMesh(group,new T.CylinderGeometry(.06,.075,1.18,10),grip).position.y=-.2;
      addMesh(group,new T.BoxGeometry(.86,.48,.44),steel).position.y=.32;
      for(const side of [-1,1]){
        addMesh(group,new T.BoxGeometry(.14,.55,.5),metal).position.set(side*.43,.32,0);
        addMesh(group,new T.BoxGeometry(.06,.5,.46),metal).position.set(side*.17,.32,0);
      }
      addMesh(group,new T.CylinderGeometry(.095,.1,.13,10),metal).position.y=-.77;
    }else{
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
    }
    if(plan.dart){
      group.name='enemy-projectile-dart';
      for(let i=0;i<4;i++){
        const fin=addMesh(group,new T.OctahedronGeometry(1),metal);
        fin.scale.set(.18,.024,.15);
        fin.rotation.z=i*Math.PI/2;
        fin.position.set(.1*Math.cos(fin.rotation.z),.1*Math.sin(fin.rotation.z),-.26);
      }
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
    shots.push({foe,guard:plan.guard,group,velocity,life:plan.muzzle?4:plan.hammer?3.3:plan.dart?2.2:1.85,damage:plan.attack.damage,label:foe.type.name,color:foe.type.color,core,tail});
  }

  function warnCrescent(foe,plan){
    const start=foe.body.position.clone();
    start.y=foe.collisionBase+1.1;
    const dir=player.clone().sub(start).setY(0).normalize();
    if(!dir.lengthSq()) dir.z=1;
    const yaw=Math.atan2(dir.x,dir.z);
    foe.body.rotation.y=yaw;
    const group=effectGroup(scene,start);
    group.name='crescent-warning';
    group.rotation.y=yaw;
    group.position.y=foe.collisionBase+.09;
    const dot=start.dot(dir);
    const edge=Math.sqrt(Math.max(0,dot*dot+radius*radius-start.x**2-start.z**2))-dot;
    const length=physics.ray_distance(start.toArray(),dir.toArray(),edge);
    const width=plan.attack.width;
    const lane=addMesh(group,new T.BoxGeometry(width,.035,length),
      new T.MeshBasicMaterial({color:0xff274a,transparent:true,depthWrite:false}));
    lane.position.z=length/2;
    for(const s of [-1,1]){
      const border=addMesh(group,new T.BoxGeometry(.065,.06,length),
        new T.MeshBasicMaterial({color:0xffb787}));
      border.position.set(s*width/2,0,length/2);
    }
    const sweep=addMesh(group,new T.BoxGeometry(width,.08,.22),new T.MeshBasicMaterial({color:0xffe7ac}));
    foe.marker={group,charge:t=>{
      lane.material.opacity=.19+.29*t+.08*Math.sin(18*t);
      sweep.position.z=t*length;
    }};
    foe.plan={...plan,start,direction:dir};
    foe.windup=now+plan.attack.delay;
  }

  function launchCrescent(foe,plan){
    const group=effectGroup(scene,plan.start);
    group.name='vertical-crescent';
    group.rotation.y=Math.atan2(plan.direction.x,plan.direction.z);
    const edge=new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>{
      const u=i/12-1;
      return new T.Vector3(0,.94+2.2*u,-1.82*u*u);
    }));
    addMesh(group,new T.TubeGeometry(edge,32,.066,8),new T.MeshBasicMaterial({color:0xffefff}));
    // Twin crescent waves use a black-red body with a white-hot cutting edge.
    for(const [color,depth,width,opacity] of [
      [0x8d071d,1.72,.52,.58],[0x13080d,1.12,.34,1],[0xd51b32,.42,.2,.98],[0xffe5dc,.105,.075,1]
    ]){
      const geo=new T.PlaneGeometry(1,1,1,48);
      const vertices=geo.attributes.position;
      for(let row=0;row<=48;row++){
        const u=row/24-1, taper=1-u*u;
        const z=-1.82*u*u;
        for(let side=0;side<2;side++)
          vertices.setXYZ(row*2+side,(side-.5)*width*taper,.94+2.2*u,z-side*depth*taper);
      }
      addMesh(group,geo,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,
        opacity,depthWrite:false,blending:opacity===1?T.NormalBlending:T.AdditiveBlending}));
    }
    for(const s of [-1,1]){
      const flare=glow(group,'slash',0xff243f);
      flare.position.set(s*.12,.87,-.46);
      flare.scale.set(5,1.36,1);
      flare.material.rotation=Math.PI/2;
      flare.material.fog=false;
    }
    shots.push({foe,group,velocity:plan.direction.clone().multiplyScalar(23),life:3,
      crescentWidth:plan.attack.width,damage:plan.attack.damage,color:0xc6162f});
  }

  function aim(foe,kind,direction,guard){
    const victim=guard?.position??player;
    const firstBossSlash=Boolean(foe.firstBoss&&kind==='slash');
    const [delay,damage,spreads]=pythonTuple(python.attack_profile(kind,foe.phase,foe.difficulty,foe.attackStrength,Boolean(foe.firstBoss)));
    const range=firstBossSlash?FIRST_BOSS_SLASH_RANGE:enemyAttacks[kind].range;
    const arc=firstBossSlash?FIRST_BOSS_SLASH_ARC:undefined;
    const slashDot=firstBossSlash?FIRST_BOSS_SLASH_DOT:undefined;
    const attack={...enemyAttacks[kind],delay,damage,range,arc,slashDot};
    const origin=foe.body.position.clone();
    const target=victim.clone();
    [origin.y,target.y]=pythonTuple(python.attack_heights(kind,origin,victim,physics));
    if(kind==='crescent') return warnCrescent(foe,{kind,attack,phase:foe.phase,remaining:2});
    if(kind==='roninFan'){
      const group=effectGroup(scene,origin);
      const spark=glow(group,'flash',0xffb942);
      spark.material.fog=false;
      foe.marker={group,charge:t=>{
        foe.body.getObjectByName('warFan').getWorldPosition(group.position);
        spark.scale.setScalar(.25+t*.91);
      }};
      foe.plan={kind,attack,phase:foe.phase,target,direction,spreads};
      foe.windup=now+delay;
      return;
    }
    if(foe.modelId==='lionGuard' && kind==='storm') return prepareLion(foe,false,attack);
    if(foe.modelId==='blackDragon') return prepareDragon(foe,kind,attack,origin,target,direction);
    if(foe.modelId==='martial'){
      foe.plan={kind,attack,phase:foe.phase,remaining:6,dart:kind==='orb'};
      prepareMartial(foe);
      return;
    }
    if(foe.modelId==='raider' && kind==='storm'){
      const group=effectGroup(scene,new T.Vector3());
      group.name='raider-lightning';
      const points=[],rings=[];
      for(let attempt=0;points.length<10 && attempt<500;attempt++){
        const angle=Math.random()*TAU, r=Math.sqrt(Math.random())*(radius-attack.range);
        const x=r*Math.cos(angle),z=r*Math.sin(angle),y=physics.height_at(x,z);
        if(!physics.free_at(x,z,y,.45,0)) continue;
        const point=new T.Vector3(x,y+.105,z);
        if(points.some(p=>p.distanceTo(point)<attack.range*2)) continue;
        points.push(point);
        const marker=effectGroup(group,point);
        rings.push(rune(marker,0x70cfff,attack.range,Math.PI+.11));
      }
      foe.windup=now+attack.delay;
      foe.marker={group,charge:t=>{for(const ring of rings) ring.charge.value=t;}};
      foe.plan={kind,attack,phase:foe.phase,points,origin};
      return;
    }
    const floor=kind==='storm'?target:origin;
    const group=effectGroup(scene,floor);
    group.rotation.y=Math.atan2(direction.x,direction.z);
    let charge,setLength;
    if(kind==='flurry'){
      const lineLength=distanceToArenaEdge(origin,direction,radius-1);
      const line=lineMarker(group,foe.type.color,lineLength,foe.collisionRadius*2+.65);
      charge=t=>{line.uniforms.charge.value=t;};
      setLength=line.setLength;
    }else if(kind==='orb'||kind==='barrage'){
      const spark=glow(group,'flash',foe.type.color);
      spark.position.y=foe.type.height;
      charge=t=>{spark.scale.setScalar(.6+t*1.44);spark.material.opacity=.43+t*.55;};
    } else {
      const halfArc=kind==='lionSlash'?T.MathUtils.degToRad(attack.arcDegrees/2):kind==='slash'?(attack.arc??1.03):Math.PI+.11;
      const uniform=rune(group,foe.type.color,attack.range,halfArc);
      charge=t=>{uniform.charge.value=t;};
    }
    foe.marker={group,charge,setLength};
    foe.plan={guard,kind,attack,hammer:foe.modelId==='raider',spreads,phase:foe.phase,origin,target,direction:direction.clone()};
  }

  function prepareLion(foe,ultimate,attack){
    const group=effectGroup(scene,new T.Vector3());
    group.name=ultimate?'lion-fireball':'lion-meteors';
    const pos=foe.body.position;
    const yaw=Math.atan2(player.x-pos.x,player.z-pos.z);
    foe.body.rotation.y=yaw;
    const kind=ultimate?'slam':'storm';
    const plan=foe.plan={lion:true,ultimate,kind,attack,phase:foe.phase,elapsed:0,stones:[]};
    foe.marker={group};
    foe.windup=now+(ultimate?1.8:.78);
    if(ultimate){
      foe.lionBursts=(foe.lionBursts??0)+1;
      foe.body.visible=false;
      hitEffect('orb',pos,0xff6b18,2);
    }
    for(let i=0;i<(ultimate?1:5);i++){
      const offset=i-2;
      const start=pos.clone();
      if(!ultimate) start.add(new T.Vector3(offset*2,6-.7*Math.abs(offset),-2.6)
        .applyAxisAngle(new T.Vector3(0,1,0),yaw));
      const ball=effectGroup(group,start);
      const size=ultimate?3.5:.84;
      addMesh(ball,new T.IcosahedronGeometry(size,2),
        new T.MeshBasicMaterial({color:ultimate?0xffcc42:0xff5107}));
      const crust=addMesh(ball,new T.IcosahedronGeometry(size*1.04,1),
        new T.MeshStandardMaterial({color:0x462321,emissive:0x881900,flatShading:true}));
      const vertices=crust.geometry.attributes.position;
      for(let j=0;j<vertices.count;j++){
        const v=new T.Vector3().fromBufferAttribute(vertices,j);
        v.multiplyScalar(1+.09*Math.sin(v.x*7+v.y*4+v.z*13));
        vertices.setXYZ(j,v.x,v.y,v.z);
      }
      crust.geometry.computeVertexNormals();
      const halo=glow(ball,'flash',0xff6110);
      // The additive flare has an opaque black background. Fog would tint its entire quad.
      halo.material.fog=false;
      halo.scale.setScalar(size*4);
      const flames=Array.from({length:10},(_,n)=>glow(ball,'flame',n%2?0xff5805:0xffbc21));
      plan.stones.push({ball,crust,flames,start,size,delay:ultimate?0:.78+i*.44,
        flight:ultimate?2.35:.92,range:ultimate?radius*2/3:3.2});
    }
  }

  function updateLion(foe,dt,selected){
    const p=foe.plan;
    const frozen=foe.frozenUntil>now;
    if(!frozen) p.elapsed+=dt;
    for(const rock of p.stones){
      if(rock.done) continue;
      const {ball,start,size,range}=rock;
      const age=p.elapsed-rock.delay;
      ball.scale.setScalar(Math.min(1,.15+p.elapsed*2.5));
      rock.crust.rotation.set(p.elapsed*3,p.elapsed*2,0);
      if(age>=0 && !rock.target){
        const spot=physics.spawn_position(player.x,player.z,p.ultimate?foe.collisionRadius:.1,radius);
        const [x,y,z]=spot?pythonTuple(spot):[player.x,physics.height_at(player.x,player.z),player.z];
        rock.target=new T.Vector3(x,y+.105,z);
        rock.warning=effectGroup(foe.marker.group,rock.target);
        rock.ring=rune(rock.warning,0xff3c0a,range,Math.PI+.1);
        if(!p.ultimate) foe.model.release(now);
      }
      const t=T.MathUtils.clamp(age/rock.flight,0,1);
      const prev=ball.position.clone();
      if(rock.target){
        rock.ring.charge.value=t;
        const travel=p.ultimate?T.MathUtils.smoothstep(t,.55,1):t;
        ball.position.lerpVectors(start,rock.target,travel);
        ball.position.y+=p.ultimate?20*Math.sin(Math.PI*Math.pow(t,1.45)):6*Math.sin(Math.PI*t);
        if(p.ultimate){
          foe.body.position.copy(ball.position);
          foe.collisionBase=ball.position.y-foe.type.height;
        }
      }
      const trail=prev.sub(ball.position).normalize();
      rock.flames.forEach((flame,i)=>{
        const angle=i*2.4+p.elapsed*4;
        flame.position.set(Math.sin(angle),Math.cos(angle),Math.sin(angle*2)).multiplyScalar(size*.86);
        flame.position.addScaledVector(trail,size*i*.42);
        flame.scale.setScalar(size*(2.7-i*.15));
        flame.material.rotation=angle;
      });
      if(t===1){
        rock.done=true;
        ball.visible=rock.warning.visible=false;
        const point=rock.target;
        hitEffect('slam',point,0xff5305,range);
        hitEffect('orb',point,0xffbd42,range);
        if(p.ultimate){
          const blast=effectGroup(scene,point);
          const shell=addMesh(blast,new T.SphereGeometry(1,48,20,0,TAU,0,Math.PI/2),
            new T.MeshBasicMaterial({color:0xff6714,transparent:true,depthWrite:false,
              side:T.DoubleSide,blending:T.AdditiveBlending}));
          const sparks=Array.from({length:40},(_,i)=>glow(blast,'flame',i%2?0xff6020:0xffba36));
          shell.material.opacity=0;
          for(const spark of sparks) spark.material.opacity=0;
          effects.push({group:blast,time:0,duration:.75,draw:u=>{
            const r=range*(1-(1-u)**5);
            shell.scale.set(r,r*.35,r);
            shell.material.opacity=.38*(1-u)**2;
            sparks.forEach((spark,i)=>{
              const a=TAU*i/sparks.length;
              spark.position.set(r*Math.cos(a),u*(3+i%5),r*Math.sin(a));
              spark.scale.set(4,6+i%4,1);
              spark.material.opacity=(1-u)**2;
            });
          }});
          foe.collisionBase=point.y-.105;
          foe.body.position.y=foe.collisionBase+foe.type.height;
          foe.body.visible=true;
          foe.model.release(now);
        }
        if(Math.hypot(player.x-point.x,player.z-point.z)<=range && player.y-1.65-point.y<3)
          receiveDamage(p.attack.damage,foe);
      }
    }
    if(p.stones.every(rock=>rock.done)){
      clearMarker(foe);
      foe.plan=null;
      python.finish_attack(foe,p.kind,now,p.phase,foe.difficulty);
    }
    drawFoe(foe,dt,selected,frozen,0);
  }

  function prepareDragon(foe,kind,attack,origin,target,direction){
    const dive=kind==='slam';
    const group=effectGroup(scene,new T.Vector3());
    group.name=dive?'dragon-dive':'dragon-breath';
    const yaw=Math.atan2(direction.x,direction.z);
    const plan=foe.plan={dragon:true,dive,kind,attack,phase:foe.phase,origin,target,yaw,
      elapsed:0,delay:dive?1.35:.85,duration:dive?.56:(2.15/(3/5)),hit:false};
    foe.marker={group};
    if(dive){
      // Carry the rush past the initial player position so the dragon lands clear.
      target.addScaledVector(direction,3);
      python.flat_limit(target,radius-1.5);
      const safe=physics.spawn_position(target.x,target.z,foe.collisionRadius,radius);
      const [x,y,z]=safe?pythonTuple(safe):[origin.x,origin.y-.105,origin.z];
      target.set(x,y+.105,z);
      const landing=effectGroup(group,target);
      plan.ring=rune(landing,0xff3812,6,Math.PI+.1);
      const path=effectGroup(group,origin);
      path.lookAt(target);
      const length=origin.distanceTo(target);
      plan.lane=addMesh(path,new T.BoxGeometry(6,.06,length),
        new T.MeshBasicMaterial({color:0xff3211,transparent:true,depthWrite:false}));
      plan.lane.position.z=length/2;
      for(const side of [-1,1]){
        const edge=addMesh(path,new T.BoxGeometry(.1,.1,length),new T.MeshBasicMaterial({color:0xffbb55}));
        edge.position.set(side*3,.02,length/2);
      }
      foe.body.lookAt(x,foe.body.position.y,z);
    }else{
      plan.ember=glow(group,'flash',0xff7214);
      const beam=plan.beam=new T.Group();
      group.add(beam);
      beam.visible=false;
      for(const [width,color,opacity] of [[.32,0xffef92,1],[.69,0xff6610,.48],[1,0xff3406,.19]]){
        const core=addMesh(beam,new T.CylinderGeometry(width,width*.28,1,12),
          new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
        core.rotation.x=Math.PI/2;
        core.position.z=.5;
      }
      plan.flames=Array.from({length:64},(_,i)=>glow(group,'flame',i%3?0xff5905:0xffb920));
      for(const flame of plan.flames) flame.visible=false;
    }
  }

  function dragonBreath(foe,p,t){
    const mouth=foe.body.getObjectByName('dragonHead').localToWorld(new T.Vector3(0,-.12,.36));
    p.ember.position.copy(mouth);
    p.ember.scale.setScalar(1+2*p.charge);
    if(!p.active) return;
    const yaw=foe.body.rotation.y, dir=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const start=foe.body.position.clone().setY(0),dot=start.dot(dir);
    const end=start.addScaledVector(dir,Math.sqrt(dot*dot+radius*radius-start.lengthSq())-dot);
    end.y=physics.height_at(end.x,end.z)+.9;
    p.beam.visible=true;
    p.beam.position.copy(mouth);
    p.beam.lookAt(end);
    p.beam.scale.z=mouth.distanceTo(end);
    for(const [i,flame] of p.flames.entries()){
      const u=(i/64+t*1.6)%1, phase=i*13+t*28;
      flame.visible=true;
      flame.position.lerpVectors(mouth,end,u);
      flame.position.y+=u*(.45+.56*Math.sin(phase));
      flame.material.rotation=phase*.23;
      flame.scale.setScalar(1.6+u*2.5+.38*Math.cos(phase));
    }
    const center=player.clone().setY(player.y-.63);
    const closest=new T.Line3(mouth,end).closestPointToPoint(center,true,new T.Vector3());
    if(!p.hit && closest.distanceTo(center)<1.6){
      p.hit=true;
      receiveDamage(p.attack.damage,foe);
    }
  }

  function updateDragon(foe,dt,selected){
    const p=foe.plan, frozen=foe.frozenUntil>now;
    if(!frozen) p.elapsed+=dt;
    p.charge=Math.min(1,p.elapsed/p.delay);
    const t=T.MathUtils.clamp((p.elapsed-p.delay)/p.duration,0,1);
    if(!p.active && p.charge===1){
      p.active=true;
      foe.model.release(now);
    }
    const pos=foe.body.position;
    if(p.dive){
      foe.body.rotation.y=Math.atan2(p.target.x-p.origin.x,p.target.z-p.origin.z);
      p.ring.charge.value=p.charge;
      p.lane.material.opacity=.22+.13*Math.sin(p.elapsed*17);
      const lift=10*Math.sin(p.charge*Math.PI/2)*(1-t*t);
      if(p.active){
        if(!p.front){
          p.front=glow(foe.marker.group,'flash',0xff6a17);
          p.front.scale.set(6,2,1);
        }
        p.front.position.lerpVectors(p.origin,p.target,t);
      }
      pos.lerpVectors(p.origin,p.target,t);
      foe.collisionBase=pos.y-.105+lift;
      pos.y=foe.collisionBase+foe.type.height;
      if(t===1) hitEffect('slam',p.target,0xff4812,6);
      const gap=Math.hypot(player.x-pos.x,player.z-pos.z);
      if(p.active&&!p.hit&&gap<=(t===1?6:3)&&player.y-1.65<=pos.y-lift+1){
        p.hit=true;
        receiveDamage(p.attack.damage,foe);
      }
    }else{
      foe.body.rotation.y=p.yaw+(2*t-p.charge)*Math.PI/3;
    }
    drawFoe(foe,dt,selected,frozen,0);
    if(p.dive){
      for(const side of [-1,1]){
        const wing=foe.body.getObjectByName('wing'+side);
        wing.rotation.z+=side*(.48*Math.sin(p.elapsed*12)*(1-t)-.46*t);
      }
    }else dragonBreath(foe,p,t);
    if(t===1){
      clearMarker(foe);
      foe.plan=null;
      python.finish_attack(foe,p.kind,now,p.phase,foe.difficulty);
    }
  }

  function prepareMartial(foe){
    const plan=foe.plan, pos=foe.body.position;
    const dir=player.clone().sub(pos).setY(0);
    if(dir.lengthSq()<.0001) dir.copy(pos).negate().setY(0);
    if(!dir.lengthSq()) dir.z=1;
    dir.normalize();
    plan.direction=dir;
    foe.body.rotation.y=Math.atan2(dir.x,dir.z);
    plan.target=player.clone();
    plan.target.y-=.63;
    const first=plan.remaining===6;
    plan.attack.delay=plan.dart?(first?.52:.15):(first?.68:.33);
    foe.windup=now+plan.attack.delay;
    const group=effectGroup(scene,pos);
    group.rotation.y=foe.body.rotation.y;
    if(plan.dart){
      const spark=glow(group,'flash',foe.type.color);
      spark.position.z=.68;
      foe.marker={group,charge:t=>spark.scale.setScalar(.35+t*.62)};
    }else{
      // Positive intersection of the locked ray with the circular arena.
      const dot=pos.dot(dir), edge=radius-1;
      plan.distance=Math.max(0,Math.sqrt(Math.max(0,dot*dot+edge*edge-pos.x**2-pos.z**2))-dot);
      const line=addMesh(group,new T.BoxGeometry(.24,.06,plan.distance),
        new T.MeshBasicMaterial({color:0xff5533,transparent:true,depthWrite:false}));
      line.position.set(0,-foe.type.height+.15,plan.distance/2);
      foe.marker={group,charge:t=>{line.material.opacity=.32+.6*t;line.scale.x=2.5*(3-2*t);}};
    }
  }

  function nextMartial(foe){
    const plan=foe.plan;
    plan.dashing=false;
    if(--plan.remaining) prepareMartial(foe);
    else{
      python.finish_attack(foe,plan.kind,now,plan.phase,foe.difficulty);
      foe.plan=null;
    }
  }

  function dashMartial(foe,dt){
    const plan=foe.plan,pos=foe.body.position,start=pos.clone();
    const step=Math.min(plan.distance,dt*martialDashSpeed);
    pos.addScaledVector(plan.direction,step);
    plan.distance-=step;
    foe.collisionBase=physics.supports_at(pos.x,pos.z,Infinity,foe.collisionRadius,true);
    pos.y=foe.collisionBase+foe.type.height;
    const target=player.clone().setY(player.y-.63);
    const near=step>0?new T.Line3(start,pos).closestPointToPoint(target,true,new T.Vector3()):start;
    if(!plan.hit && near.distanceTo(target)<1.35){
      plan.hit=true;
      receiveDamage(plan.attack.damage,foe);
      hitEffect('slash',near,foe.type.color,2,foe.body.rotation.y);
    }
    const group=effectGroup(scene,start);
    group.rotation.y=foe.body.rotation.y;
    const streak=addMesh(group,new T.BoxGeometry(.32,.13,step+.4),
      new T.MeshBasicMaterial({color:0xffaa66,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    streak.position.z=step/2;
    effects.push({group,time:0,duration:.19,draw:t=>{streak.material.opacity=1-t;streak.scale.x=1+3*t;}});
    if(plan.distance<=0) nextMartial(foe);
  }

  function fire(foe){
    foe.model.release(now,foe.plan.kind);
    const plan=foe.plan;
    const {kind,attack,origin,target,direction}=plan;
    if(kind==='flurry'){
      const edgeDistance=distanceToArenaEdge(foe.body.position,direction,radius-1);
      foe.dash={direction:direction.clone(),remaining:edgeDistance/11,beat:0,hit:false,damage:attack.damage};
      clearMarker(foe);
      foe.plan=null;
      return;
    }
    if(target&&attack.damage&&kind!=='orb'&&kind!=='barrage'&&kind!=='flurry')sceneryHit(target,attack.damage,attack.range??1,true);
    if(foe.modelId==='martial'){
      clearMarker(foe);
      if(plan.dart){
        launch(foe,plan,0);
        hitEffect('orb',foe.body.position,foe.type.color,1);
        nextMartial(foe);
      }else{
        plan.dashing=true;
        plan.hit=false;
        hitEffect('slash',foe.body.position,foe.type.color,2,foe.body.rotation.y);
      }
      return;
    }
    if(kind==='roninFan'){
      plan.muzzle=foe.body.getObjectByName('warFan').localToWorld(new T.Vector3(0,-.28,0));
      for(const spread of plan.spreads) launch(foe,plan,spread);
      hitEffect('orb',plan.muzzle,0xffb942,1);
    }else if(kind==='crescent'){
      launchCrescent(foe,plan);
      clearMarker(foe);
      if(--plan.remaining) return warnCrescent(foe,plan);
    }else if(foe.laugher){
      laughWave(foe,plan);
    }else if(kind==='orb'||kind==='barrage'){
      if(plan.hammer) launch(foe,plan,0);
      else for(const spread of plan.spreads) launch(foe,plan,spread);
      hitEffect('orb',foe.body.position,foe.type.color,1);
    }else if(plan.points){
      for(const point of plan.points){
        hitEffect('storm',point,0x70cfff,attack.range);
        if(python.attack_hits('storm',origin,point,forward,player,physics)) receiveDamage(attack.damage,foe);
      }
    }else{
      const center=kind==='storm'?target:origin;
      hitEffect(kind,center,foe.type.color,attack.range,Math.atan2(direction.x,direction.z),attack.arc??1.05);
      const guard=plan.guard?.hp>0?plan.guard:null;
      if(python.attack_hits(kind,origin,center,direction,guard?.position??player,physics,attack.range,attack.slashDot??undefined)){
        if(guard) hitGuard(attack.damage);
        else receiveDamage(attack.damage,foe);
      }
    }
    clearMarker(foe);
    foe.plan=null;
    python.finish_attack(foe,kind,now,plan.phase,foe.difficulty);
  }

  // A missed leap keeps its launch-to-launch cadence. A throw starts a new cooldown.
  function updateTiger(foe,dt,selected){
    const jumpRadius=5.04;
    const pos=foe.body.position;
    if(foe.frozenUntil>now){
      foe.attack+=dt;
      drawFoe(foe,dt,selected,true,0);
      return;
    }
    if(!foe.plan){
      const forward=player.clone().sub(pos).setY(0).normalize();
      if(!forward.lengthSq()) forward.z=1;
      foe.body.rotation.y=Math.atan2(forward.x,forward.z);
      if(now<foe.attack){
        drawFoe(foe,dt,selected,false,0);
        return;
      }
      const desired=player.clone().addScaledVector(forward,-1.95);
      const safe=physics.spawn_position(desired.x,desired.z,foe.collisionRadius,radius);
      const [x,y,z]=safe?pythonTuple(safe):[pos.x,foe.collisionBase,pos.z];
      const target=new T.Vector3(x,y+.1,z);
      const group=effectGroup(scene,target);
      const ring=rune(group,0xff4122,jumpRadius,Math.PI+.1);
      foe.marker={group};
      const [,power]=pythonTuple(python.attack_profile('slam',foe.phase,foe.difficulty,foe.attackStrength));
      foe.plan={start:pos.clone(),target,ring,time:0,power};
      foe.attack=now+tigerJumpInterval;
    }
    const p=foe.plan;
    p.time+=dt;
    if(!p.grab){
      const t=Math.min(1,p.time/1.05);
      p.ring.charge.value=t;
      pos.lerpVectors(p.start,p.target,t);
      pos.y+=(foe.type.height-.1)*t+7*Math.sin(t*Math.PI);
      foe.collisionBase=pos.y-foe.type.height;
      if(t===1){
        clearMarker(foe);
        foe.model.release(now);
        hitEffect('slam',p.target,0xffbf34,jumpRadius);
        const inRange=Math.hypot(player.x-pos.x,player.z-pos.z)<=jumpRadius &&
          Math.abs(player.y-1.65-foe.collisionBase)<1.15;
        if(inRange && receiveDamage(Math.round(p.power*.24),foe) && foes.includes(foe)){
          p.grab=true;
          p.time=0;
          p.from=player.clone();
          p.direction=player.clone().sub(pos).setY(0).normalize();
          if(!p.direction.lengthSq()) p.direction.z=1;
          foe.body.rotation.y=Math.atan2(p.direction.x,p.direction.z);
          const drop=pos.clone().addScaledVector(p.direction,2.05);
          const safe=physics.spawn_position(drop.x,drop.z,.45,radius);
          const [x,y,z]=safe?pythonTuple(safe):[player.x,physics.height_at(player.x,player.z),player.z];
          p.drop=new T.Vector3(x,y+1.65,z);
          onGrab(true);
        }else foe.plan=null;
      }
    }else{
      const lift=T.MathUtils.smoothstep(p.time,0,.4);
      const jump=T.MathUtils.clamp((p.time-.4)/.94,0,1);
      const slam=T.MathUtils.smoothstep(jump,.68,1);
      const height=6.5*Math.sin(jump*Math.PI);
      foe.collisionBase=p.target.y-.1+height;
      pos.y=foe.collisionBase+foe.type.height;
      const held=pos.clone().addScaledVector(p.direction,1.05);
      held.y+=2.35;
      player.lerpVectors(p.from,held,lift).lerp(p.drop,slam);
      if(jump===1){
        foe.plan=null;

        foe.model.release(now);
        hitEffect('slam',p.drop.clone().setY(p.drop.y-1.55),0xff7525,5);
        receiveDamage(Math.round(p.power*.46),foe);
        foe.attack=now+2.5;
        onGrab(false);
      }
    }
    drawFoe(foe,dt,selected,false,0);
    if(foe.plan){
      const reach=p.grab?T.MathUtils.smoothstep(p.time,0,.4)-T.MathUtils.smoothstep(p.time,1.04,1.34):0;
      for(const side of [-1,1]){
        const arm=foe.body.getObjectByName('tigerArm'+side);
        const fist=foe.body.getObjectByName('tigerFist'+side);
        arm.rotation.set(p.grab?-1.2-reach*1.17:-2.1,0,side*(p.grab?-.1:.58));
        fist.rotation.set(-.54,0,-side*.26);
      }
    }
  }

  function updateRimuru(foe,dt,selected){
    const pos=foe.body.position;
    const frozen=foe.frozenUntil>now;
    if(frozen) foe.attack+=dt;
    const delay=3.5;
    if(!frozen && !foe.plan && now>=foe.attack-delay){
      if(!foe.deck?.length) foe.deck=[...bossUltimates];
      const [spell]=foe.deck.splice(Math.floor(Math.random()*foe.deck.length),1);
      const target=player.clone();
      target.y=physics.height_at(target.x,target.z)+.105;
      const group=effectGroup(scene,target);
      const ring=rune(group,0xff4929,radius*bossUltimateScale,Math.PI+.1);
      foe.marker={group};
      foe.plan={spell,target,attack:{delay},ring};
    }
    if(!frozen){
      const aim=foe.plan?.target??player;
      foe.body.rotation.y=Math.atan2(aim.x-pos.x,aim.z-pos.z);
      if(foe.plan){
        foe.windup=foe.attack;
        foe.plan.ring.charge.value=1-(foe.attack-now)/delay;
        if(now>=foe.attack){
          const {spell,target}=foe.plan;
          clearMarker(foe);
          foe.plan=null;
          foe.windup=0;
          foe.attack+=rimuruInterval;
          foe.model.release(now);
          ultimates.cast(spell,target,foe,radius);
        }
      }
    }
    drawFoe(foe,dt,selected,frozen,0);
  }

  function updateFoe(foe,dt,selected){
    const {body,type,model}=foe;
    if(foe.sentry&&updateSentry(foe,player,terrain,python.PLAYER_RADIUS*2,now,dt,guardFor(foe))){
      drawFoe(foe,dt,selected,foe.frozenUntil>now,0);
      return;
    }
    if(foe.dash){
      const dash=foe.dash,step=Math.min(dt,dash.remaining);
      const hit=python.flurry_step(foe,dash.direction,player,physics,step);
      if(hit&&!dash.hit){receiveDamage(dash.damage,foe);dash.hit=true;}
      dash.beat-=step;
      if(dash.beat<=0){
        spawnFlurryWave(foe,Math.atan2(dash.direction.x,dash.direction.z));
        model.release(now);
        dash.beat=.16;
      }
      drawFoe(foe,dt,selected,false,1);
      constrain(foe);
      python.flat_limit(body.position,radius-1);
      dash.remaining-=step;
      const radial=Math.hypot(body.position.x,body.position.z);
      const outward=body.position.x*dash.direction.x+body.position.z*dash.direction.z;
      if(dash.remaining<=0||(radial>=radius-1.02&&outward>0)){
        foe.dash=null;
        python.finish_attack(foe,'flurry',now,foe.phase,foe.difficulty);
      }
      return;
    }
    if(foe.ramming||foe.evading&&!foe.plan){
      foe.collisionBase=foe.escape?body.position.y-type.height:terrain.heightAt(body.position.x,body.position.z);
      body.position.y=foe.collisionBase+type.height;
      drawFoe(foe,dt,selected,false,1);
      return;
    }
    if(foe.enraged&&foe.attack>now)foe.attack-=dt*(foe.stage===9?.3:.2);
    if(foe.id==='warden') foe.phase=python.enemy_phase(foe.id,foe.hp,foe.maxHp);
    if(foe.modelId==='rimuru') return updateRimuru(foe,dt,selected);
    if(foe.modelId==='milkFrog') summonFriends(foe);
    if(foe.modelId==='tigerChampion') return updateTiger(foe,dt,selected);
    if(foe.modelId==='lionGuard'){
      const threshold=[.5,.2][foe.lionBursts??0];
      if(threshold && !foe.plan && foe.hp>0 && foe.hp<=foe.maxHp*threshold && !(foe.frozenUntil>now)){
        const [delay,damage]=pythonTuple(python.attack_profile('slam',foe.phase,foe.difficulty,foe.attackStrength));
        prepareLion(foe,true,{delay,damage});
      }
      if(foe.plan?.lion) return updateLion(foe,dt,selected);
    }
    if(foe.plan?.dragon && foe.windup) return updateDragon(foe,dt,selected);
    if(foe.plan?.dashing && foe.windup){
      const frozen=foe.frozenUntil>now;
      if(!frozen) dashMartial(foe,dt);
      drawFoe(foe,dt,selected,frozen,frozen?0:1);
      return;
    }
    const guard=(foe.modelId==='ronin'||foe.laugher||foe.modelId==='lionGuard'||foe.modelId==='blackDragon'||foe.modelId==='martial'||foe.modelId==='raider')?null:guardFor(foe);
    const [action,cancelled,yaw,dx,dz,moving,charge,frozen,turn]=pythonTuple(
      python.step_enemy(foe,guard?.position??player,foes,physics,now,dt,Boolean(foe.plan),foe.plan?.attack.delay??0,foe.difficulty));
    if(cancelled){
      clearMarker(foe);
      foe.plan=null;
    }
    if(turn&&!frozen) body.rotation.y=yaw;
    if(!frozen && foe.plan){
      foe.marker?.charge(charge);
      if(foe.plan.kind==='flurry'){
        foe.plan.direction.set(player.x-body.position.x,0,player.z-body.position.z).normalize();
        body.rotation.y=Math.atan2(foe.plan.direction.x,foe.plan.direction.z);
        if(foe.marker){
          foe.marker.group.rotation.y=body.rotation.y;
          foe.marker.setLength?.(distanceToArenaEdge(body.position,foe.plan.direction,radius-1));
        }
      }
    }
    if(action==='fire') fire(foe);
    else if(action) aim(foe,action,new T.Vector3(dx,0,dz),guard);
    constrain(foe);
    python.flat_limit(body.position,radius-1);
    drawFoe(foe,dt,selected,frozen,moving);
  }

  function drawFoe(foe,dt,selected,frozen,moving){
    const {body,type,model}=foe;
    foe.flash=Math.max(0,foe.flash-dt);
    const hit=Math.pow(foe.flash/.18,1.28);
    model.impact(hit);
    model.shell.emissive.setHex(foe.flash?0xffffff:frozen?0xcab5ff:foe.poison?0x7bc743:foe.phase===2?0xff305d:type.color);
    model.shell.emissiveIntensity=hit>0 ? .28+hit*2.6 : foe.plan ? .19 : foe===selected ? .083 : foe.phase===2||frozen||foe.poison ? .12 : .012;
    // Avoid washing out the bosses' skin and scale colours under targeting glow.
    if(foe.boss && !hit && !frozen && !foe.poison && mutedTint.has(foe.modelId)) model.shell.emissiveIntensity*=.056;
    if((mascotNames[foe.modelId]||body.name.startsWith('enemy-goblin')||body.name.startsWith('enemy-cinder')||body.name.startsWith('enemy-ring')||body.name.startsWith('enemy-gojo')) && !hit && !frozen && !foe.poison) model.shell.emissiveIntensity*=.15;
    model.aura.material.opacity=foe.plan ? .36 : foe===selected ? .28 : .16;
    const windup=foe.modelId==='tigerChampion'?0:foe.plan?.dragon?(foe.plan.charge??0):foe.plan&&!foe.plan.dashing?T.MathUtils.clamp(1-(foe.windup-now)/foe.plan.attack.delay,0,1):0;
    model.draw(now,moving,windup,foe.collisionBase,foe.phase,foe.plan?.kind);
    if(foe.launchUntil>now)foe.body.position.y+=1.7*Math.sin(Math.PI*(foe.launchUntil-now)/.65);
  }

  function updateShots(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i];
      const {group}=shot;
      const guard=shot.guard?.hp>0?shot.guard:null;
      const result=python.step_projectile(shot,guard?.position??player,physics,dt,radius);
      if(result===1)sceneryHit(group.position,shot.damage,1,true);
      if(result===2){if(guard) hitGuard(shot.damage);else receiveDamage(shot.damage,shot.foe);}
      if(result){
        hitEffect('orb',group.position,shot.color,1);
        dispose(group);
        shots.splice(i,1);
        continue;
      }
      if(shot.crescentWidth) continue;
      if(shot.sonic){
        shot.age+=dt;
        group.children.forEach((ring,i)=>{
          const size=(shot.foe.boss?1.05:.64)*(1-i*.18);
          ring.scale.setScalar(size*(.18+.82*Math.min(1,shot.age*6)+.06*Math.sin(shot.age*21-i)));
        });
        continue;
      }
      if(group.name==='enemy-projectile-hammer') group.rotateX(dt*14);
      if(group.name==='enemy-projectile-dart') group.rotateZ(dt*19);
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
        effect.onStep?.(1);
        dispose(effect.group);
        effects.splice(i,1);
      }else{
        const t=effect.time/effect.duration;
        effect.onStep?.(t);
        effect.draw(t);
      }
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
