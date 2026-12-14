import {bindVfx} from './vfx-python.js';
import {vfxTexture} from './vfx-textures.js';
import * as T from 'three';

const run=bindVfx('vfx_chaos_effects',{vfxTexture,T});

export const chaosImpact=(...args)=>run('chaosImpact',...args);
