import {python,pythonTuple} from './python-runtime.js';
import * as T from 'three';
import {enemyAttacks,enemyTypes} from './encounters.js';
import {vfxTexture} from './vfx-textures.js';
import {radius} from './arena.js';
import {createDuelist} from './duelist.js';
import {createEnemyModel} from './enemy-models.js';

const ringNames={ringHook:'赤拳鬥士',ringSlam:'震地力士',ringShot:'氣勁拳手',ringStorm:'雷紋鬥士'};
const cinderNames={cinderPike:'赤纓槍衛',cinderGuard:'赤纓重衛',cinderBolt:'赤纓弩衛',cinderRite:'赤纓祭衛'};
const goblinNames={goblinBlade:'哥布林斧兵',goblinBrute:'哥布林重槌兵',goblinShooter:'哥布林弩手',goblinOracle:'哥布林薩滿'};
const TAU=Math.PI*2;
const forward=new T.Vector3(0,0,1);
const FIRST_BOSS_SLASH_RANGE=4.2;
const FIRST_BOSS_SLASH_ARC=1.52;
const FIRST_BOSS_SLASH_DOT=Math.cos(FIRST_BOSS_SLASH_ARC);
const FLURRY_SPHERE_RANGE=6.2;
const FLURRY_SPHERE_DURATION=.54;
const FLURRY_BLADE_PAD=.65;
const FLURRY_BLADE_ICD=.45;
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

function distanceToArenaEdge(origin,direction,limit){
  const len=Math.hypot(direction.x,direction.z);
  if(!len) return 0;
  const nx=direction.x/len,nz=direction.z/len;
  const b=origin.x*nx+origin.z*nz;
  const c=origin.x*origin.x+origin.z*origin.z-limit*limit;
  const disc=b*b-c;
  if(disc<=0) return 0;
  return Math.max(0,-b+Math.sqrt(disc));
}

