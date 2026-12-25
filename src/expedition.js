const descriptions=[
  '六根石柱可抵擋攻擊。引導首領撞柱使其暈眩 3 秒，倒塌會造成 40 點範圍傷害。',
  '迷宮內 A、D 左右轉向，W、S 前進後退。自動瞄準前方敵人。小地圖上紅色三角是轉角伏兵，金色三角是牆上伏兵，尖端代表視線方向。從背後靠近按 R 或比出 🤘（伸出食指和小指）即可偷襲。牆上伏兵需要先跳起再偷襲。從正面靠近會驚動敵人。走入死路盡頭的同色門可換位，抵達後背對門口，冷卻 4 秒。雙首領相距 8 以內時減傷 20%，一方倒下後另一方攻速提升 20%。',
  '從階梯或二段跳登上兩翼高台。冰面有慣性，閃避可煞停，火系可融冰 6 秒。每 15 秒降下冰錐雨。',
  '每 12 秒熔岩升起 5 秒，每秒造成 8 點傷害。從側階或二段跳登上擂台，沿十字石橋通行，水系可凝出 5 秒踏板。',
  '鎖定祭壇可破壞強化。紅色增加 25% 攻擊，藍色減傷 25%，紫色每 5 秒落雷。首領修復一座，保留未破壞祭壇通關多得 1 點。',
  '首領在 70% 和 35% 生命時轉階，戰場縮小。第二階段召兵並引發災害，第三階段跳過震波並進入綠圈躲避毀滅。死亡筆記本一次擊破一階。'
];
const events={
  gold:'黃金哥布林 · 15 秒內擊殺逃跑的金色哥布林，獲得 2 點。',
  shop:'神秘商人 · 花 2 點取得本輪永久增益。',
  scroll:'遺失的卷軸 · 擊破金色寶箱，下一次選卡免費刷新一次。'
};
export function rollEvent(run){
  if(run.lesson||run.stage<2||run.stage>8||run.random()>=.35)return '';
  const used=run.events??=new Set();
  const pool=Object.keys(events).filter(k=>!used.has(k));
  if(!pool.length)return '';
  const result=pool[Math.floor(run.random()*pool.length)];
  used.add(result);
  return result;
}
export function preview(run,play,quit){
  if(run.lesson)return play();
  const info=descriptions[run.stage-4];
  if(!run.developer)run.event=rollEvent(run);
  if(!info&&!run.event)return play();
  const modal=document.createElement('dialog');
  modal.className='expedition';
  modal.innerHTML='<small>第 '+(run.stage+1)+' 關　／　戰場情報</small><h2>'+(['裂隙王座','沉月廢都','霜蝕深窟','赤燼熔庭','雷穹聖殿','永夜裂隙'][run.stage-4]??'特殊事件')+'</h2>'+
    (info?'<p>'+info+'</p><p class="legend">黃圈預警　 ·　 紅區危險　 ·　 綠圈安全</p>':'')+
    (run.event?'<p>'+events[run.event]+'</p>':'');
  function button(label,action){
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=action;
    modal.append(b);
    return b;
  }
  if(run.event==='shop'){
    const bar=document.createElement('p');
    const options=[];
    const goods=[['攻擊 +10%','power',.1],['移速 +12%','haste',.12],['最大生命 +25','life',25]];
    for(const [label,key,n] of goods){
      const b=button(label,()=>{
        run.points-=2;
        run[key]=(run[key]??0)+n;
        run.applyBonuses();
        for(const item of options)item.disabled=true;
        bar.textContent='已購入 '+label+'　·　剩餘 '+run.points+' 點';
      });
      options.push(b);
      b.disabled=run.points<2;
    }
    bar.textContent='持有 '+run.points+' 點';
    modal.append(bar);
  }
  function close(){modal.close();modal.remove();}
  button('返回首頁',()=>{close();quit();});
  button(run.developer?'進入戰場':'前往選卡',()=>{close();play();});
  modal.oncancel=e=>e.preventDefault();
  document.body.append(modal);
  modal.showModal();
}
export function developerOptions(){
  const options=document.createElement('div');
  options.className='devMechanics';
  options.innerHTML='<label>事件 <select id="trialEvent"><option value="">無</option><option value="gold">黃金哥布林</option><option value="shop">神秘商人</option><option value="scroll">遺失的卷軸</option></select></label> <label><input type="checkbox" id="trialHazard" checked> 環境災害</label> <label><input type="checkbox" id="trialBoss"> 直達首領</label> <label>最終首領 <select id="trialPhase"><option>1</option><option>2</option><option>3</option></select> 階</label>';
  document.querySelector('.dev-actions').before(options);
}
export function configure(run){
  const el=id=>document.getElementById(id);
  run.event=el('trialEvent').value;
  run.hazards=el('trialHazard').checked;
  run.direct=el('trialBoss').checked;
  run.phase=Number(el('trialPhase').value);
  if(run.stage===9&&run.phase>1)run.direct=true;
  if(run.event==='shop'){run.points=2;run.applyBonuses();}
}
