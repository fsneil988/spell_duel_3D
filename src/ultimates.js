import doom from './ultimates/doomsday-meteor.js';
import godblade from './ultimates/fire-god-sword.js';
import lances from './ultimates/five-thunder-lances.js';
import rainbow from './ultimates/rainbow-black-hole.js';
import slashes from './ultimates/thousand-slashes.js';
import {spells} from './spells.js';

const factories=new Map([[spells.doom,doom],[spells.godblade,godblade],
  [spells.lances,lances],[spells.rainbow,rainbow],[spells.slashes,slashes]]);

export function setupUltimates({scene,terrain,foes,hurt,impact=()=>{}}){
  const active=new Set();
  function cast(spell,center){
    const fx=factories.get(spell)();
    fx.group.position.set(center.x,terrain.heightAt(center.x,center.z)+.075,center.z);
    fx.group.userData.transientSpell=true;
    scene.add(fx.group);
    active.add({fx,spell,next:0,rolls:new WeakSet()});
  }
  function dispose(item){
    active.delete(item);
    scene.remove(item.fx.group);
    item.fx.dispose();
  }
  function update(dt){
    for(const item of active){
      const {fx,spell}=item;
      fx.update(dt*spell.rate);
      // Read the export's own clock, including its internal playback speed.
      while(item.next<spell.beats.length && fx.elapsed>=spell.beats[item.next]){
        const damage=spell.hits[item.next++];
        // A lethal hit removes the victim from the live array.
        for(const foe of [...foes]) hurt(foe,damage,spell,'direct',item.rolls);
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
