import {bindVfx} from './vfx-python.js';
import * as T from 'three';

const run=bindVfx('vfx_energy',{T});

export const impactEnergy=(...args)=>run('impactEnergy',...args);
export const projectileEnergy=(...args)=>run('projectileEnergy',...args);
