import {bindVfx} from './vfx-python.js';
import {animeStrikes} from './spell-timing.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_anime_strikes',{animeStrikes,T,vfxTexture});

export {animeStrikes};
export const animeStrikeCue=(...args)=>run('animeStrikeCue',...args);
export const animeStrikeArt=(...args)=>run('animeStrikeArt',...args);
