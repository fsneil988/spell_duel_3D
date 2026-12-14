import * as T from 'three';
import {bindVfx} from './vfx-python.js';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_ceremony_effects',{T,vfxTexture});
export const ceremonyForms=new Set(['rift','sun','seal']);
export const ceremonyCue=(...args)=>run('ceremonyCue',...args);
export const createCeremony=(...args)=>run('createCeremony',...args);
