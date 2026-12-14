import {bindVfx} from './vfx-python.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_spell_objects',{T,vfxTexture});

export const makeStoneShot=(...args)=>run('makeStoneShot',...args);
export const makeRockBurst=(...args)=>run('makeRockBurst',...args);
export const makeStarBolt=(...args)=>run('makeStarBolt',...args);
export const makeTargetMist=(...args)=>run('makeTargetMist',...args);
export const makeDrainRay=(...args)=>run('makeDrainRay',...args);
export const makeLifeDrainPulse=(...args)=>run('makeLifeDrainPulse',...args);
