import {bindVfx} from './vfx-python.js';
import {slashTiming} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_anime_slashes',{slashTiming,T,vfxTexture});

export {slashTiming};
export const animeSlashCue=(...args)=>run('animeSlashCue',...args);
export const animeSlashArt={
  kagura:(...args)=>run('kaguraArt',...args),
  dismantle:(...args)=>run('dismantleArt',...args),
  cleave:(...args)=>run('cleaveArt',...args)
};
