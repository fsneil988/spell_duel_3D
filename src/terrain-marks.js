import {bindVfx} from './vfx-python.js';
import * as T from 'three';
import {spells} from './spells.js';

const run=bindVfx('vfx_terrain_marks',{T,spells});

export const createTerrainMarks=(...args)=>run('createTerrainMarks',...args);
