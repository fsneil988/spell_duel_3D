let tracker;
self.onmessage=async ({data})=>{
  const {image,time}=data;
  try {
    if (data.type==='start') {
      const {FilesetResolver,HandLandmarker}=await import('/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs');
      const files=await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm');
      tracker=await HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:'/assets/hand_landmarker.task',delegate:'CPU'},
        canvas:new OffscreenCanvas(1,1),runningMode:'VIDEO',numHands:1
      });
      self.postMessage({type:'ready'});
    } else {
      const result=tracker.detectForVideo(image,time);
      self.postMessage({type:'pose',points:result.landmarks[0],world:result.worldLandmarks[0],time});
    }
  } catch (error) {
    self.postMessage({type:'error',message:String(error)});
  } finally {
    image?.close();
  }
};
