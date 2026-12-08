import {python} from './python-runtime.js';
import {extendSpellRange} from './spell-range.js';
import {spellPoses} from './spell-poses.js';
import {otherworldSpells} from './otherworld-spells.js';
import {catalogSpells} from './catalog-spells.js';
import {smallMagicSpells} from './smallmagic-spells.js';

export const categories={element:'元素類',summon:'召喚類',poison:'中毒類',time:'時間類',space:'空間類',chaos:'混沌類',otherworld:'異界類',catalog:'00GameDevs 類'};

function expanded(category,color,rows) {
  return Object.fromEntries(rows.map(([id,name,icon,combo,description,duration,range,cooldown])=>[
    id,{name,icon,color,category,poses:spellPoses(combo),description,duration,range,cooldown,type:'ability'}
  ]));
}

const chaosSpells = [
  ['fracture','亂序裂晶','◈','TFO',0xff46b3,'strike',2.8,3.6,'落點迸出尖銳裂晶'],
  ['vortex','逆旋渦','◎','TFP',0xaa68ff,'wave',5.5,5.2,'雙股旋渦從腳下向外捲開'],
  ['shatter','錯位方陣','▦','TFV',0x36eaff,'strike',3.6,4.8,'落下錯位的方塊陣列，短暫減速'],
  ['sever','猩紅斷面','╳','TFI',0xff4361,'strike',2.2,3.2,'兩道猩紅切面交錯，集中打擊落點'],
  ['orbit','碎環震盪','◌','TFH',0xffa941,'wave',4.4,4.1,'數道破碎光環從腳下向外震開'],
  ['singularity','失衡奇點','●','TOP',0xc694ff,'strike',4.1,6.1,'黑色奇點吞入光屑，並使敵人減速'],
  ['deluge','倒墜光雨','⋮','TOF',0x67ff9f,'strike',3.3,4.4,'落點的光束從地面逆湧而上'],
  ['thorns','棘冠崩解','♢','TOV',0xff57ed,'wave',3.8,4.6,'尖刺向四周翻起，震傷並減速近敵'],
  ['aftershock','亂頻脈衝','≋','TVP',0x73a0ff,'wave',6.3,6.4,'三層波紋接續從腳下擴張',2],
  ['verdict','萬花終局','✺','TPF',0xffea73,'strike',4.8,7.3,'萬花晶瓣在落點綻放',2]
];