function lineMarker(group,color,length,width){
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},charge:{value:0},opacityScale:{value:1},uLength:{value:length}},
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec3 tint;
      uniform float charge,opacityScale,uLength;
      void main(){
        float across=abs(vUv.x*2.-1.);
        float along=1.-vUv.y;
        float body=1.-smoothstep(.88,1.,across);
        float rail=exp(-abs(across-.91)*44.)*body;
        float startCap=exp(-along*max(18.,uLength*3.2))*body;
        float endCap=exp(-abs(along-1.)*max(24.,uLength*4.2))*body;
        float centerLine=exp(-across*28.)*.24*body;
        float sweep=exp(-abs(along-charge*.98)*max(14.,uLength*2.2))*body;
        float fill=(along<=charge ? .18 : .06)*body;
        float density=max(6.,uLength*.95);
        float chevron=pow(.5+.5*cos((along*density+across*.85-charge*max(3.2,density*.32))*6.28318),14.)*(1.-smoothstep(.56,.90,across));
        float opacity=rail*.85+startCap*.45+endCap*.85+centerLine+sweep*.78+fill+chevron*(.22+charge*.34);
        vec3 color=mix(tint,vec3(1.,.93,.82),clamp(rail*.45+sweep*.62+endCap*.5+chevron*.28,0.,1.));
        gl_FragColor=vec4(color,clamp(opacity,0.,1.)*(.48+charge*.52)*opacityScale);
        #include <colorspace_fragment>
      }
    `,
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  });
  const mesh=addMesh(group,new T.PlaneGeometry(width,1),material);
  mesh.rotation.x=-Math.PI/2;
  const setLength=nextLength=>{
    const safe=Math.max(.5,nextLength);
    mesh.scale.set(1,safe,1);
    mesh.position.set(0,.02,safe*.5);
    material.uniforms.uLength.value=safe;
  };
  setLength(length);
  return {uniforms:material.uniforms,setLength};
}

function crescentGeometry(radius,arcAngle,width,segments=14){
  const positions=new Float32Array((segments+1)*2*3);
  const indices=[];
  for(let i=0;i<=segments;i++){
    const u=i/segments;
    const angle=(u-.5)*arcAngle;
    const taper=Math.sin(u*Math.PI);
    const sx=Math.sin(angle);
    const sz=Math.cos(angle);
    const outerR=radius;
    const innerR=radius-width*taper;
    const base=i*6;
    positions[base]=sx*outerR;
    positions[base+1]=0;
    positions[base+2]=sz*outerR-radius;
    positions[base+3]=sx*innerR;
    positions[base+4]=0;
    positions[base+5]=sz*innerR-radius;
    if(i<segments){
      const a=i*2,b=a+1,c=a+2,d=a+3;
      indices.push(a,b,c,b,d,c);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
}

const sphereBurstDirs=Array.from({length:18},(_,i)=>{
  const y=1-(i/(18-1))*2;
  const r=Math.sqrt(Math.max(0,1-y*y));
  const theta=i*2.399963229728653;
  return new T.Vector3(Math.cos(theta)*r,y*.88,Math.sin(theta)*r).normalize();
});

function attackArt(kind,group,color,range,arc=1.05){
  if(kind==='flurrySphere'){
    const outerGeom=crescentGeometry(.92,2.05,.24);
    const coreGeom=crescentGeometry(.92,1.88,.10);
    const outerMat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const coreMat=new T.MeshBasicMaterial({color:0xfff6e2,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const blades=sphereBurstDirs.map((dir,i)=>{
      const holder=new T.Group();
      holder.quaternion.setFromUnitVectors(forward,dir);
      const blade=new T.Group();
      const roll=i*1.17;
      blade.rotation.z=roll;
      const outerMesh=addMesh(blade,outerGeom,outerMat);
      const coreMesh=addMesh(blade,coreGeom,coreMat);
      coreMesh.position.y=.001;
      coreMesh.position.z=.015;
      holder.add(blade);
      group.add(holder);
      return {blade,roll,spin:(i%2?1:-1)*(.9+(i%3)*.35)};
    });
    const shellMat=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color(color)},opacity:{value:1}},
      vertexShader:`
        varying vec3 vNormal;
        varying vec3 vView;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vNormal=normalize(normalMatrix*normal);
          vView=normalize(-mv.xyz);
          gl_Position=projectionMatrix*mv;
        }
      `,
      fragmentShader:`
        varying vec3 vNormal;
        varying vec3 vView;
        uniform vec3 tint;
        uniform float opacity;
        void main(){
          float fres=pow(1.-abs(dot(vNormal,vView)),2.4);
          vec3 col=mix(tint,vec3(1.,.95,.85),fres*.65);
          gl_FragColor=vec4(col,fres*opacity*.55);
          #include <colorspace_fragment>
        }
      `,
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
    });
    const shell=addMesh(group,new T.SphereGeometry(1,20,14),shellMat);
    const flash=glow(group,'flash',color);
    return t=>{
      const ease=1-(1-t)**2.6;
      const fade=Math.min(1,t*7)*(1-t)**1.35;
      const dist=.32+ease*range;
      const sc=.52+ease*1.15;
      for(const item of blades){
        item.blade.position.z=dist;
        item.blade.scale.set(sc,1,sc);
        item.blade.rotation.z=item.roll+t*item.spin;
      }
      outerMat.opacity=fade*.88;
      coreMat.opacity=fade;
      shell.scale.setScalar(.45+ease*range*.82);
      shellMat.uniforms.opacity.value=(1-t)**1.6;
      flash.scale.setScalar(1.3+t*3.4);
      flash.material.opacity=(1-t)**2.8;
    };
  }
  if(kind==='slash'){
    const blade=glow(group,'slash',color);
    blade.position.set(0,.85,range*.5);
    blade.scale.set(range*2,range*1.07,1);
    const sweepSpan=arc*2;
    const arcMeshes=Array.from({length:2},(_,i)=>{
      const material=new T.MeshBasicMaterial({color:i?color:0xffe5d8,transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false});
      const curve=new T.CatmullRomCurve3(Array.from({length:18},(_,n)=>{
        const angle=(n/17-.5)*sweepSpan;
        return new T.Vector3(Math.sin(angle)*range*.80,1.0+i*.23+angle*.28,Math.cos(angle)*range*.80);
      }));
      return addMesh(group,new T.TubeGeometry(curve,22,.032+i*.045,6,false),material);
    });
    return t=>{
      blade.material.rotation=.80-t*1.85;
      blade.material.opacity=Math.sin(Math.PI*t);
      for(const [i,band] of arcMeshes.entries()){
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

export function setupEnemies({scene,foes,player,receiveDamage,constrain,terrain}){
  const shots=[],effects=[];
  const physics=terrain?.logic??python.Terrain();
  let now=0;

  function spawn(id,x,z,stage,index,difficulty='normal',{strength=1,boss=false,duelist=null,modelId=id}={}){
    const type=duelist?{...enemyTypes[id],name:'緋髮劍姬',color:0xffb739}:
      ringNames[modelId]?{...enemyTypes[id],name:ringNames[modelId]}:
      cinderNames[modelId]?{...enemyTypes[id],name:cinderNames[modelId]}:
      goblinNames[modelId]?{...enemyTypes[id],name:goblinNames[modelId]}:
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
    const foe={id,type,model,body,hp,maxHp:hp,difficulty,strength,attackStrength,boss,phase:1,attack:now+attack,side,
      collisionRadius,collisionHeight,collisionBase:ground,
      windup:0,slow:0,flash:0,sequence:0,plan:null,marker:null};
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
    const label=foe.type.name;
    let prevRadius=.32;
    let hit=false;
    hitEffect('flurrySphere',origin,foe.type.color,FLURRY_SPHERE_RANGE,yaw,1.05,t=>{
      const currRadius=.32+(1-(1-t)**2.6)*FLURRY_SPHERE_RANGE;
      if(!hit&&now>=(foe.bladeHitUntil??0)){
        const dist=Math.hypot(player.x-origin.x,(player.y-.63)-origin.y,player.z-origin.z);
        if(dist>=prevRadius-FLURRY_BLADE_PAD&&dist<=currRadius+FLURRY_BLADE_PAD){
          receiveDamage(bladeDamage,label);
          foe.bladeHitUntil=now+FLURRY_BLADE_ICD;
          hit=true;
        }
      }
      prevRadius=currRadius;
    });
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
    shots.push({group,velocity,life:1.85,damage:plan.attack.damage,label:foe.type.name,color:foe.type.color,core,tail});
  }

  function aim(foe,kind,direction){
    const firstBossSlash=Boolean(foe.firstBoss&&kind==='slash');
    const [delay,damage,spreads]=pythonTuple(python.attack_profile(kind,foe.phase,foe.difficulty,foe.attackStrength,firstBossSlash));
    const range=firstBossSlash?FIRST_BOSS_SLASH_RANGE:enemyAttacks[kind].range;
    const arc=firstBossSlash?FIRST_BOSS_SLASH_ARC:1.03;
    const slashDot=firstBossSlash?FIRST_BOSS_SLASH_DOT:.52;
    const attack={...enemyAttacks[kind],delay,damage,range,arc,slashDot};
    const origin=foe.body.position.clone();
    const target=player.clone();
    [origin.y,target.y]=pythonTuple(python.attack_heights(kind,origin,player,physics));
    const floor=kind==='storm'?target:origin;
    const group=effectGroup(scene,floor);
    group.rotation.y=Math.atan2(direction.x,direction.z);
    let charge,setLength=null;
    if(kind==='orb'||kind==='barrage'){
      const spark=glow(group,'flash',foe.type.color);
      spark.position.y=foe.type.height;
      charge=t=>{spark.scale.setScalar(.6+t*1.44);spark.material.opacity=.43+t*.55;};
    } else if(kind==='flurry'){
      const lineLength=distanceToArenaEdge(origin,direction,radius-1);
      const line=lineMarker(group,foe.type.color,lineLength,foe.collisionRadius*2+.65);
      charge=t=>{line.uniforms.charge.value=t;};
      setLength=line.setLength;
    } else {
      const uniform=rune(group,foe.type.color,attack.range,kind==='slash'?attack.arc:Math.PI+.11);
      charge=t=>{uniform.charge.value=t;};
    }
    foe.marker={group,charge,setLength};
    foe.plan={kind,attack,spreads,phase:foe.phase,origin,target,direction:direction.clone()};
  }

  function fire(foe){
    foe.model.release(now);
    const plan=foe.plan;
    const {kind,attack,origin,target,direction}=plan;
    if(kind==='flurry'){
      const edgeDist=distanceToArenaEdge(foe.body.position,direction,radius-1);
      foe.dash={direction:direction.clone(),remaining:edgeDist/11,beat:0,hit:false,damage:attack.damage};
      clearMarker(foe);
      foe.plan=null;
      return;
    }
    if(kind==='orb'||kind==='barrage'){
      for(const spread of plan.spreads) launch(foe,plan,spread);
      hitEffect('orb',foe.body.position,foe.type.color,1);
    }else{
      const center=kind==='storm'?target:origin;
      hitEffect(kind,center,foe.type.color,attack.range,Math.atan2(direction.x,direction.z),attack.arc);
      if(python.attack_hits(kind,origin,center,direction,player,physics,attack.range,attack.slashDot)) receiveDamage(attack.damage,foe.type.name);
    }
    clearMarker(foe);
    foe.plan=null;
    python.finish_attack(foe,kind,now,plan.phase,foe.difficulty);
  }

  function updateFoe(foe,dt,selected){
    const {body,type,model}=foe;
    if(foe.dash){
      const dash=foe.dash;
      const step=Math.min(dt,dash.remaining);
      const hit=python.flurry_step(foe,dash.direction,player,physics,step);
      if(hit&&!dash.hit){receiveDamage(dash.damage,type.name);dash.hit=true;}
      dash.beat-=step;
      if(dash.beat<=0){
        spawnFlurryWave(foe,Math.atan2(dash.direction.x,dash.direction.z));
        model.release(now);
        dash.beat=.16;
      }
      model.draw(now,1,.8,foe.collisionBase,foe.phase);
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
    if(foe.id==='warden') foe.phase=python.enemy_phase(foe.id,foe.hp,foe.maxHp);
    const [action,cancelled,yaw,dx,dz,moving,charge,frozen,turn]=pythonTuple(
      python.step_enemy(foe,player,foes,physics,now,dt,Boolean(foe.plan),foe.plan?.attack.delay??0,foe.difficulty));
    if(cancelled){
      clearMarker(foe);
      foe.plan=null;
    }
    if(turn&&!frozen) body.rotation.y=yaw;
    if(!frozen && foe.plan){
      foe.marker?.charge(charge);
      if(foe.plan.kind==='flurry'){
        const direction=new T.Vector3(player.x-body.position.x,0,player.z-body.position.z).normalize();
        foe.plan.direction.copy(direction);
        body.rotation.y=Math.atan2(direction.x,direction.z);
        if(foe.marker){
          foe.marker.group.rotation.y=body.rotation.y;
          foe.marker.setLength?.(distanceToArenaEdge(body.position,direction,radius-1));
        }
      }
    }
    if(action==='fire') fire(foe);
    else if(action) aim(foe,action,new T.Vector3(dx,0,dz));
    constrain(foe);
    python.flat_limit(body.position,radius-1);
    foe.flash=Math.max(0,foe.flash-dt);
    const hit=Math.pow(foe.flash/.18,1.28);
    model.impact(hit);
    model.shell.emissive.setHex(foe.flash?0xffffff:frozen?0xcab5ff:foe.poison?0x7bc743:foe.phase===2?0xff305d:type.color);
    model.shell.emissiveIntensity=hit>0 ? .28+hit*2.6 : foe.plan ? .19 : foe===selected ? .083 : foe.phase===2||frozen||foe.poison ? .12 : .012;
    // Avoid washing out the bosses' skin and scale colours under targeting glow.
    if((body.name==='enemy-blackDragon'||body.name==='enemy-lionGuard'||body.name==='enemy-tigerChampion') && !hit && !frozen && !foe.poison) model.shell.emissiveIntensity*=.056;
    if((body.name.startsWith('enemy-goblin')||body.name.startsWith('enemy-cinder')||body.name.startsWith('enemy-ring')) && !hit && !frozen && !foe.poison) model.shell.emissiveIntensity*=.15;
    model.aura.material.opacity=foe.plan ? .36 : foe===selected ? .28 : .16;
    const windup=foe.plan?T.MathUtils.clamp(1-(foe.windup-now)/foe.plan.attack.delay,0,1):0;
    model.draw(now,moving,windup,foe.collisionBase,foe.phase);
  }

  function updateShots(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i];
      const {group}=shot;
      const result=python.step_projectile(shot,player,physics,dt,radius);
      if(result===2) receiveDamage(shot.damage,shot.label);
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
    update(time,dt,selected){
      now=time;
      for(const foe of foes) if(foe.id) updateFoe(foe,dt,selected);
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
