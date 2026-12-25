import * as T from 'three';
import {joint,piece,loft} from './character-mesh.js';
import {vfxTexture} from './vfx-textures.js';

const gold=0xffc03c, coffee=0x48291b;
const {smoothstep,lerp}=T.MathUtils;
// A continuous silhouette from the underside of the belly to the crown.
// Each profile point stores half width, elevation and forward offset.
const profile=new T.CatmullRomCurve3([
  [0,.65,0],[.31,.70,.01],[.52,.87,.02],[.61,1.13,.025],
  [.58,1.36,.02],[.47,1.66,-.015],[.345,1.95,-.014],
  [.285,2.09,.04],[.275,2.20,.096],[.21,2.33,.105],[.11,2.39,.10],[0,2.405,.10]
].map(p=>new T.Vector3(...p))).getPoints(96);
const sections=profile.map(({x,y,z})=>[y,Math.max(.001,x),Math.max(.001,x*.91),z]);

function paint(geometry,color){
  const attr=geometry.getAttribute('position');
  const colors=new Float32Array(3*attr.count);
  const tint=new T.Color(color);
  for(let i=0;i<attr.count;i++) tint.toArray(colors,3*i);
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  return geometry;
}

function skin(){
  const g=paint(loft(sections,112),gold);
  const {position:p,color}=g.attributes;
  const shade=new T.Color(0xe79023),cream=new T.Color(0xffe1a3),c=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const bib=Math.hypot(x/.486,(y-1.31)/.428);
    c.setHex(gold).lerp(shade,.48*(1-smoothstep(y,.68,1.5)));
    if(z>.16) c.lerp(cream,1-smoothstep(bib,.94,1.035));
    color.setXYZ(i,c.r,c.g,c.b);
  }
  return g;
}

// Wrap the mouth over the same curved surface as the cheeks.
function cheek(x,y){
  let i=sections.length-1;
  while(i>1&&sections[i-1][0]>y) i--;
  const a=sections[i-1],b=sections[i],t=(y-a[0])/(b[0]-a[0]);
  return lerp(a[3],b[3],t)+.91*Math.sqrt(Math.max(0,lerp(a[1],b[1],t)**2-x*x));
}

