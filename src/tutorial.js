import {Campaign,schools,finishers} from './campaign.js';
import {names,slotPoses,ultimateGesture} from './gestures.js';
import {spells,categories} from './spells.js';
import {elementIcons,reactionGuide} from './elements.js';
import {bonuses} from './set-info.js';

const label=key=>categories[key].replace(/類$/,'');
const el=id=>document.getElementById(id);
const actions={
  metal:'靠近敵人，讓黃金守衛每 5 秒揮劍命中。',
  wood:'藤甲存在時讓敵人擊中你，反彈傷害。藤甲每 25 秒再生。',
  water:'擊殺後走過冰晶，讓水柱擊中另一名敵人。首領戰會補充冰晶。',
  fire:'靠近敵人，用環繞身旁的火球命中。',
  earth:'在攻擊命中前按 Shift 閃避，以地震波擊中敵人。',
  otherworld:'六招各施放一次，再用普通招觸發時停。按 F 投刀或維持 🤙（拇指與小指）連投，時間恢復時結算傷害。'
};
const palette=['#ffd570','#77e0a0','#77caff','#ff826b','#d7a274','#c89aff'];
const goals={move:'WASD 移動',jump:'空白鍵 × 2 二段跳',switch:'Q / E 切換目標',spell:'施放普通招式',dodge:'Shift 閃避攻擊'};

export class LessonRun extends Campaign {
  constructor(school){
    super(spells);
    this.lesson=school;
    this.beginDraft();
  }
  draw(){
    const cards=super.draw();
    if(!this.lesson||cards.some(id=>spells[id].category===this.lesson))return cards;
    const pool=this.available().filter(id=>spells[id].category===this.lesson&&
      !(this.blockedUntil.get(id)>=this.stage));
    cards[Math.floor(this.random()*4)]=pool[Math.floor(this.random()*pool.length)];
    return cards;
  }
  get needsRefresh(){return this.stage===2&&this.price===1;}
  choose(id){
    if(this.needsRefresh||spells[id]?.category!==this.lesson)return false;
    return super.choose(id);
  }
  refresh(){return this.needsRefresh&&super.refresh();}
}