export const spells = {
  shield:{category:'space',name:'護盾',icon:'◇',color:0xd8a5ff,poses:['peace'],type:'ward',range:2.6,cooldown:5,description:'在瞄準處震開守衛，並短暫格擋攻擊'},
  fire:{category:'element',name:'火球',icon:'✷',color:0xffad6b,poses:['fist','open'],type:'bolt',cooldown:1.5,description:'朝準星射出火球'},
  ice:{category:'element',name:'冰霜震波',icon:'❄',color:0x84e1ff,poses:['pinch','fist','open'],type:'wave',range:6.4,slow:2.7,cooldown:4,description:'傷害並減速附近守衛'},
  gust:{category:'element',name:'風刃',icon:'➳',color:0xb7ffd8,poses:['open','fist'],type:'bolt',speed:32,cooldown:1.3,description:'射出快速飛行的風刃'},
  spark:{category:'element',name:'雷擊',icon:'ϟ',color:0xffed81,poses:['fist','pinch'],type:'strike',range:1.7,cooldown:2.5,description:'以落雷擊中準星附近的守衛'},
  nova:{category:'element',name:'烈焰環',icon:'◎',color:0xff815c,poses:['open','pinch'],type:'wave',range:4.2,cooldown:2.8,description:'向四周擴散火焰'},
  stone:{category:'element',name:'碎岩',icon:'◆',color:0xe3bc8a,poses:['fist','peace'],type:'bolt',speed:17,blast:2.7,cooldown:2.5,description:'投出飛石，命中時濺射'},
  snare:{category:'poison',name:'荊棘陷阱',icon:'✣',color:0xbff290,poses:['pinch','open'],type:'strike',range:2.8,slow:2.2,poison:3,cooldown:3.3,description:'在落點召出荊棘，使守衛減速並中毒'},
  meteor:{category:'element',name:'隕星',icon:'☄',color:0xff9e72,poses:['pinch','fist','peace'],type:'strike',range:4.7,cooldown:5,description:'呼喚隕星轟擊準星落點'},
  storm:{category:'space',name:'虛空風暴',icon:'✺',color:0xcfa1ff,poses:['pinch','fist','pinch'],type:'wave',range:8,cooldown:6,description:'以大型虛空震波席捲周圍'},
  ...expanded('element',0x7be7ff,[
    ['tidal','湧潮','≋','IFO','海浪推開守衛並使其減速',1.15,4.6,6],
    ['quake','地脈震裂','⌁','IFV','落點連續爆發三波地震',1.65,4.4,7],
    ['aurora','極光槍陣','✧','IFP','三輪冰光長槍接續刺入落點',1.35,3.8,6]
  ]),
  ...expanded('summon',0xffc18a,[
    ['turret','餘燼砲台','♜','FIF','砲台定點射擊最近的守衛',7,5,9],
    ['wolf','幽狼','♞','FIO','召喚幽狼追擊並撕咬守衛',8,1.5,9],
    ['familiar','星羽使魔','✦','FIV','使魔跟隨你，遠距攻擊守衛',9,7,10],
    ['guardian','岩甲守靈','⬢','FIP','守靈跟隨你，定期提供格擋',9,0,11],
    ['healer','月燈精靈','☾','OVF','燈靈跟隨你，定期回復生命',9,0,12],
    ['prism','雙棱晶陣','◈','OVO','棱晶定點同時攻擊兩名守衛',7,6,10],
    ['wyrm','赤焰幼龍','♨','IFI','幼龍盤旋，每次吐息最多傷害兩名守衛',9,5.8,11],
    ['beetle','玄甲衝角獸','◆','IOF','甲獸追擊並撞退守衛',9,2,10],
    ['jelly','霧潮水母','◌','IOV','水母放出電波，傷害並減速周圍守衛',8,4,10],
    ['knight','星誓騎士','⚔','IOP','騎士隨行斬擊，靠近你時也能格擋',9,3.1,12]
  ]),
  ...expanded('poison',0xa6e97b,[
    ['venom','蝕毒刺','➶','OVP','刺中準星落點並施加高強度毒素',0,1.7,4.5],
    ['miasma','瘴霧','☁','OVI','留下毒霧，持續讓闖入者中毒',5,4.2,8],
    ['acid','腐蝕液','◌','OIF','使落點的敵人中毒並承受更多傷害',6,3.2,6],
    ['paralytic','麻痺毒','✣','OIO','使中招的敵人中毒並暫時停住',2.2,2.8,7],
    ['rupture','引毒爆','✺','OIV','引爆範圍內既有毒素，追加傷害',0,4.2,7],
    ['sporemine','孢囊地雷','۞','IOI','佈下孢囊，有守衛靠近時爆出毒粉',7,2.4,8],
    ['siphon','汲血孢絲','❧','IVF','毒素每次傷害敵人時回復少量生命',4.5,2.3,8],
    ['plague','疫群飛沫','⁘','IVO','以中毒守衛為源頭，把毒傳給附近敵人',3.5,4.3,8],
    ['venomrain','毒珠雨','⋮','IVP','連續落下毒珠，每一波都能補上毒素',2,3.7,7]
  ]),
  ...expanded('time',0xffdf8b,[
    ['stasis','時停','Ⅱ','OIP','讓範圍內守衛暫停移動與攻擊',2.3,4.6,10],
    ['rewind','倒轉','↶','PFI','回到約兩秒前的位置與生命值',0,2.5,13],
    ['haste','加速','≫','PVF','暫時提升移動速度',4,2,8],
    ['dilation','遲滯時域','◴','PVO','留下時域，持續減速進入的守衛',5,5.5,8],
    ['echo','時間迴響','◉','PVP','同一位置先後發出兩次震波',.82,3.8,7],
    ['prophecy','預刻崩解','⌛','PVI','標記落點，延遲後集中爆發',1.15,3.0,7],
    ['sandfall','漏刻斷流','⌜','IVI','打斷落點守衛的攻擊預備，並延後出手',1.8,3.8,7],
    ['borrow','借秒','↯','IPF','讓其他已裝備技能的剩餘冷卻縮短兩秒',1.2,2.0,12],
    ['fasttick','急轉毒刻','»','IPO','加速消耗現有毒素，立刻結算部分毒傷',1.1,4.6,8],
    ['afterimage','餘刻之影','◷','IPV','留下時間錨點，兩秒後若靠近錨點就回血',2,2.1,9]
  ]),
  ...Object.fromEntries(chaosSpells.map(([id,name,icon,combo,color,type,range,cooldown,description,powerPinches])=>[
    id,{category:'chaos',name,icon,color,type,range,cooldown,description,
      poses:spellPoses(combo),powerPinches,slow:{shatter:1.2,singularity:1.8,thorns:1.4}[id]}
  ])),
  ...smallMagicSpells,
  ...otherworldSpells,
  ...catalogSpells,
  ...expanded('space',0xc89dff,[
    ['blink','相位閃現','↗','PIF','朝瞄準方向短距離瞬移',0,2.1,5],
    ['gravity','重力井','◉','PIO','在落點拉攏附近守衛並逐步造成傷害',3,5.2,9],
    ['repulse','斥力波','✷','PIV','在瞄準處震退並傷害守衛',0,5.3,6],
    ['gate','折返之門','◍','PIP','瞬移並留下錨點，三秒後折返',3,1.7,11],
    ['swap','星位互換','⇄','IPIF','與落點附近最近的守衛互換位置',1.1,3.2,9],
    ['mirror','雙鏡斷層','⋈','IPIO','展開兩道鏡門，切割兩門之間的守衛',1.2,2.0,8],
    ['tunnel','裂界穿行','⇢','IPIV','穿越一段距離並傷害沿途的守衛',.9,1.4,7],
    ['prison','晶壁牢籠','⬡','IPIP','在落點建立晶牢，阻止守衛走出邊界',3.4,3.5,10]
  ])
};

for(const spell of Object.values(spells)){
  for(const dimension of ['range','blast']){
    if(spell[dimension]!==undefined) spell[dimension]=extendSpellRange(spell[dimension]);
  }
}

export const maxEquipped = 6;
export const defaultLoadout = ['shield','fire','ice','gust','spark','meteor'];
const knownSpells=JSON.stringify(Object.keys(spells));
const initialLoadout=JSON.stringify(defaultLoadout);
export function normalizeLoadout(ids) {
  return JSON.parse(python.normalize_loadout(JSON.stringify(ids)??'null',knownSpells,initialLoadout,maxEquipped));
}
export function spellPower(spell) {
  // Preserve a spell's original power when its casting gesture changes.
  const complexity = spell.powerPinches??spell.poses.filter(pose=>pose==='pinch').length;
  const steps = spell.poses.length;
  return {damage:12+14*(steps-1)+6*complexity,layers:steps+complexity,
    size:.75+.25*steps+.13*complexity};
}
