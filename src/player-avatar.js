import {python,pythonTuple} from './python-runtime.js';
import {decorateAvatar} from './model-details.js';
import {vfxTexture} from './vfx-textures.js';
import * as T from 'three';
import {spells,spellPower} from './spells.js';

export function setupAvatar(scene,eyeHeight) {
  const root=new T.Group();
  root.name='player-avatar';
  scene.add(root);
  const body=new T.Group();
  root.add(body);
  function material(color,metalness=0) {
    return new T.MeshStandardMaterial({color,roughness:.65,metalness,flatShading:true});
  }
  const fabric=material(0x372751);
  const lining=material(0x7759a2);
  const leather=material(0x201b2b);
  const brass=material(0xdab77a,.65);
  const glow=new T.MeshBasicMaterial({color:0xd3a3ff});
  function part(parent,geometry,mat,x,y,z) {
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  const boot=new T.BoxGeometry(.22,.29,.33);
  const leg=new T.CapsuleGeometry(.098,.30,5,7);
  const arm=new T.CapsuleGeometry(.085,.23,5,7);
  const hand=new T.IcosahedronGeometry(.105,1);
  const legs=[];
  const arms=[];
  for (const side of [-1,1]) {
    const hip=new T.Group();
    hip.position.set(side*.127,.78,0);
    body.add(hip);
    part(hip,leg,leather,0,-.27,0);
    part(hip,boot,leather,0,-.59,-.045);
    part(hip,new T.CylinderGeometry(.119,.106,.045,8),brass,0,-.46,-.013);
    legs.push(hip);
    const shoulder=new T.Group();
    shoulder.position.set(side*.282,1.34,0);
    body.add(shoulder);
    part(shoulder,new T.IcosahedronGeometry(.16,1),lining,0,-.037,0).scale.y=.76;
    part(shoulder,arm,fabric,0,-.24,0);
    part(shoulder,new T.CylinderGeometry(.092,.105,.058,8),brass,0,-.36,0);
    const palm=part(shoulder,hand,leather,0,-.43,0);
    arms.push({shoulder,palm});
  }
  part(body,new T.CylinderGeometry(.28,.22,.58,8),fabric,0,1.10,0).scale.z=.70;
  part(body,new T.CylinderGeometry(.23,.206,.12,8),leather,0,.87,0).scale.z=.74;
  part(body,new T.BoxGeometry(.12,.088,.04),brass,0,.88,-.16);
  part(body,new T.IcosahedronGeometry(.236,2),fabric,0,1.64,0).scale.set(.91,1.16,.98);
  part(body,new T.IcosahedronGeometry(.162,1),leather,0,1.61,-.124).scale.set(1,1.12,.52);
  part(body,new T.ConeGeometry(.16,.24,6),lining,0,1.87,.053).rotation.x=-.41;
  const capeGeometry=new T.BufferGeometry();
  capeGeometry.setAttribute('position',new T.Float32BufferAttribute([
    -.26,1.43,.10, .26,1.43,.10, -.31,.37,.29,
    -.31,.37,.29, .26,1.43,.10, .33,.48,.32,
    -.31,.37,.29, .33,.48,.32, .04,.23,.36
  ],3));
  capeGeometry.computeVertexNormals();
  const cape=part(body,capeGeometry,lining.clone(),0,0,0);
  cape.material.side=T.DoubleSide;
  const emblem=part(body,new T.OctahedronGeometry(.09),glow,0,1.17,.224);
  emblem.scale.set(.84,1.28,.18);
  decorateAvatar(body,arms.map(arm=>arm.shoulder),{fabric,lining,leather,brass,glow});
  const focus=part(arms[1].shoulder,new T.IcosahedronGeometry(.1,1),glow,0,-.50,-.09);
  const orbit=new T.Group();
  arms[1].shoulder.add(orbit);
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
  let strength=1,ward=false;
  const palmOffset=new T.Vector3(0,0,-.12);
  const rightPalm=arms[1].palm;
  return {
    setVisible(value){root.visible=value;},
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
      ward=false;
      orbitMaterial.color.setHex(0xd3a3ff);
      glow.color.setHex(0xd3a3ff);
    },
    update(player,yaw,speed,dt){
      const lift=Math.max(0,player.y-eyeHeight);
      root.position.set(player.x,lift+.045,player.z);
      root.rotation.y=yaw;
      const [[tilt,turn,bodyHeight],stride,[leftX,leftZ,rightX,rightZ],raised,capeTilt,
        [charge,focusSize,orbitSize,castAge,gait],[chargeSize,chargeLight,releaseSize,releaseLight]]=pythonTuple(
        motion.update(lift,speed,dt,ward,strength));
      body.rotation.x=tilt;
      body.rotation.y=turn;
      body.position.y=bodyHeight;
      legs[0].rotation.x=stride[0];
      legs[1].rotation.x=stride[1];
      arms[0].shoulder.rotation.x=leftX;
      arms[0].shoulder.rotation.z=leftZ;
      arms[1].shoulder.rotation.x=rightX;
      arms[1].shoulder.rotation.z=rightZ;
      for(const {shoulder} of arms){
        shoulder.position.y=1.34+.31*raised;
        shoulder.scale.y=1+.21*raised;
      }
      cape.rotation.x=capeTilt;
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
