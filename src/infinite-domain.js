import {bindVfx} from './vfx-python.js';
import {domainTiming} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_infinite_domain',{domainTiming,T,vfxTexture});

export {domainTiming};
export const infiniteDomainCue=(...args)=>run('infiniteDomainCue',...args);
export const infiniteDomainArt=(...args)=>run('infiniteDomainArt',...args);
