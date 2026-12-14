import {bindVfx} from './vfx-python.js';
import * as T from 'three';

const run=bindVfx('vfx_stand_models',{T});

export const armorPlate=(...args)=>run('armorPlate',...args);
export const sculptStand=(...args)=>run('sculptStand',...args);
