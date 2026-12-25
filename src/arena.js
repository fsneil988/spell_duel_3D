import * as T from 'three';
import {renderLibraryScene} from './library-vfx.js';
import {createArenaTerrain} from './arena-terrain.js';
import {createStageScenery} from './stage-scenery.js';
import {createEndlessScenery} from './endless-scenery.js';

const trainingRadius=21, stageRadius=29;
export let radius=trainingRadius;
export function makeArena(container) {
  const scene = new T.Scene();
  const cameraObstacles=[];
  const terrain=createArenaTerrain();
  scene.background = new T.Color(0x261940);
  scene.fog = new T.FogExp2(0x312047,.027);
  const renderer = new T.WebGLRenderer({antialias:true});
  let resolution=1, sampleStart=0, frames=0;
  function fitBuffer() {
    const pixelBudget=Math.sqrt(2_000_000/(innerWidth*innerHeight));
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.25,pixelBudget)*resolution);
    renderer.setSize(innerWidth,innerHeight);
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  container.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(62,1,.06,140);
  camera.rotation.order = 'YXZ';
  function resize() {
    fitBuffer();
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize',resize);
  const ambient=new T.HemisphereLight(0xd8c4ff,0x322044,2.8);
  scene.add(ambient);
  const sky=scene.background.clone();
  const stormSky=new T.Color(0x100d27);
  const fog=scene.fog.color.clone();
  const stormFog=new T.Color(0x1b1537);
  const castTint=new T.Color();
  const savedRotation=new T.Euler();
  const moon = new T.DirectionalLight(0xdec6ff,3.2);
  moon.position.set(-8,15,-18);
  scene.add(moon);
  const rock = new T.MeshStandardMaterial({color:0x392d4a,roughness:.9,flatShading:true});
  const trim = new T.MeshStandardMaterial({color:0x645174,metalness:.35,roughness:.65,flatShading:true});
  const rune = new T.MeshBasicMaterial({color:0xc083f5});
  const energy = new T.MeshBasicMaterial({color:0xe7bcff});
  function mesh(geo,mat,parent,x,y,z) {
    const object = new T.Mesh(geo,mat);
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }
  function ring(size,width,material,x=0,y=.04,z=0) {
    const object = mesh(new T.RingGeometry(size-width,size,96),material,scene,x,y,z);
    object.rotation.x = -Math.PI/2;
    return object;
  }
  mesh(new T.CylinderGeometry(22,22.8,.85,64),rock,scene,0,-.46,0);
  ring(21.05,.10,rune);
  ring(20.65,.035,rune);
  ring(9,.055,rune);
  ring(8.7,.022,rune);
  ring(3,.04,rune);
  let seed = 13;
  const rand = () => ((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const tiles = [0x443652,0x4d3b5c,0x574363,0x4a3a57].map(color=>new T.MeshStandardMaterial({color,roughness:.94}));
  const tile = new T.BoxGeometry(1.47,.07,1.47);
  const tilePositions=tiles.map(()=>[]);
  for (let x=-13;x<=13;x++) for (let z=-13;z<=13;z++) {
    if (Math.hypot(x,z)>13.1) continue;
    tilePositions[Math.floor(rand()*tiles.length)].push([x*1.5,z*1.5]);
  }
  const transform = new T.Matrix4();
  for (const [index,positions] of tilePositions.entries()) {
    const grid=new T.InstancedMesh(tile,tiles[index],positions.length);
    positions.forEach(([x,z],i)=>grid.setMatrixAt(i,transform.makeTranslation(x,0,z)));
    scene.add(grid);
  }
  for (let i=0;i<48;i++) {
    const angle = i*Math.PI/24;
    const marker = mesh(new T.BoxGeometry(.09,.018,i%4===0?.55:.25),rune,scene,Math.sin(angle)*8.25,.06,Math.cos(angle)*8.25);
    marker.rotation.y=angle;
  }
  const top = new T.BoxGeometry(2.1,.3,2.1);
  const shaft = new T.CylinderGeometry(.63,.86,1,5);
  const crystal = new T.OctahedronGeometry(.7);
  for (let i=0;i<18;i++) {
    const angle=i*Math.PI/9;
    const x=Math.sin(angle)*22.3, z=Math.cos(angle)*22.3;
    const height=2+rand()*2;
    cameraObstacles.push(new T.Box3(
      new T.Vector3(x-1.04,0,z-1.04),new T.Vector3(x+1.04,height+.18,z+1.04)
    ));
    mesh(top,trim,scene,x,.13,z);
    mesh(shaft,rock,scene,x,height/2,z).scale.y=height;
    mesh(top,trim,scene,x,height,z);
    if(i%3===0) {
      const stone=mesh(crystal,energy,scene,x,height+1,z);
      stone.scale.y=1.7;
      const light=new T.PointLight(0xd08cff,24,10);
      light.position.copy(stone.position);
      scene.add(light);
    }
  }
  const cliff = new T.ConeGeometry(1,1,5);
  for (let i=0;i<68;i++) {
    const angle=rand()*Math.PI*2, range=27+rand()*23;
    const height=4+rand()*21;
    const spike=mesh(cliff,rock,scene,Math.sin(angle)*range,height/2-6,Math.cos(angle)*range);
    spike.scale.set(1+rand()*4,height,1+rand()*4);
    spike.rotation.z=(rand()-.5)*.75;
  }
  const arch = new T.Group();
  arch.position.set(6,.1,-15);
  arch.rotation.y=-.2;
  scene.add(arch);
  const portal = mesh(new T.CircleGeometry(2.55,48),new T.MeshBasicMaterial({color:0x6b37a0, side:T.DoubleSide}),arch,0,3.2,0);
  portal.scale.y=1.2;
  mesh(new T.TorusGeometry(2.75,.37,6,20),trim,arch,0,3.2,0).scale.y=1.2;
  const inner = mesh(new T.TorusGeometry(2.52,.065,6,64),energy,arch,0,3.2,.36);
  inner.scale.y=1.2;
  for (let i=0;i<5;i++) {
    const shard=mesh(crystal, i%2 ? rune:energy,arch,(i-2)*.49,3.35+Math.sin(i*2)*.62,.17);
    shard.scale.set(.24,.88,.23);
    shard.rotation.z=.45;
  }
  const portalBounds=new T.Box3().setFromObject(arch);
  cameraObstacles.push(portalBounds);
  terrain.add(portalBounds);
  const stars = new Float32Array(360*3);
  for (let i=0;i<stars.length;i+=3) {
    stars[i]=(rand()-.5)*140;
    stars[i+1]=2+rand()*42;
    stars[i+2]=(rand()-.5)*140;
  }
  const dustGeo=new T.BufferGeometry();
  dustGeo.setAttribute('position',new T.BufferAttribute(stars,3));
  const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xd4a5ff,size:.09,transparent:true,opacity:.65}));
  scene.add(dust);
  const training=new T.Group();
  for(const object of [...scene.children]) if(!object.isLight||object.isPointLight) training.add(object);
  scene.add(training);
  const trainingObstacles=[...cameraObstacles];
  const defaults={sky:sky.clone(),fog:fog.clone(),sun:moon.color.clone()};
  let scenery=null,activeStage=null;
  function selectStage(index) {
    if(index===activeStage&&index!=='endless') return;
    activeStage=index;
    radius=index==='endless'?Infinity:index===null?trainingRadius:stageRadius;
    scenery?.dispose();
    terrain.clear();
    cameraObstacles.length=0;
    training.visible=index===null;
    if(index===null){
      scenery=null;
      cameraObstacles.push(...trainingObstacles);
      terrain.add(portalBounds);
      sky.copy(defaults.sky);
      fog.copy(defaults.fog);
      moon.color.copy(defaults.sun);
    }else{
      scenery=index==='endless'?createEndlessScenery(camera,terrain,cameraObstacles):createStageScenery(index,terrain,cameraObstacles,radius+1);
      scene.add(scenery.root);
      sky.setHex(scenery.theme.sky);
      fog.setHex(scenery.theme.fog);
      moon.color.setHex(scenery.theme.sun);
    }
    scene.background.copy(sky);
    scene.fog.color.copy(fog);
  }
  return {scene,camera,renderer,cameraObstacles,terrain,selectStage,
    syncTerrain:position=>scenery?.sync?.(position),
    reduceRenderLoad() {
    resolution=Math.min(.7,resolution);
    fitBuffer();
  },setStorm(intensity,cue) {
    ambient.intensity=2.8-intensity*1.06;
    moon.intensity=3.2-intensity*2.1;
    scene.background.copy(sky).lerp(stormSky,intensity);
    scene.fog.color.copy(fog).lerp(stormFog,intensity);
    const shadow=cue?.shadow??0;
    const flash=cue?.flash??0;
    castTint.setHex(cue?.color??0xffffff);
    scene.background.lerp(castTint,shadow*.43+flash*.25).multiplyScalar(1-shadow*.56);
    scene.fog.color.lerp(castTint,shadow*.55+flash*.28).multiplyScalar(1-shadow*.28);
    scene.fog.density=(scenery?.fogDensity ?? .027)+intensity*.011+shadow*.008;
    if(scenery) moon.color.setHex(scenery.theme.sun);
    else moon.color.copy(defaults.sun);
    moon.color.lerp(castTint,shadow*.65+flash*.31);
    moon.intensity+=flash*2.6-shadow*1.65;
    ambient.intensity+=flash*.66-shadow*1.15;
    scenery?.setCeremony(castTint,shadow,flash);
  },draw(time,cue,renderUltimates) {
    if (!sampleStart || time-sampleStart>2300) {
      sampleStart=time;
      frames=0;
    }
    frames++;
    const span=time-sampleStart;
    if (span>=1400) {
      if (frames*1000/span<38 && resolution>.55) {
        resolution=Math.max(.55,resolution*.82);
        fitBuffer();
      }
      sampleStart=time;
      frames=0;
    }
    scenery?.draw(time);
    dust.rotation.y=time*.000012;
    portal.material.color.setHSL(.76,.48,.30+Math.sin(time*.002)*.045);
    if(!cue?.shake&&!cue?.fov) {
      if(!renderUltimates?.(renderer,camera)) renderLibraryScene(renderer,scene,camera);
      return;
    }
    savedRotation.copy(camera.rotation);
    const fov=camera.fov;
    camera.rotation.x+=Math.sin(time*.047)*cue.shake*.013;
    camera.rotation.z+=Math.cos(time*.041)*cue.shake*.009;
    camera.fov+=cue.fov;
    camera.updateProjectionMatrix();
    try{if(!renderUltimates?.(renderer,camera)) renderLibraryScene(renderer,scene,camera);}
    finally{
      camera.rotation.copy(savedRotation);
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
  }};
}
