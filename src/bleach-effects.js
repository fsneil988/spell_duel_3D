import {bindVfx} from './vfx-python.js';
import {coffinTiming,mugetsuTiming} from './spell-timing.js';
import * as T from 'three';

const run=bindVfx('vfx_bleach_effects',{coffinTiming,mugetsuTiming,T});

export {coffinTiming};
export {mugetsuTiming};
export const bleachCue=(...args)=>run('bleachCue',...args);
export const coffinArt=(...args)=>run('coffinArt',...args);
export const mugetsuArt=(...args)=>run('mugetsuArt',...args);
