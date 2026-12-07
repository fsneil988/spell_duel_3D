export const stages=[
  {name:'裂隙前哨',setting:'暮色斷垣',detail:'石牆掩體 · 裂刃守衛',accent:'#ffb28a',enemies:[['blade',0,7],['blade',-4,2],['blade',4,1]]},
  {name:'遠火防線',setting:'霜晶峽谷',detail:'冰階高台 · 幽火弩手',accent:'#8adfff',enemies:[['blade',-3,6],['blade',4,5],['shooter',-6,-1],['shooter',5,-3]]},
  {name:'震地堡壘',setting:'熔爐古堡',detail:'鍛爐柱陣 · 震地巨衛',accent:'#ff9a57',enemies:[['brute',0,4],['blade',-5,3],['blade',5,2],['shooter',-6,-5],['shooter',6,-6]]},
  {name:'雷印祭壇',setting:'翡翠高壇',detail:'階梯祭壇 · 雷印祭司',accent:'#9af0ba',enemies:[['brute',-4,5],['brute',5,3],['shooter',-7,-3],['shooter',6,-4],['oracle',0,-7],['oracle',-3,-11]]},
  {name:'裂隙王座',setting:'星蝕王座',detail:'階梯王座 · 裂隙領主',accent:'#ee9ded',enemies:[['warden',0,0],['brute',-5,5],['brute',6,5],['blade',0,7],
    ['shooter',-7,-4],['oracle',6,-6],['oracle',-2,-10]]}
];

export const enemyTypes={
  blade:{name:'裂刃守衛',color:0xec5d60,body:0x673541,hp:76,speed:2.75,height:1.02,scale:1,
    near:1.7,far:2.15,attacks:['slash']},
  shooter:{name:'幽火射手',color:0x57cdff,body:0x253c5f,hp:66,speed:2.05,height:1.18,scale:.91,
    near:5.3,far:12,attacks:['orb']},
  brute:{name:'震地巨衛',color:0xffa747,body:0x795037,hp:154,speed:1.78,height:1.32,scale:1.29,
    near:2.1,far:2.8,attacks:['slam']},
  oracle:{name:'雷印祭司',color:0xcd77ff,body:0x533269,hp:86,speed:1.70,height:1.32,scale:.93,
    near:6.8,far:14,attacks:['storm']},
  warden:{name:'裂隙領主',color:0xff579c,body:0x66214e,hp:305,speed:2.00,height:1.68,scale:1.55,
    near:2.25,far:11,attacks:['storm','barrage','slam','slash']}
};

export const enemyAttacks={
  slash:{delay:.52,cooldown:1.08,range:2.65,damage:15},
  orb:{delay:.64,cooldown:1.31,range:14,damage:13},
  slam:{delay:.83,cooldown:1.58,range:3.55,damage:22},
  storm:{delay:1.04,cooldown:1.73,range:2.12,damage:19},
  barrage:{delay:.74,cooldown:1.44,range:15,damage:15}
};
