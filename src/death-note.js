import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import createImpact from './ultimates/impact-frame-2.js';

const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const hitTime=8.1;

// Continuous nib paths in writing order, followed by the crossbar and flourish.
function inscription(){
  const paths=[
    'M42 145 C136 138 152 8 111 44 Q90 64 70 131 C212 157 243 1 86 42 Q45 52 60 74',
    'M146 132 C193 110 194 77 170 93 C144 111 139 159 195 120 C212 79 248 86 226 112 C187 162 186 111 232 94 L216 128 Q216 140 254 111 L300 31 C321 9 314 68 264 103 Q225 169 312 107 C361 60 369 8 351 34 L295 135 Q360 55 339 109 C320 150 363 130 391 101',
    'M236 77 Q270 67 325 71',
    'M396 144 Q239 132 104 171 Q217 153 282 162'
  ].map(d=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',d);
    const length=path.getTotalLength();
    return Array.from({length:Math.ceil(length)+1},(_,i)=>path.getPointAtLength(i));
  });
  const canvas=document.createElement('canvas');
  canvas.width=1290;canvas.height=600;
  const ctx=canvas.getContext('2d');
  ctx.scale(3,3);
  const map=new T.CanvasTexture(canvas);
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  sprite.scale.set(3.5,3.5*200/430,1);
  sprite.renderOrder=1000;
  const total=paths.reduce((sum,p)=>sum+p.length-1,0);
  let drawn=0;
  function write(progress){
    const end=Math.floor(total*progress);
    if(end<=drawn) return;
    let n=0;
    ctx.lineCap='round';
    ctx.strokeStyle=ctx.shadowColor='white';
    ctx.shadowBlur=10;
    for(const path of paths){
      for(let i=1;i<path.length;i++,n++){
        if(n<drawn||n>=end) continue;
        const a=path[i-1],b=path[i];
        ctx.lineWidth=1.3+Math.max(0,b.y-a.y)*3.6;
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      }
    }
    drawn=end;
    map.needsUpdate=true;
  }
  return {sprite,write,dispose(){map.dispose();sprite.material.dispose();}};
}

export function setupDeathNote(world,view,renderer){
  let ryuk,shot,failed=false;
  const materials=new Set();
  function loadModel(){
    failed=false;
    const modelUrl=new URL('../assets/ryuk.glb',import.meta.url).href;
    new GLTFLoader().load(modelUrl,({scene})=>{
      const bounds=new T.Box3().setFromObject(scene);
      scene.scale.setScalar(3.55/(bounds.max.y-bounds.min.y));
      scene.position.y=-bounds.min.y*scene.scale.y;
      scene.traverse(node=>{
        if(!node.isMesh) return;
        node.material.transparent=true;
        materials.add(node.material);
      });
      ryuk=new T.Group();
      ryuk.add(scene);
    },undefined,error=>{failed=true;console.error('Ryuk',error);});
  }
  loadModel();

  function start(foe,execute){
    const hero=world.getObjectByName('player-avatar');
    const stage=new T.Scene(),camera=view.clone();
    stage.background=new T.Color(0);
    const actor=hero.clone(),enemy=foe.body.clone();
    actor.visible=true;
    actor.position.set(0,0,0);
    actor.rotation.set(0,0,0);
    enemy.rotation.set(0,0,0);
    enemy.position.set(0,foe.type?.height??foe.body.position.y,-5.6);
    enemy.traverse(n=>{if(n.isSprite)n.visible=false;});
    const bounds=new T.Box3().setFromObject(enemy,true);
    enemy.position.y-=bounds.min.y;
    const height=bounds.max.y-bounds.min.y;
    const ink=inscription(),impact=createImpact();
    ink.sprite.position.set(0,height+.74,-5.6);
    const rim=new T.DirectionalLight(0xb8ccff,5);
    rim.position.set(-3,6,2);
    stage.add(actor,enemy,ink.sprite,rim,new T.HemisphereLight(0xffffff,0x675282,2.6));
    const origin=hero.position.clone(),yaw=hero.rotation.y;
    const local=view.position.clone().sub(origin).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw);
    const initial=Math.atan2(local.x,local.z);
    const startRotation=view.quaternion.clone();
    const aim=new T.Vector3();
    let time=0,killed=false;
    function draw(dt){
      time+=dt;
      const front=ease(time,0,2.1),back=ease(time,4.3,6.1);
      const angle=initial*(1-front)+Math.PI*(front-back);
      const radius=T.MathUtils.lerp(Math.hypot(local.x,local.z),4.1,front)-back*.7;
      const offset=new T.Vector3(Math.sin(angle)*radius+back*.94,
        T.MathUtils.lerp(local.y,1.69,front)+back*.42,Math.cos(angle)*radius);
      aim.set(.22*front+.2*back,1.1+front*.49+back*(height*.38-.11),-back*4.1);
      camera.aspect=view.aspect;
      camera.fov=T.MathUtils.lerp(view.fov,46,front)-back*7;
      camera.updateProjectionMatrix();
      camera.position.copy(offset);
      ryuk.position.set(.6,.09+.045*Math.sin(time*2),1.08);
      ryuk.rotation.y=Math.PI;
      const opacity=ease(time,2.1,3.1)*(1-ease(time,3.76,4.55));
      for(const m of materials){m.opacity=opacity;m.depthWrite=opacity>.96;}
      ryuk.visible=opacity>0;
      if(time<2.65){
        camera.position.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(origin);
        camera.lookAt(aim.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(origin));
        camera.quaternion.slerp(startRotation,1-ease(time,0,.55));
        ryuk.position.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw).add(origin);
        ryuk.rotation.y+=yaw;
        const visible=hero.visible;
        hero.visible=true;
        world.add(ryuk);
        try{renderer.render(world,camera);}
        finally{world.remove(ryuk);hero.visible=visible;}
        return;
      }
      if(!ryuk.parent) stage.add(ryuk);
      camera.lookAt(aim);
      ink.write(T.MathUtils.clamp((time-6.15)/1.65,0,1));
      if(time<hitTime){renderer.render(stage,camera);return;}
      const age=time-hitTime;
      impact.seekVisual(age);
      if(!killed&&age>=impact.duration){
        killed=true;
        enemy.visible=ink.sprite.visible=false;
        execute();
      }
      impact.setTarget(enemy.position);
      impact.render(renderer,stage,camera);
      return age>=impact.visualDuration+.18;
    }
    shot={draw,dispose(){ryuk.removeFromParent();ink.dispose();impact.dispose();}};
    document.body.classList.add('death-note');
  }
  function clear(){
    shot?.dispose();
    shot=null;
    document.body.classList.remove('death-note');
  }
  return {start,clear,get active(){return !!shot;},get ready(){return !!ryuk;},retry(){if(!failed) return false;loadModel();return true;},
    update(dt){if(shot.draw(dt)) clear();}};
}
