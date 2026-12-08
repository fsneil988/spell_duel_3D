import {python,pythonTuple} from './python-runtime.js';
import {decorateEnemy} from './model-details.js';
import {setupWhiteFlash} from './combat-feedback.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

function mesh(parent,geometry,material,x=0,y=0,z=0){
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}
function joint(parent,x,y,z){
  const group=new T.Group();
  group.position.set(x,y,z);
  parent.add(group);
  return group;
}
function plate(parent,outline,depth,material,x=0,y=0,z=0,bevel=.025){
  const shape=new T.Shape();
  outline.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));
  shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1});
  geometry.translate(0,0,-depth/2);
  return mesh(parent,geometry,material,x,y,z);
}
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
  return [-1,1].map(sign=>{
    const leg=joint(root,width*sign,-.27,0);
    mesh(leg,new T.CapsuleGeometry(width*.52,length*.51,4,8),materials.dark,0,-length*.32,0);
    plate(leg,[[-width*.48,-.11],[width*.45,-.15],[width*.38,.21],[-width*.32,.22]],
      .16,materials.shell,0,-length*.47,.105);
    mesh(leg,new T.BoxGeometry(width*1.10,.13,.32),materials.trim,0,-length*.94,.075);
    return leg;
  });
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
  const head=joint(root,0,.64,.04);
  mesh(head,new T.DodecahedronGeometry(.26),m.dark).scale.set(.92,1.13,.8);
  plate(head,[[-.23,.10],[-.17,-.17],[0,-.24],[.17,-.17],[.23,.10],[.09,.24],[-.09,.24]],.08,m.shell,0,0,.18);
  plate(head,[[-.16,.042],[.16,.042],[.09,-.022],[-.09,-.022]],.023,m.light,0,.025,.239,.007);
  const arms=[-1,1].map(sign=>{
    const arm=joint(root,.47*sign,.25,.01);
    mesh(arm,new T.DodecahedronGeometry(.23),m.trim).scale.set(1.17,.68,1.05);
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
    for(const [i,leg] of legs.entries()) leg.rotation.x=stride[i];
    arms[0].rotation.x=left;
    arms[1].rotation.x=right;
    sword.rotation.z=blade;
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
  for(const x of [-.072,.072]) gem(root,m.light,x,.59,.269,.057,.63);
  for(const sign of [-1,1]){
    const cloth=plate(root,[[0,.22],[.28,.08],[.25,-.55],[.14,-.49],[.02,-.62]],.08,m.dark,sign*.10,-.20,-.21);
    cloth.scale.x=sign;
    link(root,[sign*.20,.28,0],[sign*.32,.06,.23],.093,m.shell);
    link(root,[sign*.32,.06,.23],[sign*.24,.13,.50],.073,m.trim);
  }
  const rig=joint(root,0,.10,.65);
  mesh(rig,new T.BoxGeometry(.16,.14,.54),m.dark).rotation.x=.12;
  crescent(rig,m.trim,.50,.14,Math.PI-.28,.13,0,-.14,.03).rotation.x=Math.PI/2;
  for(const sign of [-1,1]){
    link(rig,[sign*.48,-.03,.03],[0,.035,-.22],.012,m.light);
    gem(rig,m.light,sign*.46,-.025,.04,.043);
  }
  link(rig,[0,.067,-.22],[0,.067,.34],.034,m.trim,.02);
  gem(rig,m.light,0,.073,.35,.065,1.7).rotation.x=Math.PI/2;
  return (time,moving,windup)=>{
    const [stride,rotation,offset]=pythonTuple(python.enemy_pose('shooter',time,moving,windup));
    for(const [i,leg] of legs.entries()) leg.rotation.x=stride[i];
    rig.rotation.x=rotation;
    rig.position.z=offset;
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
  const crown=mesh(root,new T.DodecahedronGeometry(.33),m.shell,0,.71,.29);
  crown.scale.set(1.23,.77,.83);
  plate(root,[[-.24,.05],[.24,.05],[.18,-.055],[-.18,-.055]],.04,m.light,0,.70,.53,.008);
  gem(root,m.light,0,.27,.57,.20,1.65);
  const fists=[-1,1].map(sign=>{
    const arm=joint(root,sign*.59,.39,0);
    mesh(arm,new T.DodecahedronGeometry(.38),m.shell,sign*.14,0,0).scale.set(1.17,.84,1.11);
    const fist=mesh(arm,new T.DodecahedronGeometry(.33),m.trim,sign*.23,-.39,.15);
    fist.scale.set(1.04,1.24,1.08);
    for(let i=0;i<3;i++) gem(arm,m.light,sign*.23+(i-1)*.13,-.34,.414,.051,1.55);
    return arm;
  });
  return (time,moving,windup)=>{
    const [stride,fist]=pythonTuple(python.enemy_pose('brute',time,moving,windup));
    for(const [i,leg] of legs.entries()) leg.rotation.x=stride[i];
    for(const arm of fists) arm.rotation.x=fist;
  };
}

function oracle(root,m){
  const dress=mesh(root,new T.CylinderGeometry(.27,.47,.96,10,1,true),m.dark,0,-.37,0);
  dress.material.side=T.DoubleSide;
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const hem=plate(root,[[-.13,.14],[.13,.14],[.11,-.30],[0,-.44],[-.11,-.31]],.036,i%2?m.trim:m.shell,
      Math.sin(a)*.32,-.51,Math.cos(a)*.32);
    hem.rotation.y=a;
    hem.rotation.x=-.20;
  }
  const mask=plate(root,[[-.27,.14],[0,.34],[.27,.14],[.20,-.13],[0,-.28],[-.20,-.13]],.16,m.trim,0,.57,.24);
  plate(root,[[-.13,.08],[0,.21],[.13,.08],[.08,-.07],[0,-.13],[-.08,-.07]],.07,m.dark,0,.62,.34);
  gem(root,m.light,0,.64,.39,.073,1.9);
  const halo=band(root,.47,.026,m.trim,0,.64,-.13);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    gem(root,m.light,Math.cos(a)*.48,.64+Math.sin(a)*.48,-.13,.049,1.6).rotation.z=a;
  }
  const staff=joint(root,.59,-.05,.12);
  link(staff,[0,-.75,0],[0,1.01,0],.047,m.trim,.03);
  band(staff,.22,.038,m.trim,0,.91,0);
  gem(staff,m.light,0,.91,0,.137,1.52);
  link(root,[.24,.21,.06],[.51,-.05,.16],.075,m.shell);
  const hand=joint(root,-.44,.15,.18);
  mesh(hand,new T.CapsuleGeometry(.095,.23,4,8),m.shell);
  return (time,moving,windup)=>{
    const [dressTurn,haloTurn,maskTilt,handTilt,staffTilt]=pythonTuple(python.enemy_pose('oracle',time,moving,windup));
    dress.rotation.y=dressTurn;
    halo.rotation.y=haloTurn;
    mask.rotation.z=maskTilt;
    hand.rotation.x=handTilt;
    staff.rotation.z=staffTilt;
  };
}

