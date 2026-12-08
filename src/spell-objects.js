import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

function stoneGeometry() {
  const geometry=new T.IcosahedronGeometry(1,2);
  const positions=geometry.attributes.position;
  const colors=new Float32Array(positions.count*3);
  const rock=new T.Color(0x797069);
  const mineral=new T.Color(0xac9076);
  const tint=new T.Color();
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const strata=Math.sin(x*6+y*9+z*3);
    const grit=Math.sin(x*21-z*17+y*11);
    const fracture=1+.17*strata+.095*grit;
    positions.setXYZ(i,x*fracture,y*fracture*.81,z*fracture*1.16);
    tint.copy(rock).lerp(mineral,Math.max(0,strata)**4*.75)
      .multiplyScalar(.91+grit*.13+strata*.14);
    colors.set([tint.r,tint.g,tint.b],i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function stoneMaterial(){
  return new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.96,
    emissive:0x4e382b,emissiveIntensity:.2});
}

export function makeStoneShot(parent){
  const rock=new T.Mesh(stoneGeometry(),stoneMaterial());
  rock.name='stone-projectile';
  rock.scale.setScalar(.66);
  parent.add(rock);
  return seconds=>rock.rotation.set(.35+seconds*8,.42+seconds*6,seconds*4);
}

export function makeRockBurst(parent,spread,{count=28,groundHeight}={}){
  const rocks=new T.InstancedMesh(stoneGeometry(),stoneMaterial(),count);
  rocks.name='rock-spray';
  rocks.frustumCulled=false;
  parent.add(rocks);
  const pose=new T.Object3D();
  const lifetime=1.18;
  const paths=Array.from({length:count},(_,i)=>{
    const angle=i*2.39996;
    const speed=spread*(.75+.62*Math.sin(i*4+1)**2);
    return {x:Math.cos(angle),z:Math.sin(angle),speed,
      lift:3.2+4.8*Math.sin(i*7+2)**2,size:.12+.28*Math.sin(i*3+2)**4};
  });
  function draw(time){
    rocks.visible=time<lifetime;
    if(!rocks.visible) return;
    const falloff=Math.min(1,(lifetime-time)*4);
    for(const [i,path] of paths.entries()){
      const travel=path.speed*time*(1-time*.27);
      const x=path.x*travel,z=path.z*travel;
      const floor=groundHeight?groundHeight(parent.position.x+x,parent.position.z+z)-parent.position.y:0;
      const height=.09+path.lift*time-8.5*time*time;
      pose.position.set(x,Math.max(floor+path.size*.45,height),z);
      pose.rotation.set(time*7+i,time*4+i*.7,time*5);
      pose.scale.setScalar(path.size*falloff);
      pose.updateMatrix();
      rocks.setMatrixAt(i,pose.matrix);
    }
    rocks.instanceMatrix.needsUpdate=true;
  }
  draw(0);
  return {draw,lifetime};
}

export function makeStarBolt(parent,from,to){
  const bolt=new T.Group();
  bolt.name='starfall-crossbow-bolt';
  parent.add(bolt);
  const shaft=new T.MeshStandardMaterial({color:0x41415b,metalness:.72,roughness:.4});
  const glow=new T.MeshBasicMaterial({color:0xc6acff,toneMapped:false});
  function part(geometry,material,z){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.z=z;
    bolt.add(mesh);
    return mesh;
  }
  part(new T.CylinderGeometry(.037,.049,.91,8),shaft,-.1).rotation.x=Math.PI/2;
  part(new T.ConeGeometry(.14,.37,4),glow,.5).rotation.x=Math.PI/2;
  const vane=new T.BufferGeometry();
  vane.setAttribute('position',new T.Float32BufferAttribute([
    .035,0,-.25, .20,0,-.55, .041,0,-.59
  ],3));
  const fletching=new T.MeshBasicMaterial({color:0x9068e4,side:T.DoubleSide,toneMapped:false});
  for(let i=0;i<3;i++) part(vane,fletching,0).rotation.z=i*Math.PI*2/3;
  const direction=new T.Vector3();
  const forward=new T.Vector3(0,0,1);
  const travel=to.clone().sub(from);
  return progress=>{
    bolt.position.copy(travel).multiplyScalar(progress);
    bolt.position.y+=Math.sin(progress*Math.PI)*.52;
    direction.copy(travel);
    direction.y+=Math.cos(progress*Math.PI)*Math.PI*.52;
    if(direction.lengthSq()>.001) bolt.quaternion.setFromUnitVectors(forward,direction.normalize());
    bolt.visible=progress<1;
  };
}


