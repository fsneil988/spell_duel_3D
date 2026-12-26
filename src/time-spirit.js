import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {joint,loft,piece} from './character-mesh.js';
import {ring,part} from './set-art.js';

const gold=0xf5ae35,light=0xffd16b,bronze=0x99531b,steel=0x8393ae;
const dark=0x37415b,ink=0x171426,jade=0x55c73d;
const V=T.Vector3;

// Bake the rigid details into one vertex-coloured mesh per moving joint.
function sculpt(parent,build){
  const parts=[];
  function add(color,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const g=geo.index?geo.toNonIndexed():geo;
    g.deleteAttribute('uv');
    const tint=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(g);
  }
  function oval(c,x,y,z,w,h,d,rz=0,rx=0){
    add(c,new T.SphereGeometry(1,16,12).scale(w,h,d),x,y,z,rx,0,rz);
  }
  function rod(c,a,b,r,tip=r){
    const start=new V(...a),end=new V(...b),axis=end.clone().sub(start);
    const g=new T.CylinderGeometry(tip,r,axis.length(),14);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
    add(c,g,...start.lerp(end,.5).toArray());
  }
  function heart(x,y,z,size){
    const shape=new T.Shape();
    shape.moveTo(0,.48);
    shape.bezierCurveTo(-.63,1.4,-1.46,.56,-.68,-.18);
    shape.lineTo(0,-.88);
    shape.lineTo(.68,-.18);
    shape.bezierCurveTo(1.46,.56,.63,1.4,0,.48);
    const g=new T.ExtrudeGeometry(shape,{depth:.22,bevelSize:.09,bevelThickness:.12,bevelSegments:3,curveSegments:9});
    add(jade,g.scale(size,size,size),x,y,z);
  }
  function ribbed(points,r,count){
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    add(bronze,new T.TubeGeometry(curve,count*2,r*.94,12));
    for(let i=0;i<count;i++){
      const a=curve.getPointAt((i+.045)/count),b=curve.getPointAt((i+.955)/count);
      rod(gold,a.toArray(),b.toArray(),r,r*1.035);
    }
  }
  build({add,oval,rod,heart,ribbed});
  piece(parent,mergeGeometries(parts),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.34,roughness:.36,side:T.DoubleSide
  }));
}

function helmet({add,oval,rod,heart}){
  add(steel,loft([[-.226,.058,.071,.05],[-.177,.102,.114,.034],
    [-.073,.135,.145,.018],[.08,.15,.157],[.17,.128,.133]],24));
  // Fold the brow into a sharp central ridge and leave two slanted eye slits.
  const ridge=[0,.046,.246],tip=[0,-.104,.224],crown=[0,.236,.065];
  const faces=[];
  for(const s of [-1,1]){
    const rear=[s*.155,.236,-.125],peak=[s*.166,.225,.113];
    const temple=[s*.142,.003,.119],cheek=[s*.13,-.074,.106],back=[s*.138,-.046,-.132];
    const a=[s*.027,-.038,.205],b=[s*.113,-.006,.154],c=[s*.065,-.069,.182];
    faces.push(crown,peak,ridge, crown,rear,peak,peak,temple,ridge,
      ridge,temple,b,ridge,b,a,ridge,a,tip,tip,a,c,tip,c,cheek,c,b,cheek,
      cheek,b,temple,peak,rear,back,peak,back,temple,temple,back,cheek);
    oval(ink,s*.069,-.04,.158,.062,.032,.029,s*.31);
    oval(0xffefc3,s*.069,-.041,.17,.043,.019,.022,s*.33);
    oval(ink,s*.067,-.041,.19,.011,.015,.006);
    oval(gold,s*.146,-.038,-.046,.043,.039,.044);
    rod(dark,[s*.105,-.079,.109],[s*.041,-.155,.148],.015,.003);
  }
  faces.push([-.155,.236,-.125],[.155,.236,-.125],crown);
  const mask=new T.BufferGeometry();
  mask.setAttribute('position',new T.Float32BufferAttribute(faces.flat(),3));
  mask.computeVertexNormals();
  add(light,mask);
  add(gold,loft([[-.096,.112,.083,-.073],[.13,.166,.126,-.048],[.236,.155,.092,-.037]],20));
  oval(ink,0,-.126,.154,.05,.008,.008);
  oval(steel,0,-.14,.154,.036,.011,.009);
  heart(0,-.181,.15,.043);
}

