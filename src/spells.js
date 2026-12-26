import {python,pythonTuple} from './python-runtime.js';

export const [spells,categories,defaultLoadout,maxEquipped]=JSON.parse(python.spell_catalog());
const poisonSkills=new Set(['snare','venom','acid','sporemine','miasma','siphon','plague']);
export function poisonScale(id,kind='direct'){
  return kind==='periodic'||(kind==='direct'&&poisonSkills.has(id))?1.15:1;
}
const extras={
  spark:'附加兩層感電',magnet:'感電牽引 +50%',anvil:'消耗感電，每層易傷 +5% 持續 6 秒',
  platinum:'第二輪向感電目標附近彈射雷電',brass:'格擋反加兩層感電',ironrain:'末輪引爆感電，每層 8 傷害',
  gust:'命中寄生目標分裂兩道風刃',snare:'寄生目標定身 1.5 秒',venom:'寄生目標中毒延長 3 秒',
  miasma:'寄生者陣亡時散播種子',acid:'每層寄生增加 3% 易傷',sporemine:'寄生目標觸發一枚小地雷',
  ice:'附加兩層寒氣',tidal:'撞牆追加 20 傷害',aurora:'每輪疊加寒氣',undertow:'寒氣牽引 +50%',
  coldpool:'寒潭內寒氣不消退',mirrorlake:'引爆寒氣，每層 8 傷害',veil:'格擋釋放寒氣波',
  fire:'直接命中兩層燃燒',nova:'傳播燃燒',emberfield:'擊殺留下 3 秒火場',flarerift:'每層燃燒增加 3% 易傷',
  firewheel:'擊退燃燒目標留下火徑',flashfire:'三層燃燒追加爆炸',redsun:'引爆燃燒，每層 7 傷害',
  stone:'命中受控目標迸射三塊碎石',meteor:'落點留下 5 秒緩速坑',quake:'第三波震飛敵人',
  sandwall:'石牆阻擋投射物 4 秒',fault:'第二擊多疊一層崩裂',sinkhole:'靠近中心牽引更強',rockfall:'撞牆追加 25 傷害及 1 秒暈眩'
};
for(const [id,text] of Object.entries(extras))spells[id].description+=' · '+text;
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
