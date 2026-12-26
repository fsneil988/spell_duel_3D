import {firstBoss,facePoint,contact,passProgress,correctedTip,focusCamera} from './prism-focus.js';
import * as T from 'three';
import createArrow from './ultimates/rainbow-arrow.js';
import {arrowId,arrowName} from './campaign.js';

const V=T.Vector3;
const palette=[0xffdf53,0x67ff91,0x6feaff,0xff6046,0xffab68];
const spell={key:arrowId,type:'ultimate',name:arrowName,color:0xafffff};

export function rangeToEdge(p,d,r){
  const a=d.x*d.x+d.z*d.z,b=p.x*d.x+p.z*d.z;
  const side=a===0?Infinity:(Math.sqrt(Math.max(0,b*b+a*(r*r-p.x*p.x-p.z*p.z)))-b)/a;
  // Bound steep shots at the floor and the top of the arena.
  return Math.max(0,Math.min(side,d.y<0?-p.y/d.y:d.y>0?(r-p.y)/d.y:Infinity));
}

export function piercingShot(foes,hurt,burst){
  const direct=new Set(),blasts=new Map();
  function explode(p){
    burst(p);
    for(const f of [...foes]){
      const count=blasts.get(f)??0;
      if(count>=2||p.distanceToSquared(f.body.position)>16)continue;
      blasts.set(f,count+1);
      hurt(f,300,spell,'prism');
    }
  }
  return (from,to,last,reserved=null,impact=null)=>{
    const segment=new T.Line3(from,to),hits=[];
    for(const f of foes){
      if(direct.has(f))continue;
      if(f===reserved){
        if(impact)hits.push({t:0,p:impact,f});
        continue;
      }
      const hit=contact(segment,f);
      if(hit)hits.push(hit);
    }
    for(const {p,f} of hits.sort((a,b)=>a.t-b.t)){
      direct.add(f);
      if(foes.includes(f))hurt(f,600,spell,'prism');
      explode(p);
    }
    if(last&&!direct.size)explode(to);
  };
}

