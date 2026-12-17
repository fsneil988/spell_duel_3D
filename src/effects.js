import {bindVfx} from './vfx-python.js';
import {python,pythonTuple} from './python-runtime.js';
import {makeRockBurst,makeStoneShot} from './spell-objects.js';
import {attachLibraryEffect,disposeLibraryEffect,usesOriginalLibraryEffect} from './library-vfx.js';
import {chaosImpact} from './chaos-effects.js';
import {stageSpell} from './spell-scenes.js';
import {stageFinish,finishProjectile} from './spell-finish.js';
import * as T from 'three';
import {spells,spellPower} from './spells.js';

const forward=new T.Vector3(0,0,1);
const flameTexture=new T.TextureLoader().load('/assets/flame_04.png');
const run=bindVfx('vfx_effects',{T,flameTexture});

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
      if(usesOriginalLibraryEffect(spell,id)){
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
      const {duration,animate}=chaos?chaosImpact(group,id,spec):run('built_in_impact',id,group,spec);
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
    if(usesOriginalLibraryEffect(spells[id],id)){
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
    const animate=run('built_in_projectile',id,group);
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
      const power=spellPower(spells[effect.id]);
      const [brightness,opacityScale,storm]=pythonTuple(python.impact_lighting(effect.id,t,power.layers));
      stormIntensity=Math.max(stormIntensity,storm);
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
      if (light && brightness>brightest) {
        brightest=brightness;
        light.position.copy(effect.group.position);
        light.position.y+=1.15;
        light.color.setHex(spells[effect.id].color);
      }
      for(const [material,opacity] of effect.materials) material.opacity=opacity*opacityScale;
      if (t>=1) {remove(effect.group);active.splice(i,1);}
    }
    if (light) light.intensity=brightest*18;
  }};
}