function torso({add,oval,rod,heart,ribbed}){
  add(dark,loft([[-.09,.23,.152],[.14,.204,.144],[.43,.326,.17],
    [.66,.453,.203],[.811,.451,.175],[.936,.159,.112]],24));
  rod(dark,[0,.81,0],[0,1.092,0],.176,.114);
  oval(gold,0,-.054,0,.29,.165,.208);
  for(const s of [-1,1]){
    oval(steel,s*.287,.516,-.043,.14,.32,.152,-s*.32);
    oval(gold,s*.196,.705,.137,.241,.177,.159,-s*.12);
    oval(0xffbf4c,s*.147,.538,.146,.174,.093,.104,-s*.12);
    for(let j=0;j<3;j++)
      oval(j===1?gold:0xe69b2b,s*.077,.395-j*.118,.158,.079,.102,.088);
    oval(light,s*.296,-.037,0,.104,.196,.212,s*.52);
    ribbed([[s*.145,.048,.16],[s*.26,.42,.216],[s*.342,.71,.244],
      [s*.295,.943,.069],[s*.282,.895,-.171],[s*.33,.526,-.216],[s*.154,.052,-.153]],.078,26);
    rod(bronze,[s*.37,.43,-.202],[s*.37,.815,-.202],.086);
    rod(gold,[s*.37,.44,-.202],[s*.37,.75,-.202],.094);
    rod(jade,[s*.37,.683,-.202],[s*.37,.732,-.202],.098);
  }
  ribbed(Array.from({length:17},(_,i)=>[.254*Math.sin(i*Math.PI/8),.062,.218*Math.cos(i*Math.PI/8)]),.04,28);
  heart(0,.062,.255,.074);
  heart(0,-.084,.203,.096);
  heart(0,.656,-.21,.097);
}

function leg({add,oval,rod,heart,ribbed}){
  add(gold,loft([[-.788,.112,.12,.036],[-.686,.149,.141,.051],[-.43,.194,.183,.048],
    [-.258,.19,.179,.015],[-.117,.156,.143],[-.043,.11,.107]],24));
  oval(dark,0,-.81,.035,.129,.137,.123);
  oval(steel,0,-1.032,-.018,.137,.256,.165);
  add(gold,loft([[-1.506,.138,.136,.074],[-1.415,.083,.103,.041],[-1.27,.099,.112,.026],
    [-1.061,.152,.156,.053],[-.952,.151,.16,.051],[-.883,.099,.112,.037]],20));
  rod(bronze,[-.149,-.81,.04],[.149,-.81,.04],.071);
  rod(0x388737,[0,-.603,.194],[0,-1.041,.21],.03);
  heart(0,-.807,.207,.112);
  heart(0,-1.424,.165,.047);
  oval(bronze,0,-1.523,.07,.097,.107,.124);
  ribbed([[0,-1.492,.087],[0,-1.576,.183],[0,-1.646,.337],[0,-1.622,.432]],.079,7);
  oval(gold,0,-1.616,.422,.077,.062,.102,0,.24);
}

function arm({oval,rod,ribbed},s){
  const pointing=s<0;
  const elbow=[s*.156,pointing?-.126:-.425,pointing?.388:.04];
  const fist=[s*(pointing?.162:.259),pointing?.012:-.284,pointing?.839:.472];
  oval(dark,0,0,0,.184,.179,.188);
  oval(gold,s*.04,.034,0,.176,.179,.171);
  rod(steel,[0,0,0],elbow,.133,.089);
  oval(dark,...elbow,.115,.114,.11);
  const point=t=>new V(...elbow).lerp(new V(...fist),t).toArray();
  rod(gold,elbow,point(.77),.153,.118);
  rod(light,point(.66),point(.75),.136,.133);
  ribbed([point(.76),point(.86),fist],.085,4);
  const [x,y,z]=fist;
  oval(steel,x,y,z,.119,.112,.091);
  for(let i=0;i<4;i++){
    const yy=y+.075-i*.049;
    oval(steel,x,yy,z+.054,.094,.031,.071);
    oval(light,x+s*.064,yy,z+.09,.029,.029,.029);
  }
  oval(steel,x-s*.078,y+.06,z+.026,.047,.047,.088);
  if(pointing){
    rod(steel,[x,y+.071,z+.065],[x+.071,y+.083,z+.291],.034,.027);
    oval(steel,x+.071,y+.083,z+.29,.027,.027,.033);
  }
}

export function timeSpirit(root){
  root.name='time-spirit';
  const figure=joint(root);
  figure.scale.setScalar(.71);
  const chest=joint(figure,0,1.78,0);
  sculpt(chest,torso);
  const head=joint(chest,0,1.126,.054);
  sculpt(head,helmet);
  for(const s of [-1,1]){
    const thigh=joint(figure,s*.194,1.78,0);
    thigh.rotation.set(s*.163,0,s*.174);
    sculpt(thigh,leg);
    const shoulder=joint(chest,s*.438,.763,0);
    shoulder.rotation.y=-s*.12;
    sculpt(shoulder,tools=>arm(tools,s));
  }
  const dial=ring(root,1.16,0xffd45b);
  dial.rotation.x=0;
  dial.position.set(0,1.42,-.39);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    part(dial,new T.BoxGeometry(.046,.19,.05),0xffdb62,Math.sin(a),Math.cos(a),0,true).rotation.z=-a;
  }
  return {dial,animate(t){
    figure.position.y=.043*Math.sin(t*3);
    chest.rotation.y=.13+.045*Math.sin(t*2);
    head.rotation.y=-chest.rotation.y;
    head.rotation.x=.057+.033*Math.sin(t*3);
    dial.rotation.z=t*2;
  }};
}