export function setupTutorial(start,camera){
  const dialog=el('primer'),panel=el('lesson');
  const grid=(render,count=6)=>'<div class="schoolGrid">'+schools.slice(0,count).map((key,i)=>
    '<div style="--ink:'+palette[i]+'"><b>'+label(key)+'</b> '+render(key)+'</div>').join('')+'</div>';
  const examples=['spark','gust','ice','fire'];
  const effects={
    water:'雷電連鎖攻擊附近敵人',
    wood:'寄生綻放，造成傷害並回復 5 點生命',
    fire:'引爆寄生，向周圍敵人散播燃燒',
    earth:'留下熔岩，持續灼傷範圍內的敵人',
    metal:'落雷追加傷害並暈眩目標'
  };
  const badge=k=>'<b style="--ink:'+palette[schools.indexOf(k)]+'"><span aria-hidden="true">'+elementIcons[k]+'</span> '+label(k)+'</b>';
  const reactions=reactionGuide.map(({from,to,name})=>
    '<li>'+badge(from)+'<span>→</span>'+badge(to)+'<div><strong>'+name+'</strong><small>'+effects[to]+'</small></div></li>').join('');
  const pages=[
    ['闖關流程','<div class="route">選擇招式 → 清除小兵 → 擊敗首領<br>↓<br>獲得點數 → 選招或替換 → 下一關</div>'+
      '<p>正式闖關共十關。教學共四關，受擊免扣血，技能冷卻減半。第二關有大招試煉，第四關視進度追加首領。</p>'+
      '<div id="lessonSlots">'+slotPoses.map((p,i)=>'<div><kbd>'+(i+1)+'</kbd> '+names[p]+'</div>').join('')+'</div>'],
    ['四件套 · 解鎖大招','<div class="route">● ● ● ● ○ ○　→　◉ 大招</div>'+grid(k=>spells[finishers[k]].name)+
      '<p>集齊同流派四招，每關從零充能。普通招式可重複施放，六次充滿，異界需十次。按 7 或做出「'+ultimateGesture+'」。</p>'],
    ['六件套 · 專屬能力',grid(k=>'<strong>'+bonuses[k][0]+'</strong><p>'+bonuses[k][1]+'</p>')+
      '<p>同流派六招即可啟動。替換成其他流派後會解除六件套。</p>'],
    ['五行相生 · 跟著亮框接招',
      '<p>正式闖關時，先用一招附加元素，再用發亮的招式命中同一名敵人，就能觸發相生。也可以自由出招，亮框會隨新招式與目標更新。</p>'+
      '<ul class="reactionGuide">'+reactions+'</ul>'+
      '<p><strong>同系疊層</strong>　金 3 層連鎖雷擊，水 4 層凍結，木 3 層綻放回血，火 5 層爆炸。土疊滿 3 層後，接土系控制可震暈敵人。</p>'+
      '<p>同一敵人的每種相生反應各有 4 秒冷卻。元素消失或招式冷卻時，亮框會熄滅。</p>'],
    ['四選一 · 點數與替換',grid((k)=>{const spell=spells[examples[schools.indexOf(k)]];return spell.name+' · 冷卻 '+spell.cooldown+' 秒';},4)+
      '<p>首關選三次，之後每關一次。看流派、傷害與冷卻選招。未選及刷掉的牌會暫停出現三關。</p>'+
      '<p>過關得 1 點。每關刷新依次花 1、2、3… 點，7 點可自選。開戰時每保留 1 點加 1% 傷害。</p>'+
      '<p>滿六招可跳過或替換，丟棄的招式本輪不再出現。教學請跟著箭頭選牌。</p>']
  ];
  function show(title,body,buttons){
    el('primerTitle').textContent=title;
    el('guideBody').innerHTML=body;
    const bar=el('guideActions');
    bar.replaceChildren();
    for(const [text,click] of buttons){
      const button=document.createElement('button');
      button.textContent=text;
      button.onclick=click;
      bar.append(button);
    }
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    bar.lastChild.focus({preventScroll:true});
  }
  function page(i){
    const [title,body]=pages[i];
    const buttons=i?[['上一步',()=>page(i-1)]]:[];
    const last=i===pages.length-1;
    buttons.push([last?'選擇流派':'下一步',last?pick:()=>page(i+1)]);
    show((i+1)+' / '+pages.length+'　'+title,body,buttons);
  }
  function pick(){
    show('選擇想體驗的流派','<p>四關皆會提供指定流派，第二關解鎖大招，第四關啟動六件套。</p>',
      schools.map(k=>[label(k),()=>{dialog.close();start(new LessonRun(k));}]));
  }
  el('learn').onclick=()=>{el('modeDialog').close();camera.reset();page(0);};
  for(const node of document.querySelectorAll('[data-ultimate]'))node.textContent=ultimateGesture;
  const done=new Set();
  let run,slow=false,previous='',highlightUntil=0;
  function clear(){
    run=null;
    highlightUntil=0;
    slow=false;
    done.clear();
    previous='';
    panel.hidden=true;
  }
  function record(action){if(run)done.add(action);}
  function begin(current,play,exit){
    run=current;
    const k=run.lesson;
    function resume(action){
      return ()=>{
        dialog.oncancel=null;
        el('guideExit').hidden=false;
        dialog.close();
        action();
      };
    }
    const buttons=[['退出教學',resume(exit)],['開始實戰',resume(play)]];
    if(run.stage===1||run.stage===3){
      el('guideExit').hidden=true;
      dialog.oncancel=e=>e.preventDefault();
      if(run.stage===1){
        const spell=spells[run.ultimate];
        show('四件套解鎖 · '+spell.name,'<p>'+spell.description+'</p><p>施放普通招式 '+run.chargeLimit+
          ' 次充滿。首領現身後，按 7 或做出「'+ultimateGesture+'」一擊擊破。伸出食指、中指和無名指後，於 1.15 秒內張掌。</p>',buttons);
      }else show('六件套啟動 · '+bonuses[k][0],'<p>'+bonuses[k][1]+'</p><p>'+actions[k]+
        '</p><p>若清場時尚未命中，請用六件套擊破試煉首領。</p>',buttons);
    }else play();
  }
  function update(foes,clock,ready){
    if(!run)return;
    const stage=run.stage;
    const pending=Object.keys(goals).filter(k=>!done.has(k));
    const boss=foes.some(f=>f.boss);
    slow=stage===0&&!done.has('dodge')&&ready&&foes.some(f=>f.plan&&f.windup>clock&&f.windup-clock<=.22);
    let title='清除剩餘敵人',tip='完成後進入下一關選卡';
    if(slow){
      title='現在按 Shift 閃避！';
      tip='時間放慢至 10% · WASD 搭配 Shift 可指定方向';
    }else if(stage===0&&pending.length){
      title=goals[pending[0]];
      tip=pending.map(k=>goals[k]).join('　·　');
      if(pending[0]==='jump')tip='按空白鍵起跳，在落地前放開再按一次。';
      if(pending[0]==='dodge')tip='靠近敵人，等待攻擊預警再按 Shift。';
    }else if(stage===1){
      const full=run.charge===run.chargeLimit;
      title=boss?'首領只受四件套大招傷害':'擊敗小兵，為大招充能';
      tip=full?(boss?'施放大招　'+(camera.active?ultimateGesture:'7'):'等首領出現後施放大招'):
        '施放普通招式 → 大招充能 '+run.charge+' / '+run.chargeLimit;
    }else if(stage===2){
      const picked=done.has('crystal');
      title=picked?'已拾取回血晶體 · 清除剩餘敵人':'拾取一顆綠色回血晶體';
      tip=picked?'利用掩體避開攻擊，再找機會反擊。':'走近晶體可回復 20 點生命，滿血也算完成。每 10 秒重新生成 3 顆。';
    }else if(stage===3&&!done.has('set')){
      title=boss?'僅六件套可擊破首領':bonuses[run.lesson][0]+' · 命中一次';
      tip=actions[run.lesson];
    }
    if(stage===0&&pending[0]==='switch'&&foes.length===1)tip='先清掉最後一名敵人，再對新出現的兩名敵人練習切換。';
    if(previous===title+tip)return;
    previous=title+tip;
    panel.classList.toggle('urgent',slow);
    el('lessonStep').textContent='新手教學　'+(stage+1)+' / 4';
    el('lessonSkip').textContent='P 暫停';
    el('lessonProgress').max=4;
    el('lessonProgress').value=stage+1;
    el('lessonTitle').textContent=title;
    el('lessonTip').textContent=tip;
  }
  return {clear,begin,record,update,
    charged(){
      if(run?.stage===1&&!highlightUntil)highlightUntil=performance.now()+1200;
    },
    get timeScale(){
      if(slow)return .1;
      return performance.now()<highlightUntil ? .25 : 1;
    },
    get active(){return !!run;},get slow(){return slow;},
    get needsPractice(){return run?.stage===2?!done.has('crystal'):run?.stage===0&&Object.keys(goals).some(k=>!done.has(k));},
    get needsBoss(){return run?.stage===1||run?.stage===3&&!done.has('set');}};
}
