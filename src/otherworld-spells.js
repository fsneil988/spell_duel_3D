import {spellPoses} from './spell-poses.js';
const rows=[
  ['eclipse','日蝕','☾','HFI',0x63d6e9,1.72,17,'雙劍在近距離交錯連斬二十七段，最後以交叉斬擊退敵人','eclipse','刀劍神域'],
  ['kagune','赫子・鱗赫','✣','HPI',0xef4675,2.23,12,'從背部展開四條鱗赫，依次鞭擊，最後合攏將敵人震退','kagune','東京喰種'],
  ['star_platinum','白金之星','✦','HPF',0xb49af2,1.82,10,'召出紫色替身，打出七段高速連拳，收尾的重拳擊退敵人','platinum','JOJO'],
  ['requiem','黃金體驗鎮魂曲','⟲','HPV',0xe8c16b,4.1,16,'標記範圍內敵人，將其拉回標記位置，歸零蓄招後追擊','requiem','JOJO'],
  ['sagittarius','射手座・黃金箭','➶','HPO',0xffd575,1.0,12.5,'張開金弓蓄力，射出一箭重創命中的第一個敵人','sagittarius','聖鬥士星矢'],
  ['cruel_sun','殘忍的太陽','☀','HIT',0xffa530,4.75,14.5,'掌前凝聚一顆微型太陽，飛往落點引爆，留下短暫熱浪','cruelSun','七大罪'],
  ['guanyin','百式觀音','✧','HFV',0xffd681,2.85,16,'顯現金色多臂觀音，交替打下三記巨掌，最後一掌擊退','guanyin','獵人'],
  ['compass','破壞殺・羅針','❄','HVO',0x6ac4ff,5.8,11,'在瞄準處展開雪花陣，感知陣內敵人，並反擊正在蓄招的敵人','compass','鬼滅之刃'],
  ['black_coffin','黑棺','▣','HIF',0x7646bd,3.6,15,'在落點升起紫黑棺壁，束縛棺內敵人並收束重壓','blackCoffin','BLEACH'],
  ['mugetsu','最後的月牙天衝 · 無月','◒','HFT',0x9aabba,2.4,19,'凝聚墨黑靈壓，劈出一線巨大的黑色刃幕，重創沿線敵人','mugetsu','BLEACH'],
  ['kagura','火之神神樂','✺','HOF',0xff8130,1.78,10,'以連續的日輪火帶掃過前方，三段刀勢的最後一擊會擊退敵人','kagura','鬼滅之刃'],
  ['dismantle','解','╱','HPT',0xdcd0f2,1.06,6.8,'一道低亮度切線飛掠前方，穿過敵人時瞬間閃白','dismantle','咒術迴戰'],
  ['cleave','捌','╳','HTV',0xf0a4b5,1.18,8.2,'貼身切入，接觸時迸出黑白裂痕，最後一擊震開敵人','cleave','咒術迴戰'],
  ['excalibur','誓約勝利之劍 · Excalibur','⚔','HOT',0xffcf69,1.85,16,'舉劍凝聚金光，向前劈出一道推進的金白光潮，貫穿並擊退沿路敵人','excalibur','Fate/Zero'],
  ['king_kong','大猿王槍','✸','HTF',0xf4516c,2.65,12.5,'蓄力放大黑紅巨拳，直擊前方並以白色衝擊波擊退敵人','kingKong','海賊王'],
  ['rasenshuriken','螺旋手裡劍','✥','HIP',0xa4efff,4.1,14,'擲出高速旋轉的四刃風輪，落點爆開並持續切割','rasenshuriken','火影忍者'],
  ['rasengan','螺旋丸','◎','HIO',0x67c9ff,1.28,7.2,'在掌前聚成藍白旋球，貼身命中時連續捲擊並擊退','rasengan','火影忍者'],
  ['kamehameha','龜派氣功','✹','HTO',0x52cfff,1.25,13,'聚起藍白氣團，朝瞄準方向射出貫穿光束，連續命中並在收束時擊退','kamehameha','七龍珠超'],
  ['shrine','伏魔御廚子','✣','HVP',0xff6575,7.4,17,'在落點展開開放式領域，沿弧形預警連斬八波，最後以交錯刀弧收束','shrine','咒術迴戰'],
  ['infinity','無量空處','⦿','HVI',0xb594ff,7.8,16,'在瞄準處展開領域，讓圈內敵人停滯並承受分段傷害，收束時再爆發','infinity','咒術迴戰'],
  ['void','虛式','◈','THOIF',0xc989ff,3.65,15.5,'紅藍雙核聚成紫核後飛出，貫穿路線並在落點爆發','hollow','咒術迴戰'],
  ['parallax','偏光合流','✴','THOIP',0xb787ff,2.15,11,'兩道異色能量交會後朝落點貫穿，命中沿線敵人','parallax','咒術迴戰'],
  ['fractured','裂拍重擊','✸','THVFP',0xfc6b83,2.9,7,'近身打出一擊，接著在同一處折返重擊','fractured','咒術迴戰'],
  ['silent','無聲天幕','◉','THVOP',0x89d8f7,5.7,12,'展開星幕，使圈內敵人停住，閉合時造成傷害','silent','咒術迴戰',2],
  ['lattice','獄紋碎斬','╳','THVPF',0xf279ac,4.25,10,'在落點架起交錯斬線，依序切過圈內敵人','crosscut','咒術迴戰'],
  ['spring','彈弧亂拳','☷','THOIV',0xff9281,4.5,7.3,'異能拳影從不同角度快速連擊，最後一拳擊退敵人','spring','海賊王'],
  ['triplet','三潮裂刃','⋔','THVFO',0x77eeb4,1.55,8.4,'三道潮刃接續掃過前方，中央一刃可切得更遠','triplet','海賊王'],
  ['cloud','雷雲航標','ϟ','THVPO',0x8ab7ff,3.9,8.9,'在落點聚成雷雲，先落主雷，再對附近敵人打下餘雷','cloud','海賊王'],
  ['heel','赤燄迴踢','✦','THVFI',0xff864b,2.75,7.8,'環身掃出火弧，接著朝瞄準方向打出延伸踢擊','heel','海賊王']
];
export const otherworldSpells=Object.fromEntries(rows.map(([id,name,icon,combo,color,range,cooldown,description,form,inspiration,powerPinches])=>[
  'ow_'+id,{name,icon,color,range,cooldown,description,form,inspiration,category:'otherworld',
    poses:spellPoses(combo),powerPinches,type:'ability'}
]));
