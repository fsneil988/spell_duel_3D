import {bindVfx} from './vfx-python.js';
import {excalibur} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_excalibur',{excalibur,T,vfxTexture});

export {excalibur};
export const excaliburPose=(...args)=>run('excaliburPose',...args);
export const excaliburCue=(...args)=>run('excaliburCue',...args);
export const excaliburArt=(...args)=>run('excaliburArt',...args);
