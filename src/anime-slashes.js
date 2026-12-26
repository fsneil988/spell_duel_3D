import createSlash from './00gamedevs-export-fierce-slash.js';
import {bindVfx} from './vfx-python.js';
import {slashTiming} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_anime_slashes',{slashTiming,T,vfxTexture});

export {slashTiming};

const slashes=new WeakMap();
function kagura(group){
  const {beats,end,reach}=slashTiming.kagura;
  const start=beats[0]-.13;
  const last=beats[2];
  let fx,elapsed=0;
  return t=>{
    if(t<start)return;
    if(!fx){
      fx=createSlash({hitRange:(group.userData.slashReach??reach)+.48});
      // The export faces +Z. Spell choreography uses local -Z.
      fx.group.rotation.y=Math.PI;
      // Match the sweep width without stretching the blade above the target.
      const fit=Math.min(1,3.2/((group.userData.slashReach??reach)+.48));
      fx.group.scale.set(fit,fit,1);
      group.add(fx.group);
      slashes.set(group,fx);
    }
    // Only compress the tail after the third hit. Python owns all damage.
    const target=t<=last?t-start:last-start+(t-last)/(end-last)*(fx.duration-last+start);
    while(elapsed<target){
      const step=Math.min(.04,target-elapsed);
      fx.update(step);
      elapsed+=step;
    }
  };
}

export function disposeSlash(group){
  const fx=slashes.get(group);
  if(!fx)return;
  slashes.delete(group);
  group.remove(fx.group);
  fx.dispose();
}
export const animeSlashCue=(...args)=>run('animeSlashCue',...args);
export const animeSlashArt={
  kagura,
  dismantle:(...args)=>run('dismantleArt',...args),
  cleave:(...args)=>run('cleaveArt',...args)
};
