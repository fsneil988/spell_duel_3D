const status=document.getElementById('graphicsStatus');
status.textContent='正在載入 Python 遊戲核心…';
try{
  await import('./main.js');
  status.textContent='';
}catch(error){
  console.error('Could not start the game:',error);
  status.textContent='遊戲核心載入失敗。請確認已執行 npm ci 並重新啟動遊戲伺服器。';
}
