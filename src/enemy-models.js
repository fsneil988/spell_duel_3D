import {python,pythonTuple} from './python-runtime.js';
import {articulatedLeg,cloth,joint,loft,lowestSole,piece as mesh,plate,strideLeg} from './character-mesh.js';
import {setupWhiteFlash} from './combat-feedback.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

function gem(parent,color,x,y,z,size,stretch=1){
  const crystal=mesh(parent,new T.OctahedronGeometry(size),color,x,y,z);
  crystal.scale.y=stretch;
  return crystal;
}
function link(parent,from,to,width,material,tip=width){
  const start=new T.Vector3(...from),end=new T.Vector3(...to);
  const delta=end.clone().sub(start);
  const rod=mesh(parent,new T.CylinderGeometry(tip,width,delta.length(),8),material);
  rod.position.copy(start).lerp(end,.5);
  rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  return rod;
}
function band(parent,radius,thickness,material,x=0,y=0,z=0,arc=Math.PI*2){
  return mesh(parent,new T.TorusGeometry(radius,thickness,7,36,arc),material,x,y,z);
}
function crescent(parent,material,radius,start,span,thickness,x=0,y=0,z=0){
  const outline=[];
  for(let i=0;i<=14;i++){
    const t=i/14,a=start+span*t;
    const r=radius+Math.sin(Math.PI*t)*thickness*.46;
    outline.push([Math.cos(a)*r,Math.sin(a)*r]);
  }
  for(let i=14;i>=0;i--){
    const t=i/14,a=start+span*t;
    const r=radius-Math.sin(Math.PI*t)*thickness*.75;
    outline.push([Math.cos(a)*r,Math.sin(a)*r]);
  }
  return plate(parent,outline,.044,material,x,y,z,.009);
}
function articulatedFeet(root,materials,width,length){
  const feet=[-1,1].map(side=>articulatedLeg(root,side*width*.86,-.27,width*.46,length,materials,1));
  root.userData.feet=feet;
  return feet;
}

function animateFeet(feet,stride){
  for(const [i,leg] of feet.entries()){
    strideLeg(leg,stride[i],-Math.max(0,stride[i])*.43);
  }
}

function layeredPauldrons(parent,m,width,height,side){
  for(let layer=0;layer<3;layer++){
    const shoulder=plate(parent,[[0,.11],[width*.58,.16],[width,.045],[width*.84,-.10],
      [width*.18,-.088]],.13,layer===1?m.trim:m.shell,side*.04,height-layer*.079,-layer*.023);
    shoulder.scale.x=side;
    shoulder.rotation.z=side*(.12-layer*.068);
  }
}

