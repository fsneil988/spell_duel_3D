import {Group} from 'three';
import doom from './ultimates/doomsday-meteor.js';
import godblade from './ultimates/fire-god-sword.js';
import lances from './ultimates/five-thunder-lances.js';
import rainbow from './ultimates/rainbow-black-hole.js';
import slashes from './ultimates/thousand-slashes.js';
import {spells} from './spells.js';

const factories=new Map([[spells.doom,doom],[spells.godblade,godblade],
  [spells.lances,lances],[spells.rainbow,rainbow],[spells.slashes,slashes]]);

export const bossUltimateScale=3/5;
const bossDamageScale=9/25;
export const bossUltimates=[...factories.keys()].filter(spell=>!spell.execution);

export function setupUltimates({scene,terrain,foes,hurt,player,receiveDamage,impact=()=>{}}){
  const active=new Set();
  function cast(spell,center,caster=null,arenaRadius=0){
    const fx=factories.get(spell)();
    // The exports animate their own scale, so apply the boss multiplier above them.
    const root=caster?new Group():fx.group;
    if(caster){
      root.add(fx.group);
      root.scale.setScalar(bossUltimateScale);
    }
    root.position.set(center.x,terrain.heightAt(center.x,center.z)+.075,center.z);
    root.userData.transientSpell=true;
    scene.add(root);
    active.add({root,fx,spell,caster,range:arenaRadius*bossUltimateScale,next:0,rolls:new WeakSet()});
  }
  function dispose(item){
    active.delete(item);
    scene.remove(item.root);
    item.fx.dispose();
  }
  function update(dt){
    for(const item of active){
      const {fx,spell,caster,root}=item;
      if(caster&&!foes.includes(caster)){
        dispose(item);
        continue;
      }
      fx.update(dt*spell.rate);
      // Read the export's own clock, including its internal playback speed.
      while(item.next<spell.beats.length && fx.elapsed>=spell.beats[item.next]){
        const damage=spell.hits[item.next++];
        if(caster){
          if(Math.hypot(player.x-root.position.x,player.z-root.position.z)<=item.range)
            receiveDamage(damage*bossDamageScale,caster);
        }else{
          for(const foe of [...foes]) hurt(foe,damage,spell,'direct',item.rolls);
        }
        impact(spell);
      }
      if(fx.finished) dispose(item);
    }
  }
  function render(renderer,camera){
    let compositor;
    for(const {fx} of active){
      fx.setCameraPosition?.(camera.position);
      if(fx.render&&!fx.setCameraPosition) compositor=fx;
    }
    if(!compositor) return false;
    compositor.render(renderer,scene,camera);
    return true;
  }
  return {cast,update,render,clear(){for(const item of active) dispose(item);}};
}
