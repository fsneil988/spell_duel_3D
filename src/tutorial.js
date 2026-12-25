import {names,slotPoses,ultimateGesture,ultimateWindow} from './gestures.js';

const instructions='伸出食指、中指、無名指，收起小指。看到「接著 張掌」後，在 '+ultimateWindow/1000+' 秒內張開五指。';
const steps=[
  ['move','用 W A S D 移動','試著往木樁靠近。視角會自動鎖敵，多名敵人時可按 Q 或 E 切換。'],
  ['jump','空白鍵 × 2　練習二段跳','先按一次起跳，放開後趁還在空中再按一次。落地後可以重試。'],
  ['dodge','按 Shift 閃避','按住方向鍵再按 Shift，朝移動方向閃避。沒有按方向鍵時會往前閃。'],
  ['spell','對木樁施放任一普通技能','按 2 或握拳可施放預設的火球。若已換裝，請依下方技能格的按鍵或手勢施放。'],
  ['ultimate','按 7 或做出「'+ultimateGesture+'」',instructions+' 訓練場不需充能。']
];

export function setupTutorial(start,camera){
  const el=id=>document.getElementById(id);
  const panel=el('lesson'),dialog=el('primer');
  let index=-1;
  el('lessonProgress').max=steps.length;
  for(const node of document.querySelectorAll('[data-ultimate]')) node.textContent=ultimateGesture;
  dialog.querySelector('[data-instructions]').textContent=instructions;
  slotPoses.forEach((pose,i)=>{
    const cell=document.createElement('div'),key=document.createElement('kbd');
    key.textContent=i+1;
    cell.append(key,' '+names[pose]);
    el('lessonSlots').append(cell);
  });
  el('learn').onclick=()=>{
    el('modeDialog').close();
    camera.reset();
    el('lessonCamera').hidden=camera.active;
    dialog.showModal();
  };
  el('lessonCamera').onclick=()=>{camera.start();begin();};
  el('beginLesson').onclick=begin;
  function begin(){
    dialog.close();
    start();
    index=0;
    render();
  }
  function render(){
    const current=steps[index];
    panel.hidden=false;
    panel.classList.toggle('completed',!current);
    el('lessonStep').textContent=current?'新手教學　'+(index+1)+' / '+steps.length:'新手教學　✓ 完成';
    el('lessonSkip').textContent=current?'Enter 跳過這步 · P 暫停':'Enter 自由練習';
    el('lessonProgress').value=index;
    el('lessonTitle').textContent=current?.[1]??'接下來可以自由練習';
    el('lessonTip').textContent=current?.[2]??'T 更換技能，Y 查看傷害分析。按 P 暫停後可返回首頁，開始闖關。';
  }
  function clear(){index=-1;panel.hidden=true;}
  return {
    get active(){return index>=0;},
    clear,
    record(action){
      if(steps[index]?.[0]===action){index++;render();}
    },
    skip(){
      if(!steps[index]) clear();
      else {index++;render();}
    }
  };
}