function blade(root,m){
  const legs=articulatedFeet(root,m,.26,.72);
  plate(root,[[-.43,.29],[-.31,-.17],[0,-.36],[.31,-.17],[.43,.29],[0,.44]],.48,m.shell,0,.12,0);
  for(const sign of [-1,1]){
    const stripe=plate(root,[[0,.14],[.23,.085],[.20,-.025],[0,-.05]],.053,m.trim,0,.28,.31);
    stripe.scale.x=sign;
    const drape=plate(root,[[0,.25],[.31,.12],[.24,-.52],[.13,-.32],[0,-.47]],.07,m.dark,sign*.13,-.29,-.22);
    drape.scale.x=sign;
  }
  for(const side of [-1,1]){
    const filigree=plate(root,[[0,.13],[.25,.081],[.18,.035],[.083,-.15],[.015,-.10]],.025,m.trim,
      side*.008,.12,.275,.007);
    filigree.scale.x=side;
    for(let row=0;row<3;row++) link(root,[side*.056,-row*.065,.321],
      [side*(.22-row*.028),.048-row*.073,.299],.014,m.trim,.010);
  }
  const splitCape=joint(root,0,.36,-.34);
  mesh(splitCape,cloth(.378,.84,-.22),m.cloth);
  const head=joint(root,0,.64,.04);
  mesh(head,new T.DodecahedronGeometry(.26),m.dark).scale.set(.92,1.13,.8);
  plate(head,[[-.23,.10],[-.17,-.17],[0,-.24],[.17,-.17],[.23,.10],[.09,.24],[-.09,.24]],.08,m.shell,0,0,.18);
  plate(head,[[-.16,.042],[.16,.042],[.09,-.022],[-.09,-.022]],.023,m.light,0,.025,.239,.007);
  plate(head,[[-.036,-.022],[0,.154],[.036,-.022],[0,-.105]],.030,m.trim,0,.078,.254,.004);
  for(const side of [-1,1]){
    const cheek=plate(head,[[0,.12],[.092,.051],[.082,-.095],[.025,-.13]],.040,m.trim,side*.142,-.06,.179,.008);
    cheek.scale.x=side;
  }
  const arms=[-1,1].map(sign=>{
    const arm=joint(root,.47*sign,.25,.01);
    layeredPauldrons(arm,m,.26,.02,sign);
    mesh(arm,new T.CapsuleGeometry(.116,.27,4,8),m.dark,sign*.03,-.245,.02);
    return arm;
  });
  const sword=joint(arms[1],.04,-.43,.08);
  sword.rotation.z=-.62;
  link(sword,[0,-.21,0],[0,.13,0],.055,m.dark);
  link(sword,[-.18,.055,0],[.19,.055,0],.047,m.trim);
  plate(sword,[[-.10,.09],[-.12,.55],[-.04,1.04],[.12,.78],[.11,.11]],.052,m.trim);
  plate(sword,[[-.024,.15],[.021,.82],[.065,.66],[.049,.15]],.018,m.light,0,0,.058,.005);
  plate(arms[0],[[-.18,.17],[-.11,-.19],[.07,-.24],[.20,.02],[.12,.20]],.12,m.shell,0,-.31,.15);
  return (time,moving,windup)=>{
    const [stride,left,right,blade]=pythonTuple(python.enemy_pose('blade',time,moving,windup));
    animateFeet(legs,stride);
    arms[0].rotation.x=left;
    arms[1].rotation.x=right;
    sword.rotation.z=blade;
    splitCape.rotation.x=.05+moving*.20;
  };
}

function shooter(root,m){
  const legs=articulatedFeet(root,m,.23,.88);
  const torso=mesh(root,new T.CylinderGeometry(.24,.36,.66,7),m.shell,0,.10,0);
  torso.scale.z=.71;
  const hood=mesh(root,new T.IcosahedronGeometry(.33,1),m.dark,0,.59,.01);
  hood.scale.set(.86,1.14,1.04);
  const hoodEdge=band(root,.217,.036,m.trim,0,.57,.24);
  hoodEdge.scale.y=1.18;
  for(const x of [-.076,.076]){
    const visor=plate(root,[[-.041,.014],[.038,.027],[.046,.010],[-.034,-.015]],.013,m.light,x,.60,.346,.004);
    visor.rotation.y=x*2.5;
  }
  for(const sign of [-1,1]){
    const cloth=plate(root,[[0,.22],[.28,.08],[.25,-.55],[.14,-.49],[.02,-.62]],.08,m.dark,sign*.10,-.20,-.21);
    cloth.scale.x=sign;
    link(root,[sign*.20,.28,0],[sign*.32,.06,.23],.093,m.shell);
    link(root,[sign*.32,.06,.23],[sign*.24,.13,.50],.073,m.trim);
  }
  const mantle=joint(root,0,.39,-.23);
  mesh(mantle,cloth(.29,.79,-.27),m.cloth);
  plate(root,[[-.20,.10],[0,.19],[.20,.10],[.13,-.12],[0,-.16],[-.13,-.12]],.05,m.trim,0,.27,.17);
  const quiver=joint(root,-.36,.02,-.27);
  quiver.rotation.z=-.28;
  mesh(quiver,loft([[-.34,.093,.08],[-.29,.11,.09],[.34,.11,.088],[.37,.118,.096]],9),m.dark);
  for(let i=0;i<4;i++){
    const shaft=joint(quiver,(i%2-.5)*.09,.28,Math.floor(i/2)*.09-.044);
    link(shaft,[0,0,0],[0,.30+i*.04,0],.012,m.trim);
    gem(shaft,m.light,0,.26+i*.04,0,.031,1.6);
  }
  const rig=joint(root,0,.10,.65);
  mesh(rig,new T.BoxGeometry(.16,.14,.54),m.dark).rotation.x=.12;
  crescent(rig,m.trim,.50,.14,Math.PI-.28,.13,0,-.14,.03).rotation.x=Math.PI/2;
  for(const sign of [-1,1]){
    link(rig,[sign*.48,-.03,.03],[0,.035,-.22],.012,m.light);
    gem(rig,m.light,sign*.46,-.025,.04,.043);
  }
  for(const side of [-1,1]){
    const limb=plate(rig,[[0,-.05],[.18,-.014],[.37,.052],[.55,.17],[.48,.23],[.27,.11],[0,.052]],
      .056,m.shell,0,-.038,.01,.012);
    limb.scale.x=side;
    limb.rotation.x=Math.PI/2;
    band(rig,.07,.016,m.trim,side*.125,.058,.115);
  }
  link(rig,[0,.067,-.22],[0,.067,.34],.034,m.trim,.02);
  gem(rig,m.light,0,.073,.35,.065,1.7).rotation.x=Math.PI/2;
  return (time,moving,windup)=>{
    const [stride,rotation,offset]=pythonTuple(python.enemy_pose('shooter',time,moving,windup));
    animateFeet(legs,stride);
    rig.rotation.x=rotation;
    rig.position.z=offset;
    mantle.rotation.x=.04+moving*.22;
  };
}

