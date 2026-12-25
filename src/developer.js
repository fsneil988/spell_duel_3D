import {types} from './campaign.js';
import {categories,spells} from './spells.js';
import {cardDamage} from './card-damage.js';

export function setupDeveloper(stages,start){
  const el=id=>document.getElementById(id);
  const dialog=el('devSetup'), deck=el('devDeck'), grid=el('devSkills');
  const held=[];
  let type=types[0];
  stages.forEach((s,i)=>el('devStage').add(new Option('第 '+(i+1)+' 關 · '+s.name,i)));
  function button(parent,text,action){
    const b=document.createElement('button');
    b.textContent=text;
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function toggle(id){
    const slot=held.indexOf(id);
    if(slot>=0) held.splice(slot,1);
    else if(held.length<6) held.push(id);
    refresh();
  }
  function refresh(){
    for(const b of grid.children){
      const slot=held.indexOf(b.dataset.id);
      b.disabled=slot<0 && held.length===6;
      b.setAttribute('aria-pressed',String(slot>=0));
      b.firstChild.textContent=(slot>=0?(slot+1)+' · ':'')+spells[b.dataset.id].name;
    }
    deck.replaceChildren();
    for(let i=0;i<6;i++){
      const id=held[i];
      const b=button(deck,(i+1)+' · '+(id?spells[id].name+' ×':'空'),()=>toggle(id));
      b.disabled=!id;
    }
    el('devCount').textContent=held.length===6?'6 / 6 · 點已選招式即可卸下':held.length?held.length+' / 6':'0 / 6 · 未選招式，可用 P 返回首頁';
  }
  function browse(key){
    type=key;
    for(const tab of el('devTypes').children) tab.setAttribute('aria-pressed',String(tab.dataset.type===type));
    grid.replaceChildren();
    for(const [id,s] of Object.entries(spells)){
      if(s.category!==type || s.type==='ultimate') continue;
      const b=button(grid,'',()=>toggle(id));
      b.dataset.id=id;
      b.style.setProperty('--accent','#'+s.color.toString(16).padStart(6,'0'));
      const name=document.createElement('strong'),info=document.createElement('small');
      const damage=cardDamage(id);
      info.textContent=(damage?'傷害 '+damage+' · ':'')+'冷卻 '+s.cooldown+' 秒';
      b.append(name,info);
      b.title=s.description;
    }
    grid.scrollTop=0;
    refresh();
  }
  for(const key of types) button(el('devTypes'),categories[key].replace(/類/g,''),()=>browse(key)).dataset.type=key;
  el('devClear').onclick=()=>{held.length=0;refresh();};
  el('devBegin').onclick=()=>{
    dialog.close();
    start(Number(el('devStage').value),el('devDifficulty').value,held.slice());
  };
  return ()=>{browse(type);dialog.showModal();};
}