function warden(root,m){
  const legs=articulatedFeet(root,m,.32,.89);
  const coat=[[-.53,.30],[-.54,-.56],[-.24,-.49],[0,-.75],[.26,-.48],[.54,-.56],[.53,.30]];
  plate(root,coat,.10,m.dark,0,-.10,-.37);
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
  const glaive=joint(root,.71,-.26,.27);
  link(glaive,[0,-.86,0],[0,1.05,0],.057,m.trim);
  crescent(glaive,m.trim,.43,-.33,2.68,.23,.048,.91,.016);
  crescent(glaive,m.light,.43,.06,2.15,.078,.048,.91,.057);
  const crown=band(root,.73,.023,m.light,0,.52,-.33,Math.PI*1.72);
  return (time,moving,windup)=>{
    const [stride,tilt,swing,crownTilt]=pythonTuple(python.enemy_pose('warden',time,moving,windup));
    for(const [i,leg] of legs.entries()) leg.rotation.x=stride[i];
    glaive.rotation.x=tilt;
    glaive.rotation.z=swing;
    crown.rotation.z=crownTilt;
  };
}

const models={blade,shooter,brute,oracle,warden};
export function createEnemyModel(id,type){
  const root=new T.Group();
  root.name='enemy-'+id;
  const shell=new T.MeshStandardMaterial({color:type.body,emissive:type.color,emissiveIntensity:.20,
    roughness:.48,metalness:.38,flatShading:true});
  const [trimColor,auraHeight]=pythonTuple(python.enemy_style(id));
  const materials={shell,trim:new T.MeshStandardMaterial({color:trimColor,roughness:.38,metalness:.58}),
    dark:new T.MeshStandardMaterial({color:0x251d32,roughness:.80}),
    light:new T.MeshBasicMaterial({color:type.color,toneMapped:false})};
  const rig=new T.Group();
  root.add(rig);
  const draw=models[id](rig,materials);
  decorateEnemy(rig,id,materials);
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
  return {root,shell,aura,draw,impact};
}