export function makeTargetMist(parent,color,range,dense=false){
  const cloud=new T.Group();
  cloud.name='target-mist';
  parent.add(cloud);
  const radius=Math.min(3.8,range*.72);
  const drawCloud=dense?makeDensePoisonCloud(cloud,radius):null;
  const puffs=Array.from({length:15},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('smoke'),color,
      transparent:true,depthWrite:false,opacity:0}));
    cloud.add(sprite);
    return {sprite,angle:i*2.39996,spread:radius*(.22+(i%7)*.115),phase:i*.37};
  });
  return t=>{
    const envelope=T.MathUtils.smoothstep(t,0,.09)*(1-T.MathUtils.smoothstep(t,.69,1));
    for(const {sprite,angle,spread,phase} of puffs){
      const yaw=angle+t*1.45;
      const drift=spread*(.45+t*.55);
      sprite.position.set(Math.cos(yaw)*drift,.32+(phase%1)*1.65+Math.sin(t*6+phase)*.22,Math.sin(yaw)*drift);
      sprite.scale.set((2.55+spread*.44)*(1+t*.48),1.25+spread*.36+t*.52,1);
      sprite.material.opacity=envelope*(.40+(phase%1)*.36);
      sprite.material.rotation=phase-t*.52;
    }
    drawCloud?.(t);
    cloud.visible=envelope>0;
  };
}

function makeDensePoisonCloud(parent,radius){
  const geometry=new T.PlaneGeometry(2,2);
  const layers=Array.from({length:9},(_,i)=>{
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{age:{value:0},strength:{value:0},seed:{value:i*2.39996}},
      vertexShader:`
        varying vec2 p;
        void main(){
          p=uv*2.0-1.0;
          vec4 center=modelViewMatrix*vec4(0,0,0,1);
          vec2 size=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
          gl_Position=projectionMatrix*(center+vec4(position.xy*size,0,0));
        }
      `,
      fragmentShader:`
        varying vec2 p;
        uniform float age,strength,seed;
        float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 x){
          vec2 i=floor(x),f=fract(x);
          f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
        }
        void main(){
          vec2 flow=p*3.1+vec2(seed,-age*1.8);
          float broad=noise(flow),detail=noise(flow*2.35+vec2(age*2.1,0));
          float mass=broad*.68+detail*.32;
          float edge=1.0-smoothstep(.20,1.0,length(p)+(.5-mass)*.55);
          float density=smoothstep(.24,.76,mass)*edge;
          vec3 color=mix(vec3(.10,.28,.045),vec3(.53,.84,.18),smoothstep(.36,.76,mass));
          gl_FragColor=vec4(color,density*strength);
          #include <colorspace_fragment>
        }
      `
    }));
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  });
  return t=>{
    const fade=T.MathUtils.smoothstep(t,0,.055)*(1-T.MathUtils.smoothstep(t,.70,1));
    for(const [i,mesh] of layers.entries()){
      const rising=i>=5;
      const angle=i*2.39996+t*(rising?1.0:.60);
      const spread=radius*(rising?.32:.56)*(.6+.4*t);
      mesh.position.set(Math.cos(angle)*spread,rising?.9+t*.42+(i%3)*.18:.52,Math.sin(angle)*spread);
      mesh.scale.set(radius*(rising?.55:.76),rising?1.45:.79,1);
      mesh.material.uniforms.age.value=t;
      mesh.material.uniforms.strength.value=fade*(rising?.54:.65);
    }
  };
}

