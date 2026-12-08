import {makeRockBurst,makeStoneShot} from './spell-objects.js';
import {attachLibraryEffect,disposeLibraryEffect,usesOriginalLibraryEffect} from './library-vfx.js';
import {chaosImpact} from './chaos-effects.js';
import {stageSpell} from './spell-scenes.js';
import {stageFinish,finishProjectile} from './spell-finish.js';
import * as T from 'three';
import {spells,spellPower} from './spells.js';

const TAU=Math.PI*2;
const up=new T.Vector3(0,1,0);
const forward=new T.Vector3(0,0,1);
const white=0xfff3df;
const clampProgress=value=>Math.max(0,Math.min(1,value));
const textureLoader=new T.TextureLoader();
const flameTexture=textureLoader.load('/assets/flame_04.png');

function mesh(group,geometry,color,opacity=1,wireframe=false) {
  const material=new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,wireframe});
  const object=new T.Mesh(geometry,material);
  group.add(object);
  return object;
}
function flame(group,color) {
  const material=new T.SpriteMaterial({map:flameTexture,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const sprite=new T.Sprite(material);
  group.add(sprite);
  return sprite;
}
function arc(group,color,radius,width,fraction=1) {
  return mesh(group,new T.TorusGeometry(radius,width,6,48*fraction,TAU*fraction),color);
}
function crescent(group,color) {
  const shape=new T.Shape();
  shape.moveTo(-1.3,0);
  shape.quadraticCurveTo(0,1.05,1.3,0);
  shape.quadraticCurveTo(0,.36,-1.3,0);
  return mesh(group,new T.ShapeGeometry(shape,20),color);
}
function scatter(group,count,color,geometry,spread,gravity=3) {
  const pieces=Array.from({length:count},(_,i)=>{
    const piece=mesh(group,geometry,color);
    const angle=i*TAU/count+Math.random()*.3;
    const speed=spread*(.4+Math.random()*.65);
    return {piece,x:Math.cos(angle)*speed,z:Math.sin(angle)*speed,y:.65+Math.random()*2.4};
  });
  return (t,visible=true)=>{
    for (const {piece,x,y,z} of pieces) {
      piece.visible=visible;
      piece.position.set(x*t,Math.max(-.08,y*t-gravity*t*t),z*t);
      piece.rotation.set(t*5,t*7,0);
      piece.scale.setScalar(1-.65*t);
    }
  };
}
function dispose(group) {
  const geometries=new Set();
  group.traverse(object=>{
    // Three.js sprites all share one internal quad. The renderer owns it.
    if (object.geometry && !object.isSprite) geometries.add(object.geometry);
    if (object.isInstancedMesh) object.dispose();
    object.material?.dispose();
  });
  for (const geometry of geometries) geometry.dispose();
}

const impacts={
  shield(group,{color}) {
    const shell=mesh(group,new T.IcosahedronGeometry(1.85,1),color,.37,true);
    const bands=[arc(group,color,1.65,.032),arc(group,white,1.79,.018)];
    return {duration:1.8,animate:t=>{
      shell.rotation.y=t*1.2;
      bands.forEach((band,i)=>band.rotation.set(.65+i*1.25,t*2+i,0));
      group.scale.setScalar(.7+.3*Math.min(1,t*12));
    }};
  },
  fire(group,{layers,size}) {
    const flash=flame(group,0xffad55);
    const embers=scatter(group,8*layers,0xff953d,new T.OctahedronGeometry(.105),2.2*size);
    return {duration:.94,animate:t=>{
      flash.position.y=t*.6;
      flash.scale.setScalar(size*(.6+3*t));
      flash.material.rotation=t*.65;
      embers(t);
    }};
  },
  ice(group,{range,layers,size}) {
    const spikes=Array.from({length:layers*5},(_,i)=>{
      const crystal=mesh(group,new T.OctahedronGeometry(1),i%3===0?white:0x8beaff,.82);
      return {crystal,dist:range*(.22+.76*i/(layers*5-1)),angle:i*2.39996};
    });
    return {duration:.98,animate:t=>{
      for (const {crystal,dist,angle} of spikes) {
        const rise=Math.max(0,Math.min(1,(t-dist/range*.45)*8));
        crystal.position.set(Math.cos(angle)*dist,rise*.55,Math.sin(angle)*dist);
        crystal.scale.set(.24*rise,size*rise,.26*rise);
        crystal.rotation.z=Math.sin(angle)*.3;
      }
    }};
  },
  gust(group,{color,size,layers}) {
    const blades=Array.from({length:layers},()=>crescent(group,color));
    return {duration:.43,animate:t=>blades.forEach((blade,i)=>{
      blade.rotation.set(t*.7,.35*i,t*3+i*Math.PI);
      blade.position.z=-t*2.4;
      blade.scale.setScalar(size*(.55+t));
    })};
  },
  spark(group,{color,layers,range}) {
    for (let branch=0;branch<layers;branch++) {
      const points=[];
      for (let i=0;i<=8;i++) {
        const bend=(Math.random()-.5)*(i===0||i===8?0:1);
        points.push(new T.Vector3(branch*bend*.6,(8-i)*.82,bend));
      }
      for (let i=1;i<points.length;i++) {
        const end=points[i],start=points[i-1];
        const axis=end.clone().sub(start);
        const bolt=mesh(group,new T.CylinderGeometry(.04,.075,axis.length(),5),branch?color:white);
        bolt.position.copy(start).lerp(end,.5);
        bolt.quaternion.setFromUnitVectors(up,axis.normalize());
      }
    }
    const flash=arc(group,color,1,.09);
    flash.rotation.x=Math.PI/2;
    return {duration:.36,animate:t=>{
      flash.scale.setScalar(.3+range*t);
      group.rotation.y=Math.floor(t*6)*.3;
    }};
  },
  nova(group,{range,layers}) {
    const count=layers*6;
    const geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([
      -.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0
    ],3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    geometry.setAttribute('phase',new T.InstancedBufferAttribute(
      Float32Array.from({length:count},(_,index)=>index),1));
    geometry.instanceCount=count;
    const uniforms={age:{value:0},range:{value:range},count:{value:count},flame:{value:flameTexture}};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute float phase;
        uniform float age,range,count;
        varying vec2 vUv;
        varying float fade;
        void main(){
          float angle=phase*6.283185/count;
          float radius=range*(.22+.78*age);
          float height=1.05+sin(age*3.141593)*1.6;
          vec3 center=vec3(cos(angle)*radius,height*.48+sin(phase*2.+age*7.)*.18,sin(angle)*radius);
          vec4 view=modelViewMatrix*vec4(center,1.);
          float depth=-view.z;
          fade=smoothstep(.62,1.55,depth)*smoothstep(0.,.09,age)*(1.-smoothstep(.44,1.,age));
          vec2 size=vec2(1.25+.2*sin(phase),height);
          view.xy+=position.xy*size*clamp(depth,0.,1.);
          gl_Position=projectionMatrix*view;
          vUv=uv;
        }
      `,
      fragmentShader:`
        uniform sampler2D flame;
        varying vec2 vUv;
        varying float fade;
        void main(){
          float mask=texture2D(flame,vUv).a;
          float alpha=mask*fade;
          if(alpha<.015) discard;
          vec3 color=mix(vec3(1.,.25,.07),vec3(1.,.88,.54),mask*mask);
          gl_FragColor=vec4(color,alpha);
        }
      `
    });
    const ring=new T.Mesh(geometry,material);
    // The shader places the quads around the center, outside their base geometry.
    ring.frustumCulled=false;
    group.add(ring);
    return {duration:1.25,animate:t=>{uniforms.age.value=clampProgress((t-.21)*1.7);}};
  },
  stone(group,{color,layers,size}) {
    const chunks=scatter(group,5*layers,color,new T.DodecahedronGeometry(.28),3.5*size,4);
    return {duration:.66,animate:chunks};
  },
  snare(group,{color,layers,range}) {
    const vines=Array.from({length:layers*3},(_,i)=>{
      const vine=new T.Group();
      const angle=i*TAU/(layers*3);
      const curve=new T.CatmullRomCurve3([new T.Vector3(),new T.Vector3(.24,.55,0),
        new T.Vector3(-.12,1.1,0),new T.Vector3(.46,1.58,0)]);
      mesh(vine,new T.TubeGeometry(curve,12,.065,5,false),color);
      for (let j=1;j<=3;j++) {
        const thorn=mesh(vine,new T.ConeGeometry(.12,.38,4),0x86be47);
        thorn.position.copy(curve.getPoint(j/4));
        thorn.rotation.z=j%2===0?-.95:.95;
      }
      vine.position.set(Math.cos(angle)*range*.72,0,Math.sin(angle)*range*.72);
      vine.rotation.y=angle;
      group.add(vine);
      return vine;
    });
    return {duration:1.05,animate:t=>vines.forEach((vine,i)=>{
      const rise=Math.min(1,Math.max(0,t*5-i*.1));
      vine.visible=rise>.02;
      vine.scale.y=Math.max(.02,rise);
      vine.rotation.z=Math.sin(t*9+i)*.12;
    })};
  },
  meteor(group,{color,range,layers,size,onLand}) {
    const incoming=new T.Group();
    group.add(incoming);
    const rock=mesh(incoming,new T.DodecahedronGeometry(size*.65),0x514039);
    const fire=flame(incoming,color);
    fire.scale.set(2.6,4.6,1);
    fire.position.y=1;
    const shock=arc(group,color,1,.1);
    shock.rotation.x=Math.PI/2;
    const debris=scatter(group,layers*6,color,new T.IcosahedronGeometry(.16),range,5);
    let landed=false;
    return {duration:1.31,animate:t=>{
      const flight=Math.min(1,t/.27);
      incoming.visible=flight<1;
      incoming.position.set((1-flight)*3,(1-flight)*9,flight-1);
      rock.rotation.set(t*6,t*9,0);
      shock.visible=flight===1;
      if (flight===1&&!landed) {landed=true;onLand();}
      const blast=Math.max(0,(t-.27)/.73);
      shock.scale.setScalar(.01+range*blast);
      debris(blast,landed);
    }};
  },
  storm(group,{color,range,layers}) {
    const arms=Array.from({length:layers},(_,i)=>{
      const spiral=new T.CatmullRomCurve3(Array.from({length:36},(_,j)=>{
        const p=j/35,angle=p*TAU*.72;
        return new T.Vector3(Math.cos(angle)*p*range,Math.sin(p*Math.PI)*1.25+i*.38,Math.sin(angle)*p*range);
      }));
      return mesh(group,new T.TubeGeometry(spiral,35,.07,5,false),i%2?color:0x9760ff,.9);
    });
    const core=mesh(group,new T.IcosahedronGeometry(.86,0),0x362058);
    const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
      new T.MeshStandardMaterial({color:0x292333,emissive:0x57349b,emissiveIntensity:.55,flatShading:true,transparent:true,depthWrite:false}),15);
    const piece=new T.Object3D();
    stones.frustumCulled=false;
    stones.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(stones);
    return {duration:1.92,animate:t=>{
      core.rotation.set(t*4,t*7,0);
      for(let i=0;i<stones.count;i++) {
        const sweep=Math.max(0,Math.min(1,(t-i*.008)*1.16));
        const theta=i*2.399+sweep*(3.6+i%3*.2);
        const radial=range*(.89-sweep*.55)*(1-i%4*.047);
        const altitude=Math.sin(sweep*Math.PI*.84)*(2.8+i%5*.89);
        piece.position.set(Math.cos(theta)*radial,altitude,Math.sin(theta)*radial);
        piece.rotation.set(i+sweep*8,sweep*6+i*.2,i*.6-sweep*5);
        piece.scale.setScalar(.001+Math.min(1,sweep*12)*(.19+i%4*.095));
        piece.updateMatrix();
        stones.setMatrixAt(i,piece.matrix);
      }
      stones.instanceMatrix.needsUpdate=true;
      arms.forEach((arm,i)=>{
        arm.rotation.y=i*TAU/arms.length+t*6;
        arm.scale.setScalar(.15+.85*Math.min(1,t*2.1));
      });
    }};
  }
};

export function setupEffects(scene,light) {
  const active=[];
  let stormIntensity=0;
  function impact(id,position,range,{follow,onLand,source,heading,floor=0}={}) {
    const spell=spells[id];
    const group=new T.Group();
    group.userData.transientSpell=true;
    group.position.copy(position);
    if (['ice','nova','snare','meteor','storm','spark'].includes(id)) group.position.y=floor+.07;
    if (spell.category==='chaos') group.position.y=floor+.09;
    let landed=false;
    function finishLanding() {
      if (landed) return;
      landed=true;
      onLand?.();
    }
    try {
      if(usesOriginalLibraryEffect(spell)){
        if(spell.type!=='bolt') group.position.y=floor+.095;
        const landingDelay=id==='meteor'?1:0;
        const library=attachLibraryEffect(group,id,spell,{heading,impact:true});
        scene.add(group);
        const rocks=id==='stone'?makeRockBurst(group,range??2.7,{count:18}):null;
        active.push({group,age:0,id,follow,library,landingDelay,finishLanding,rocks});
        return;
      }
      const power=spellPower(spell);
      const spec={...spell,...power,range,onLand:finishLanding};
      const chaos=spell.category==='chaos';
      const {duration,animate}=chaos?chaosImpact(group,id,spec):impacts[id](group,spec);
      const libraryGroup=new T.Group();
      libraryGroup.position.y=spell.type==='bolt'?0:floor+.095-group.position.y;
      group.add(libraryGroup);
      const library=attachLibraryEffect(libraryGroup,id,spell,{duration,heading,impact:true});
      const animateScene=chaos||library?null:stageSpell(group,id,{...spell,range:range??2.8,heading,source:source?.clone().sub(group.position)});
      const materials=[];
      let animateFinish;
      if (!chaos) {
        for(const child of group.children){
          if(child===libraryGroup) continue;
          child.traverse(object=>{if(object.material) materials.push([object.material,object.material.opacity]);});
        }
        if(!library){
          const finish=new T.Group();
          finish.position.y=floor+.085-group.position.y;
          group.add(finish);
          animateFinish=stageFinish(finish,id,spell.color,range??2.3,duration,{heading});
        }
      }
      animate(0);
      animateScene?.(0);
      animateFinish?.(0);
      scene.add(group);
      active.push({group,age:0,duration,animate,animateScene,animateFinish,library,materials,follow,id,finishLanding});
    } catch (error) {
      console.warn('Spell effect creation failed:',id,error);
      remove(group);
      finishLanding();
    }
  }
  function projectile(id,velocity) {
    const group=new T.Group();
    group.userData.transientSpell=true;
    group.quaternion.setFromUnitVectors(forward,velocity.clone().normalize());
    if(usesOriginalLibraryEffect(spells[id])){
      const library=attachLibraryEffect(group,id,spells[id],{projectile:true});
      const stone=id==='stone'?makeStoneShot(group):null;
      const animate=age=>{stone?.(age);library(age);};
      scene.add(group);
      return {group,animate,hit(age,normal,floor){
        animate(age);
        library.hit(group.position,normal);
        let rocks=null;
        if(stone){
          group.getObjectByName('stone-projectile').visible=false;
          const impact=new T.Group();
          group.add(impact);
          group.updateMatrixWorld(true);
          impact.position.copy(group.worldToLocal(new T.Vector3(group.position.x,floor+.06,group.position.z)));
          impact.quaternion.copy(group.quaternion).invert();
          rocks=makeRockBurst(impact,spells[id].blast,{count:18});
        }
        active.push({group,age,id,library,landingDelay:0,rockStart:age,rocks,finishLanding(){}});
      },remove(){remove(group);}};
    }
    let animate;
    if (id==='fire') {
      mesh(group,new T.IcosahedronGeometry(.26,1),0xffb73a);
      const tail=flame(group,0xff7d35);
      tail.position.z=-.4;
      tail.scale.set(.95,1.55,1);
      animate=t=>{tail.material.rotation=t*10;tail.scale.x=.9+Math.sin(t*35)*.22;};
    } else if (id==='gust') {
      const blade=crescent(group,0xb7ffd8);
      blade.rotation.x=-.55;
      const wake=crescent(group,0xf4fff7);
      wake.position.z=-.46;
      wake.scale.setScalar(.74);
      animate=t=>{blade.rotation.z=t*2;wake.rotation.z=t*2;};
    } else {
      const boulder=mesh(group,new T.DodecahedronGeometry(.38),0x9a714d);
      const grain=mesh(group,new T.IcosahedronGeometry(.43,0),0xdcb286,.8,true);
      animate=t=>{boulder.rotation.set(t*6,t*10,0);grain.rotation.copy(boulder.rotation);};
    }
    scene.add(group);
    const trail=attachLibraryEffect(group,id,spells[id],{projectile:true})??finishProjectile(group,id);
    trail(0);
    return {group,animate(seconds){animate(seconds);trail(seconds);},remove(){remove(group);}};
  }
  function remove(group) {
    for(const child of [...group.children]) disposeLibraryEffect(child);
    disposeLibraryEffect(group);
    scene.remove(group);
    dispose(group);
  }
  return {impact,projectile,get stormIntensity(){return stormIntensity;},clear(){
    for (const effect of active) remove(effect.group);
    active.length=0;
    stormIntensity=0;
    if (light) light.intensity=0;
  },update(dt){
    let brightest=0;
    stormIntensity=0;
    for (let i=active.length-1;i>=0;i--) {
      const effect=active[i];
      effect.age+=dt;
      if (effect.follow) effect.group.position.copy(effect.follow);
      if(effect.landingDelay!==undefined){

        let finished;
        try {
          if(effect.age>=effect.landingDelay) effect.finishLanding();
          effect.library(effect.age);
          const rockAge=effect.age-(effect.rockStart??0);
          effect.rocks?.draw(rockAge);
          finished=effect.library.finished()&&(!effect.rocks||rockAge>=effect.rocks.lifetime);
        } catch (error) {
          console.warn('Spell effect interrupted:',effect.id,error);
          finished=true;
        }
        if(finished){
          remove(effect.group);
          active.splice(i,1);
        }
        continue;
      }
      const t=Math.min(1,effect.age/effect.duration);
      if (effect.id==='storm') stormIntensity=Math.max(stormIntensity,Math.sin(t*Math.PI)**.7);
      try {
        effect.animate(t);
        effect.animateFinish?.(t);
        effect.animateScene?.(t);
        if(effect.id!=='meteor'||t>=.27) effect.library?.(effect.age-(effect.id==='meteor'?.27*effect.duration:0));
      } catch (error) {
        console.warn('Spell effect interrupted:',effect.id,error);
        remove(effect.group);
        active.splice(i,1);
        effect.finishLanding();
        continue;
      }
      const start=effect.id==='meteor'?.27:0;
      const phase=Math.max(0,(t-start)/(1-start));
      const power=spellPower(spells[effect.id]);
      const glow=Math.min(1,phase*22)*(1-phase)**2*power.layers;
      const pulse=power.layers>=4 ? Math.max(0,1-Math.abs(phase-.18)*7)*1.45 : 0;
      const brightness=glow+pulse;
      if (light && brightness>brightest) {
        brightest=brightness;
        light.position.copy(effect.group.position);
        light.position.y+=1.15;
        light.color.setHex(spells[effect.id].color);
      }
      for (const [material,opacity] of effect.materials) {
        const fade=effect.id==='spark'?.55+Math.sin(t*55)*.39:1;
        material.opacity=opacity*fade*Math.min(1,(1-t)*2.4);
      }
      if (t>=1) {remove(effect.group);active.splice(i,1);}
    }
    if (light) light.intensity=brightest*18;
  }};
}
