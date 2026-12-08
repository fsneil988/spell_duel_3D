import * as T from 'three';
import {catalogEffects} from './catalog-exports.js';
import {spellPower} from './spells.js';

const up=new T.Vector3(0,1,0);
const axisX=new T.Vector3(1,0,0);
const axisZ=new T.Vector3(0,0,1);
const aimShapes=new Set(['sweep','ice','flame','line','fan','firebolt','blade','beam']);
const bolts=new Set(['ice','firebolt']);

export function setupCatalogCombat({scene,terrain,foes,hurt,impact=()=>{}}){
  const active=[];
  const sample=new T.Vector3();

  function cast(spell,origin,aim,facing){
    const direction=aim.clone().sub(origin).setY(0);
    if(direction.lengthSq()<.001) direction.copy(facing).setY(0);
    if(direction.lengthSq()<.001) direction.set(0,0,-1);
    direction.normalize();
    const from=origin.clone();
    const ranged=aimShapes.has(spell.shape);
    const maxLength=spell.shape==='flame'?10:spell.shape==='fan'?11:26;
    const intended=Math.min(maxLength,Math.max(.15,Math.hypot(aim.x-origin.x,aim.z-origin.z)));
    const length=ranged?terrain.distanceToCover(from,direction,intended):intended;
    const point=ranged?from.clone().addScaledVector(direction,length):aim.clone();
    point.y=terrain.heightAt(point.x,point.z)+.075;
    from.y=terrain.heightAt(from.x,from.z)+.075;
    const group=new T.Group();
    group.name='catalog-'+spell.number;
    group.userData.transientSpell=true;
    const fx=catalogEffects[spell.asset]();
    group.add(fx.group);
    group.position.copy(ranged?from:point);
    const axis=spell.shape==='ice'?axisX:axisZ;
    group.quaternion.setFromUnitVectors(axis,direction);
    if(spell.shape==='ice'){
      group.scale.x=Math.max(.12,length/4.4);
      group.position.addScaledVector(direction,1.8*group.scale.x);
    }else if(spell.shape==='firebolt'){
      group.quaternion.setFromUnitVectors(axisZ,direction.clone().negate());
      group.scale.z=Math.max(.12,length/8.6);
      group.position.lerp(point,.5);
    }else if(spell.shape==='blade'){
      const base=new T.Vector3(18,0,6.2);
      group.quaternion.setFromUnitVectors(base.clone().normalize(),direction);
      group.scale.setScalar(Math.max(.22,length/base.length()));
      group.position.add(new T.Vector3(9.2,0,3.2).multiplyScalar(group.scale.x).applyQuaternion(group.quaternion));
    }else if(spell.number===65){
      fx.setSweepPath(new T.Vector3(0,0,0),new T.Vector3(0,0,Math.max(.3,length)));
    }else if(spell.shape==='beam'){
      fx.setEmitter([0,1.75,0]);
      fx.setTarget([0,point.y-from.y,length]);
    }else if(spell.number===77){
      group.scale.z=Math.max(.05,length/27.6);
      group.position.lerp(point,.5);
    }else if(spell.shape==='flame'){
      // These two visible meshes belong to the exporter demo, not the game arena.
      for(const prop of fx.group.userData.flameAimTargets??[]) prop.visible=false;
    }
    scene.add(group);
    if(spell.shape==='flame') fx.setAim(point.clone().addScaledVector(up,.9));
    const item={spell,group,from,point,direction,length,elapsed:0,next:0,fx,stopSent:false};
    active.push(item);
  }

  function hit(item,index,time){
    const {spell,point,from,direction,length}=item;
    const reach=spell.range;
    const fraction=bolts.has(spell.shape)?.95:spell.beats.length===1?.92:
      spell.beats.length===2?.58:spell.beats.length<=4?.33:.23;
    let direct=null;
    let nearest=Infinity;
    for(const foe of [...foes]){
      const pos=foe.body.position;
      sample.subVectors(pos,from).setY(0);
      const forward=sample.dot(direction);
      const lateral=sample.addScaledVector(direction,-forward).length();
      const localDistance=Math.hypot(pos.x-point.x,pos.z-point.z);
      let covered;
      if(bolts.has(spell.shape)){
        if(forward<0||forward>length+.7||lateral>reach||forward>=nearest) continue;
        sample.copy(from).y+=.75;
        if(terrain.blocks(sample,pos)) continue;
        direct=foe;
        nearest=forward;
        continue;
      }
      if(spell.shape==='fan'){
        covered=forward>=0&&forward<=length+reach&&lateral<=reach+forward*.47;
      }else if(aimShapes.has(spell.shape)){
        covered=forward>=0&&forward<=length+.5&&lateral<=reach;
        if(spell.shape==='sweep'||spell.shape==='blade'){
          const progress=(index+1)/spell.beats.length;
          covered&&=Math.abs(forward-length*progress)<=Math.max(reach,length/spell.beats.length);
        }
        if(spell.shape==='beam'&&localDistance<=reach*1.2) covered=true;
      }else covered=localDistance<=reach;
      if(!covered) continue;
      const lineOfSight=aimShapes.has(spell.shape)?from:point;
      sample.copy(lineOfSight).y+=.75;
      if(terrain.blocks(sample,pos)) continue;
      if(spell.shape==='vortex'&&!foe.immovable){
        sample.subVectors(point,pos).setY(0);
        pos.addScaledVector(sample,Math.min(.18,.9/Math.max(1,sample.length())));
      }
      hurt(foe,Math.round(spellPower(spell).damage*fraction),spell);
    }
    if(direct){
      if(spell.shape==='ice') direct.slow=Math.max(direct.slow??0,time+1.35);
      hurt(direct,Math.round(spellPower(spell).damage*fraction),spell);
      if(spell.shape==='firebolt') for(const foe of [...foes]){
        if(foe!==direct&&foe.body.position.distanceToSquared(direct.body.position)<4)
          hurt(foe,Math.round(spellPower(spell).damage*.38),spell);
      }
    }
    impact(spell);
  }

  function dispose(item){
    item.fx.dispose();
    scene.remove(item.group);
  }

  function update(dt,time){
    for(let i=active.length-1;i>=0;i--){
      const item=active[i];
      const {spell,fx}=item;
      item.elapsed+=dt;
      const seconds=item.elapsed*spell.rate;
      fx.update(dt*spell.rate);
      if(spell.shape==='flame'&&seconds>1.7&&!item.stopSent){
        fx.stop();
        item.stopSent=true;
      }
      while(item.next<spell.beats.length&&seconds>=spell.beats[item.next]) hit(item,item.next++,time);
      if((fx.finished&&item.next===spell.beats.length)||seconds>=32){
        dispose(item);
        active.splice(i,1);
      }
    }
  }

  function render(renderer,camera){
    let compositor=null;
    for(const item of active){
      if(!item.group.visible) continue;
      const {fx,spell}=item;
      fx.setCamera?.(camera);
      fx.setCameraPosition?.(camera.position);
      if(!compositor&&fx.render&&!fx.setCamera&&!fx.setCameraPosition){
        compositor=()=>{
          if(spell.number!==91){fx.render(renderer,scene,camera);return;}
          // r170 compileAsync polls materials that a short-lived cast can dispose.
          // The export also supports synchronous compilation on the render path.
          const compileAsync=renderer.compileAsync;
          renderer.compileAsync=undefined;
          try{fx.render(renderer,scene,camera);}
          finally{renderer.compileAsync=compileAsync;}
        };
      }
    }
    if(!compositor) return false;
    compositor();
    return true;
  }

  return {cast,update,render,clear(){
    for(const item of active) dispose(item);
    active.length=0;
  }};
}
