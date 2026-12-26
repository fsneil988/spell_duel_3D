import {classify,names,GestureSequence} from './gestures.js';

const edges = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];

export function setupCamera({emit,accept,onPose,onStop}) {
  const get = id => document.getElementById(id);
  const video = get('video');
  const canvas = get('hand');
  const context = canvas.getContext('2d');
  const status = get('tracking');
  const feed = get('feed');
  const toggle = get('toggleCamera');
  const enable = get('enable');
  const sequence = new GestureSequence();
  const prompt=get('sequence');
  let worker, stream, frame, timeout, pending, frameRevision, lastTime, lastRun, revision=0,starting=false;
  let requestId=0;
  function reset() {
    revision++;
    sequence.reset();
    prompt.textContent='';
    onPose(null,null,0);
  }
  function stop() {
    requestId++;
    document.body.classList.remove('gestureMode');
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    worker?.terminate();
    worker=null;
    pending=false;
    starting=false;
    if(enable) enable.disabled=false;
    stream?.getTracks().forEach(track=>track.stop());
    stream = video.srcObject = null;
    onStop?.();
    reset();
    feed.hidden = toggle.hidden = true;
    if(enable) enable.textContent = '開啟攝影機';
    status.textContent = '攝影機未啟用';
    get('sequence').textContent = '';
  }
  function draw(points) {
    context.clearRect(0,0,canvas.width,canvas.height);
    if (!points) return;
    context.strokeStyle = '#dcacff';
    context.fillStyle = '#ffffff';
    context.lineWidth = 2;
    context.beginPath();
    for (const [i,j] of edges) {
      context.moveTo(points[i].x*canvas.width,points[i].y*canvas.height);
      context.lineTo(points[j].x*canvas.width,points[j].y*canvas.height);
    }
    context.stroke();
    for (const point of points) {
      context.beginPath();
      context.arc(point.x*canvas.width,point.y*canvas.height,2.5,0,Math.PI*2);
      context.fill();
    }
  }
  function fail(message) {
    stop();
    status.textContent=message+'，可用數字鍵施法或重新開啟攝影機';
  }
  async function tick(now) {
    frame=requestAnimationFrame(tick);
    if (!accept() || document.hidden || pending || video.readyState<2 ||
        video.currentTime===lastTime || now-lastRun<65) return;
    lastTime=video.currentTime;
    lastRun=now;
    pending=true;
    const current=worker;
    const currentRevision=revision;
    try {
      const width=Math.min(400,video.videoWidth);
      const image=await createImageBitmap(video,{resizeWidth:width,resizeHeight:Math.round(video.videoHeight*width/video.videoWidth)});
      if (worker!==current || revision!==currentRevision) {
        image.close();
        if (worker===current) pending=false;
        return;
      }
      frameRevision=currentRevision;
      current.postMessage({type:'frame',image,time:now},[image]);
      timeout=setTimeout(()=>fail('手部追蹤逾時'),3500);
    } catch {
      if (worker===current) fail('攝影機畫面讀取失敗');
    }
  }
  async function start() {
    if (stream || starting || enable?.disabled) return;
    starting=true;
    document.body.classList.add('gestureMode');
    if(enable) enable.disabled=true;
    status.textContent='等待授權並載入手部模型…';
    const currentRequest=++requestId;
    try {
      const source=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30},facingMode:'user'},audio:false});
      if(currentRequest!==requestId){
        source.getTracks().forEach(track=>track.stop());
        return;
      }
      stream=source;
      video.srcObject=stream;
      const current=new Worker('/src/hand-worker.js');
      worker=current;
      current.onerror=()=>{if (worker===current) fail('手部追蹤中斷');};
      current.onmessage=async ({data})=>{
        if (worker!==current) return;
        clearTimeout(timeout);
        if (data.type==='error') {
          console.warn('Hand tracking:',data.message);
          fail('手部追蹤中斷');
          return;
        }
        if (data.type==='ready') {
          try {await video.play();}
          catch {if(worker===current) fail('攝影機播放失敗');return;}
          if(worker!==current) return;
          canvas.width=video.videoWidth;
          canvas.height=video.videoHeight;
          feed.style.aspectRatio=canvas.width+'/'+canvas.height;
          document.body.classList.add('gestureMode');
          feed.hidden=toggle.hidden=false;
          lastRun=-Infinity;
          lastTime=-1;
          starting=false;
          if(enable){enable.disabled=false;enable.textContent='攝影機已啟用';}
          frame=requestAnimationFrame(tick);
          return;
        }
        pending=false;
        if (!accept() || frameRevision!==revision) return;
        const pose=data.world ? classify(data.world) : null;
        draw(data.points);
        status.textContent=pose ? names[pose] : '請將一隻手放入畫面';
        const slot=sequence.update(pose,data.time);
        onPose(pose,data.points,sequence.moves.length);
        if (slot) emit(slot);
        prompt.textContent=sequence.prompt;
      };
      stream.getVideoTracks()[0].addEventListener('ended',()=>{if (worker===current) stop();},{once:true});
      current.postMessage({type:'start'});
      timeout=setTimeout(()=>fail('手部模型載入逾時'),30000);
    } catch(error) {
      if(currentRequest!==requestId)return;
      stop();
      status.textContent=!navigator.mediaDevices ? '攝影機需要 HTTPS 或本機連線' :
        error.name==='NotAllowedError' ? '請允許瀏覽器存取攝影機' :
        error.name==='NotFoundError' ? '找不到攝影機，可用 1～6 施法' : '攝影機或模型載入失敗，請重試';
    }
  }
  toggle.onclick = stop;
  if(enable) enable.onclick = start;
  return {start,stop,reset,get active(){return Boolean(stream);}};
}
