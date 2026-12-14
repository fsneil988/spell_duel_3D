import {bindVfx} from './vfx-python.js';
import {finishTrail} from './spell-finish.js';
import * as T from 'three';

const run=bindVfx('vfx_ability_scenes',{finishTrail,T});

export const setupAbilityScene=(...args)=>run('setupAbilityScene',...args);
export const abilityTrail=(...args)=>run('abilityTrail',...args);
