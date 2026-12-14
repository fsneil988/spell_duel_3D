import {bindVfx} from './vfx-python.js';
import {voidTiming} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_void_cast',{voidTiming,T,vfxTexture});

export {voidTiming};
export const voidCue=(...args)=>run('voidCue',...args);
export const voidCastArt=(...args)=>run('voidCastArt',...args);