function brute(root,m){
  const legs=articulatedFeet(root,m,.34,.88);
  const core=mesh(root,new T.DodecahedronGeometry(.61),m.dark,0,.11,0);
  core.scale.set(1.09,1.24,.87);
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const armor=mesh(root,new T.DodecahedronGeometry(.41-i*.045),m.shell,sign*(.27+i*.08),.36-i*.30,.31);
      armor.scale.set(1.05,.55,.68);
      armor.rotation.set(i*.28,sign*.30,sign*.24);
    }
  }
  for(const side of [-1,1]){
    const ridge=plate(root,[[0,.09],[.25,.18],[.43,.16],[.47,-.05],[.29,-.16],[.15,-.10]],.23,
      m.shell,side*.22,.50,-.16,.031);
    ridge.scale.x=side;
    link(root,[side*.13,.31,.55],[side*.32,.46,.53],.025,m.light,.018);
    link(root,[side*.32,.46,.53],[side*.57,.42,.48],.018,m.light,.010);
    link(root,[side*.09,.11,.49],[side*.20,-.09,.53],.021,m.light,.014);
    link(root,[side*.20,-.09,.53],[side*.37,-.21,.46],.016,m.light,.008);
  }
  const crown=mesh(root,new T.DodecahedronGeometry(.33),m.shell,0,.71,.29);
  crown.scale.set(1.23,.77,.83);
  plate(root,[[-.24,.05],[.24,.05],[.18,-.055],[-.18,-.055]],.04,m.light,0,.70,.53,.008);
  gem(root,m.light,0,.27,.57,.20,1.65);
  const fists=[-1,1].map(sign=>{
    const arm=joint(root,sign*.59,.39,0);
    mesh(arm,new T.DodecahedronGeometry(.38),m.shell,sign*.14,0,0).scale.set(1.17,.84,1.11);
    const fist=mesh(arm,new T.DodecahedronGeometry(.33),m.trim,sign*.23,-.39,.15);
    fist.scale.set(1.04,1.24,1.08);
    layeredPauldrons(arm,m,.31,.21,sign);
    for(let row=0;row<2;row++){
      const ring=band(arm,.32-row*.021,.018,m.shell,sign*.23,-.42+row*.18,.14);
      ring.rotation.x=Math.PI/2;
    }
    for(let i=0;i<3;i++) gem(arm,m.light,sign*.23+(i-1)*.13,-.34,.414,.051,1.55);
    return arm;
  });
  return (time,moving,windup)=>{
    const [stride,fist]=pythonTuple(python.enemy_pose('brute',time,moving,windup));
    animateFeet(legs,stride);
    for(const arm of fists) arm.rotation.x=fist;
  };
}

