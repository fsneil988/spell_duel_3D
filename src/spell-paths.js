import {bindVfx} from './vfx-python.js';
import * as T from 'three';

const run=bindVfx('vfx_spell_paths',{T});

export const worldPaths=(...args)=>run('worldPaths',...args);
