import {addTimeRefraction} from './time-refraction.js';
import * as T from 'three';
import {createLibraryEffect,libraryPresetDuration} from './00gamedevs-effects.js';
import {originalExports} from './00gamedevs-imports.js';

const assignments={
  'magic-barrier':'shield stasis sm_court sm_still',
  'fireball':'fire',
  'spiral-gale':'gust',
  'arcane-missile':'stone sm_scarlet',
  'frost-field':'ice',
  'thunder-strike':'spark',
  'fire-explosion':'nova sm_detonate',
  'burning-ground':'sm_cinder sm_helios',
  'meteor-strike':'meteor',
  'frost-lance-rain':'aurora',
  'steam-jet':'sm_rime',
  'tidal-surge':'tidal deluge',
  'shockwave':'quake repulse aftershock sm_plunge',
  'binding-curse':'paralytic prison sm_weight',
  'energy-vortex':'storm vortex sm_umbra borrow',
  'astral-convergence':'turret familiar prism echo orbit sm_starfall',
  'astral-gate':'blink gate swap rewind afterimage tunnel',
  'prism-guard':'guardian sm_bulwark',
  'prism-parry':'knight',
  'revival-bloom':'healer sm_bloom',
  'flame-surge':'wyrm',
  'magma-fissure':'beetle fracture sm_obelisks sm_anchor',
  'smoke-puff':'rupture',
  'thorn-crown':'thorns snare',
  'electric-magic-arrow-strike':'sm_javelin',
  'wind-vortex':'sm_twister haste',
  'dust-devil':'sm_gale',
  'venom-pool':'jelly venom sporemine venomrain',
  'ground-fog':'miasma plague',
  'venom-stream':'acid',
  'soul-siphon':'siphon',
  'quicksand-seal':'sandfall dilation',
  'healing-field':'prophecy',
  'ice-shatter':'shatter',
  'azure-sweep':'wolf sever sm_part',
  'black-hole':'singularity gravity sm_infall',
  'energy-burst':'verdict fasttick sm_avenger',
  'arc-ray':'mirror sm_fork'
};

const effects=new Map(Object.entries(assignments).flatMap(([template,spells])=>
  spells.split(' ').map(id=>[id,template])));
const extraTemplates={
  ice:['ground-freeze-study'],
  sm_cinder:['fire-explosion'],
  sm_helios:['fire-explosion'],
  sm_plunge:['ice-shatter'],
  sm_anchor:['shockwave'],
  venom:['thorn-crown'],
  paralytic:['venom-pool'],
  plague:['smoke-puff']
};
const sigils=new Set(['frost-field','venom-pool','healing-field','burning-ground','binding-curse',
  'thorn-crown','quicksand-seal','astral-convergence','magic-barrier','prism-guard']);
const beamTemplates=new Set(['arc-ray','soul-siphon','venom-stream']);
const mounted=new WeakMap();
const renderEffects=new Set();
const forward=new T.Vector3(1,0,0);

export function libraryTemplate(id){
  return effects.get(id);
}

const originalCategories=new Set(['element','summon','poison']);

export function usesOriginalLibraryEffect(spell,id){
  return originalCategories.has(spell.category)||id==='sm_helios';
}

export function attachLibraryEffect(parent,id,spell,placement={}){
  const primary=mountTemplate(parent,id,placement.template??effects.get(id),spell,placement);
  const extras=placement.template?[]:(extraTemplates[id]??[]).map(template=>
    mountTemplate(parent,id,template,spell,placement));
  if(!extras.length) return primary;
  const draw=seconds=>{
    primary(seconds);
    for(const extra of extras) extra(seconds);
  };
  draw.finished=()=>primary.finished()&&extras.every(extra=>extra.finished());
  return draw;
}

function mountTemplate(parent,id,template,spell,{projectile=false,impact=false,heading,duration=1,beam,options,stopAfter}={}){
  if((spell.category==='otherworld'&&id!=='sm_helios')||!template) return null;
  const original=usesOriginalLibraryEffect(spell,id);
  const scale=spell.range??spell.blast??2.3;
  const size=projectile?.67:Math.max(.65,Math.min(1.48,scale*.27));
  const fx=original?originalExports[template](options):createLibraryEffect(template,{
    color:'#'+spell.color.toString(16).padStart(6,'0'),
    size,
    speed:1,
    density:projectile?.24:.20,
    detail:1
  });
  parent.add(fx.group);
  if(original&&fx.render) renderEffects.add(fx);
  const clockwork=spell.category==='time'?addTimeRefraction(fx.group,id,spell,duration):null;
  if(!mounted.has(parent)) mounted.set(parent,[]);
  mounted.get(parent).push({fx,clockwork});
  if(projectile) fx.setDirection?.(new T.Vector3(0,0,1),0);
  else if(heading){
    const direction=heading.clone().setY(0);
    if(direction.lengthSq()>.001) fx.group.quaternion.setFromUnitVectors(forward,direction.normalize());
  }
  if(!original&&sigils.has(template)&&spell.range){
    const multiplier=scale/(size*2.13);
    fx.group.scale.set(multiplier,Math.min(1.55,multiplier),multiplier);
  }
  if(original&&beam&&beamTemplates.has(template)) fx.setEndpoints(beam.start,beam.end);
  if(!original&&beamTemplates.has(template)){
    // The parent already owns the effect origin and yaw.
    fx.setEndpoints?.(new T.Vector3(0,.43,0),new T.Vector3(scale*1.55,1.04,0));
  }
  const presetDuration=stopAfter??fx.duration??libraryPresetDuration(template)??5;
  let clock=0,stopped=false;
  const boltImpact=impact&&spell.type==='bolt';
  const launchEnd=fx.lifecycle?.start??.35;
  if(boltImpact){
    parent.updateWorldMatrix(true,false);
    fx.update(launchEnd);
    fx.hit?.(fx.group.getWorldPosition(new T.Vector3()));
  }
  const draw=seconds=>{
    let remaining=Math.max(0,seconds-clock);
    clock=seconds;
    clockwork?.draw(seconds);
    if(!original&&!boltImpact&&!projectile&&duration>0){
      remaining*=Math.max(.68,Math.min(3.6,(launchEnd+.62)/(duration*.57)));
    }
    while(remaining>0.00001){
      const step=Math.min(.045,remaining);
      fx.update(step);
      remaining-=step;
    }
    const shouldStop=original?seconds>=presetDuration:!impact&&seconds>duration*.69;
    if(!stopped&&!projectile&&shouldStop){
      fx.stop?.();
      stopped=true;
    }
  };
  if(original){
    if(projectile) draw.hit=(position,normal)=>fx.hit(position,normal);
    if(beam) draw.setEndpoints=(start,end)=>fx.setEndpoints(start,end);
    draw.finished=()=>fx.finished;
  }
  return draw;
}

export function disposeLibraryEffect(parent){
  for(const {fx,clockwork} of mounted.get(parent)??[]){
    clockwork?.dispose();
    renderEffects.delete(fx);
    fx.dispose();
  }
  mounted.delete(parent);
}


export function renderLibraryScene(renderer,scene,camera){
  // The Fireball export composites the bloom of every visible fireball in the scene.
  for(const fx of renderEffects){
    let node=fx.group;
    while(node?.visible&&node!==scene) node=node.parent;
    if(node===scene){
      fx.render(renderer,scene,camera);
      return;
    }
  }
  renderer.render(scene,camera);
}
