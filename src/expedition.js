const descriptions=[
  '六根石柱可抵擋攻擊。引導首領撞柱使其暈眩 3 秒，倒塌會造成 40 點範圍傷害。',
  '迷宮內 A、D 左右轉向，W、S 前進後退。自動瞄準前方敵人。小地圖上紅色三角是轉角伏兵，金色三角是牆上伏兵，尖端代表視線方向。從背後靠近按 R 或比出 🤘（伸出食指和小指）即可偷襲。牆上伏兵需要先跳起再偷襲。從正面靠近會驚動敵人。走入死路盡頭的同色門可換位，抵達後背對門口，冷卻 4 秒。雙首領相距 8 以內時減傷 20%，一方倒下後另一方攻速提升 20%。',
  '從階梯或二段跳登上兩翼高台。冰面有慣性，閃避可煞停，火系可融冰 6 秒。每 15 秒降下冰錐雨。',
  '每 12 秒熔岩升起 5 秒，每秒造成 8 點傷害。從側階或二段跳登上擂台，沿十字石橋通行，水系可凝出 5 秒踏板。',
  '鎖定祭壇可破壞強化。紅色增加 25% 攻擊，藍色減傷 25%，紫色每 5 秒落雷。首領修復一座，保留未破壞祭壇通關多得 1 點。',
  '首領在 70% 和 35% 生命時轉階，戰場縮小。第二階段召兵並引發災害，第三階段跳過震波並進入綠圈躲避毀滅。死亡筆記本一次擊破一階。'
];
export function preview(run,play,quit){
  if(run.lesson)return play();
  const info=descriptions[run.stage-4];
  if(!info)return play();
  const modal=document.createElement('dialog');
  modal.className='expedition';
  modal.innerHTML='<small>第 '+(run.stage+1)+' 關　／　戰場情報</small><h2>'+(['裂隙王座','沉月廢都','霜蝕深窟','赤燼熔庭','雷穹聖殿','永夜裂隙'][run.stage-4])+'</h2>'+
    '<p>'+info+'</p><p class="legend">黃圈預警　 ·　 紅區危險　 ·　 綠圈安全</p>';
  function button(label,action){
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=action;
    modal.append(b);
    return b;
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
  options.innerHTML='<label><input type="checkbox" id="trialHazard" checked> 環境災害</label> <label><input type="checkbox" id="trialBoss"> 直達首領</label> <label>最終首領 <select id="trialPhase"><option>1</option><option>2</option><option>3</option></select> 階</label>';
  document.querySelector('.dev-actions').before(options);
}
export function configure(run){
  const el=id=>document.getElementById(id);
  run.hazards=el('trialHazard').checked;
  run.direct=el('trialBoss').checked;
  run.phase=Number(el('trialPhase').value);
  if(run.stage===9&&run.phase>1)run.direct=true;
}
