import {python} from './python-runtime.js';
import * as T from 'three';

export function relief(parent,outline,depth,material,x,y,z){
  const shape=new T.Shape();
  outline.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));
  shape.closePath();
  const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,
    bevelSize:depth*.27,bevelThickness:depth*.22,bevelSegments:2}),material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

const geometries={sphere:T.SphereGeometry,box:T.BoxGeometry,cylinder:T.CylinderGeometry,
  dodecahedron:T.DodecahedronGeometry};
const config=(kind,...args)=>JSON.parse(python.mesh_config(kind,...args));
function mount(parts,parents,materials){
  for(const [shape,parent,args,material,position,scale,rotation,name] of parts){
    const target=parents[parent];
    let object;
    if(shape==='relief') object=relief(target,...args,materials[material],...position);
    else{
      object=shape==='group'?new T.Group():new T.Mesh(new geometries[shape](...args),materials[material]);
      object.position.set(...position);
      target.add(object);
    }
    if(scale) object.scale.set(...scale);
    if(rotation) object.rotation.set(...rotation);
    if(name) parents[name]=object;
  }
}

export function decorateAvatar(body,shoulders,materials){
  mount(config('avatar'),{root:body,shoulder0:shoulders[0],shoulder1:shoulders[1]},materials);
}

export function decorateEnemy(rig,id,materials){
  mount(config('enemy',id),{root:rig},materials);
}

export function decorateSummon(root,id){
  const [tone,parts]=config('summon',id);
  const metal=new T.MeshStandardMaterial({color:tone,emissive:tone,emissiveIntensity:.24,
    roughness:.38,metalness:.54});
  const plate=new T.MeshStandardMaterial({color:0x30283b,roughness:.56,metalness:.34});
  mount(parts,{root},{metal,plate});
}

export function buildStageRelief(parent,width,depth,height,theme,metal,stone){
  mount(config('stage',width,depth,height,theme),{root:parent},{metal,stone});
}

export function buildBackdropRelief(parent,theme,materials){
  mount(config('backdrop',theme),{root:parent},materials);
}