export function createMilkFrog(type){
  const root=new T.Group();
  root.name='enemy-milkFrog';
  root.scale.setScalar(type.scale);
  const base=joint(root),body=joint(base,0,.88,0),form=joint(body,0,-.88,0);
  body.name='waddle';
  const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.65,side:T.DoubleSide});
  // Preserve the dark facial features and extremities under the gold targeting glow.
  const detail=shell.clone();
  piece(form,skin(),shell).name='pear';
  function oval(parent,color,x,y,z,a,b,c){
    const part=piece(parent,paint(new T.SphereGeometry(1,24,16),color),shell,x,y,z);
    part.scale.set(a,b,c);
    return part;
  }
  function curve(parent,color,radius,points){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return piece(parent,paint(new T.TubeGeometry(path,20,radius,12),color),shell);
  }

  // Independent lip and tongue rows allow the corners to lift before the jaw opens.
  const mouthGeometry=new T.PlaneGeometry(1,1,40,16);
  paint(mouthGeometry,0x421422);
  const {position:lip,color:lipColor}=mouthGeometry.attributes;
  const tint=new T.Color();
  for(let i=0;i<lip.count;i++){
    const row=Math.floor(i/41);
    tint.setHex(row>=11?0xff7780:row===10?0xbd364e:0x300d1b);
    lipColor.setXYZ(i,tint.r,tint.g,tint.b);
  }
  const mouth=piece(form,mouthGeometry,detail);
  mouth.name='laugh';
  function smile(open){
    for(let i=0;i<lip.count;i++){
      const u=(i%41)/20-1,row=Math.floor(i/41);
      const tongue=.64+.34*u*u;
      const v=row<11?tongue*row/11:lerp(tongue,1,(row-11)/5);
      const x=u*(.124+.099*open);
      const y=2.14+open*(.024+.041*u*u)-(.013+.184*open)*Math.sqrt(1-u*u)*v;
      lip.setXYZ(i,x,y,cheek(x,y)+.005);
    }
    lip.needsUpdate=true;
  }

  const limbs=[];
  for(const s of [-1,1]){
    const eye=joint(form,s*.145,2.26,.264);
    eye.rotation.y=s*.57;
    const globe=joint(eye);
    oval(globe,0x82bd82,0,0,0,.079,.078,.067);
    oval(globe,0x180f14,-s*.009,0,.053,.046,.045,.028);
    oval(globe,0xfff5de,-.016,.018,.079,.009,.009,.006);
    globe.children.forEach(part=>part.material=detail);
    const lid=curve(eye,0x492817,.009,[[-.056,-.014,.038],[0,.012,.036],[.056,-.014,.029]]);
    lid.material=detail;
    const arm=joint(form,s*.354,1.71,.005);
    curve(arm,gold,.116,[[0,0,0],[s*.093,-.128,.112],[s*.10,-.275,.281],
      [s*.008,-.352,.431],[-s*.102,-.39,.49]]);
    oval(arm,gold,0,0,0,.117,.117,.117);
    oval(arm,gold,-s*.102,-.39,.49,.11,.108,.10);
    const hand=joint(arm,-s*.168,-.408,.565);
    hand.rotation.y=s*.32;
    oval(hand,coffee,0,0,0,.111,.109,.062);
    for(let k=-1;k<=1;k++){
      const finger=oval(hand,coffee,-s*.071,k*.054,.033,.093,.031,.034);
      finger.rotation.z=s*k*.11;
    }
    oval(hand,coffee,-s*.036,.092,.011,.076,.035,.039).rotation.z=-s*.66;

    hand.children.forEach(part=>part.material=detail);
    const leg=joint(base,s*.224,.83,0);
    leg.name='leg'+s;
    piece(leg,paint(loft([[-.78,.049,.047],[-.68,.063,.066],[-.50,.117,.121],
      [-.34,.163,.165],[-.17,.179,.177],[0,.154,.145]],28),gold),shell);
    const foot=joint(base,s*.224,0,0);
    foot.name='foot'+s;
    // Low, tapered instep with a flat sole and three short rounded toes.
    piece(foot,paint(loft([[0,.084,.119,.055],[.018,.111,.143,.057],
      [.045,.105,.137,.055],[.069,.077,.097,.028],[.098,.054,.054,0]],32),coffee),detail);
    for(let k=-1;k<=1;k++){
      oval(foot,coffee,k*.065,.033,.169-.015*Math.abs(k),.042,.033,.064).material=detail;
    }
    limbs.push({s,arm,globe,lid,leg,foot});
  }

  const aura=new T.Sprite(new T.SpriteMaterial({map:vfxTexture('flash'),color:0xffe59e,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.2}));
  form.add(aura);
  aura.position.set(0,1.57,.442);
  aura.scale.setScalar(.35);
  let released=-Infinity,recoil=0;
  function draw(time,moving,windup,floor=root.position.y-type.height,phase=1){
    base.position.y=(floor-root.position.y)/type.scale;
    const age=time-released;
    const attack=Math.max(smoothstep(windup,.25,1),1-smoothstep(age,.28,.72));
    const beat=age<.72?age:windup-1;
    const laugh=attack*(.76+.24*Math.cos(beat*31));
    const walk=Math.min(1,moving)*(1-attack);
    const cycle=time*(phase===2?11:8.6);
    const sway=Math.sin(cycle)*walk;
    // Fold forward at the hips, shifting weight back over the planted feet.
    const bend=.34*attack+.21*laugh;
    body.rotation.set(bend+.06*Math.sin(windup*Math.PI)-.13*recoil,
      sway*.084,sway*.115+.052*attack*Math.sin(beat*17));
    body.position.x=-sway*.067;
    body.position.y=.88+.04*Math.abs(sway)-.04*laugh;
    body.position.z=-.27*bend;
    body.scale.y=1+.009*Math.sin(time*3)-.053*laugh;
    body.scale.x=1+.03*attack*Math.sin(beat*31);
    smile(laugh);
    for(const {s,arm,globe,lid,leg,foot} of limbs){
      const stride=sway*s,lift=Math.max(0,s*Math.cos(cycle))*walk;
      foot.position.y=.15*lift;
      foot.position.z=.264*stride;
      const drop=leg.position.y-foot.position.y;
      leg.rotation.x=-Math.atan2(foot.position.z,drop);
      leg.scale.y=Math.hypot(drop,foot.position.z)/.83;
      foot.rotation.y=s*.16;
      arm.rotation.x=.075*stride+.046*laugh;
      arm.rotation.z=s*(-.072*attack+.019*attack*Math.sin(beat*31)+.03*stride);
      globe.scale.y=Math.max(.06,1-attack*1.65);
      globe.visible=attack<.54;
      lid.visible=!globe.visible;
    }
  }
  draw(0,0,0);
  return {root,shell,aura,draw,mouthOrigin(){
    const middle=Math.floor(lip.count/2);
    return mouth.localToWorld(new T.Vector3().fromBufferAttribute(lip,middle));
  },impact(power){
    recoil=power;
    detail.emissive.setHex(0xffffff);
    detail.emissiveIntensity=power*2.9;
  },release(time){released=time;}};
}
