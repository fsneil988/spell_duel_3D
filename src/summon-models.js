import * as T from 'three';

const PI=Math.PI;
const Y=new T.Vector3(0,1,0);
function kit() {
  const root=new T.Group();
  function metal(color,emissive=0) {
    return new T.MeshStandardMaterial({color,emissive,emissiveIntensity:.56,metalness:.42,roughness:.43,flatShading:true});
  }
  const light=color=>new T.MeshBasicMaterial({color});
  function part(parent,geometry,material,x=0,y=0,z=0) {
    const obj=new T.Mesh(geometry,material);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  const box=(parent,material,x,y,z,w,h,d)=>part(parent,new T.BoxGeometry(w,h,d),material,x,y,z);
  const gem=(parent,material,x,y,z,r)=>part(parent,new T.OctahedronGeometry(r),material,x,y,z);
  function joint(parent,x,y,z){
    const group=new T.Group();
    group.position.set(x,y,z);
    parent.add(group);
    return group;
  }
  function rod(parent,material,a,b,r,top=r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const axis=end.clone().sub(start);
    const obj=part(parent,new T.CylinderGeometry(top,r,axis.length(),6),material);
    obj.position.copy(start).lerp(end,.5);
    obj.quaternion.setFromUnitVectors(Y,axis.normalize());
    return obj;
  }
  return {root,metal,light,part,box,gem,joint,rod};
}
const models={
  eclipse() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const skin=metal(0xc0a393,0x24100c),skinShadow=metal(0x82655d,0x180b0d),
      hair=metal(0x26382e,0x101c17),hairLight=metal(0x53634a,0x172016),
      leather=metal(0x171319,0x12080d),leatherEdge=metal(0x49343a,0x210d12),
      steel=metal(0x88817b,0x30251f),eye=light(0xe63b2e);
    // A hulking, bare-chested torturer with long hair, leather trousers and a tool harness.
    const torso=part(root,new T.DodecahedronGeometry(.37,1),skin,0,.99,.01);
    torso.scale.set(1.08,1.30,.66);
    const chest=[];
    for(const side of [-1,1]){
      const pec=part(root,new T.SphereGeometry(1,8,6),skin,side*.19,1.20,-.17);
      pec.scale.set(.22,.145,.105);pec.rotation.z=-side*.12;chest.push(pec);
      for(let row=0;row<3;row++){
        const ab=part(root,new T.SphereGeometry(1,7,5),skinShadow,side*.105,.99-row*.13,-.174);
        ab.scale.set(.082,.052,.036);
      }
    }
    const collar=rod(root,skinShadow,[-.31,1.31,.03],[.31,1.31,.03],.07,.055);
    collar.rotation.z=0;
    const head=joint(root,0,1.57,-.015);
    part(head,new T.SphereGeometry(.19,9,7),skin,0,0,-.025).scale.set(.86,1.18,.82);
    const jaw=part(head,new T.BoxGeometry(.18,.09,.14),skinShadow,0,-.105,-.105);
    for(const side of [-1,1]){
      gem(head,eye,side*.078,.018,-.177,.023);
      // Heavy side locks frame the face and hang well below the shoulders.
      const lock=part(root,new T.DodecahedronGeometry(.10,1),hair,side*.17,1.25,.075);
      lock.scale.set(.72,2.65,.80);lock.rotation.z=-side*.12;
      rod(root,hairLight,[side*.11,1.66,.005],[side*.23,1.12,.035],.035,.012);
    }
    const hairCap=part(head,new T.SphereGeometry(.20,8,6),hair,0,.105,.015);
    hairCap.scale.set(1.05,.65,.95);
    const belt=box(root,leatherEdge,0,.58,.01,.62,.12,.48);
    box(root,steel,0,.58,-.245,.11,.095,.025);
    // Cross-body strap and a small pouch of implements.
    rod(root,leather,[-.28,1.34,-.015],[.30,.68,-.08],.045,.045);
    box(root,leatherEdge,-.34,.72,.015,.22,.28,.22);
    box(root,steel,-.34,.72,-.103,.12,.07,.02);
    const arms=[];
    for(const side of [-1,1]){
      const shoulder=joint(root,side*.35,1.27,.005);
      part(shoulder,new T.SphereGeometry(.17,8,6),skin,side*.035,-.04,0).scale.set(1,.93,.88);
      rod(shoulder,skin,[0,0,0],[side*.12,-.34,-.025],.145,.105);
      const elbow=joint(shoulder,side*.12,-.34,-.025);
      part(elbow,new T.SphereGeometry(.11,7,5),skin);
      rod(elbow,skin,[0,0,0],[side*.035,-.30,-.09],.10,.065);
      const palm=joint(elbow,side*.035,-.30,-.09);
      part(palm,new T.SphereGeometry(.09,7,5),skin);
      for(let finger=0;finger<4;finger++){
        const x=(finger-1.5)*.035;
        rod(palm,skin,[x,0,-.025],[x,-.09,-.09],.018,.012);
      }
      if(side<0){
        // Iron pincers in one fist.
        rod(palm,steel,[-.04,-.03,-.05],[-.12,-.22,-.13],.018,.012);
        rod(palm,steel,[.04,-.03,-.05],[.12,-.22,-.13],.018,.012);
        gem(palm,leatherEdge,0,-.09,-.08,.035);
      }else{
        // A coiled leather lash, extending from the opposite hand.
        const points=[new T.Vector3(.02,-.03,-.05),new T.Vector3(.22,-.14,-.12),new T.Vector3(.39,-.05,-.22),new T.Vector3(.48,.08,-.34),new T.Vector3(.62,.10,-.49)];
        part(palm,new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.018,5,false),leather);
      }
      arms.push({shoulder,elbow,side});
    }
    const legs=[];
    for(const side of [-1,1]){
      const thigh=joint(root,side*.17,.55,.015);
      rod(thigh,leather,[0,0,0],[side*.015,-.30,-.015],.15,.12);
      const knee=joint(thigh,side*.015,-.30,-.015);
      part(knee,new T.SphereGeometry(.11,7,5),leatherEdge);
      rod(knee,leather,[0,0,0],[0,-.23,-.04],.105,.075);
      box(knee,leatherEdge,0,-.255,-.09,.19,.09,.28);
      legs.push(thigh);
    }
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick,moving){
      const crawl=Math.sin(now*7.2);
      root.position.y=(moving?.025:0)+Math.max(0,kick)*.045;
      torso.rotation.x=-.04-Math.max(0,kick)*.16;
      head.rotation.x=-.04+Math.sin(now*2.8)*.025-kick*.18;
      jaw.rotation.x=kick*.10;
      arms.forEach(({shoulder,elbow,side})=>{
        shoulder.rotation.x=-.08-kick*.36+Math.sin(now*5.2+side)*.035;
        shoulder.rotation.z=side*(.08+Math.max(0,kick)*.18+Math.sin(now*4.4+side)*.025);
        elbow.rotation.x=-.10-kick*.28;
      });
      legs[0].rotation.x=moving?crawl*.07:0;
      legs[1].rotation.x=moving?-crawl*.09:0;
    }};
  },
  wyrm() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const hide=metal(0x873841,0x41131b), brow=metal(0xc98055,0x48271c), heat=light(0xffb057);
    const body=part(root,new T.DodecahedronGeometry(.34,0),hide,0,0,.04);
    body.scale.set(.76,.65,1.49);
    const neck=joint(root,0,.11,-.39);
    gem(neck,brow,0,.03,-.07,.219).scale.set(.86,.94,1.15);
    box(neck,hide,0,-.03,-.217,.214,.13,.29);
    const jaw=joint(neck,0,-.095,-.138);
    box(jaw,brow,0,-.012,-.115,.19,.055,.24);
    gem(jaw,heat,0,.016,-.235,.068);
    for(const side of [-1,1]){
      gem(neck,heat,side*.138,.085,-.156,.062).scale.set(.52,.68,1.09);
      rod(neck,brow,[side*.10,.15,-.02],[side*.19,.34,.11],.058,.006);
    }
    const tail=joint(root,0,-.01,.39);
    rod(tail,hide,[0,0,0],[.04,-.06,.39],.13,.068);
    rod(tail,brow,[.04,-.06,.39],[.20,-.02,.70],.068,.014);
    const wings=[];
    const membrane=metal(0xae5b6e,0x301523);
    membrane.side=T.DoubleSide;
    for(const side of [-1,1]){
      const wing=joint(root,side*.18,.10,-.04);
      const outline=new T.Shape();
      outline.moveTo(0,0);
      outline.lineTo(side*.38,-.22);
      outline.lineTo(side*1.15,-.36);
      outline.lineTo(side*.88,.09);
      outline.lineTo(side*.76,.02);
      outline.lineTo(side*.62,.37);
      outline.lineTo(side*.51,.22);
      outline.lineTo(side*.30,.48);
      outline.closePath();
      part(wing,new T.ShapeGeometry(outline),membrane).rotation.x=PI/2;
      for(const [x,z] of [[1.15,-.36],[.62,.37],[.30,.48]])
        rod(wing,brow,[0,0,0],[side*x,0,z],.024,.009);
      wings.push([wing,side]);
    }
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick){
      for(const [wing,side] of wings) wing.rotation.z=side*(.23+Math.sin(now*11.7)*.72);
      jaw.rotation.x=kick*.64;
      tail.rotation.y=Math.sin(now*5)*.39;
    }};
  },
  beetle() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const armor=metal(0x20394a,0x142c3b), jade=metal(0x55aa9d,0x17484c), horns=metal(0xe4a761), eye=light(0x90ffcf);
    part(root,new T.DodecahedronGeometry(.43,0),armor,0,.36,.04).scale.set(.92,.70,1.25);
    for(const side of [-1,1]){
      const plate=part(root,new T.DodecahedronGeometry(.34,0),jade,side*.17,.48,.15);
      plate.scale.set(.60,.50,1.23);
      plate.rotation.z=side*.37;
      gem(root,eye,side*.15,.35,-.38,.083);
    }
    const crest=joint(root,0,.34,-.39);
    part(crest,new T.DodecahedronGeometry(.25,0),armor).scale.set(.96,.64,.86);
    rod(crest,horns,[0,.05,-.15],[0,.16,-.46],.102,.057);
    rod(crest,horns,[0,.16,-.46],[0,.33,-.57],.057,.006);
    const legs=[];
    for(let i=0;i<6;i++){
      const side=i%2===0?1:-1;
      const leg=joint(root,side*.24,.29,-.24+Math.floor(i/2)*.26);
      rod(leg,armor,[0,0,0],[side*.32,.01,.026],.063,.044);
      rod(leg,jade,[side*.32,.01,.026],[side*.45,-.22,.09],.046,.024);
      box(leg,armor,side*.47,-.21,.095,.12,.056,.11);
      legs.push(leg);
    }
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick,moving){
      crest.rotation.x=-kick*.43;
      legs.forEach((leg,i)=>{leg.rotation.y=moving?Math.sin(now*18+i*1.65)*.38:0;});
    }};
  },
  jelly() {
    const {root,metal,light,part,gem,joint,rod}=kit();
    const jellyGlass=new T.MeshPhysicalMaterial({color:0x6e83dc,emissive:0x3459b0,emissiveIntensity:.51,
      transparent:true,opacity:.74,depthWrite:false,roughness:.28,side:T.DoubleSide});
    const lantern=light(0xa7ebff), trim=metal(0x657bdc,0x243fa2);
    const bell=part(root,new T.SphereGeometry(.54,18,10,0,PI*2,0,PI*.57),jellyGlass,0,.12,0);
    bell.scale.y=.73;
    const seam=part(root,new T.TorusGeometry(.52,.037,7,30),trim,0,.065,0);
    seam.rotation.x=PI/2;
    const core=gem(root,lantern,0,.18,0,.18);
    const arms=[];
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      const arm=joint(root,Math.cos(a)*.31,.08,Math.sin(a)*.31);
      arm.rotation.y=-a;
      rod(arm,trim,[0,0,0],[.04,-.28,.03],.039,.024);
      const lower=joint(arm,.04,-.28,.03);
      rod(lower,trim,[0,0,0],[-.05,-.29,0],.024,.009);
      gem(lower,lantern,-.055,-.30,0,.04);
      arms.push([arm,lower]);
    }
    return {root,draw(now,kick){
      const squeeze=Math.sin(now*7.2)*.1+kick*.16;
      bell.scale.set(1+squeeze,.72-squeeze,1+squeeze);
      seam.scale.setScalar(1+squeeze*.54);
      core.scale.setScalar(.82+kick*.58);
      for(const [i,[arm,lower]] of arms.entries()){
        arm.rotation.z=Math.sin(now*6+i*.9)*.35+kick*.46;
        lower.rotation.x=Math.cos(now*7+i)*.35;
      }
    }};
  },
  knight() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const steel=metal(0x43506c,0x172445), gold=metal(0xd3ae6b), seam=light(0xa9ddff);
    const cloak=part(root,new T.ConeGeometry(.51,1.0,5,1,true),metal(0x5c387c,0x231136),0,.70,.10);
    cloak.scale.z=.71;
    part(root,new T.DodecahedronGeometry(.36,0),steel,0,1.07).scale.set(1.08,1.25,.75);
    part(root,new T.IcosahedronGeometry(.23,1),steel,0,1.58,0).scale.y=1.27;
    box(root,seam,0,1.59,-.194,.27,.042,.065);
    rod(root,gold,[0,1.58,-.22],[0,1.84,.008],.042,.032);
    gem(root,gold,0,1.14,-.27,.10);
    const legs=[];
    for(const side of [-1,1]){
      const leg=joint(root,side*.19,.71,0);
      box(leg,steel,0,-.28,0,.22,.53,.21);
      box(leg,gold,0,-.35,-.102,.19,.12,.045);
      box(leg,steel,0,-.58,-.08,.25,.19,.35);
      legs.push(leg);
    }
    const swordArm=joint(root,.37,1.22,0);
    part(swordArm,new T.DodecahedronGeometry(.22,0),gold);
    box(swordArm,steel,.054,-.24,0,.16,.38,.18);
    const hilt=joint(swordArm,.07,-.35,-.09);
    box(hilt,gold,0,0,0,.37,.066,.11);
    rod(hilt,seam,[0,.02,0],[0,.92,-.02],.109,.015);
    box(root,steel,-.43,.97,-.06,.24,.54,.21);
    const shield=gem(root,gold,-.45,.99,-.20,.34);
    shield.scale.set(.67,1.11,.29);
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick){
      swordArm.rotation.set(.25-kick*1.7,kick*.84,-.21-kick*.64);
      cloak.rotation.x=Math.sin(now*3)*.085;
      legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(now*7+i*PI)*.15;});
    }};
  },

  turret() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const iron=metal(0x2b252f,0x3f1c14), bronze=metal(0xb07843), ember=light(0xffa044);
    part(root,new T.CylinderGeometry(.43,.65,.22,8),iron,0,.17);
    for(let i=0;i<3;i++){
      const foot=joint(root,0,.13,0);
      foot.rotation.y=i*PI*2/3;
      rod(foot,bronze,[0,.43,.14],[0,0,.63],.105,.073);
      box(foot,iron,0,-.035,.65,.23,.13,.28);
    }
    const swivel=joint(root,0,.60,0);
    part(swivel,new T.CylinderGeometry(.38,.29,.27,8),bronze);
    gem(swivel,ember,0,.27,.14,.19);
    const barrel=joint(swivel,0,.12,-.06);
    rod(barrel,iron,[0,0,.22],[0,0,-.53],.19,.155);
    rod(barrel,bronze,[0,0,-.42],[0,0,-.59],.19,.19);
    part(barrel,new T.CircleGeometry(.11,14),ember,0,0,-.607).rotation.y=PI;
    return {root,aim(dir){swivel.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick){barrel.position.z=-.06+kick*.19;}};
  },
  wolf() {
    const {root,metal,light,part,box,gem,joint,rod}=kit();
    const fur=metal(0x2b304d,0x191f52), pale=metal(0x7894c4,0x283870), ice=light(0x9cddff);
    const trunk=part(root,new T.DodecahedronGeometry(.47),fur,0,.52,.08);
    trunk.scale.set(.67,.59,1.52);
    const ruff=gem(root,pale,0,.60,-.30,.34);
    ruff.scale.set(.9,1.04,.77);
    const head=joint(root,0,.72,-.51);
    part(head,new T.DodecahedronGeometry(.225),fur).scale.set(.88,1,1.11);
    const muzzle=box(head,pale,0,-.038,-.20,.23,.14,.33);
    muzzle.rotation.x=.12;
    box(head,fur,0,.009,-.37,.20,.09,.083);
    for(const s of [-1,1]){
      const ear=part(head,new T.ConeGeometry(.09,.29,3),pale,s*.135,.22,.02);
      ear.rotation.z=-s*.24;
      const eye=gem(head,ice,s*.151,.04,-.145,.066);
      eye.scale.set(.46,.46,1.19);
    }
    const legs=[];
    for(let i=0;i<4;i++){
      const side=i%2===0?-1:1;
      const leg=joint(root,side*.22,.44,i<2?-.32:.42);
      rod(leg,fur,[0,0,0],[0,-.28,.06],.082,.06);
      box(leg,pale,0,-.34,.017,.12,.095,.22);
      legs.push(leg);
    }
    const tail=joint(root,0,.53,.53);
    rod(tail,pale,[0,0,0],[0,.21,.35],.11,.057);
    rod(tail,fur,[0,.21,.35],[0,.16,.57],.057,.018);
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick,moving){
      tail.rotation.y=Math.sin(now*6)*.53;
      head.rotation.x=kick*.48;
      legs.forEach((leg,i)=>{leg.rotation.x=moving?Math.sin(now*19+(i===0||i===3?0:PI))*.72:0;});
    }};
  },
  familiar() {
    const {root,metal,light,part,gem,joint}=kit();
    const plume=metal(0x395578,0x1b5181), tip=metal(0x87cbea,0x2f618a), glow=light(0xb7f4ff);
    part(root,new T.DodecahedronGeometry(.27),plume).scale.set(.70,.63,1.52);
    const crown=gem(root,tip,0,.10,-.25,.182);
    crown.scale.set(.8,1,1.1);
    const beak=part(root,new T.ConeGeometry(.067,.21,4),glow,0,.06,-.42);
    beak.rotation.x=-PI/2;
    const wings=[];
    for(const side of [-1,1]){
      const wing=joint(root,side*.14,0,0);
      const base=gem(wing,tip,side*.23,0,.04,.25);
      base.scale.set(1.36,.21,1);
      for(let i=0;i<5;i++){
        const feather=gem(wing,i%2?tip:plume,side*(.36+i*.116),0,.125+i*.065,.22-i*.013);
        feather.scale.set(.57,.22,1.7);
        feather.rotation.y=side*(-.24-i*.09);
      }
      gem(root,glow,side*.075,.12,-.385,.046);
      const tail=gem(root,tip,side*.12,-.035,.38,.19);
      tail.scale.set(.55,.2,1.55);
      tail.rotation.y=side*.38;
      wings.push([wing,side]);
    }
    return {root,aim(dir){root.rotation.y=Math.atan2(-dir.x,-dir.z);},draw(now,kick){
      for(const [wing,side] of wings) wing.rotation.z=side*(Math.sin(now*12)*.77+kick*.26);
      root.rotation.x=-.09+Math.sin(now*6)*.09;
    }};
  },
  guardian() {
    const {root,metal,light,part,box,gem,joint}=kit();
    const stone=metal(0x505063,0x161c37), gild=metal(0xa08c73), core=light(0x97e7ff);
    const chest=part(root,new T.DodecahedronGeometry(.48),stone,0,.94);
    chest.scale.set(1.17,1.23,.75);
    gem(root,core,0,.99,-.36,.18).scale.set(1,1.37,.45);
    box(root,stone,0,1.48,-.02,.36,.29,.30);
    box(root,core,0,1.49,-.18,.24,.052,.035);
    const arms=[];
    for(const side of [-1,1]){
      box(root,gild,side*.23,.33,.02,.24,.43,.22);
      box(root,stone,side*.24,.13,-.057,.32,.21,.33);
      const arm=joint(root,side*.49,1.10,0);
      part(arm,new T.DodecahedronGeometry(.25),gild);
      box(arm,stone,side*.05,-.30,-.01,.31,.53,.31);
      gem(arm,core,side*.13,-.36,-.18,.13);
      arms.push([arm,side]);
    }
    const ward=part(root,new T.CircleGeometry(.75,6),new T.MeshBasicMaterial({
      color:0x8eefff,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
    }),0,.93,-.68);
    part(root,new T.TorusGeometry(.77,.027,5,6),core,0,.93,-.68);
    return {root,draw(now,kick){
      ward.material.opacity=kick*.62;
      ward.scale.setScalar(.88+kick*.34);
      for(const [arm,side] of arms) arm.rotation.z=side*(.17+kick*.57+Math.sin(now*3)*.10);
    }};
  },
  healer() {
    const {root,metal,light,part,gem,joint,rod}=kit();
    const brass=metal(0xbd8d4c), dark=metal(0x564155), pearl=light(0xffe7a7);
    const cage=joint(root,0,0,0);
    for(const h of [-.36,.30]) part(cage,new T.CylinderGeometry(.27,.26,.08,8),brass,0,h);
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      rod(cage,dark,[Math.cos(a)*.24,-.34,Math.sin(a)*.24],[Math.cos(a)*.27,.29,Math.sin(a)*.27],.027);
    }
    const wick=gem(cage,pearl,0,0,0,.26);
    wick.scale.y=1.52;
    part(cage,new T.TorusGeometry(.11,.022,6,14),brass,0,.44,0);
    const orbit=part(root,new T.TorusGeometry(.57,.018,6,32),pearl);
    orbit.rotation.x=1.22;
    return {root,draw(now,kick){
      cage.rotation.y=now*.65;
      cage.rotation.z=Math.sin(now*2)*.14;
      orbit.rotation.z=now*1.2;
      orbit.scale.setScalar(.91+kick*.33);
      wick.scale.set(1+kick*.3,1.52+kick*.5,1+kick*.3);
    }};
  },
  prism() {
    const {root,metal,light,part,gem,joint,rod}=kit();
    const obsidian=metal(0x241d39,0x2e1358), pale=light(0xa589ff), pink=light(0xffb2ee);
    part(root,new T.CylinderGeometry(.54,.69,.24,6),obsidian,0,.17);
    part(root,new T.CylinderGeometry(.42,.48,.1,6),pale,0,.31);
    const ring=part(root,new T.TorusGeometry(.59,.023,6,24),pale,0,.75);
    ring.rotation.x=1.24;
    for(let i=0;i<3;i++){
      const a=i*PI*2/3;
      rod(root,obsidian,[Math.cos(a)*.48,.23,Math.sin(a)*.48],
        [Math.cos(a)*.61,.53,Math.sin(a)*.61],.075,.048);
      gem(root,i===1?pink:pale,Math.cos(a)*.61,.55,Math.sin(a)*.61,.10);
    }
    const socket=joint(root,0,.85,0);
    const crystals=[gem(socket,pale,-.31,.09,0,.34),gem(socket,pink,.31,-.02,0,.31)];
    for(const crystal of crystals) crystal.scale.set(.64,1.55,.64);
    return {root,draw(now,kick){
      socket.rotation.y=now*1.45;
      socket.position.y=.84+Math.sin(now*3)*.14;
      ring.rotation.z=now*1.2;
      crystals.forEach((crystal,i)=>{
        crystal.rotation.y=now*(i===0?1:-1)*2;
        crystal.position.x=(i===0?-1:1)*(.31+kick*.17);
      });
    }};
  }
};

export function createSummonModel(id) {
  return models[id]();
}
