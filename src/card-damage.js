import {spellPower,spells,poisonScale} from './spells.js';

// Per-target hit fractions from StandardCast and Choreography, before run bonuses.
// Combine adjacent hits only after rounding, just like the combat engine.
const repeat=(value,count)=>Array(count).fill(value);
const fractions={
  tidal:[.63],quake:repeat(.34,3),aurora:repeat(.37,3),
  echo:[.55,.55],prophecy:[1],sandfall:[.36],
  gravity:repeat(.16,6),repulse:[.69],gate:[.5],mirror:[.69],tunnel:[.56],prison:[.32],
  sm_cinder:[.83,.12,.12],sm_rime:repeat(.36,3),sm_gale:[.79],sm_detonate:[1.36],
  sm_infall:[...repeat(.15,4),.45],sm_twister:repeat(.18,7),sm_part:[1.16],
  sm_anchor:[1.43],sm_helios:[1.25,.35],sm_umbra:[...repeat(.13,6),.60],
  sm_court:repeat(.23,6),sm_weight:repeat(.41,3),sm_javelin:[.30,1],
  sm_obelisks:repeat(.42,5),sm_scarlet:repeat(.42,3),sm_plunge:[1.45],
  ow_kagune:[.32,.32,.32,.73],ow_sagittarius:[1.92],ow_black_coffin:[.23,.46,1.02],
  ow_mugetsu:[2.18],ow_kagura:[.31,.31,.71],ow_dismantle:[1.26],ow_cleave:[.27,.27,.74],
  ow_excalibur:[1.85],ow_rasenshuriken:[.55,...repeat(.22,4)],
  ow_kamehameha:[...repeat(.24,4),.52],ow_shrine:[.26,.26,.25,.25,.25,.27,.28,.55],
  ow_infinity:[...repeat(.17,4),.62],ow_void:[1.05,1.05]
};
function sequence(hits){
  const parts=[];
  for(let i=0;i<hits.length;){
    let end=i+1;
    while(hits[end]===hits[i]) end++;
    parts.push(hits[i]+(end-i>1?' × '+(end-i):''));
    i=end;
  }
  return parts.join(' + ');
}
export function cardDamage(id){
  const s=spells[id];
  const base=spellPower(s).damage;
  const hit=f=>Math.round(base*f);
  const boosted=n=>Number((n*poisonScale(id)).toFixed(2));
  if(id==='snare')return boosted(base)+' + '+boosted(4)+' × 5';
  if(s.type!=='ability') return String(base);
  if(s.pulses) return sequence(repeat(hit(s.factor),s.pulses.length));
  // Poison strength is fixed per tick. A pre-existing poison changes fasttick.
  switch(id){
    case 'venom': return boosted(hit(.28))+' + '+boosted(7)+' × 5';
    case 'acid': return boosted(hit(.28))+' + '+boosted(4)+' × 10';
    case 'sporemine': return boosted(hit(.38))+' + '+boosted(6)+' × 6';
    case 'miasma': return '最多 '+boosted(4)+' × 11';
    case 'siphon': return boosted(5)+' × 8';
    case 'plague': return boosted(5)+' × 6（首個目標）';
    case 'fasttick': return '現有毒傷 × 最多 4 次';
    case 'ow_compass': return hit(.78)+'／次反擊';
    case 'sm_fork': return hit(.83)+'（主目標） · '+hit(.46)+'（每個傳導目標）';
  }
  return sequence((fractions[id]??[]).map(hit));
}
