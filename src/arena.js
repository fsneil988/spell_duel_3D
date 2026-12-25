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
  const portalMaterial=new T.ShaderMaterial({
    uniforms:{uTime:{value:0}},side:T.DoubleSide,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform float uTime;varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.0;float r=length(p);float a=atan(p.y,p.x);float flow=sin(a*2.4+r*17.0-uTime*1.8+sin(a*3.0-uTime)*.72);float ribbon=smoothstep(-.15,.82,flow);float edge=smoothstep(.52,.19,r);vec3 deep=vec3(.13,.055,.26);vec3 light=vec3(.75,.48,1.0);vec3 color=mix(deep,light,ribbon*.72);color+=vec3(.24,.12,.42)*exp(-r*4.5);color=mix(color,vec3(.20,.09,.34),edge*.8);gl_FragColor=vec4(color,1.0);}'
  });
  const portal = mesh(new T.CircleGeometry(2.55,64),portalMaterial,arch,0,3.2,0);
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
  const menuArtwork=new T.Group();
  menuArtwork.name='menu-background-artwork';
  scene.add(menuArtwork);
  const homePortal=arch.clone(true);
  homePortal.position.set(7.4,-.38,-10);
  homePortal.scale.setScalar(.75);
  const vortex=homePortal.children[0];
  vortex.material=portalMaterial.clone();
  vortex.material.fragmentShader=`
    uniform float uTime;
    varying vec2 vUv;
    void main(){
      vec2 p=vUv*2.-1.;
      float r=length(p);
      float a=atan(p.y,p.x)+r*4.7-uTime*.56;
      float band=sin(4.*a+.8*sin(7.*a+r*4.)+sin(17.*r-uTime));
      float vein=pow(.5+.5*band,4.);
      vec3 col=mix(vec3(.17,.10,.29),vec3(.61,.39,.83),r*.77+vein*.3);
      col+=vec3(.56,.45,.54)*(vein*.46+smoothstep(.73,1.,r)+.44*exp(-abs(r-.89)*55.));
      gl_FragColor=vec4(col,1.);
    }`;
  for(const shard of homePortal.children.slice(3))shard.visible=false;
  menuArtwork.add(homePortal);
  const gateLight=new T.PointLight(0xe5acff,80,12);
  gateLight.position.set(7,3,-7);
  menuArtwork.add(gateLight);
  const twilight=new T.Mesh(new T.SphereGeometry(88,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying float h; void main(){h=position.y/88.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float h;void main(){vec3 sky=mix(vec3(.41,.275,.53),vec3(.105,.063,.19),smoothstep(-.12,.37,h));gl_FragColor=vec4(sky,1.);}'
  }));
  twilight.renderOrder=-5;
  menuArtwork.add(twilight);
  const altarLight=new T.PointLight(0xefceff,52,12);
  altarLight.position.set(-1,4.7,1);
  menuArtwork.add(altarLight);
  const homeFloor=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0x20172d,roughness:.98}));
  homeFloor.rotation.x=-Math.PI/2;homeFloor.position.set(0,-.53,-12);menuArtwork.add(homeFloor);
  const homeTileMaterials=[0x342945,0x3b2e4e,0x443455,0x302540].map(color=>new T.MeshStandardMaterial({color,roughness:.88,metalness:.08}));
  const homeTileGeometry=new T.BoxGeometry(1.48,.075,1.48);
  const homeTilePositions=homeTileMaterials.map(()=>[]);
  for(let x=-24;x<=24;x++)for(let z=-34;z<=14;z++)homeTilePositions[Math.floor(rand()*homeTilePositions.length)].push([x*1.5,z*1.5]);
  for(const [index,positions] of homeTilePositions.entries()){
    const tilesMesh=new T.InstancedMesh(homeTileGeometry,homeTileMaterials[index],positions.length);
    positions.forEach(([x,z],i)=>tilesMesh.setMatrixAt(i,transform.makeTranslation(x,-.48,z)));
    tilesMesh.rotation.y=-.23;
    menuArtwork.add(tilesMesh);
  }
  const homeRune=new T.MeshBasicMaterial({color:0xe5caff,toneMapped:false,fog:false});
  function homeRing(r,width,y){const item=mesh(new T.RingGeometry(r-width,r,112),homeRune,menuArtwork,0,y,0);item.rotation.x=-Math.PI/2;return item;}
  homeRing(4.93,.026,-.405);homeRing(4.78,.015,-.402);
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,major=i%4===0;
    const tick=mesh(new T.BoxGeometry(major?.042:.026,.018,major?.29:.14),homeRune,menuArtwork,Math.sin(a)*4.59,-.385,Math.cos(a)*4.59);
    tick.rotation.y=a;
  }
  const altar=new T.Group();
  altar.scale.set(.8,.55,.8);altar.position.y=-.15;menuArtwork.add(altar);
  const altarSide=new T.MeshStandardMaterial({color:0x30203f,metalness:.42,roughness:.48,flatShading:true});
  const altarTop=new T.MeshStandardMaterial({color:0x80669a,metalness:.48,roughness:.36,flatShading:true});
  const altarEdge=new T.MeshStandardMaterial({color:0x4c3b60,metalness:.55,roughness:.4,flatShading:true});
  const altarGlow=new T.MeshBasicMaterial({color:0xe3baff});
  mesh(new T.CylinderGeometry(2.35,2.55,.32,6),altarSide,altar,0,-.16,0).rotation.y=Math.PI/6;
  mesh(new T.CylinderGeometry(2.05,2.27,.22,6),altarEdge,altar,0,.11,0).rotation.y=Math.PI/6;
  mesh(new T.CylinderGeometry(1.72,1.96,.34,6),altarSide,altar,0,.39,0).rotation.y=Math.PI/6;
  mesh(new T.CylinderGeometry(1.62,1.7,.11,6),altarTop,altar,0,.615,0).rotation.y=Math.PI/6;
  const altarRing=mesh(new T.TorusGeometry(1.66,.025,8,64),altarGlow,altar,0,.68,0);altarRing.rotation.x=Math.PI/2;
  const homeCrystal=new T.OctahedronGeometry(1);
  const homeCrystalMaterials=[0xb785f5,0x7b56bd,0xe0b8ff].map(color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.58,metalness:.22,roughness:.34,flatShading:true}));
  const crystalClusters=[[-5.2,-10,1.05],[-5.8,-10.7,.65],[10,-8,.95],[10.5,-9,.67],[-3.2,-17,.62],[3.3,-17,.7]];
  for(const [index,[x,z,height]] of crystalClusters.entries()){
    const count=index<4?3:2;
    for(let pieceIndex=0;pieceIndex<count;pieceIndex++){
      const shard=mesh(homeCrystal,homeCrystalMaterials[(index+pieceIndex)%homeCrystalMaterials.length],menuArtwork,
        x+(pieceIndex-(count-1)/2)*.64,.08+height*(pieceIndex===1?1:.68),z+(pieceIndex%2)*.24);
      shard.scale.set(.28+height*.15,height*(pieceIndex===1?1:.68),.3+height*.14);
      shard.rotation.set(.06*pieceIndex,.7*pieceIndex,-.47+pieceIndex*.47);
    }
    if(index<4){const light=new T.PointLight(index%2?0x9d70ff:0xd5a0ff,12,8);light.position.set(x,.8+height,z);menuArtwork.add(light);}
  }
  const monolithMaterial=new T.MeshStandardMaterial({color:0x291d3d,emissive:0x39234c,emissiveIntensity:.38,metalness:.3,roughness:.64,flatShading:true});
  for(const [x,z,height,lean,width] of [[-13,-13,12,-.08,1.1],[-9,-19,15,.08,1.25],[-4,-23,11,-.06,.8],[12,-15,13,.06,1.05],[9,-22,16,-.09,1.2],[15,-25,12,.12,.85]]){
    const monolith=mesh(new T.ConeGeometry(width,height,5),monolithMaterial,menuArtwork,x,height/2-1.2,z);
    monolith.scale.set(1.45,.73,1);monolith.position.y=height*.365-1.2;monolith.rotation.z=lean;
  }
  const lampBase=new T.MeshStandardMaterial({color:0x251b35,metalness:.5,roughness:.45,flatShading:true});
  for(const [x,z,size] of [[-11,-7,.8],[-5.8,-11,.65],[3.4,-12,.62],[13,-8,1]]){
    mesh(new T.CylinderGeometry(.42,.62,1.45,5),lampBase,menuArtwork,x,.2,z);
    mesh(new T.BoxGeometry(1.5,.2,1.5),altarEdge,menuArtwork,x,.98,z);
    const gem=mesh(homeCrystal,homeCrystalMaterials[2],menuArtwork,x,1.6,z);gem.scale.set(size,.9*size,size);
    const light=new T.PointLight(0xc891ff,9,7);light.position.set(x,1.8,z);menuArtwork.add(light);
  }
  for(let i=0;i<35;i++){
    const x=(i-17)*2.7;
    const height=3+6*Math.abs(Math.sin(i*7.7));
    const spire=mesh(new T.ConeGeometry(2+Math.sin(i),height,5),monolithMaterial,menuArtwork,
      x,height/2-1,-26+5*Math.cos(i*13));
    spire.rotation.z=.31*Math.cos(i);
  }
  const rockMaterial=new T.MeshStandardMaterial({color:0x211a2d,roughness:.95,flatShading:true});
  for(const [x,z,sx,sy,sz,rot] of [[-8,5.4,2.5,1.24,1.4,.2],[-5.6,5.5,.91,.76,.92,-.3],[7.55,5.6,1.8,1.66,1.38,-.16],[5.54,5.7,.92,.78,.82,.32],[1.99,-.16,.29,.14,.24,.3],[-2,.25,.24,.16,.19,.5],[4.3,4,.22,.13,.18,.24]]){
    const rockMesh=mesh(new T.IcosahedronGeometry(1,1),rockMaterial,menuArtwork,x,-.1,z);
    rockMesh.scale.set(sx,sy,sz);rockMesh.rotation.set(.1,rot,.08);
  }
  const crescent=new T.Shape();
  crescent.absarc(0,0,1.64,1.67,6.15,false);
  crescent.quadraticCurveTo(-.76,-.82,-.16,1.63);
  mesh(new T.ShapeGeometry(crescent,5),new T.MeshBasicMaterial({color:0xeedcff,fog:false}),menuArtwork,-14,10.6,-26);
  const constellation=[[-21,10],[-18.6,12.2],[-21,10],[-18,8]].map(([x,y])=>new T.Vector3(x,y,-25));
  menuArtwork.add(new T.Line(new T.BufferGeometry().setFromPoints(constellation),
    new T.LineBasicMaterial({color:0xe4cdff,transparent:true,opacity:.28,fog:false})));
  for(const pt of constellation)mesh(homeCrystal,new T.MeshBasicMaterial({color:0xeadbff,fog:false}),menuArtwork,pt.x,pt.y,pt.z).scale.set(.095,.16,.095);
  const shards=[];
  for(let i=0;i<18;i++){
    const x=(i%2?1:-1)*(5.3+((i*17)%13));
    const stone=mesh(homeCrystal,homeCrystalMaterials[i%3],menuArtwork,x,2+(i*7%11)*.42,-13-i%6);
    stone.scale.setScalar(.1+(i%4)*.084);
    stone.rotation.set(.3*i,.5*i,.21*i);
    shards.push(stone);
  }
  const starPositions=new Float32Array(210*3);
  for(let i=0;i<starPositions.length;i+=3){starPositions[i]=(rand()-.5)*62;starPositions[i+1]=7+rand()*22;starPositions[i+2]=-25-rand()*26;}
  const starGeometry=new T.BufferGeometry();starGeometry.setAttribute('position',new T.BufferAttribute(starPositions,3));
  menuArtwork.add(new T.Points(starGeometry,new T.PointsMaterial({color:0xe3caff,size:.19,transparent:true,opacity:.8,fog:false})));
  menuArtwork.visible=false;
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
  for(const object of [...scene.children]) if(object!==menuArtwork&&(!object.isLight||object.isPointLight)) training.add(object);
  scene.add(training);
  const trainingObstacles=[...cameraObstacles];
  const defaults={sky:sky.clone(),fog:fog.clone(),sun:moon.color.clone()};
  let scenery=null,activeStage=null,menuBackgroundVisible=false;
  function selectStage(index) {
    if(index===activeStage&&index!=='endless') return;
    activeStage=index;
    radius=index==='endless'?Infinity:index===null?trainingRadius:stageRadius;
    scenery?.dispose();
    terrain.clear();
    cameraObstacles.length=0;
    training.visible=index===null&&!menuBackgroundVisible;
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
    showMenuArtwork(visible){menuBackgroundVisible=visible;menuArtwork.visible=visible;if(activeStage===null)training.visible=!visible;},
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
    portal.material.uniforms.uTime.value=time*.001;
    if(menuBackgroundVisible){
      vortex.material.uniforms.uTime.value=time*.001;
      shards.forEach((shard,i)=>{shard.rotation.y=time*.00034+i;shard.position.y=2+(i*7%11)*.42+.26*Math.sin(i+time*.001);});
    }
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
