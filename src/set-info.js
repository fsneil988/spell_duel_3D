import {schools} from './campaign.js';
export const bonuses={
  metal:['黃金禁衛','守衛生命 250 · 移速 +40% · 每 40 秒召喚守衛，嘲諷敵人，橫掃與自爆各造成 70 傷害'],
  wood:['荊棘聖鎧','減傷 50% · 每 25 秒獲得 100 點反傷鎧甲，每秒流失 7 點'],
  water:['永凍之心','生命上限 +80% · 每 5 秒回復 5 點，五座回血池，拾取冰晶發射 20 傷害水柱'],
  fire:['三昧真火','減傷 35% · 攻擊 +30% · 三顆火球環繞，每個目標每 2 秒最多受到 25 傷害'],
  earth:['大地震怒','閃避攻擊觸發震波，三次後冷卻 15 秒 · 50% 暴擊，擊退並暈眩，傷害不變'],
  otherworld:['時間支配者','六招各用一次，再按普通招式時停。時停中可移動施法，F 投刀或維持 🤙（拇指與小指）連投，每敵限中一次，結算各 100 傷害，攻防移速 +20% 持續 10 秒']
};
export function fullSchool(ids,spells){
  if(ids.length!==6) return null;
  const key=spells[ids[0]]?.category;
  return schools.includes(key)&&ids.every(id=>spells[id]?.category===key)?key:null;
}
