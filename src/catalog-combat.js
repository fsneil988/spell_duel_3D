import {python,pythonTuple} from './python-runtime.js';
import * as T from 'three';
import {catalogEffects} from './catalog-exports.js';
import {spellPower} from './spells.js';

const up=new T.Vector3(0,1,0);
const axisX=new T.Vector3(1,0,0);
const axisZ=new T.Vector3(0,0,1);
export function setupCatalogCombat({scene,terrain,foes,hurt,impact=()=>{}}){
  const active=[];
  function cast(spell,origin,aim,facing){
    const [from,point,direction,length,ranged]=pythonTuple(python.place_catalog(spell,origin,aim,facing,terrain));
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
    const item={spell,group,origin:from,point,direction,length,elapsed:0,next:0,fx,stopSent:false};
    active.push(item);
  }

  function dispose(item){
    item.fx.dispose();
    scene.remove(item.group);
  }

  function update(dt,time){
    for(let i=active.length-1;i>=0;i--){
      const item=active[i];
      const {spell,fx}=item;
      const [first,last,endFlame,expired]=pythonTuple(python.advance_catalog(item,dt));
      fx.update(dt*spell.rate);
      if(endFlame) fx.stop();
      for(let index=first;index<last;index++){
        python.catalog_strike(item,index,time,[...foes],terrain,spellPower(spell).damage,hurt,()=>[...foes]);
        impact(spell);
      }
      if((fx.finished&&last===spell.beats.length)||expired){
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
