import {bindVfx} from './vfx-python.js';
import {ritualTiming} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_anime_rituals',{ritualTiming,T,vfxTexture});

export {ritualTiming};
export const ritualCue=(...args)=>run('ritualCue',...args);
export const ritualArt={
  cruelSun:(...args)=>run('sunArt',...args),
  guanyin:(...args)=>run('guanyinArt',...args),
  compass:(...args)=>run('compassArt',...args)
};
