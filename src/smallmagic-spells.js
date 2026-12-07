import {spellPoses} from './spell-poses.js';
// Original arena spells inspired by the public Small Magic spell catalog.
const records=[
  ['cinder','炭星飛焰','✸','TOI',0xff7a38,2.8,4.2,'射出熾熱炭星，命中後留下灼燒區','ember','element'],
  ['rime','霧凜吐息','❄','TOH',0x8ae8ff,5.2,5.6,'向前吐出三道冷霧，連續傷害並減速','frost','element'],
  ['gale','折羽勁風','➳','TVF',0xb8ffda,8,4.9,'打出扇形急流，將前方敵人推離','wind','element'],
  ['bloom','春脈復甦','❀','TVO',0x8df38e,3.3,9,'在落點種下花陣，站在範圍內會逐步回血','bloom','summon'],
  ['detonate','三印焚城','☀','TVI',0xffab50,4.5,8,'三重符印逐次點燃，蓄勢後炸開','seal','element'],
  ['infall','沉曜渦心','◉','TPO',0xac83ff,4.8,9,'先吸引敵人，再將敵人向外震開','well','space'],
  ['twister','逐風漩柱','↻','TPV',0x90eccb,2.5,8.3,'旋風向落點移動，捲傷沿途敵人','funnel','element',3],
  ['still','逆刻懷錶','◷','TPI',0xffd08b,5.3,11,'暫停附近敵人，稍後回到施法時的位置','clock','time',2],
  ['part','斷弦裂空','╱','TPH',0xffdeb6,1.35,6.2,'沿準星方向橫切，命中你與落點之間的敵人','blade','space',2],
  ['anchor','墜石懸潮','◆','TIP',0xffbb87,4.6,9.8,'碎石在空中聚攏，最後集中墜擊','rock','element'],
  ['helios','殘忍的太陽','◈','THP',0xffb84c,5.0,10.8,'熾核在頭頂凝聚蓄力，隨後沿直線射向敵人並爆炸','sun','otherworld','七大罪'],
  ['umbra','黯界裂潮','◍','TVH',0xec5889,6.7,13,'打開裂口，持續牽引並傷害敵人，閉合時再爆發','rift','chaos'],
  ['court','暮刃法域','✛','TIF',0xda70c0,4.5,11,'展開結界，對範圍內敵人連續落刃','dome','chaos'],
  ['weight','天秤重壓','▼','HFP',0xffa58a,3.6,8.3,'三道重壓依序落下，傷害並短暫定住敵人','weight','space',2],
  ['javelin','霆線標槍','ϟ','TIO',0x7fc8ff,3,7.5,'電槍釘入落點，再引來垂直雷擊','spear','element'],
  ['avenger','曜甲巨像','♜','TIV',0xffdc94,3.5,10.7,'召出光甲巨像，砸向準星落點','giant','summon'],
  ['bulwark','百格靈甲','⬡','HOP',0x87e7f2,2.5,9.5,'展開格紋護幕，短暫擋下攻擊','ward','space'],
  ['starfall','巡環星弩','✧','TIH',0xc6a2ff,6.3,8.8,'星弩分三波鎖定並攻擊落點附近的敵人','stars','summon'],
  ['obelisks','脊岩突陣','▴','THF',0xe8af70,1.7,7.7,'岩脊從腳下朝落點連續抬升，傷害沿途敵人','earth','element'],
  ['scarlet','朱光餘彈','•','THOF',0xff6a75,4.6,5.2,'連射三枚朱光，優先追擊落點附近的同一目標','dart','chaos'],
  ['plunge','霜翼降陸','⬇','THOV',0xa9edff,4.6,11.4,'躍起後向落點俯衝，落地爆出霜環','dive','element'],
  ['fork','裂枝傳雷','⌁','THOP',0x9fbcff,3.7,6.6,'第一道電弧命中落點，並傳向附近敵人','bolt','element']
];
export const smallMagicSpells=Object.fromEntries(records.map(([key,name,icon,combo,color,range,cooldown,description,form,category,extra])=>[
  'sm_'+key,{name,icon,color,range,cooldown,description,form,category,
    ...(typeof extra==='string'?{inspiration:extra}:{}),
    ...(typeof extra==='number'?{powerPinches:extra}:{}),poses:spellPoses(combo),type:'ability'}
]));
