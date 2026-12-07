import * as T from 'three';

export function armorPlate(outline,depth=.09){
  const shape=new T.Shape();
  for(const [i,[x,y]] of outline.entries()){
    if(i===0) shape.moveTo(x,y);
    else shape.lineTo(x,y);
  }
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.027,bevelThickness:.024,bevelSegments:2});
}

export function sculptStand(group,gold){
  const actor=new T.Group();
  group.add(actor);
  const finish=(color,emissive,metalness=.34)=>new T.MeshStandardMaterial({
    color,emissive,emissiveIntensity:.30,roughness:.39,metalness
  });
  const primary=gold?finish(0xd5a24b,0xaa601c):finish(0x4d489a,0x433493);
  const satin=gold?finish(0xffdf8c,0xa86624):finish(0x9489c6,0x49418a);
  const metal=gold?finish(0x9b4d25,0x542117,.59):finish(0xe2bf66,0x82622d,.59);
  const dark=gold?finish(0x412041,0x2f1025):finish(0x171630,0x261e4b);
  const accent=gold?finish(0x913744,0x721323):finish(0x8f2245,0x721623);
  const eye=new T.MeshBasicMaterial({color:gold?0xfff18a:0xaefaff});
  const oval=new T.SphereGeometry(1,28,18);
  function mesh(parent,geometry,material,x,y,z,w=1,h=1,d=1){
    const object=new T.Mesh(geometry,material);
    object.position.set(x,y,z);
    object.scale.set(w,h,d);
    parent.add(object);
    return object;
  }
  const torso=new T.LatheGeometry([[0,0],[.24,0],[.28,.21],[.43,.39],[.64,.68],[.60,.85],[.35,.98],[0,1.02]]
    .map(([x,y])=>new T.Vector2(x,y)),32);
  mesh(actor,torso,primary,0,.64,0,1,1,.79);
  mesh(actor,oval,dark,0,.63,.01,.32,.21,.29);
  const shoulder=armorPlate([[-.26,-.06],[-.21,.12],[-.03,.24],[.18,.18],[.33,-.02],[.25,-.13],[.05,-.21]]);
  const chest=armorPlate([[-.28,.08],[-.12,.23],[.19,.20],[.30,.05],[.15,-.17],[-.19,-.14]],.05);
  const shin=armorPlate([[-.12,.25],[.11,.25],[.17,.12],[.09,-.29],[-.03,-.35],[-.15,-.13]],.05);
  const brow=armorPlate([[-.13,.025],[.10,.063],[.15,.008],[.02,-.04],[-.105,-.041]],.025);
  const joint=new T.CapsuleGeometry(.13,.33,6,14);
  const rivet=new T.OctahedronGeometry(.065);
  for(const side of [-1,1]){
    mesh(actor,oval,primary,side*.225,.34,.015,.20,.29,.19).rotation.z=side*.22;
    mesh(actor,joint,dark,side*.29,.02,.075).rotation.z=side*.14;
    mesh(actor,oval,satin,side*.32,.14,-.035,.15,.15,.15);
    mesh(actor,shin,metal,side*.33,-.045,-.18,side,1,1);
    mesh(actor,oval,primary,side*.37,-.33,-.07,.168,.109,.26);
    mesh(actor,shoulder,metal,side*.55,1.36,-.10,side,1,1);
    mesh(actor,oval,satin,side*.55,1.15,.025,.184,.26,.21);
    mesh(actor,oval,primary,side*.69,.91,-.11,.126,.23,.14).rotation.x=-.28;
    mesh(actor,oval,dark,side*.70,.74,-.19,.14,.15,.12);
    mesh(actor,chest,satin,side*.26,1.29,-.31,side,.90,1).rotation.y=side*.27;
    mesh(actor,rivet,accent,side*.45,1.28,-.38);
    for(let j=0;j<5;j++){
      mesh(actor,oval,metal,side*(.445+j*.075),1.45-j*.039,.196,.037,.087,.046)
        .rotation.z=side*.62;
    }
    for(let j=0;j<3;j++){
      mesh(actor,oval,j===1?satin:primary,side*(.13+j*.013),1.08-j*.131,-.269,.135,.082,.081);
    }
  }
  mesh(actor,oval,primary,0,1.80,.01,.28,.38,.26);
  mesh(actor,oval,satin,0,1.76,-.173,.215,.277,.124);
  const jaw=armorPlate([[-.19,.12],[-.12,.18],[.12,.18],[.19,.12],[.16,-.035],[.09,-.10],[-.09,-.10],[-.16,-.035]],.037);
  mesh(actor,jaw,satin,0,1.69,-.289);
  mesh(actor,oval,dark,0,1.645,-.331,.079,.018,.022);
  mesh(actor,oval,satin,0,1.77,-.317,.036,.072,.057);
  for(const side of [-1,1]){
    mesh(actor,brow,dark,side*.099,1.854,-.313,side,1,1);
    mesh(actor,oval,eye,side*.098,1.853,-.326,.079,.021,.020).rotation.z=side*.22;
    mesh(actor,oval,metal,side*.254,1.777,-.081,.042,.12,.084);
  }
  const crest=armorPlate([[-.088,-.30],[-.105,.033],[-.03,.24],[.035,.22],[.093,.037],[.079,-.19]],.04);
  for(let i=0;i<9;i++){
    const x=(i-4)*.068;
    const crown=mesh(actor,crest,gold?(i%2?metal:satin):(i===4?metal:dark),
      x,2.06-Math.abs(x)*.33,gold?-.11:.10,.71,1.02-Math.abs(x)*.49,.94);
    crown.rotation.set(gold?-.11:.40+(i%2)*.14,-x*.8,-x*(gold?2.8:2.0));
  }
  if(gold){
    mesh(actor,rivet,accent,0,1.946,-.329,1.55,2.24,.51);
    mesh(actor,rivet,accent,0,1.345,-.413,2.19,1.49,.50);
    const guard=armorPlate([[-.47,-.07],[-.39,.02],[-.17,.04],[0,-.10],[.17,.04],[.39,.02],[.47,-.07],[0,-.26]]);
    mesh(actor,guard,metal,0,.73,-.25);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++) mesh(actor,rivet,accent,side*(.46+i*.081),1.44-i*.047,-.27,1,.70,.75);
    }
  }else{
    const scarf=armorPlate([[-.13,.11],[.20,.09],[.52,-.038],[.72,-.19],[.41,-.16],[.12,-.11],[-.12,-.03]],.025);
    mesh(actor,scarf,accent,.14,1.55,.13).rotation.set(.26,.76,.22);
    mesh(actor,new T.TorusGeometry(.285,.039,8,29),accent,0,1.58,0).rotation.x=Math.PI/2;
    mesh(actor,rivet,metal,0,1.94,-.291,1.2,1.35,.55);
  }
  return {actor,primary,band:metal,oval};
}
