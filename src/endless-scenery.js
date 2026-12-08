import * as T from 'three';
import {python} from './python-runtime.js';

function createLandforms(root,terrain,cameraObstacles){
  const size=python.CHUNK_SIZE;
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  const chunks=new Map();
  const block=new T.BoxGeometry(1,1,1);
  const stone=new T.DodecahedronGeometry(.66);
  const shard=new T.OctahedronGeometry(.57);
  const terrace=new T.MeshStandardMaterial({color:0x304b5e,roughness:.85});
  const trim=new T.MeshStandardMaterial({color:0x537889,roughness:.7,metalness:.16});
  const dark=new T.MeshStandardMaterial({color:0x22394c,roughness:.89,flatShading:true});
  const light=new T.MeshStandardMaterial({color:0x8eefff,emissive:0x408bae,emissiveIntensity:.53,roughness:.45});
  let lastColumn,lastRow;

  function place(parent,geometry,material,width,height,depth,x,y,z){
    const mesh=new T.Mesh(geometry,material);
    mesh.scale.set(width,height,depth);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function load(column,row){
    const group=new T.Group();
    group.name='endless-chunk-'+column+':'+row;
    root.add(group);
    const boxes=[];
    for(const [kind,x,z,w,d,h] of JSON.parse(python.endless_landforms(seed,column,row))){
      const walkable=kind==='terrace';
      const padding=walkable?0:.10;
      const box=new T.Box3(new T.Vector3(x-w/2-padding,0,z-d/2-padding),
        new T.Vector3(x+w/2+padding,h,z+d/2+padding));
      terrain.add(box,walkable);
      cameraObstacles.push(box);
      boxes.push([box,walkable]);
      if(walkable){
        place(group,block,terrace,w,h,d,x,h/2,z);
        place(group,block,trim,w,.035,d,x,h-.0175,z);
      }else if(kind==='ruin'){
        place(group,block,dark,w,h*.88,d,x,h*.44,z);
        place(group,block,trim,w*.92,h*.12,d*.92,x,h*.94,z);
        place(group,block,dark,w,h*.15,d,x,h*.075,z);
        for(const sign of [-1,1]){
          place(group,block,trim,w*.13,h*.76,d*.98,x+sign*w*.37,h*.44,z);
          place(group,shard,light,w*.13,h*.30,d*.12,x+sign*w*.32,h*.73,z+d*.51);
        }
      }else{
        place(group,stone,dark,w*.73,h*.86,d*.73,x,h*.41,z).rotation.y=.22;
        place(group,shard,trim,w*.62,h*.62,d*.62,x-w*.12,h*.65,z).rotation.z=.28;
        place(group,shard,light,w*.25,h*.47,d*.28,x+w*.18,h*.74,z+d*.14).rotation.z=-.28;
      }
    }
    return {group,boxes};
  }
  function unload({group,boxes}){
    group.removeFromParent();
    for(const [box,walkable] of boxes){
      terrain.remove(box,walkable);
      cameraObstacles.splice(cameraObstacles.indexOf(box),1);
    }
  }
  return {
    sync(position){
      const column=Math.floor(position.x/size),row=Math.floor(position.z/size);
      if(column===lastColumn&&row===lastRow) return;
      lastColumn=column;
      lastRow=row;
      const visible=new Set();
      for(let z=row-2;z<=row+2;z++){
        for(let x=column-2;x<=column+2;x++){
          const key=x+':'+z;
          visible.add(key);
          if(!chunks.has(key)) chunks.set(key,load(x,z));
        }
      }
      for(const [key,chunk] of chunks){
        if(visible.has(key)) continue;
        unload(chunk);
        chunks.delete(key);
      }
    },
    dispose(){
      for(const chunk of chunks.values()) unload(chunk);
      chunks.clear();
      for(const geometry of [block,stone,shard]) geometry.dispose();
      for(const material of [terrace,trim,dark,light]) material.dispose();
    }
  };
}

export function createEndlessScenery(camera,terrain,cameraObstacles){
  const root=new T.Group();
  root.name='endless-scenery';
  const theme={sky:0x101627,fog:0x1b3042,sun:0x9ad6fa};
  const uniforms={
    fogTint:{value:new T.Color(theme.fog)},castTint:{value:new T.Color()},
    castShade:{value:0},castFlash:{value:0}
  };
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 world;
      varying float depth;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        vec4 view=modelViewMatrix*vec4(position,1.);
        depth=-view.z;
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:`
      varying vec3 world;
      varying float depth;
      uniform vec3 fogTint,castTint;
      uniform float castShade,castFlash;
      float hash(vec2 p){return fract(sin(dot(p,vec2(117.9,311.5)))*43758.5453);}
      void main(){
        vec2 block=world.xz*.39;
        vec2 cell=floor(block);
        vec2 tile=fract(block)-.5;
        float grit=hash(floor(world.xz*35.));
        float joints=smoothstep(.468,.495,max(abs(tile.x),abs(tile.y)));
        float strata=sin(world.x*.27+world.z*.17+2.*sin(world.z*.19));
        vec3 col=mix(vec3(.027,.055,.073),vec3(.072,.111,.132),hash(cell));
        col*=.8+.27*grit;
        col*=1.-joints*.52;
        float vein=exp(-abs(strata)*59.);
        col+=vec3(.018,.16,.22)*vein*(.25+.75*hash(cell+6.));
        col=mix(col,col*.23+castTint*.10,castShade*.79)+castTint*castFlash*.36;
        float fog=1.-exp(-pow(max(0.,depth)*.027,2.));
        gl_FragColor=vec4(mix(col,fogTint,fog),1.);
        #include <colorspace_fragment>
      }
    `
  });
  const ground=new T.Mesh(new T.PlaneGeometry(240,240),material);
  ground.rotation.x=-Math.PI/2;
  root.add(ground);
  const landforms=createLandforms(root,terrain,cameraObstacles);
  return {
    root,theme,sync:landforms.sync,
    setCeremony(tint,shade,flash){
      uniforms.castTint.value.copy(tint);
      uniforms.castShade.value=shade;
      uniforms.castFlash.value=flash;
    },
    draw(){
      ground.position.x=Math.floor(camera.position.x/24)*24;
      ground.position.z=Math.floor(camera.position.z/24)*24;
    },
    dispose(){
      landforms.dispose();
      root.removeFromParent();
      ground.geometry.dispose();
      material.dispose();
    }
  };
}
