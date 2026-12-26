import {python} from './python-runtime.js';
import * as T from 'three';

function relief(parent,outline,depth,material,x,y,z){
  const shape=new T.Shape();
  outline.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));
  shape.closePath();
  const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,
    bevelSize:depth*.27,bevelThickness:depth*.22,bevelSegments:2}),material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

const geometries={box:T.BoxGeometry,cylinder:T.CylinderGeometry};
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

export function buildStageRelief(parent,width,depth,height,theme,metal,stone){
  mount(config('stage',width,depth,height,theme),{root:parent},{metal,stone});
}

export function buildBackdropRelief(parent,theme,materials){
  mount(config('backdrop',theme),{root:parent},materials);
}
