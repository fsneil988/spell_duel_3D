import {bindVfx} from './vfx-python.js';
import {kamehameha} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_kamehameha',{kamehameha,T,vfxTexture});

export {kamehameha};
export const kamehamehaCue=(...args)=>run('kamehamehaCue',...args);
export const kamehamehaArt=(...args)=>run('kamehamehaArt',...args);
