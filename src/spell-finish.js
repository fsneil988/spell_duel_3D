import {bindVfx} from './vfx-python.js';
import {otherworldSpells} from './otherworld-spells.js';
import {smallMagicStyle} from './smallmagic-art.js';
import {smallMagicSpells} from './smallmagic-spells.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_spell_finish',{otherworldSpells,smallMagicStyle,smallMagicSpells,T,vfxTexture});

export const stageFinish=(...args)=>run('stageFinish',...args);
export const finishTrail=(...args)=>run('finishTrail',...args);
export const finishProjectile=(...args)=>run('finishProjectile',...args);
