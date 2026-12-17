import {python,pythonTuple} from './python-runtime.js';

export const [spells,categories,defaultLoadout,maxEquipped]=JSON.parse(python.spell_catalog());
export const ultimateIds=JSON.stringify(Object.keys(spells).filter(id=>spells[id].type==='ultimate'));
const knownSpells=JSON.stringify(Object.keys(spells));
const initialLoadout=JSON.stringify(defaultLoadout);
export function normalizeLoadout(ids){
  return JSON.parse(python.normalize_loadout(JSON.stringify(ids)??'null',knownSpells,initialLoadout,maxEquipped,ultimateIds));
}
const powers=new WeakMap();
export function spellPower(spell){
  if(!powers.has(spell)){
    const complexity=spell.powerPinches??spell.poses.filter(pose=>pose==='pinch').length;
    const [damage,layers,size]=pythonTuple(python.spell_power(spell.poses.length,complexity));
    powers.set(spell,{damage:spell.hits?.reduce((a,b)=>a+b,0)??damage,layers,size});
  }
  return powers.get(spell);
}
