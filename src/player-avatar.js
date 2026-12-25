import {python,pythonTuple} from './python-runtime.js';
import {buildPlayer} from './player-model.js';
import {lowestSole,piece as part,strideLeg} from './character-mesh.js';
import {vfxTexture} from './vfx-textures.js';
import * as T from 'three';
import {spells,spellPower} from './spells.js';

export function setupAvatar(scene,eyeHeight) {
  const root=new T.Group();
  root.name='player-avatar';
  scene.add(root);
  const body=new T.Group();
  root.add(body);
  const {arms,legs,hood,panels,crest}=buildPlayer(body);
  const glow=new T.MeshBasicMaterial({color:0xd3a3ff});
  const focus=part(arms[1].elbow,new T.IcosahedronGeometry(.1,1),glow,0,-.29,-.10);
  const orbit=new T.Group();
  arms[1].elbow.add(orbit);
  orbit.position.copy(focus.position);
  const orbitMaterial=new T.MeshBasicMaterial({color:0xd3a3ff,transparent:true,opacity:0,depthWrite:false,
    blending:T.AdditiveBlending});
  part(orbit,new T.TorusGeometry(.22,.016,6,24),orbitMaterial,0,0,0);
  part(orbit,new T.TorusGeometry(.29,.011,5,24),orbitMaterial,0,0,0).rotation.y=1.10;

  const chargeHalo=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('magic'),color:0xd3a3ff,opacity:0,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  orbit.add(chargeHalo);
  const releaseHalo=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:0xffeed0,opacity:0,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  orbit.add(releaseHalo);

  const motion=python.AvatarMotion();
  let strength=1,ward=false,visible=true,breath=0;
  const palmOffset=new T.Vector3(0,0,-.12);
  const rightPalm=arms[1].palm;
  return {
    setVisible(value){visible=value;root.visible=value;},
    setCameraDistance(camera,player){root.visible=visible&&camera.position.distanceToSquared(player)>.80**2;},
    setPose(pose,points,steps){motion.pose(pose,Boolean(points),steps);},
    cast(id,duration){
      motion.cast(id,duration);
      const spell=spells[id];
      ward=spell.type==='ward';
      strength=spellPower(spell).size;
      orbitMaterial.color.setHex(spell.color);
      chargeHalo.material.color.setHex(spell.color);
      glow.color.setHex(spell.color);
    },
    release(id){
      const spell=spells[id];
      motion.release(id,spell.type);
      ward=spell.type==='ward';
      strength=spellPower(spell).size;
      orbitMaterial.color.setHex(spell.color);
      chargeHalo.material.color.setHex(spell.color);
      glow.color.setHex(spell.color);
    },
    struck(){motion.struck_at=0;},
    dodge(){motion.dodge_age=0;},
    reset(){
      motion.reset();
      breath=0;
      ward=false;
      orbitMaterial.color.setHex(0xd3a3ff);
      glow.color.setHex(0xd3a3ff);
    },
    update(player,yaw,speed,dt,airborne=false,scale=1){
      root.scale.setScalar(scale);
      const lift=Math.max(0,player.y-eyeHeight);
      root.position.set(player.x,lift,player.z);
      root.rotation.y=yaw;
      const [[tilt,turn,bodyHeight],stride,[leftX,leftZ,rightX,rightZ],raised,capeTilt,
        [charge,focusSize,orbitSize,castAge,gait],[chargeSize,chargeLight,releaseSize,releaseLight]]=pythonTuple(
        motion.update(airborne?lift:0,speed,dt,ward,strength));
      body.rotation.x=tilt;
      body.rotation.y=turn;
      body.position.y=bodyHeight;
      const air=airborne?1:0;
      for(const [index,leg] of legs.entries()){
        const bend=Math.max(0,stride[index])*-.48-air*.34;
        strideLeg(leg,stride[index],bend,1-air*.70);
      }
      arms[0].shoulder.rotation.x=leftX;
      arms[0].shoulder.rotation.z=leftZ;
      arms[1].shoulder.rotation.x=rightX;
      arms[1].shoulder.rotation.z=rightZ;
      for(const [index,{shoulder,elbow}] of arms.entries()){
        shoulder.position.y=1.343+.23*raised;
        shoulder.scale.y=1+.15*raised;
        elbow.rotation.x=(.18+Math.max(0,index?rightX:leftX)*.08)*(1-raised);
      }
      breath+=dt*2.1;
      hood.rotation.set(-tilt*.49+.016*Math.sin(breath),-turn*.64,0);
      const trail=Math.min(.66,.076+capeTilt*.7+.14*air+.012*Math.sin(breath));
      panels.forEach((panel,i)=>{
        panel.rotation.set(-trail-.14*Math.abs(stride[i]),0,(i?1:-1)*(.018+.046*air)+stride[i]*.064);
      });
      const mount=trail+.14*Math.abs(stride[0]);
      crest.rotation.x=-mount-.18;
      crest.position.set(0,1.37-.212*Math.cos(mount)+.143*Math.sin(mount),
        .154+.212*Math.sin(mount)+.143*Math.cos(mount));
      root.position.y+=lift-lowestSole(legs);
      focus.visible=charge>.025;
      focus.scale.setScalar(focusSize);
      orbit.visible=focus.visible;
      orbit.rotation.set(castAge*1.6,gait+.6,castAge*3.7);
      orbit.scale.setScalar(orbitSize);
      orbitMaterial.opacity=charge*.79;
      chargeHalo.scale.setScalar(chargeSize);
      chargeHalo.material.opacity=chargeLight;
      chargeHalo.material.rotation=castAge*3.7;
      releaseHalo.scale.setScalar(releaseSize);
      releaseHalo.material.opacity=releaseLight;
    },
    castOrigin(){return rightPalm.localToWorld(palmOffset.clone());}
  };
}
