import {spellPoses} from './spell-poses.js';
const rows=[
  ['king_kong','大猿王槍','✸','HTF',0xf4516c,2.65,12.5,'蓄力放大黑紅巨拳，直擊前方並以白色衝擊波擊退敵人','kingKong','海賊王'],
  ['rasenshuriken','螺旋手裡劍','✥','HIP',0xa4efff,4.1,14,'擲出高速旋轉的四刃風輪，落點爆開並持續切割','rasenshuriken','火影忍者'],
  ['rasengan','螺旋丸','◎','HIO',0x67c9ff,1.28,7.2,'在掌前聚成藍白旋球，貼身命中時連續捲擊並擊退','rasengan','火影忍者'],
  ['kamehameha','龜派氣功','✹','HTO',0x52cfff,1.25,13,'聚起藍白氣團，朝瞄準方向射出貫穿光束，連續命中並在收束時擊退','kamehameha','七龍珠超'],
  ['shrine','伏魔御廚子','✣','HVP',0xff6575,7.4,17,'在落點展開開放式領域，連斬全場敵人八波，最後以交錯刀弧收束','shrine','咒術迴戰'],
  ['infinity','無量空處','⦿','HVI',0xb594ff,7.8,16,'在原地展開領域，使全場敵人停滯並承受分段傷害，收束時再爆發','infinity','咒術迴戰'],
  ['void','虛式','◈','THOIF',0xc989ff,3.65,15.5,'紅藍雙核聚成紫核後飛出，貫穿路線並在落點爆發','hollow','咒術迴戰'],
  ['parallax','偏光合流','✴','THOIP',0xb787ff,2.15,11,'兩道異色能量交會後朝落點貫穿，命中沿線敵人','parallax','咒術迴戰'],
  ['fractured','裂拍重擊','✸','THVFP',0xfc6b83,2.9,7,'近身打出一擊，接著在同一處折返重擊','fractured','咒術迴戰'],
  ['silent','無聲天幕','◉','THVOP',0x89d8f7,5.7,12,'展開星幕，使圈內敵人停住，閉合時造成傷害','silent','咒術迴戰',2],
  ['lattice','獄紋碎斬','╳','THVPF',0xf279ac,4.25,10,'在落點架起交錯斬線，依序切過圈內敵人','crosscut','咒術迴戰'],
  ['spring','彈弧亂拳','☷','THOIV',0xff9281,4.5,7.3,'異能拳影從不同角度快速連擊，最後一拳擊退敵人','spring','海賊王'],
  ['triplet','三潮裂刃','⋔','THVFO',0x77eeb4,1.55,8.4,'三道潮刃接續掃過前方，中央一刃可切得更遠','triplet','海賊王'],
  ['cloud','雷雲航標','ϟ','THVPO',0x8ab7ff,3.9,8.9,'在落點聚成雷雲，先落主雷，再對附近敵人打下餘雷','cloud','海賊王'],
  ['heel','赤燄迴踢','✦','THVFI',0xff864b,2.75,7.8,'環身掃出火弧，接著朝瞄準方向打出延伸踢擊','heel','海賊王'],
  ['eclipse','日蝕','◉','THOVP',0xc9484f,21,21,'展開覆蓋全場的紅黑蝕域，召來十隻魔物成為友軍並追擊全場敵人','eclipse','烙印勇士']
];
export const otherworldSpells=Object.fromEntries(rows.map(([id,name,icon,combo,color,range,cooldown,description,form,inspiration,powerPinches])=>[
  'ow_'+id,{name,icon,color,range,cooldown,description,form,inspiration,category:'otherworld',
    poses:spellPoses(combo),powerPinches,type:'ability'}
]));
