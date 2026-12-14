import {bindVfx} from './vfx-python.js';
import {shrineWaves,shrineEnd} from './spell-timing.js';
import * as T from 'three';
import {infiniteDomainArt,infiniteDomainCue} from './infinite-domain.js';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_shrine_domain',{shrineWaves,shrineEnd,T,infiniteDomainArt,infiniteDomainCue,vfxTexture});

export {shrineWaves};
export {shrineEnd};
export const shrineCue=(...args)=>run('shrineCue',...args);
export const shrineDomainArt=(...args)=>run('shrineDomainArt',...args);
