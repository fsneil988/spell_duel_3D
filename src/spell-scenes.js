import {bindVfx} from './vfx-python.js';
import * as T from 'three';

const run=bindVfx('vfx_spell_scenes',{T});

export const stageSpell=(...args)=>run('stageSpell',...args);
