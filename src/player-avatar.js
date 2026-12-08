import {decorateAvatar} from './model-details.js';
import {excalibur,excaliburPose} from './excalibur.js';
import {kamehameha} from './kamehameha.js';
import {vfxTexture} from './vfx-textures.js';
import {castPose} from './cast-motion.js';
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

  let gait=0,castAge=2,dodgeAge=1,tracking=false,sequence=0,gesture='other',charge=0,strength=1;
  let activeSpell=null,windup=.15,releasedAt=2,recovery=.33,struckAt=1;
  const palmOffset=new T.Vector3(0,0,-.12);
  const rightPalm=arms[1].palm;
  return {
    setVisible(value){root.visible=value;},
    setPose(pose,points,steps){tracking=Boolean(points);sequence=steps;gesture=pose;},
    cast(id,duration){
      activeSpell=id;
      windup=duration;
      releasedAt=-1;
      castAge=0;
      const spell=spells[id];
      strength=spellPower(spell).size;
      orbitMaterial.color.setHex(spell.color);
      chargeHalo.material.color.setHex(spell.color);
      glow.color.setHex(spell.color);
    },
    release(id){
      const spell=spells[id];
      activeSpell=id;
      releasedAt=0;
      recovery=spell.type==='bolt'?.29:spell.type==='ward'?.25:.43;
      strength=spellPower(spell).size;
      orbitMaterial.color.setHex(spell.color);
      chargeHalo.material.color.setHex(spell.color);
      glow.color.setHex(spell.color);
    },
    struck(){struckAt=0;},
    dodge(){dodgeAge=0;},
    reset(){
      dodgeAge=1;activeSpell=null;releasedAt=2;struckAt=1;
      gait=0;castAge=2;tracking=false;sequence=0;gesture='other';charge=0;
      orbitMaterial.color.setHex(0xd3a3ff);
      glow.color.setHex(0xd3a3ff);
    },
    update(player,yaw,speed,dt){
      const lift=Math.max(0,player.y-eyeHeight);
      root.position.set(player.x,lift+.045,player.z);
      root.rotation.y=yaw;
      castAge+=dt;
      dodgeAge+=dt;
      struckAt+=dt;
      if(releasedAt>=0) releasedAt+=dt;
      const channel=activeSpell==='ow_kamehameha'&&releasedAt>=0;
      const motion=channel
        ?castPose(releasedAt,kamehameha.launch,releasedAt>=kamehameha.launch
          ?releasedAt-kamehameha.launch:-1,kamehameha.end-kamehameha.launch,struckAt)
        :castPose(castAge,windup,releasedAt,recovery,struckAt);
      if(channel&&releasedAt>=kamehameha.launch&&releasedAt<=kamehameha.fade){
        motion.thrust=Math.max(.83,motion.thrust);
      }
      const ward=activeSpell&&spells[activeSpell].type==='ward';
      const lean=Math.sin(Math.PI*Math.min(1,dodgeAge/.30));
      body.rotation.x=-lean*.56+motion.charge*.23-motion.thrust*(ward?.10:.33)+motion.hurt*.29;
      body.rotation.y=-motion.charge*.33+motion.thrust*.26+motion.follow*.17;
      gait+=dt*speed*2.15;
      const walk=Math.min(1,speed/3);
      const beat=Math.sin(gait);
      body.position.y=Math.abs(beat)*walk*.044-lean*.18-motion.charge*.094-motion.hurt*.10;
      legs[0].rotation.x=beat*walk*.63-lift*.21;
      legs[1].rotation.x=-beat*walk*.63+lift*.14;
      arms[0].shoulder.rotation.x=-beat*walk*.46+motion.charge*.66+motion.thrust*(channel?1.96:ward?1.68:.44);
      arms[0].shoulder.rotation.z=-.13-motion.charge*.44+motion.hurt*.23+(channel?motion.thrust*.29:0);
      const casting=Math.max(motion.charge*.94,motion.thrust,motion.follow*.32);
      const poseLift=tracking?(gesture==='fist'?.58:gesture==='pinch'?.87:gesture==='point'?1.4:1.2):0;
      const reach=Math.max(motion.thrust*(ward?1.38:2.02),motion.follow*.65,poseLift*(1-casting));
      arms[1].shoulder.rotation.x=.12+beat*walk*.44*(1-Math.min(1,reach))+reach-motion.charge*.73-motion.hurt*.31;
      arms[1].shoulder.rotation.z=.14+reach*.19+motion.charge*.72;
      const overhead=activeSpell==='ow_excalibur'&&releasedAt>=0&&releasedAt<excalibur.end;
      let raised=0;
      if(overhead){
        const {lift,swing}=excaliburPose(releasedAt);
        raised=lift*(1-swing);
        const follow=swing*(1-T.MathUtils.smoothstep(releasedAt,1.19,1.61));
        body.rotation.x*=1-raised;
        body.rotation.y*=1-raised;
        for(const [i,{shoulder}] of arms.entries()){
          shoulder.rotation.x=T.MathUtils.lerp(shoulder.rotation.x,2.91,raised);
          shoulder.rotation.x=T.MathUtils.lerp(shoulder.rotation.x,1.87,follow);
          shoulder.rotation.z=T.MathUtils.lerp(shoulder.rotation.z,i===0?.48:-.48,raised);
        }
      }
      for(const {shoulder} of arms){
        shoulder.position.y=1.34+.31*raised;
        shoulder.scale.y=1+.21*raised;
      }
      cape.rotation.x=walk*(.10+beat*.036)+lift*.13+lean*.44+motion.follow*.22;
      charge=T.MathUtils.lerp(charge,Math.max(casting,Math.min(.71,sequence*.31+(tracking?.13:0))),Math.min(1,dt*13));
      focus.visible=charge>.025;
      focus.scale.setScalar(.4+charge*strength);
      orbit.visible=focus.visible;
      orbit.rotation.set(castAge*1.6,gait+.6,castAge*3.7);
      orbit.scale.setScalar(.48+charge*strength);
      orbitMaterial.opacity=charge*.79;
      chargeHalo.scale.setScalar(.46+motion.charge*.55);
      chargeHalo.material.opacity=motion.charge*.73;
      chargeHalo.material.rotation=castAge*3.7;
      const bright=releasedAt<0?0:Math.exp(-releasedAt*26);
      releaseHalo.scale.setScalar(.72+Math.min(1,Math.max(0,releasedAt)*10)*.69);
      releaseHalo.material.opacity=bright*.86;
    },
    castOrigin(){return rightPalm.localToWorld(palmOffset.clone());}
  };
}
