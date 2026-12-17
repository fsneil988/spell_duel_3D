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

const up=new T.Vector3(0,1,0);
function sculpt(parent,[kind,color,position,rotation,args],paint){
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
  if(kind==='plate') part=plate(parent,a,b,mat,...position,c);
  else if(kind==='loft') part=piece(parent,loft(a,b),mat,...position);
  else if(kind==='ring') part=piece(parent,new T.TorusGeometry(a,b,6,32,c),mat,...position);
  else if(kind==='cloth') part=piece(parent,cloth(a,b,c),mat,...position);
  else if(kind==='gem'||kind==='oval'){
    const geo=kind==='gem'?new T.OctahedronGeometry(1):new T.SphereGeometry(1,12,9);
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
  for(const [name,parent,position,parts] of spec.bones){
    const bone=joint(bones[parent],...position);
    bone.name=name;
    bones[name]=bone;
    for(const part of parts) sculpt(bone,part,paint);
  }
  if(spec.legs){
    const [spacing,width,length,metal,trim]=spec.legs;
    const materials={shell:paint(metal),trim:paint(trim),dark:paint(0x151322)};
    for(const side of [-1,1]){
      const leg=articulatedLeg(root,spacing*side,-.16,width,length,materials,1);
      for(const key of ['hip','knee','ankle']){
        leg[key].name=key+side;
        for(const part of spec.ornaments[key]??[]) sculpt(leg[key],part,paint);
      }
    }
  }
  const groups=[];
  root.traverse(node=>{if(node.isGroup) groups.push(node);});
  for(const bone of groups) pack(bone);
  const data={root,spec};
  templates.set(id,data);
  return data;
}

export function createEnemyModel(id,type){
  const {root:source,spec}=template(id);
  const root=source.clone();
  root.name='enemy-'+id;
  root.scale.setScalar(type.scale);
  const shell=partsMaterial.shell.clone(),glow=partsMaterial.glow.clone();
  shell.emissive.setHex(type.color);
  shell.emissiveIntensity=.012;
  const bones={};
  root.traverse(node=>{
    if(node.isMesh){
      node.geometry=node.geometry.clone();
      node.material=node.name==='glow'?glow:shell;
    }else if(node.name) bones[node.name]=node;
  });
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
  let recoil=0,released=-Infinity;
  function impact(power){
    recoil=power;
    shell.emissive.setHex(power>0?0xfffbf1:type.color);
    shell.emissiveIntensity=power*2.9+.012;
  }
  function draw(time,moving,windup,floor=root.position.y-type.height,phase=1){
    const [stride,pose]=pythonTuple(python.enemy_pose(id,time,moving,windup,time-released,phase));
    for(const [name,x,y,z] of pose) bones[name].rotation.set(x,y,z);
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
  return {root,shell,aura,draw,impact,release(time){released=time;}};
}