export function makeDrainRay(parent){
  const up=new T.Vector3(0,1,0);
  const axis=new T.Vector3(),end=new T.Vector3();
  const geometry=new T.CylinderGeometry(1,1,1,10);
  const core=new T.Mesh(geometry,new T.MeshBasicMaterial({
    color:0xffdeed,transparent:true,depthWrite:false,toneMapped:false,fog:false
  }));
  core.name='siphon-ray-core';
  const aura=new T.Mesh(geometry,new T.MeshBasicMaterial({
    color:0xf449ac,transparent:true,depthWrite:false,toneMapped:false,fog:false,
    blending:T.AdditiveBlending
  }));
  parent.add(core,aura);
  const tip=new T.Object3D();
  tip.name='siphon-ray-end';
  parent.add(tip);
  const beadGeometry=new T.SphereGeometry(.13,10,8);
  const beads=Array.from({length:7},()=>{
    const bead=new T.Mesh(beadGeometry,new T.MeshBasicMaterial({
      color:0xff78bc,transparent:true,depthWrite:false,toneMapped:false,fog:false,
      blending:T.AdditiveBlending
    }));
    parent.add(bead);
    return bead;
  });
  return (t,endpoint)=>{
    tip.position.copy(endpoint);
    end.copy(endpoint);
    const length=end.length();
    const opacity=1-T.MathUtils.smoothstep(t,.65,1);
    core.visible=aura.visible=length>.001;
    if(length>.001){
      axis.copy(end).divideScalar(length);
      core.position.copy(end).multiplyScalar(.5);
      core.quaternion.setFromUnitVectors(up,axis);
      aura.position.copy(core.position);
      aura.quaternion.copy(core.quaternion);
      core.scale.set(.045,length,.045);
      aura.scale.set(.13+Math.sin(t*29)*.035,length,.13+Math.sin(t*29)*.035);
    }
    core.material.opacity=opacity*.91;
    aura.material.opacity=opacity*.51;
    for(const [i,bead] of beads.entries()){
      const progress=(i/beads.length+t*1.45)%1;
      bead.position.copy(end).multiplyScalar(progress);
      bead.scale.setScalar(.64+Math.sin(progress*Math.PI)*.65);
      bead.material.opacity=opacity*.87;
    }
  };
}

export function makeLifeDrainPulse(parent){
  const band=new T.Mesh(new T.TorusGeometry(.88,.025,8,54),
    new T.MeshBasicMaterial({color:0xff4f77,transparent:true,depthTest:false,depthWrite:false,
      toneMapped:false,blending:T.AdditiveBlending}));
  parent.add(band);
  const glow=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:0xff547f,
    transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  parent.add(glow);
  const sparks=Array.from({length:12},()=>{
    const spark=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('spark'),color:0xff7590,
      transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    parent.add(spark);
    return spark;
  });
  return t=>{
    const fade=1-T.MathUtils.smoothstep(t,.12,1);
    band.rotation.set(Math.PI*.48+t*.45,t*1.6,t*1.8);
    band.scale.setScalar(1.1-t*.38);
    band.position.y=-.13+t*.57;
    band.material.opacity=fade*.78;
    glow.scale.setScalar(2.2+t*.85);
    glow.material.opacity=fade*.72;
    for(const [i,spark] of sparks.entries()){
      const angle=i*2.39996+t*4.3;
      const radius=(1-t)*(.85+(i%4)*.27);
      spark.position.set(Math.cos(angle)*radius,(i%4)*.20-.52+t*.82,Math.sin(angle)*radius);
      spark.scale.setScalar((.25+(i%3)*.10)*fade);
      spark.material.opacity=fade*.87;
    }
  };
}
