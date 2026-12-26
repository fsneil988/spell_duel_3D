import {bonuses} from './set-info.js';
import {types,finishers} from './campaign.js';
import {cardDamage} from './card-damage.js';
import {spells,categories} from './spells.js';

const colors={metal:'#ffd570',wood:'#77e0a0',water:'#77caff',fire:'#ff826b',earth:'#d7a274',otherworld:'#c89aff'};
const color=key=>colors[key]??'#b9bdc8';
const label=key=>categories[key].replace(/類$/,'');
const dialog=document.createElement('dialog');
dialog.id='draft';
dialog.setAttribute('aria-labelledby','draftTitle');
document.body.append(dialog);
dialog.oncancel=e=>e.preventDefault();

export function draft(run,stage,ready,quit){
  function button(parent,title,action,disabled=false,key){
    const b=document.createElement('button');
    b.textContent=title;
    b.onclick=action;
    b.disabled=disabled;
    if(key) b.style.setProperty('--tone',color(key));
    parent.append(b);
    return b;
  }
  function show(title){
    dialog.innerHTML='<div class="draft-top"><small></small><b></b></div><h2 id="draftTitle"></h2>'+
      '<div class="choices"></div><div class="draft-actions"></div><div class="deck"></div>';
    dialog.querySelector('small').textContent='第 '+(run.stage+1)+(run.lesson?' / 4 關　':' / 10 關　')+stage.name;
    dialog.querySelector('b').textContent='◆ '+run.points+' 點';
    dialog.querySelector('h2').textContent=title;
    const grid=dialog.querySelector('.choices'), actions=dialog.querySelector('.draft-actions');
    const deck=dialog.querySelector('.deck');
    for(const [i,id] of run.held.entries()){
      const item=document.createElement('span'), s=spells[id];
      item.style.color=color(s.category);
      item.textContent=(i+1)+' · '+s.name;
      deck.append(item);
    }
    for(const [school,count] of Object.entries(run.counts())){
      if(count<4) continue;
      const ultimate=spells[finishers[school]];
      const info=document.createElement('div');
      info.style.color=color(school);
      info.style.marginTop='8px';
      info.textContent=label(school)+' · 四件套「'+ultimate.name+'」每 '+(school==='otherworld'?10:6)+' 次普通施法充滿 · '+ultimate.description;
      if(count===6) info.append(document.createElement('br'),'六件套「'+bonuses[school][0]+'」'+bonuses[school][1]);
      deck.after(info);
    }
    dialog.scrollTop=0;
    return {grid,actions};
  }
  function commit(id,slot,paid){
    if(!run.choose(id,slot,paid)) return;
    if(run.remaining) offer();
    else {dialog.close();ready();}
  }
  function select(id,paid,back){
    if(run.held.length<6 && !paid) return commit(id,-1,false);
    const {grid,actions}=show((paid?'花費 7 點 · ':'')+'取得「'+spells[id].name+'」');
    if(run.held.length===6){
      run.held.forEach((old,i)=>{
        const s=spells[old];
        button(grid,'永久丟棄 '+(i+1)+' · '+s.name,()=>commit(id,i,paid),false,s.category);
      });
    }else button(grid,'確認取得',()=>commit(id,-1,true));
    button(actions,'取消',back);
  }
  function cards(grid,ids,paid,back){
    for(const id of ids){
      const s=spells[id], key=s.category;
      const card=button(grid,'',()=>select(id,paid,back),false,key);
      if(run.lesson){
        card.disabled=run.needsRefresh||key!==run.lesson;
        if(!card.disabled)card.classList.add('suggested');
      }
      const damage=cardDamage(id);
      card.classList.add('draft-card');
      const rows=[['small',label(key)],['small','冷卻 '+(run.lesson?s.cooldown/2:s.cooldown)+' 秒'],
        ['strong',s.name],['span',s.description]];
      if(damage) rows.push(['small','傷害 '+damage]);
      for(const [tag,value] of rows){
        const node=document.createElement(tag);
        node.textContent=value;
        card.append(node);
      }
    }
  }
  function browse(key){
    const {grid,actions}=show(label(key)+' · 自選招式');
    cards(grid,run.available().filter(id=>spells[id].category===key),true,()=>browse(key));
    button(actions,'返回分類',library);
  }
  function library(){
    const {grid,actions}=show('自選招式 · 選擇類型');
    for(const key of types){
      const n=run.available().filter(id=>spells[id].category===key).length;
      button(grid,label(key)+' · '+n,()=>browse(key),!n,key);
    }
    button(actions,'返回四選一',offer);
  }
  function offer(){
    const {grid,actions}=show('選擇招式'+(run.stage===0?'　'+(4-run.remaining)+' / 3':''));
    cards(grid,run.offer,false,offer);
    if(run.lesson){
      dialog.querySelector('h2').textContent=run.needsRefresh?'↓ 先花 1 點刷新，下一次需 2 點':
        '選擇亮起的'+label(run.lesson)+'系招式　'+(run.held.length+1)+' / 6';
    }
    const refresh=button(actions,'刷新 · '+run.price+' 點',()=>{if(run.refresh()) offer();},run.points<run.price||Boolean(run.lesson&&!run.needsRefresh));
    if(run.needsRefresh)refresh.classList.add('suggested');
    const help=document.createElement('details');
    help.className='elementGuide';
    help.innerHTML='<summary>五行連招與相生反應</summary>'+
      '<p>普通招式命中時累積，通常每次施法對每個敵人只計一次。命中後，技能欄會亮起可接續相生的招式，仍可自由施法。箭頭表示下一招的流派，每種相生反應對同一敵人冷卻 4 秒。</p>'+
      '<div>金 · 感電三層連鎖雷擊　→ 水 · 雷霆傳導</div>'+
      '<div>水 · 寒氣四層凍結，直接攻擊碎冰　→ 木 · 萬物復甦</div>'+
      '<div>木 · 寄生三層綻放回血　→ 火 · 野火燎原</div>'+
      '<div>火 · 燃燒五層爆燃　→ 土 · 熔岩爆裂</div>'+
      '<div>土 · 崩裂三層後以土系控制震暈　→ 金 · 天雷地動</div>';
    dialog.append(help);
    button(actions,'自選 · 7 點',library,run.points<7);
    if(run.held.length===6) button(actions,'跳過',()=>commit(null,-1,false));
    button(actions,'放棄闖關',()=>{
      const {actions}=show('確定放棄本輪進度？');
      button(actions,'繼續選招',offer);
      button(actions,'返回首頁',()=>{dialog.close();quit();});
    });
  }
  offer();
  dialog.showModal();
}
