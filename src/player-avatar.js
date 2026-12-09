import {python,pythonTuple} from './python-runtime.js';
import {articulatedLeg,cloth,joint,loft,lowestSole,piece as part,plate,strideLeg} from './character-mesh.js';
import {vfxTexture} from './vfx-textures.js';
import * as T from 'three';
import {spells,spellPower} from './spells.js';

export function setupAvatar(scene,eyeHeight) {
  const root=new T.Group();
  root.name='player-avatar';
  scene.add(root);
  const body=new T.Group();
  root.add(body);
  const material=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const fabric=material(0x31234b,.86);
  const lining=material(0x654c91,.77);
  const leather=material(0x211d2b,.89);
  const armor=material(0x51486c,.45,.51);
  const brass=material(0xd2ab72,.39,.69);
  const enamel=material(0x9a67bb,.37,.44);
  const glow=new T.MeshBasicMaterial({color:0xd3a3ff});
  const visorLight=new T.MeshBasicMaterial({color:0xcbb4ff,toneMapped:false});
  const legMaterials={dark:leather,shell:armor,trim:brass};
  const legs=[-1,1].map(side=>articulatedLeg(body,side*.148,.81,.113,.79,legMaterials));
  part(body,loft([[.78,.22,.145],[.94,.21,.15],[1.13,.255,.171],[1.32,.302,.178],
    [1.41,.205,.131]],14),fabric,0,0,0);
  part(body,loft([[.87,.233,.161],[.915,.234,.164],[.956,.228,.166]],14),leather,0,0,0);
  part(body,loft([[1.34,.22,.143],[1.40,.213,.144],[1.455,.145,.119]],14),lining,0,0,0);
  plate(body,[[-.26,.16],[0,.24],[.26,.16],[.17,-.084],[0,-.19],[-.17,-.084]],.065,armor,0,1.18,-.146);
  plate(body,[[-.12,.044],[0,.112],[.12,.044],[0,-.118]],.027,brass,0,1.19,-.198,.009);
  part(body,new T.OctahedronGeometry(.075),enamel,0,1.19,-.225).scale.set(.75,1.35,.47);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const lamella=plate(body,[[0,.036],[.16,.018],[.135,-.046],[.018,-.039]],.028,i%2?armor:brass,
        side*.036,1.066-i*.044,-.155-i*.002,.005);
      lamella.scale.x=side;
    }
    const pouch=part(body,loft([[-.125,.071,.059],[-.063,.084,.064],[.049,.075,.055]],9),
      leather,side*.227,.87,.036);
    pouch.rotation.z=side*.16;
    plate(pouch,[[-.04,.029],[.04,.029],[.032,-.024],[-.032,-.024]],.018,brass,0,0,-.066,.005);
  }
  const helmet=joint(body,0,1.61,0);
  part(helmet,loft([[-.19,.144,.145],[-.09,.217,.188],[.08,.224,.198],
    [.199,.147,.156],[.254,.058,.107]],16),fabric);
  plate(helmet,[[-.161,.095],[-.133,-.097],[0,-.175],[.133,-.097],[.161,.095],
    [.070,.165],[0,.184],[-.070,.165]],.046,armor,0,-.018,-.164);
  plate(helmet,[[-.119,.045],[-.102,-.008],[0,-.040],[.102,-.008],[.119,.045],
    [0,.017]],.012,leather,0,.01,-.197,.006);
  for(const side of [-1,1]){
    const eyebrow=plate(helmet,[[0,.006],[.081,.020],[.087,.007],[.009,-.009]],.008,visorLight,0,.028,-.214,.003);
    eyebrow.scale.x=side;
    plate(helmet,[[0,.116],[.063,.053],[.045,-.085],[-.013,-.15],[-.022,-.01]],.024,brass,
      side*.142,-.016,-.165,.008).rotation.y=-side*.4;
  }
  part(helmet,new T.OctahedronGeometry(.060),enamel,0,.143,-.192).scale.set(.53,1.1,.55);
  const cape=joint(body,0,1.36,.205);
  const capeMaterial=lining.clone();
  capeMaterial.side=T.DoubleSide;
  part(cape,cloth(.30,.95,.20),capeMaterial);
  const stitchPath=new T.CatmullRomCurve3([
    new T.Vector3(0,-.10,.045),new T.Vector3(.055,-.33,.070),
    new T.Vector3(0,-.55,.136),new T.Vector3(-.040,-.69,.173),new T.Vector3(0,-.76,.215)
  ]);
  part(cape,new T.TubeGeometry(stitchPath,18,.008,5,false),brass,0,0,.018);
  const mantle=part(body,loft([[1.267,.309,.160],[1.333,.327,.171],[1.411,.226,.135]],15),armor,0,0,.011);
  mantle.rotation.x=-.055;
  plate(body,[[-.10,.11],[0,.16],[.10,.11],[.08,-.07],[0,-.13],[-.08,-.07]],.045,brass,0,1.281,.222,.01);
  part(body,new T.OctahedronGeometry(.068),enamel,0,1.28,.253).scale.set(.68,1.13,.29);
  const arms=[-1,1].map(side=>{
    const shoulder=joint(body,side*.326,1.343,.004);
    const elbow=joint(shoulder,0,-.225,0);
    const guard=part(shoulder,loft([[-.122,.111,.12],[-.042,.148,.145],[.038,.13,.139],
      [.088,.078,.081]],11),armor);
    guard.rotation.z=side*.16;
    plate(shoulder,[[-.096,.04],[0,.077],[.096,.04],[.075,-.079],[0,-.102],[-.075,-.079]],.028,
      brass,0,-.023,-.132,.009);
    part(shoulder,loft([[-.229,.079,.076],[-.115,.095,.081],[-.024,.097,.094]],10),fabric);
    part(elbow,loft([[-.187,.063,.069],[-.12,.091,.09],[-.024,.087,.087]],10),armor);
    plate(elbow,[[-.068,.057],[0,.085],[.068,.057],[.048,-.086],[-.048,-.086]],.024,
      enamel,0,-.10,-.079,.008);
    part(elbow,new T.CylinderGeometry(.074,.069,.047,10),brass,0,-.183,0);
    const palm=part(elbow,new T.SphereGeometry(.072,12,9),leather,0,-.241,-.018);
    palm.scale.set(.94,1.20,.69);
    return {shoulder,elbow,palm};
  });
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
  let strength=1,ward=false,visible=true;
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
      ward=false;
      orbitMaterial.color.setHex(0xd3a3ff);
      glow.color.setHex(0xd3a3ff);
    },
    update(player,yaw,speed,dt,airborne=false){
      const lift=Math.max(0,player.y-eyeHeight);
      root.position.set(player.x,lift,player.z);
      root.rotation.y=yaw;
      const [[tilt,turn,bodyHeight],stride,[leftX,leftZ,rightX,rightZ],raised,capeTilt,
        [charge,focusSize,orbitSize,castAge,gait],[chargeSize,chargeLight,releaseSize,releaseLight]]=pythonTuple(
        motion.update(lift,speed,dt,ward,strength));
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
      cape.rotation.x=-capeTilt;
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
