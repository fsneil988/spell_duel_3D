import {arrowName} from './campaign.js';
import {python} from './python-runtime.js';
import {names,slotPoses,ultimateGesture} from './gestures.js';
import {categories,defaultLoadout,maxEquipped,ultimateIds,normalizeLoadout,spellPower,spells} from './spells.js';

export const colorHex = color => '#'+color.toString(16).padStart(6,'0');
const gestureLabel = (spell,index) => spell.type==='ultimate'
  ? ultimateGesture
  : index<0?'手勢依裝備欄位決定':names[slotPoses[index]];
const storageKey = 'arcane-rift.loadout';

export function setupLoadout(onChange) {
  const dialog=document.getElementById('loadout');
  const status=document.getElementById('loadoutStatus');
  const grid=document.getElementById('skillGrid');
  const tabs=document.getElementById('skillCategories');
  const bar=document.getElementById('spells');
  const options=new Map();
  let campaignIds=null;
  let ids=normalizeLoadout();

  let category=Object.keys(categories)[0];
  for(const [id,label] of Object.entries(categories)) {
    const tab=document.createElement('button');
    const count=Object.values(spells).filter(spell=>spell.category===id).length;
    tab.textContent=label.replace(/類/g,'')+' '+count;
    tab.dataset.category=id;
    tab.setAttribute('aria-controls','skillGrid');
    tab.onclick=()=>{category=id;refresh();};
    tabs.append(tab);
  }
  try {ids=normalizeLoadout(JSON.parse(localStorage.getItem(storageKey)));}
  catch {}
  const equipment=python.Equipment(JSON.stringify(ids),maxEquipped,ultimateIds);
  function refresh() {
    status.textContent='普通技能 '+(ids.length-1)+' / '+maxEquipped+'　大招 · '+spells[ids.at(-1)].name+'　7 · '+ultimateGesture;
    for (const tab of tabs.children) tab.setAttribute('aria-pressed',String(tab.dataset.category===category));
    for (const [id,button] of options) {
      button.hidden=spells[id].category!==category;
      const slot=ids.indexOf(id);
      button.querySelector('.gesture').textContent=gestureLabel(spells[id],slot);
      button.setAttribute('aria-pressed',String(slot!==-1));
      button.querySelector('small').textContent=spells[id].type==='ultimate'?(slot===-1?'替換大招':'已裝備 · 7'):(slot===-1?'未裝備':'欄位 '+(slot+1));
    }
    bar.replaceChildren(...(campaignIds?.slice(0,-1)??ids).map((id,index)=>{
      const spell=spells[id];
      const card=document.createElement('div');
      const ultimate=spell.type==='ultimate';
      card.className=ultimate?'spell ultimate':'spell';
      card.style.setProperty('--accent',colorHex(spell.color));
      card.innerHTML='<i>'+spell.icon+'</i><div><strong>'+spell.name+'</strong><span>'+
        gestureLabel(spell,index)+'</span></div><kbd>'+(ultimate?7:index+1)+'</kbd><em id="'+id+'-cd"></em>';
      return card;
    }));
  }
  for (const [id,spell] of Object.entries(spells)) {
    const button=document.createElement('button');
    button.className='skill-option';
    button.style.setProperty('--accent',colorHex(spell.color));
    button.innerHTML='<strong><b>'+spell.icon+'</b>'+spell.name+'</strong><small></small>'+
      '<span class="skill-detail gesture"></span>'+
      '<span class="skill-detail">'+(spell.type==='ability'?'':spell.execution?'單體即死 · 冷卻 '+spell.cooldown+' 秒 · ':spell.type==='ultimate'?'全場傷害 '+spellPower(spell).damage+' · 冷卻 '+spell.cooldown+' 秒 · ':('傷害 '+spellPower(spell).damage+' · '))+spell.description+'</span>'+
      (spell.inspiration?'<span class="skill-detail">靈感 · '+spell.inspiration+'</span>':'');
    options.set(id,button);
    grid.append(button);
    button.onclick=()=>{
      if(!equipment.toggle(id)){status.textContent='已裝備六個普通技能，請先卸下一個。';return;}
      ids=JSON.parse(equipment.choices());
      if (!equipment.training) {
        try {localStorage.setItem(storageKey,JSON.stringify(ids));}
        catch {}
      }
      refresh();
      onChange();
    };
  }
  document.getElementById('clearLoadout').onclick=()=>{
    for(const id of ids.slice(0,-1)) equipment.toggle(id);
    ids=JSON.parse(equipment.choices());
    if (!equipment.training) {
      try {localStorage.setItem(storageKey,JSON.stringify(ids));}
      catch {}
    }
    refresh();
    status.textContent='已清除普通技能，保留大招。';
    onChange();
  };
  document.getElementById('equipment').onclick=()=>{dialog.showModal();onChange();};
  dialog.addEventListener('close',onChange);
  refresh();
  return {
    get ids(){return campaignIds??ids;},
    campaign(run){
      if(!run && !campaignIds) return;
      // Keep slot 7 reserved, even before a four-piece bonus is unlocked.
      campaignIds=run?[...run.held,run.ultimate]:null;
      refresh();
      if(!run) return;
      const meter=document.createElement('div');
      meter.id='ultMeter';
      meter.innerHTML='<strong></strong><span></span><small></small>';
      meter.querySelector('small').textContent=ultimateGesture;
      meter.querySelector('strong').textContent=run.unity?arrowName:run.ultimate?spells[run.ultimate].name:'未解鎖';
      meter.title=run.unity?arrowName:run.ultimate?spells[run.ultimate].name:'任一流派集齊四招';
      if(run.unity){
        meter.className='unity';
        meter.querySelector('strong').textContent='虹彩神矢';
        meter.insertAdjacentHTML('afterbegin','<div class="prismDial"></div>');
      }
      bar.append(meter);
      this.meter(run);
    },
    meter(run){
      const meter=document.getElementById('ultMeter');
      meter.style.setProperty('--fill',(run.ultimate?run.charge*100/run.chargeLimit:0)+'%');
      meter.classList.toggle('ready',Boolean(run.ultimate)&&run.charge===run.chargeLimit);
      if(run.unity){
        const colors=[['#513915','#ab780d','#ffdf53'],['#143923','#217e49','#67ff91'],['#132846','#2469ac','#6feaff'],['#431620','#ac3321','#ff6046'],['#382434','#8c573b','#ffab68']];
        const wedges=run.sectors.map((n,i)=>colors[i][n]+' '+i*72+'deg '+(i+1)*72+'deg');
        const gleam=run.sectors.map((n,i)=>(n===2?'#fff':'transparent')+' '+i*72+'deg '+(i+1)*72+'deg');
        const dial=meter.querySelector('.prismDial');
        dial.style.setProperty('--sectors','conic-gradient('+wedges.join(',')+')');
        dial.style.setProperty('--shine','conic-gradient('+gleam.join(',')+')');
        meter.querySelector('span').textContent=run.charge+'/10';
        meter.querySelector('strong').textContent=run.resonance?'共鳴 × '+run.resonance:'虹彩神矢';
        return;
      }
      meter.querySelector('span').textContent=run.ultimate?(run.charge===run.chargeLimit?'可發動':run.charge+'/'+run.chargeLimit):'同流派四招';
    },
    get open(){return dialog.open;},
    startTraining(lesson=false){
      equipment.start_training(lesson?JSON.stringify(defaultLoadout):null);
      ids=JSON.parse(equipment.choices());
      refresh();
    },
    endTraining(){
      if(!equipment.end_training()) return;
      ids=JSON.parse(equipment.choices());
      refresh();
    },
    openTraining(onClose){
      dialog.addEventListener('close',onClose,{once:true});
      dialog.showModal();
      onChange();
    }
  };
}
