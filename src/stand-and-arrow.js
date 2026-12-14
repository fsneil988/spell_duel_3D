import {bindVfx} from './vfx-python.js';
import {standArrowTiming} from './spell-timing.js';
import {armorPlate,sculptStand} from './stand-models.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

const run=bindVfx('vfx_stand_and_arrow',{standArrowTiming,armorPlate,sculptStand,T,vfxTexture});

export {standArrowTiming};
export const standArrowArt={
  platinum:(...args)=>run('platinumArt',...args),
  requiem:(...args)=>run('requiemArt',...args),
  sagittarius:(...args)=>run('sagittariusArt',...args)
};
export const standArrowCue=(...args)=>run('standArrowCue',...args);