function oracle(root,m){
  const skirt=joint(root,0,-.01,0);
  const dress=mesh(skirt,loft([[-.92,.40,.36],[-.67,.48,.38],[-.34,.40,.33],
    [-.06,.236,.23],[.18,.22,.19]],18),m.dark);
  mesh(root,loft([[.01,.21,.183],[.20,.34,.229],[.38,.265,.176],[.43,.15,.13]],15),m.shell);
  for(const side of [-1,1]){
    const fan=plate(root,[[0,-.10],[.14,.085],[.38,.23],[.50,.10],[.31,-.065],[.13,-.13]],.046,m.trim,0,.32,.105,.008);
    fan.scale.x=side;
    const overlay=mesh(root,cloth(.20,.69,-.18),m.cloth,side*.20,.17,-.21);
    overlay.rotation.z=side*.31;
  }
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const hem=plate(skirt,[[-.13,.14],[.13,.14],[.11,-.30],[0,-.44],[-.11,-.31]],.036,i%2?m.trim:m.shell,
      Math.sin(a)*.32,-.51,Math.cos(a)*.32);
    hem.rotation.y=a;
    hem.rotation.x=-.20;
  }
  const mask=plate(root,[[-.27,.14],[0,.34],[.27,.14],[.20,-.13],[0,-.28],[-.20,-.13]],.16,m.trim,0,.57,.24);
  plate(root,[[-.13,.08],[0,.21],[.13,.08],[.08,-.07],[0,-.13],[-.08,-.07]],.07,m.dark,0,.62,.34);
  gem(root,m.light,0,.64,.39,.073,1.9);
  const halo=band(root,.47,.026,m.trim,0,.64,-.13);
  const haloDetail=band(root,.60,.017,m.light,0,.64,-.18,Math.PI*1.65);
  band(root,.326,.014,m.trim,0,.64,-.11);
  plate(root,[[-.13,.04],[0,.15],[.13,.04],[0,-.14]],.058,m.trim,0,.17,.23);
  gem(root,m.light,0,.17,.27,.096,1.4);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    gem(root,m.light,Math.cos(a)*.48,.64+Math.sin(a)*.48,-.13,.049,1.6).rotation.z=a;
  }
  const staff=joint(root,.59,-.05,.12);
  link(staff,[0,-.75,0],[0,1.01,0],.047,m.trim,.03);
  band(staff,.22,.038,m.trim,0,.91,0);
  gem(staff,m.light,0,.91,0,.137,1.52);
  const astrolabe=joint(staff,0,.91,0);
  band(astrolabe,.274,.019,m.trim);
  band(astrolabe,.30,.013,m.light).rotation.y=.95;
  link(root,[.24,.21,.06],[.51,-.05,.16],.075,m.shell);
  const hand=joint(root,-.44,.15,.18);
  mesh(hand,new T.CapsuleGeometry(.095,.23,4,8),m.shell);
  return (time,moving,windup)=>{
    const [dressTurn,haloTurn,maskTilt,handTilt,staffTilt]=pythonTuple(python.enemy_pose('oracle',time,moving,windup));
    skirt.rotation.y=dressTurn;
    dress.rotation.z=Math.sin(time*1.9)*.045;
    haloDetail.rotation.z=-time*.34;
    astrolabe.rotation.y=time*1.33;
    halo.rotation.y=haloTurn;
    mask.rotation.z=maskTilt;
    hand.rotation.x=handTilt;
    staff.rotation.z=staffTilt;
  };
}

