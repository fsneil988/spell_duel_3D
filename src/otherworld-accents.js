import {bindVfx} from './vfx-python.js';
import * as T from 'three';
import {beats} from './smallmagic-timing.js';

const run=bindVfx('vfx_otherworld_accents',{T,beats});

export const otherworldAccent=(...args)=>run('otherworldAccent',...args);
