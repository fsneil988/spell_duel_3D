import {bindVfx} from './vfx-python.js';
import {python,pythonTuple} from './python-runtime.js';
import {duelCue,eclipseArt,kaguneArt} from './eclipse-kagune.js';
import {standArrowArt,standArrowCue} from './stand-and-arrow.js';
import {ritualArt,ritualCue} from './anime-rituals.js';
import {bleachCue,coffinArt,mugetsuArt} from './bleach-effects.js';
import {animeSlashArt,animeSlashCue} from './anime-slashes.js';
import {excaliburArt,excaliburCue} from './excalibur.js';
import {animeStrikeArt,animeStrikeCue,animeStrikes} from './anime-strikes.js';
import {kamehamehaArt,kamehamehaCue} from './kamehameha.js';
import {shrineCue,shrineDomainArt} from './shrine-domain.js';
import {infiniteDomainArt,infiniteDomainCue} from './infinite-domain.js';
import './otherworld-accents.js';
import {voidCastArt,voidCue} from './void-cast.js';
import './otherworld-scenes.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';
import {smallMagicStyle} from './smallmagic-art.js';

const run=bindVfx('vfx_smallmagic_scenes',{T,vfxTexture,smallMagicStyle});

export function layeredSmallMagic(group,spell,duration,source){
  if(spell.form==='eclipse'||spell.form==='kagune'){
    const draw=spell.form==='eclipse'?eclipseArt(group):kaguneArt(group);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(standArrowArt,spell.form)){
    const draw=standArrowArt[spell.form](group,spell);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(ritualArt,spell.form)){
    const draw=ritualArt[spell.form](group,spell);
    return t=>draw(t*duration);
  }
  if(spell.form==='blackCoffin'||spell.form==='mugetsu'){
    const draw=spell.form==='blackCoffin'?coffinArt(group,spell.range):mugetsuArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(animeSlashArt,spell.form)){
    const draw=animeSlashArt[spell.form](group);
    return t=>draw(t*duration);
  }
  if(spell.form==='excalibur'){
    const draw=excaliburArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(Object.hasOwn(animeStrikes,spell.form)){
    const draw=animeStrikeArt(group,spell);
    return t=>draw(t*duration);
  }
  if(spell.form==='kamehameha'){
    const draw=kamehamehaArt(group,spell.range);
    return t=>draw(t*duration);
  }
  if(spell.form==='shrine'){
    const draw=shrineDomainArt(group,spell,source);
    return t=>draw(t*duration);
  }
  if(spell.form==='infinity'){
    const draw=infiniteDomainArt(group,spell,source);
    return t=>draw(t*duration);
  }
  if(spell.form==='hollow'){
    const draw=voidCastArt(group,source);
    return t=>draw(t*duration);
  }
  return run('layered_scene',group,spell,duration,source);
}

export function layeredCue(spell,t,group){
  if(spell.form==='eclipse'||spell.form==='kagune') return duelCue(spell.form,t);
  if(Object.hasOwn(standArrowArt,spell.form)) return standArrowCue(spell,t,group);
  if(Object.hasOwn(ritualArt,spell.form)) return ritualCue(spell,t);
  if(spell.form==='blackCoffin'||spell.form==='mugetsu') return bleachCue(spell.form,t);
  if(Object.hasOwn(animeSlashArt,spell.form)) return animeSlashCue(spell,t);
  if(spell.form==='excalibur') return excaliburCue(t);
  if(Object.hasOwn(animeStrikes,spell.form)) return animeStrikeCue(spell,t);
  if(spell.form==='kamehameha') return kamehamehaCue(t);
  if(spell.form==='hollow') return voidCue(t);
  if(spell.form==='infinity') return infiniteDomainCue(t);
  if(spell.form==='shrine') return shrineCue(t);
  const cue=python.smallmagic_cue(spell.form,t);
  if(!cue) return null;
  const [shadow,flash,shake,fov]=pythonTuple(cue);
  return {color:spell.color,shadow,flash,shake,fov};
}