function warden(root,m){
  const legs=articulatedFeet(root,m,.32,.89);
  const coat=[[-.53,.30],[-.54,-.56],[-.24,-.49],[0,-.75],[.26,-.48],[.54,-.56],[.53,.30]];
  const mantle=joint(root,0,.56,-.40);
  mesh(mantle,cloth(.51,1.40,-.31),m.cloth);
  plate(root,coat,.10,m.dark,0,-.10,-.37);
  for(const side of [-1,1]){
    const flank=plate(root,[[0,.14],[.38,.37],[.56,.29],[.49,-.20],[.24,-.29]],.19,m.shell,
      side*.25,-.12,-.14);
    flank.scale.x=side;
    for(let i=0;i<3;i++){
      const rib=plate(root,[[0,.09],[.26,.05],[.27,-.027],[.075,-.04]],.026,m.trim,
        side*.12,.28-i*.13,.315,.005);
      rib.scale.x=side;
    }
  }
  plate(root,[[-.52,.37],[-.30,-.27],[0,-.42],[.30,-.27],[.52,.37],[0,.52]],.58,m.shell,0,.13,0);
  gem(root,m.light,0,.21,.37,.193,1.38);
  const head=joint(root,0,.68,.087);
  plate(head,[[-.25,.13],[-.21,-.15],[0,-.25],[.21,-.15],[.25,.13],[.14,.29],[-.14,.29]],.34,m.dark);
  for(const sign of [-1,1]){
    const horn=crescent(head,m.trim,.34,sign<0?1.12:-.23,1.48,.19,sign*.19,.19,.017);
    horn.rotation.z=sign*.23;
    plate(head,[[0,-.01],[.15,.033],[.16,-.045],[.038,-.063]],.024,m.light,0,.013,.19,.007).scale.x=sign;
    const blade=plate(root,[[0,.30],[.63,.70],[.56,.24],[.82,.27],[.56,-.03],[.24,.03]],.16,
      m.shell,sign*.39,.14,-.23);
    blade.scale.x=sign;
    gem(root,m.trim,sign*.59,.46,.12,.30,.72);
  }
  const weaponArm=joint(root,.56,.27,.05);
  layeredPauldrons(weaponArm,m,.32,.10,1);
  link(weaponArm,[.04,-.10,0],[.16,-.47,.23],.121,m.shell,.093);
  mesh(weaponArm,new T.SphereGeometry(.12,11,8),m.dark,.16,-.48,.23);
  const glaive=joint(weaponArm,.16,-.48,.23);
  const guardArm=joint(root,-.56,.27,.03);
  layeredPauldrons(guardArm,m,.32,.10,-1);
  link(guardArm,[-.02,-.07,0],[-.17,-.51,.13],.13,m.shell,.09);
  plate(guardArm,[[-.22,.12],[0,.22],[.22,.12],[.18,-.115],[0,-.28],[-.17,-.09]],.10,m.trim,0,-.44,.16);
  gem(guardArm,m.light,0,-.44,.237,.09,1.22);
  link(glaive,[0,-.86,0],[0,1.05,0],.057,m.trim);
  crescent(glaive,m.trim,.43,-.33,2.68,.23,.048,.91,.016);
  crescent(glaive,m.light,.43,.06,2.15,.078,.048,.91,.057);
  const crown=band(root,.73,.023,m.light,0,.52,-.43,Math.PI*1.72);
  for(let i=0;i<5;i++){
    const angle=.72+i*.35;
    gem(root,m.trim,Math.cos(angle)*.76,.52+Math.sin(angle)*.76,-.43,.086,1.56).rotation.z=angle-Math.PI/2;
  }
  return (time,moving,windup)=>{
    const [stride,tilt,swing,crownTilt]=pythonTuple(python.enemy_pose('warden',time,moving,windup));
    animateFeet(legs,stride);
    weaponArm.rotation.x=tilt*.65;
    guardArm.rotation.x=.10-windup*.42;
    glaive.rotation.x=tilt*.35;
    glaive.rotation.z=swing;
    mantle.rotation.x=.07+moving*.17+windup*.12;
    crown.rotation.z=crownTilt;
  };
}

const models={blade,shooter,brute,oracle,warden};
export function createEnemyModel(id,type){
  const root=new T.Group();
  root.name='enemy-'+id;
  const shell=new T.MeshStandardMaterial({color:type.body,emissive:type.color,emissiveIntensity:.20,
    roughness:.48,metalness:.38});
  const [trimColor,auraHeight]=pythonTuple(python.enemy_style(id));
  const materials={shell,trim:new T.MeshStandardMaterial({color:trimColor,roughness:.38,metalness:.58}),
    dark:new T.MeshStandardMaterial({color:0x251d32,roughness:.80}),
    cloth:new T.MeshStandardMaterial({color:type.body,roughness:.91,side:T.DoubleSide}),
    light:new T.MeshBasicMaterial({color:type.color,toneMapped:false})};
  const rig=new T.Group();
  root.add(rig);
  const animate=models[id](rig,materials);
  const feet=rig.userData.feet;
  const flash=setupWhiteFlash(Object.values(materials));
  function impact(power){
    flash(Math.min(1,power*1.18));
    rig.rotation.x=-power*.16;
    rig.rotation.z=power*.08;
    rig.position.z=-power*.17;
  }
  const aura=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:type.color,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  rig.add(aura);
  aura.position.set(0,auraHeight,.63);
  aura.scale.setScalar(.58);
  aura.material.opacity=.20;
  root.scale.setScalar(type.scale);
  function draw(time,moving,windup,floor=root.position.y-type.height){
    animate(time,moving,windup);
    if(feet){
      rig.position.y=0;
      rig.position.y+=(floor-lowestSole(feet))/type.scale;
    }
  }
  draw(0,0,0);
  return {root,shell,aura,draw,impact};
}