export function setupPrism({scene,camera,renderer,player,avatar,foes,world,hurt,consume,done}){
  let phase='',fx,age,origin,dir,travel,end,scan,gesture,hand,held,openAt,back,from;
  const side=new V(),up=new V(),station=new V();
  let passEnd,focus,replayTime,replayPending=false;
  const accent=document.createElement('div');
  accent.id='prismFocus';
  accent.hidden=true;
  document.body.append(accent);
  function clearFocus(){
    accent.hidden=true;
    accent.className='';
  }
  let keyDown=false,latched=false,fistAt=null;
  const viewport=new T.Vector2(),aperture={value:0};
  const impacts=[];
  const wake=new T.Group();
  for(const [r,color,opacity] of [[.026,0xfffbdc,.94],[.068,0x66eaff,.46],[.15,0x876aff,.22]]){
    const mesh=new T.Mesh(new T.ConeGeometry(r,1,10,1,true).translate(0,.5,0),
      new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
    wake.add(mesh);
  }
  scene.add(wake);
  wake.visible=false;
  const overlay=document.createElement('div');
  overlay.id='prismAim';
  overlay.hidden=true;
  overlay.innerHTML='<svg viewBox="-33 -33 66 66"><circle r="27"/><path d="M0 -23 20 11.5 -20 11.5Z M0 23 20 -11.5 -20 -11.5Z"/><circle r="2" fill="white"/></svg><div></div>';
  document.body.append(overlay);
  const hint=overlay.lastElementChild;
  const motes=new T.Group();
  for(let i=0;i<30;i++){
    motes.add(new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:palette[i%5]})));
  }
  scene.add(motes);
  motes.visible=false;
  function effect(size){
    const item=createArrow({mode:'game',size,quality:'medium',density:.45,intensity:.76});
    scene.add(item.group);
    return item;
  }
  function remove(item){item.group.removeFromParent();item.dispose();}
  function burst(point){
    world.strike(point,300,4);
    // Bound the number of simultaneous high-density fracture effects.
    if(impacts.length>=3)remove(impacts.shift());
    const blast=effect(.25);
    blast.group.scale.setScalar(.58);
    blast.fire({origin:point,direction:dir,skipDraw:true,speed:0});
    blast.hit(point,dir.clone().negate());
    impacts.push(blast);
  }
  function begin(byHand,target){
    fx=effect(.25);
    // Leave the sightline clear even when the bow is fully drawn.
    aperture.value=1;
    for(const layer of Object.values(fx.layers)){
      layer.material.onBeforeCompile=shader=>{
        shader.uniforms.prismViewport={value:viewport};
        shader.uniforms.prismAim=aperture;
        shader.fragmentShader='uniform vec2 prismViewport; uniform float prismAim;\n'+
          shader.fragmentShader.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,start=>
            start+' if(prismAim>0.5 && distance(gl_FragCoord.xy,prismViewport*.5)<prismViewport.y*.065)discard;');
      };
    }
    origin=player.clone();
    back={p:camera.position.clone(),q:camera.quaternion.clone(),fov:camera.fov};
    camera.position.copy(origin);
    if(target)camera.lookAt(target.body.position);
    else camera.rotation.x=0;
    camera.rotation.z=0;
    dir=camera.getWorldDirection(new V());
    fx.fire({direction:dir,origin,speed:0});
    phase='aim';age=0;gesture=byHand;held=false;hand=null;openAt=null;
    keyDown=!gesture;latched=false;fistAt=null;
    hint.textContent=gesture?'握拳移動瞄準 · 張掌射出':'移動滑鼠瞄準 · 短按切換瞄準，長按放開射出';
    avatar.setVisible(false);
    overlay.hidden=false;
    document.body.classList.add('prismView');
    aim(0,0);
  }
  function aim(dx,dy){
    if(phase!=='aim')return;
    camera.rotation.y-=dx;
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy,-85*Math.PI/180,85*Math.PI/180);
    camera.getWorldDirection(dir);
    fx.setDirection(dir);
    fx.group.position.copy(origin).addScaledVector(dir,2.72);
    renderer.getDrawingBufferSize(viewport);
    fx.seek(Math.min(1.23,age));
    for(const [name,layer] of Object.entries(fx.layers)){
      if(!['celestialLightBow','celestialBowstring','summonAstrolabeRings','summonCometOrbits'].includes(name))layer.visible=false;
    }
  }
  function shoot(){
    if(phase!=='aim')return;
    overlay.hidden=true;
    phase='flight';age=travel=0;
    consume();
    end=rangeToEdge(origin,dir,world.edge);
    wake.quaternion.setFromUnitVectors(new V(0,1,0),dir.clone().negate());
    focus=firstBoss(foes,origin,dir,end,world);
    passEnd=focus?.stop??end;
    replayTime=T.MathUtils.clamp(end/40,.3,.78);
    side.set(-dir.z,0,dir.x).normalize();
    up.crossVectors(side,dir);
    // Place a spectator just off the line, looking back towards the archer.
    station.copy(origin).addScaledVector(dir,passEnd*.5)
      .addScaledVector(side,T.MathUtils.clamp(passEnd*.058,.68,1.75))
      .addScaledVector(up,.23);
    avatar.setVisible(true);
    scan=piercingShot(foes,hurt,burst);
    aperture.value=0;
    for(const layer of Object.values(fx.layers))layer.visible=true;
    launchVisual(.67);
  }
  function launchVisual(scale){
    fx.group.scale.setScalar(scale);
    fx.fire({origin,direction:dir,speed:0,skipDraw:true});
    fx.group.position.add(origin.clone().sub(fx.getTipWorldPosition()));
  }
  function latch(){
    keyDown=false;
    latched=true;
    hint.textContent='移動滑鼠瞄準 · 再按 7 射出';
  }
  function press(){
    if(phase==='aim'&&!gesture)keyDown=true;
  }
  function release(){
    if(phase!=='aim'||gesture||!keyDown)return;
    keyDown=false;
    // Count rendered aim time, not shader compilation or time spent paused.
    if(!latched&&age<.4)latch();
    else shoot();
  }
  function interrupt(){
    if(phase!=='aim')return;
    if(!gesture)latch();
    else {held=false;fistAt=hand=openAt=null;}
  }
  function pose(name,points){
    if(phase!=='aim'||!gesture)return;
    if(name==='fist'&&points?.[9]){
      const p=points[9];
      if(hand)aim((hand.x-p.x)*7,(p.y-hand.y)*4);
      fistAt??=performance.now();
      hand=p;
      if(performance.now()-fistAt>=180){
        held=true;
        hint.textContent='移動拳頭瞄準 · 張掌射出';
      }
    }else{
      fistAt=hand=null;
      if(!points)held=false;
    }
    if(held&&name==='open'){
      openAt??=performance.now();
      if(performance.now()-openAt>=150)shoot();
    }else openAt=null;
  }
  function lens(fov){
    if(camera.fov===fov)return;
    camera.fov=fov;
    camera.updateProjectionMatrix();
  }
  function restore(){
    clearFocus();
    focus=null;
    wake.visible=false;
    if(fx){remove(fx);fx=null;}
    if(phase){
      lens(back.fov);
      camera.position.copy(back.p);camera.quaternion.copy(back.q);
      avatar.setVisible(true);
    }
    phase='';
    overlay.hidden=true;
    document.body.classList.remove('prismView');
    motes.visible=false;
  }
  function drawArrow(tip,dt,length,live){
    wake.position.copy(tip);
    wake.scale.y=Math.min(length,live?8:15);
    wake.visible=length>.05;
    fx.update(dt);
    fx.group.position.add(tip.clone().sub(fx.getTipWorldPosition()));
  }
  function beginReplay(){
    clearFocus();
    lens(back.fov);
    phase='replay';age=travel=0;replayPending=true;
  }
  function advanceRay(distance,dt,last,impact=null){
    const prev=origin.clone().addScaledVector(dir,travel);
    travel=distance;
    const tip=correctedTip(origin,dir,travel,focus);
    drawArrow(tip,dt,travel,true);
    scan(prev,origin.clone().addScaledVector(dir,travel),last,focus?.foe,impact);
    return tip;
  }
  function followHead(){
    if(!foes.includes(focus.foe))return false;
    focus.face=facePoint(focus.foe);
    focus.offset.copy(focus.face).sub(origin).addScaledVector(dir,-focus.distance);
    return true;
  }
  // The arrow's presentation is independent of the slowed enemies.
  // Compress the large impact flare so it clears the outgoing sightline.
  function update(dt,_worldDt,run,gentle){
    for(const item of [...impacts]){
      item.update(dt*6);
      if(item.finished){remove(item);impacts.splice(impacts.indexOf(item),1);}
    }
    const aiming=phase==='aim';
    motes.visible=aiming||(!phase&&run?.unity&&(run.awake>0||run.resonance===6));
    if(phase==='focus'&&focus?.face){
      motes.visible=true;
      const u=Math.min(1,age/1.2);
      motes.position.copy(focus.face).addScaledVector(dir,-focus.gap*(1-.83*u));
      motes.quaternion.setFromUnitVectors(new V(0,0,1),dir);
      motes.children.forEach((m,i)=>{
        const a=i*2.4+age*9,r=(.055+.38*(1-u))*(.5+(i%5)/8);
        m.position.set(Math.cos(a)*r,Math.sin(a)*r,-r*(i%4)*.35);
        m.scale.setScalar(.009+.007*u);
        m.material.color.setHex(palette[i%5]);
        m.visible=true;
      });
    }else if(motes.visible){
      const time=performance.now()*.001;
      motes.position.copy(player);
      if(aiming)motes.quaternion.copy(camera.quaternion);else motes.quaternion.identity();
      motes.children.forEach((m,i)=>{
        const a=i*2.4+time*1.9,u=(time*.7+i/30)%1;
        if(aiming)m.position.set(Math.cos(a)*u,Math.sin(a)*u,-1.6+.4*u);
        else m.position.set(Math.cos(a)*.94,u*2.1-1.55,Math.sin(a)*.94);
        m.scale.setScalar((aiming?.012:.06)*Math.sin(Math.PI*u));
        if(!aiming&&run.awake)m.material.color.setHSL((i/30+time*.4)%1,.95,.68);
        else m.material.color.setHex(palette[i%5]);
        m.visible=aiming||run.awake>0||i<6;
        if(!aiming&&!run.awake&&i<6){
          const angle=time+i*Math.PI/3;
          m.position.set(Math.cos(angle),-.55,Math.sin(angle));m.scale.setScalar(.09);
          if(i===5)m.material.color.setHex(0xd4a0ff);
        }
      });
    }
    if(!phase)return;
    age+=dt;
    if(aiming){
      if(keyDown&&!latched&&age>=.4)hint.textContent='移動滑鼠瞄準 · 放開 7 射出';
      aim(0,0);
      return;
    }
    if(phase==='flight'){
      if(focus&&!followHead())focus=null;
      const progress=age+1e-9>=2.1?1:passProgress(age);
      const tip=advanceRay(passEnd*progress,dt,!focus&&progress===1&&passEnd===end);
      const rush=Math.exp(-(((age-1.075)*6)**2));
      camera.position.copy(station);
      if(focus)camera.position.addScaledVector(focus.offset,T.MathUtils.smoothstep(.5,.35,1));
      if(gentle)camera.position.addScaledVector(side,.65);
      else camera.position.addScaledVector(up,.032*rush*Math.sin(age*62));
      camera.lookAt(tip);
      lens(back.fov-9+(gentle?9:23)*rush);
      if(age+1e-9>=2.1){
        if(focus){
          phase='focus';age=0;
          for(const item of impacts.splice(0))remove(item);
          avatar.setVisible(false);
          accent.hidden=false;accent.className='gather';
        }else if(passEnd<end){
          phase='pierce';age=0;
        }else beginReplay();
      }
    }else if(phase==='focus'){
      if(!followHead()){
        focus=null;clearFocus();phase='pierce';age=0;
        return;
      }
      const u=Math.min(1,age/1.2);
      const gap=focus.gap*(1-.83*u);
      const tip=focus.face.clone().addScaledVector(dir,-gap);
      drawArrow(tip,dt*.12,travel,true);
      focusCamera(camera,focus.face,dir,side,up,u);
      lens(52-6*u);
      // The last slow frame leaves a small gap. Damage lands only on release.
      if(u===1){
        phase='pierce';age=0;
        accent.className=gentle?'softStrike':'strike';
      }
    }else if(phase==='pierce'){
      const u=Math.min(1,age/.32);
      const tip=advanceRay(passEnd+(end-passEnd)*u,dt,u===1,focus?.face);
      if(focus){
        const follow=T.MathUtils.smoothstep(age,.04,.22);
        const point=focus.face.clone().lerp(tip,follow);
        const away=focus.face.clone().addScaledVector(side,1.85).addScaledVector(dir,-1.3).addScaledVector(up,.48);
        camera.position.lerp(away,follow);
        if(!gentle)camera.position.y+=.05*Math.sin(age*103)*(1-follow);
        camera.lookAt(point);
        lens(58+10*(1-follow));
      }else camera.lookAt(tip);
      if(u===1)beginReplay();
    }else if(phase==='replay'){
      if(replayPending){
        replayPending=false;
        avatar.setVisible(true);
        for(const item of impacts.splice(0))remove(item);
        launchVisual(.95);
      }
      const progress=age+1e-9>=replayTime?1:age/replayTime;
      travel=end*progress;
      const tip=correctedTip(origin,dir,travel,focus);
      drawArrow(tip,dt,travel,false);
      // Translate parallel to the shot. The replay never scans for hits.
      const distance=T.MathUtils.clamp(end*.31,4,12);
      const width=2*distance*Math.tan(T.MathUtils.degToRad(back.fov*.5))*camera.aspect;
      const across=Math.min(end,width*.74);
      const center=tip.clone().addScaledVector(dir,(.5-progress)*across);
      camera.position.copy(center).addScaledVector(side,distance*.96).addScaledVector(up,distance*.28);
      camera.lookAt(center);
      if(progress===1){
        wake.visible=false;
        remove(fx);fx=null;
        phase='return';age=0;
        from={p:camera.position.clone(),q:camera.quaternion.clone()};
      }
    }else{
      const k=T.MathUtils.smoothstep(age,0,.52);
      camera.position.lerpVectors(from.p,back.p,k);
      camera.quaternion.slerpQuaternions(from.q,back.q,k);

      if(k>.8)avatar.setVisible(true);
      if(k===1){restore();done();}
    }
  }
  return {begin,pose,update,get active(){return !!phase;},get phase(){return phase;},
    mouse(dx,dy){if(!gesture)aim(dx*.0021,dy*.0021);},
    press,release,interrupt,
    fallback(){if(phase==='aim'&&gesture){gesture=false;latch();}},
    clear(){restore();for(const item of impacts.splice(0))remove(item);}
  };
}
