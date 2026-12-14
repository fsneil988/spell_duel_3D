import {bindVfx} from './vfx-python.js';
import {eclipseTiming,kaguneTiming} from './spell-timing.js';
import * as T from 'three';
import {armorPlate} from './stand-models.js';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_eclipse_kagune',{eclipseTiming,kaguneTiming,T,armorPlate,vfxTexture});

export {eclipseTiming};
export {kaguneTiming};
export const duelCue=(...args)=>run('duelCue',...args);
export const eclipseArt=(...args)=>run('eclipseArt',...args);
export const kaguneArt=(...args)=>run('kaguneArt',...args);
