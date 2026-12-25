import {createMilkFrog} from './milk-frog.js';
import {martialHead,raiderSkin} from './raider-skin.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {python,pythonTuple} from './python-runtime.js';
import {articulatedLeg,cloth,joint,loft,lowestSole,piece,plate,strideLeg} from './character-mesh.js';
import {vfxTexture} from './vfx-textures.js';

// Only the rigid parts of one bone are combined. The joints and sole markers
// stay independent, so neither the gait nor the hit reaction deforms armour.
function pack(bone){
  const batches=new Map();
  for(const part of [...bone.children]){
    if(!part.isMesh) continue;
    const {material,geometry}=part;
    const surface=material.isMeshBasicMaterial?'glow':'shell';
    if(!batches.has(surface)) batches.set(surface,[]);
    part.updateMatrix();
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.deleteAttribute('uv');
    g.applyMatrix4(part.matrix);
    const colors=new Float32Array(3*g.attributes.position.count);
    for(let i=0;i<colors.length;i+=3) material.color.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    batches.get(surface).push(g);
    bone.remove(part);
  }
  for(const [surface,parts] of batches){
    const batch=piece(bone,mergeGeometries(parts),partsMaterial[surface]);
    batch.name=surface;
  }
}

// Stretch a ribbed membrane between adjacent wing fingers.
function sail(wrist,left,right){
  const geo=new T.PlaneGeometry(1,1,12,9);
  const p=geo.attributes.position;
  const start=new T.Vector3(...wrist),a=new T.Vector3(...left),b=new T.Vector3(...right);
  const vertex=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const u=i%13/12,t=Math.floor(i/13)/9;
    const arch=Math.sin(Math.PI*u);
    vertex.lerpVectors(a,b,u).lerp(start,1-t*(1-.135*arch));
    vertex.z+=t*arch*(.085+.012*Math.cos(u*Math.PI*8));
    p.setXYZ(i,vertex.x,vertex.y,vertex.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Continuous tapered strands avoid gaps at bends in the lion's mane.
function hairLock(points,smooth=false){
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const steps=smooth?4:1,sides=smooth?10:5;
  const segments=(points.length-1)*steps;
  const geometry=new T.TubeGeometry(path,segments,1,sides,false);
  const positions=geometry.attributes.position,center=new T.Vector3(),v=new T.Vector3();
  for(let row=0;row<=segments;row++){
    path.getPointAt(row/segments,center);
    const k=Math.floor(row/steps);
    const width=T.MathUtils.lerp(points[k][3],points[Math.ceil(row/steps)][3],row/steps-k);
    for(let j=0;j<=sides;j++){
      const i=row*(sides+1)+j;
      v.fromBufferAttribute(positions,i).sub(center).multiplyScalar(width).add(center);
      positions.setXYZ(i,v.x,v.y,v.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The gold shell and lining follow the same fluted shoulder arc.
function mantle(layer){
  const geo=new T.PlaneGeometry(1,1,40,24);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const a=(i%41/20-1)*2.03;
    const t=Math.floor(i/41)/24;
    const v=layer===2?.79+t*.067:t;
    const spread=Math.sqrt(v);
    const fold=.045*Math.cos(12*a)*spread;
    const inset=layer===1?-.012:layer===2?.009:0;
    const edge=Math.pow(Math.abs(a)/2.03,4);
    p.setXYZ(i,Math.sin(a)*(.225+.59*spread+fold+inset),
      -v*(1.42-.99*edge)+.034*v*Math.cos(9*a),
      -Math.cos(a)*(.155+.416*spread+fold+inset)-.4*v);
  }
  geo.computeVertexNormals();
  return geo;
}

const up=new T.Vector3(0,1,0);
function sculpt(parent,[kind,color,position,rotation,args],paint,rounded=false){
  const mat=paint(color);
  const [a,b,c,d]=args;
  if(kind==='rod'){
    const from=new T.Vector3(...position),to=new T.Vector3(...a);
    const axis=to.clone().sub(from);
    const rod=piece(parent,new T.CylinderGeometry(c,b,axis.length(),d),mat);
    rod.position.copy(from).lerp(to,.5);
    rod.quaternion.setFromUnitVectors(up,axis.normalize());
    return;
  }
  let part;
  if(kind==='faceBand'){
    const strip=new T.BufferGeometry(),indices=[];
    strip.setAttribute('position',new T.Float32BufferAttribute(a,3));
    for(let i=0;i<a.length/3-2;i+=2) indices.push(i,i+2,i+1,i+1,i+2,i+3);
    strip.setIndex(indices);
    strip.computeVertexNormals();
    part=piece(parent,strip,mat);
  }else if(kind==='mantle') part=piece(parent,mantle(a),mat);
  else if(kind==='lock') part=piece(parent,hairLock(a,rounded),mat);
  else if(kind==='sail') part=piece(parent,sail(a,b,c),mat);
  else if(kind==='plate') part=plate(parent,a,b,mat,...position,c);
  else if(kind==='loft') part=piece(parent,loft(a,b),mat,...position);
  else if(kind==='ring') part=piece(parent,new T.TorusGeometry(a,b,6,32,c),mat,...position);
  else if(kind==='cloth') part=piece(parent,cloth(a,b,c),mat,...position);
  else if(kind==='gem'||kind==='oval'){
    const geo=kind==='gem'?new T.OctahedronGeometry(1):
      rounded?new T.SphereGeometry(1,24,16):new T.SphereGeometry(1,12,9);
    part=piece(parent,geo,mat,...position);
    part.scale.set(a,b,c);
  }else throw new Error('Unknown enemy shape '+kind);
  part.rotation.set(...rotation,'YXZ');
}

// Templates never enter a scene. Each spawn owns its disposable geometry and
// materials, while the expensive bevels and vertex colours are built only once.
const templates=new Map();
const partsMaterial={shell:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
  metalness:.31,roughness:.46}),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};
function template(id){
  if(templates.has(id)) return templates.get(id);
  const spec=JSON.parse(python.enemy_model(id));
  const palette=new Map();
  function paint(color){
    if(!palette.has(color)){
      const mat=typeof color==='string'?new T.MeshBasicMaterial({color:spec[color]}):
        new T.MeshStandardMaterial({color});
      palette.set(color,mat);
    }
    return palette.get(color);
  }
  const root=new T.Group();
  const bones={base:root};
  const rounded=spec.bones.some(([name])=>name==='mascotHead'||name==='slimeLord');
  for(const [name,parent,position,parts] of spec.bones){
    const bone=joint(bones[parent],...position);
    bone.name=name;
    bones[name]=bone;
    for(const part of parts) sculpt(bone,part,paint,rounded);
  }
  if(spec.legs){
    const [spacing,width,length,metal,trim]=spec.legs;
    const materials={shell:paint(metal),trim:paint(trim),dark:paint(0x151322)};
    for(const side of [-1,1]){
      const leg=articulatedLeg(root,spacing*side,-.16,width,length,materials,1,!['mahoraga','sukuna','raider','martial'].includes(id)&&!id.startsWith('north')&&!id.startsWith('shadow')&&!id.startsWith('goblin')&&!id.startsWith('ring')&&!id.startsWith('gojo'));
      for(const key of ['hip','knee','ankle']){
        leg[key].name=key+side;
        for(const part of spec.ornaments[key]??[]) sculpt(leg[key],part,paint);
      }
    }
  }
  const groups=[];
  root.traverse(node=>{if(node.isGroup) groups.push(node);});
  for(const bone of groups) pack(bone);
  if(id==='martial') bones.head.add(martialHead());
  if(id==='raider'){
    for(const name of ['torso','skull','arm-1','arm1','pelt']) bones[name].add(raiderSkin(name));
  }
  const data={root,spec};
  templates.set(id,data);
  return data;
}

// Solve in torso space. Each palm is fixed to its grip on the moving weapon.
function twoHandedGrip(bones){
  const weapon=bones.greatAxe??bones.fieldBow;
  if(!weapon) return null;
  const target=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3();
  const arms=[-1,1].map(s=>({s,upper:bones['bicep'+s],lower:bones['bracer'+s],grip:bones['haftGrip'+s]}));
  return ()=>{
    weapon.updateMatrix();
    for(const {s,upper,lower,grip} of arms){
      target.copy(grip.position).applyMatrix4(weapon.matrix);
      axis.subVectors(target,upper.position);
      const distance=axis.length();
      axis.normalize();
      bend.set(.69*s,-1,-.4);
      bend.addScaledVector(axis,-bend.dot(axis)).normalize();
      const reach=Math.max(.31,distance*.5);
      lower.position.lerpVectors(upper.position,target,.5)
        .addScaledVector(bend,Math.sqrt(Math.max(0,reach*reach-distance*distance*.25)));
      upper.quaternion.setFromUnitVectors(up,axis.subVectors(lower.position,upper.position).normalize());
      lower.quaternion.setFromUnitVectors(up,axis.subVectors(target,lower.position).normalize());
      upper.scale.y=reach/.31;
      lower.scale.y=reach/.315;
    }
  };
}

export function createEnemyModel(id,type){
  if(id==='littleFrog'){
    const frog=createMilkFrog(type);
    frog.root.name='enemy-littleFrog';
    return frog;
  }
  if(id==='milkFrog') return createMilkFrog(type);
  const {root:source,spec}=template(id.startsWith('gojo')?'gojoBlade':id);
  const root=source.clone();
  root.name='enemy-'+id;
  root.scale.setScalar(type.scale);
  const shell=partsMaterial.shell.clone(),glow=partsMaterial.glow.clone();
  shell.emissive.setHex(type.color);
  shell.emissiveIntensity=.012;
  const skinName=id==='martial'?'portrait':'tattoos';
  const skin=source.getObjectByName(skinName)?.material.clone();
  const bones={};
  root.traverse(node=>{
    if(node.isMesh){
      node.geometry=node.geometry.clone();
      node.material=node.name===skinName?skin:node.name==='glow'?glow:shell;
    }else if(node.name) bones[node.name]=node;
  });
  const flames=bones.emberLance?Array.from({length:5},(_,i)=>{
    const flame=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flame'),color:i%2?0xff7321:0xffbc47,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    flame.position.z=.847+i*.103;
    bones.emberLance.add(flame);
    return flame;
  }):null;
  const mascot=Boolean(bones.mascotHead);
  if(mascot){shell.metalness=0;shell.roughness=.78;}
  const grip=twoHandedGrip(bones);
  const legs=spec.legs?[-1,1].map(side=>{
    const ankle=bones['ankle'+side];
    return {hip:bones['hip'+side],knee:bones['knee'+side],ankle,
      points:ankle.children.filter(n=>n.name==='sole-contact')};
  }):null;
  const aura=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:type.color,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.2}));
  bones.torso.add(aura);
  aura.position.set(...spec.aura);
  aura.scale.setScalar(.5);
  let recoil=0,released=-Infinity,lastAttack='';
  function impact(power){
    recoil=power;
    if(skin){
      skin.emissive.setHex(0xfffbf1);
      skin.emissiveIntensity=power*2.9;
    }
    shell.emissive.setHex(power>0?0xfffbf1:type.color);
    shell.emissiveIntensity=power*2.9+.012;
  }
  function draw(time,moving,windup,floor=root.position.y-type.height,phase=1,attack=lastAttack){
    const [stride,pose]=pythonTuple(python.enemy_pose(id,time,moving,windup,time-released,phase,attack));
    for(const [name,x,y,z] of pose) bones[name].rotation.set(x,y,z);
    if(bones.slimeLord){
      bones.torso.position.y=.24+.083*Math.sin(time*3)+.12*windup;
      bones.slimeOrb.position.y=-.66+.115*Math.sin(time*4);
    }
    if(mascot){
      if(bones.smileMouth){
        const laugh=Math.max(windup,Math.max(0,1-(time-released)/.72));
        bones.smileMouth.scale.y=.11+laugh*(.97+.2*Math.sin(time*30));
        for(const s of [-1,1]) bones['smileEye'+s].scale.y=1-.91*laugh;
      }
      const floorY=(floor-root.position.y)/type.scale;
      const hop=id.startsWith('meituan')||id==='milkEgg'||id==='milkBean'?Math.abs(stride)*.18:0;
      bones.torso.position.y=floorY+1+hop+.036*Math.abs(stride);
      for(const s of [-1,1]){
        const foot=bones['step'+s];
        foot.position.y=floorY+hop+(hop?0:Math.max(0,s*stride)*.112);
        foot.position.z=hop?-.5*hop:s*stride*.134;
      }
    }
    if(id==='blackDragon'){
      // Compensate for each rotating leg's arc, lifting only the swinging paw.
      const ground=(floor-root.position.y)/type.scale;
      for(const side of [-1,1]) for(const part of ['foreleg','haunch']){
        const name=part+side,hip=bones[name],paw=bones['paw'+name];
        const lift=Math.max(0,stride*side*(part==='foreleg'?1:-1))*.135;
        const angle=hip.rotation.x;
        hip.position.y=ground+.082+lift-paw.position.y*Math.cos(angle)+paw.position.z*Math.sin(angle);
      }
    }
    flames?.forEach((flame,i)=>{
      const flicker=Math.sin(17*time+i*2.4);
      const size=(.284+.061*flicker)*(1+.68*windup+.71*Math.max(0,1-(time-released)/.29));
      flame.scale.set(size,size*1.43,1);
      flame.material.rotation=.27*flicker;
      flame.material.opacity=.86+.14*Math.cos(21*time+i);
    });
    grip?.();
    bones.torso.rotation.x-=recoil*.15;
    bones.torso.rotation.z+=recoil*.07;
    bones.torso.position.z=-recoil*.10;
    if(legs){
      legs.forEach((leg,i)=>{
        const swing=i?-stride:stride;
        strideLeg(leg,swing,-Math.max(0,swing)*.56);
      });
      root.updateWorldMatrix(true,false);
      const offset=(floor-lowestSole(legs))/root.matrixWorld.elements[5];
      for(const leg of legs) leg.hip.position.y+=offset;
      bones.torso.position.y=legs[0].hip.position.y+.16;
    }
  }
  draw(0,0,0);
  return {root,shell,aura,draw,impact,
    mouthOrigin:bones.smileMouth?()=>bones.smileMouth.getWorldPosition(new T.Vector3()):undefined,
    release(time,attack=''){released=time;lastAttack=attack;}};
}
