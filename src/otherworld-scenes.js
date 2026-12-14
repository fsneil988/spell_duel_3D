import * as T from 'three';
import {bindVfx} from './vfx-python.js';
import {beats} from './smallmagic-timing.js';

const run=bindVfx('vfx_otherworld_scenes',{T,beats});
const forms=['parallax','fractured','silent','crosscut','spring','triplet','cloud','heel'];
export const otherworldScenes=Object.fromEntries(forms.map(form=>[form,stage=>run('otherworld_scene',form,stage)]));
