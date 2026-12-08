import {spellPoses} from './spell-poses.js';

// Number, official export, name, color, gestures, shape, radius, timeline hits, playback rate.
const records=[
  [65,'starblade-cataclysm','星劍焚界',0xffd35a,'HVHVH','sweep',2.8,[13.15,14.05,15.2],3.4],
  [66,'starblade-explosion','星焰爆破',0xff6b37,'HVHIV','area',5.3,[.16]],
  [70,'ice-lance-study','冰矛飛射',0xd4e8ed,'HVHFT','ice',1.15,[1.50]],
  [73,'anime-flame-shield','烈焰繞流',0xff761f,'HVTHO','flame',1.65,[.5,.84,1.18,1.52]],
  [74,'ice-pillar-skill','冰柱突刺',0xa5eaff,'HVTIF','line',1.75,[.26,.52,.85]],
  [75,'arcane-arrow-rain','奧術箭雨',0xbba6ff,'HVTFP','area',4.4,[.75,1.55,2.35,3.1]],
  [76,'celestial-arrow-rain','星穹箭雨',0xffd276,'HVFVH','area',5.05,[.73,1.20,1.76,2.32]],
  [77,'hellfire-pillar','獄炎火柱',0xff6928,'HVFIV','sweep',2.3,[1.4,2.1,2.8,3.55,3.96]],
  [78,'energy-sword-wave','扇形劍氣',0xa9eaff,'HVFPT','fan',1.3,[.16,.30,.46]],
  [79,'meteor-strike','流星墜擊',0xff8a45,'HTHTO','area',5.2,[1]],
  [80,'dark-pillar-burst','黑暗光柱爆發',0xbc74ff,'HTHOF','area',5.65,[1.15,4.7,8.25,12.2],3.3],
  [81,'flame-magic-bolt','火焰魔法彈',0xff8138,'HTHPF','firebolt',1.25,[1.836],2.15],
  [82,'lightning-fire-tornado','雷焰龍捲',0xfba05a,'HTITH','vortex',4.8,[1.8,3.5,5.2,7,9,11,13],2.65],
  [83,'thousand-slashes','一瞬千斬',0xd6e4ff,'HTIFV','area',4.35,[.30,.57,.88,1.19,1.50]],
  [84,'dark-lightning','暗雷風暴',0xc480ff,'HTPHI','area',5,[1.52,2.24,2.97]],
  [85,'energy-blade-flying-slash','蒼刃連爆',0x57d7ff,'HTPTO','blade',2,[.32,.56,.84,1.15]],
  [87,'hyperdimensional-meteor-arrow','超時空流星箭',0x9287ff,'HIHVP','area',5.25,[1.75,2.3,2.9,3.5,4.15],1.55],
  [88,'doomsday-meteor','極大末日隕石墜落',0xff622f,'HIHOH','area',7,[5.2,8.5],3.2],
  [89,'fire-god-sword','火神劍墜落',0xff8f47,'HIHPV','area',5.8,[6.25,8.25],2.8],
  [90,'dark-gravity-sphere','暗黑重力球',0x914fff,'HIVTI','vortex',4.9,[1.3,2.6,4.07]],
  [91,'dark-annihilation-beam','黑暗死滅光',0xff0868,'HIVOI','beam',2.2,[2.15,2.85,3.55,4.25,4.95,5.65],1.55],
  [92,'colorful-big-explosion','全元素流星',0xffb2a2,'HIVPO','area',6.25,[.313]]
];
const descriptions={
  area:'在瞄準處引發範圍攻擊',
  sweep:'從施法方向向前推進，傷害沿途敵人',
  line:'沿瞄準方向攻擊前方敵人',
  ice:'射出冰矛，命中時迸出寒氣並減速',
  flame:'向瞄準點持續噴出火焰',
  fan:'射出扇形劍氣，掃中前方敵人',
  firebolt:'射出火焰彈，擊中時引爆',
  vortex:'在落點吸引敵人並持續造成傷害',
  blade:'放出連續飛斬，沿路引爆',
  beam:'向瞄準點射出持續轟擊的暗色光束'
};

export const catalogSpells=Object.fromEntries(records.map(
  ([number,asset,name,color,combo,shape,radius,beats,rate=1])=>[
    'vfx_'+number,{number,asset,name,color,category:'catalog',type:'catalog',
      poses:spellPoses(combo),icon:['line','ice','firebolt','sweep','beam','fan','blade'].includes(shape)?'➶':'✦',
      shape,range:radius,beats,rate,cooldown:Math.max(6,Math.ceil(beats.at(-1)/rate)+5),
      description:'第 '+number+' 號 · '+descriptions[shape]}
  ]));
