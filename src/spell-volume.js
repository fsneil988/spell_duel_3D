import {bindVfx} from './vfx-python.js';
import * as T from 'three';

const run=bindVfx('vfx_spell_volume',{T});

export const spellVolume=(...args)=>run('spellVolume',...args);
