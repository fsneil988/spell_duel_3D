import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {vfxTexture} from './vfx-textures.js';

const url=new URL('../assets/duelist.glb',import.meta.url);
let pending;
export function loadDuelist(){
  if(!pending){
    const loader=new GLTFLoader();
    const loading=url.protocol==='file:'
      ? import('node:fs/promises').then(async fs=>{
          const bytes=await fs.readFile(url);
          return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
        })
      : loader.loadAsync(url.href);
    pending=loading.catch(error=>{pending=null;throw error;});
  }
  return pending;
}

export function createDuelist(asset,type){
  const root=new T.Group();
  root.name='enemy-duelist';
  const model=asset.scene.clone();
  const scale=type.scale*1.1;
  model.scale.setScalar(scale);
  model.position.y=-type.height;
  root.add(model);
  // Combat disposes each defeated enemy. Keep the source reusable on restart.
  const surfaces=new Map();
  model.traverse(node=>{
    if(!node.isMesh) return;
    node.geometry=node.geometry.clone();
    if(!surfaces.has(node.material)) surfaces.set(node.material,node.material.clone());
    node.material=surfaces.get(node.material);
  });
  const jacket=model.getObjectByName('Chest_cloth');
  // The combat highlight belongs to the jacket. Preserve the hair and boots.
  const shell=jacket.material=jacket.material.clone();
  const steel=model.getObjectByName('GoldenSabre_steel').material;
  const aura=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:type.color,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.16}));
  model.getObjectByName('GoldenSabre').add(aura);
  aura.position.set(0,.19,0);
  aura.scale.setScalar(.26);

  const mixer=new T.AnimationMixer(model);
  const actions=Object.fromEntries(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip).play()]));
  const {Idle,Walk,Slash}=actions;
  Walk.paused=Slash.paused=true;
  Slash.setLoop(T.LoopOnce,1);
  Slash.clampWhenFinished=true;
  const left=model.getObjectByName('LeftFoot'),right=model.getObjectByName('RightFoot');
  const vertex=new T.Vector3();
  let lastTime=null,lastX,lastZ,walking=0,released=-Infinity,hit=0;
  function draw(time,moving,windup,floor=root.position.y-type.height,phase=1){
    const dt=lastTime===null?0:Math.max(0,Math.min(time-lastTime,.12));
    const distance=lastTime===null?0:Math.hypot(root.position.x-lastX,root.position.z-lastZ);
    lastTime=time;lastX=root.position.x;lastZ=root.position.z;
    // Pace the walk from actual displacement, including slow and difficulty modifiers.
    walking=T.MathUtils.damp(walking,moving&&distance>.00001?1:0,16,dt);
    if(moving) Walk.time=(Walk.time+Math.min(distance,.4)/(.916*scale))%1;
    const age=time-released;
    const recovery=age<.38;
    const attacking=windup>0||recovery;
    Slash.time=recovery ? .5+.49*age/.38:.5*windup;
    Slash.setEffectiveWeight(attacking?1:0);
    Walk.setEffectiveWeight(attacking?0:walking);
    Idle.setEffectiveWeight(attacking?0:1-walking);
    mixer.update(dt);
    model.rotation.x=-hit*.085;
    steel.emissiveIntensity=.55+windup*.72+(phase===2 ? .32 : 0);
    model.position.y=floor-root.position.y;
    root.updateWorldMatrix(true,true);
    const sole=foot=>vertex.set(0,-.09,0).applyMatrix4(foot.matrixWorld).y;
    model.position.y+=floor-Math.min(sole(left),sole(right));
  }
  function impact(power){
    hit=power;
    for(const material of surfaces.values()){
      if(material.emissive&&material.metalness<.35){
        material.emissive.setHex(0xfff2dd);
        material.emissiveIntensity=power*2.5;
      }
    }
  }
  draw(0,0,0);
  lastTime=null;
  return {root,shell,aura,impact,draw,release(time){released=time;}};
}
