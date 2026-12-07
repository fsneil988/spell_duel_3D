import {armorPlate,sculptStand} from './stand-models.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const standArrowTiming={
  platinum:{beats:[.34,.46,.58,.70,.82,.94,1.13],reach:4.8,end:1.82},
  requiem:{capture:.45,reset:1.09,finish:1.34,end:2.22,reach:12},
  sagittarius:{launch:.73,flight:.57,end:2.16,reach:29}
};
const smooth=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
const tau=Math.PI*2;

function flare(parent,map,color){
  const item=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,
    transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  parent.add(item);
  return item;
}

function part(group,geometry,material,x,y,z,w=1,h=1,d=1){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  group.add(mesh);
  return mesh;
}

function effectSheet(group,color,shape){
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{color:{value:new T.Color(color)},shape:{value:shape},alpha:{value:0},age:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform vec3 color;uniform float shape,alpha,age;
      float band(float x,float w){return exp(-abs(x)/w);}
      float h(float x){return fract(sin(x*125.13)*43758.545);}
      void main(){
        float r=length(p),ang=atan(p.y,p.x+.00001),k=(ang+3.14159)*18.;
        float seed=h(floor(k)),q=fract(k)-.5;
        float streak=band(q,.07+seed*.09)*smoothstep(.18+seed*.31,.60,r);
        float sweep=band(r-(.63+sin(ang*17.+age*13.)*.028),.053);
        float spark=band(p.y,.042)*band(p.x,.51)+band(p.x,.041)*band(p.y,.61);
        float falloff=1.-smoothstep(.72,1.,r);
        float energy=shape<.5?streak*(.51+seed*.49)+sweep*.09:
          shape<1.5?sweep*.85+streak*.47+spark*.48:spark*.91+streak*.54+band(r,.30)*.35;
        vec3 tint=mix(color,vec3(.95,.985,1.),clamp(sweep*.51+spark*.6,0.,1.));
        gl_FragColor=vec4(tint,clamp(energy*falloff*alpha,0.,1.));
        #include <colorspace_fragment>
      }`
  }));
  group.add(mesh);
  return mesh;
}

function paint(mesh,t,alpha){
  mesh.visible=alpha>.008;
  mesh.material.uniforms.age.value=t;
  mesh.material.uniforms.alpha.value=alpha;
}

function fist(parent,oval,primary,band){
  const hand=new T.Group();
  parent.add(hand);
  part(hand,oval,primary,0,0,.035,.31,.25,.34);
  for(let i=0;i<4;i++){
    part(hand,oval,band,(i-1.5)*.14,.077,-.218,.087,.113,.129);
  }
  part(hand,oval,primary,.228,-.097,-.143,.12,.14,.16);
  return hand;
}

function platinumArt(group){
  const {beats,reach,end}=standArrowTiming.platinum;
  const {actor,oval,primary,band}=sculptStand(group,false);
  const fists=beats.map(()=>fist(group,oval,primary,band));
  const arms=beats.map(()=>part(group,new T.CylinderGeometry(.145,.205,1,12),primary,0,0,0));
  const strikes=beats.map(()=>flare(group,'spark',0xc6f2ff));
  const aura=flare(group,'magic',0xb686ff);
  const vortex=effectSheet(group,0x789dff,0),shock=effectSheet(group,0x9bc7ff,1);
  vortex.rotation.y=Math.PI/3;
  shock.rotation.x=-Math.PI/2;
  const dust=Array.from({length:24},()=>flare(group,'trace',0x8cbfff));
  return t=>{
    const distance=group.userData.standReach??reach;
    const alive=envelope(t,.03,.23,1.25,end-.09);
    actor.visible=alive>.01;
    const finale=envelope(t,1.085,1.152,1.21,1.49);
    actor.position.set(-.48,alive*.39,-.28-finale*.45);
    actor.rotation.x=-finale*.21;
    actor.scale.setScalar(.68+alive*.64);
    actor.rotation.y=.13-.20*Math.sin(t*22)*alive;
    primary.emissiveIntensity=.19+alive*.48;
    aura.position.set(-.45,1.2,-.31);
    aura.scale.set(3.4,3.88,1);
    aura.material.opacity=alive*.33;
    vortex.position.set(0,1.59,-distance*.76);
    vortex.scale.set(8.1,6.15,1);
    paint(vortex,t,alive*.61+finale*.55);
    shock.position.set(0,.13,-distance);
    shock.scale.setScalar(2.2+smooth(t,1.11,1.44)*7.5);
    paint(shock,t,finale*1.22);
    for(const [i,hand] of fists.entries()){
      const age=t-beats[i],side=i%2?1:-1,last=i===beats.length-1;
      const drive=smooth(age,last?-.19:-.14,.015);
      const z=T.MathUtils.lerp(-.53,-distance,drive);
      const x=side*(.56-.31*drive);
      const y=1.76+(i%3-1)*.19+(last?.16:0);
      hand.visible=age>=-.19&&age<(last?.18:.133);
      hand.position.set(x,y,z);
      hand.rotation.set(-.16,0,side*.32);
      hand.scale.setScalar(last?1.19+drive*.69:.74+drive*.55);
      const arm=arms[i];
      arm.visible=hand.visible;
      arm.rotation.x=Math.PI/2;
      arm.position.set(x,y,(z-.62)*.5);
      arm.scale.set(.92,Math.max(.22,-z-.34),.94);
      strikes[i].position.set(x,y,-distance);
      strikes[i].scale.setScalar(last?3.58:1.88);
      strikes[i].material.opacity=envelope(age,-.022,.023,.046,.16)*.87;
    }
    for(const [i,line] of dust.entries()){
      const phase=(i*.618034+t*4.6)%1;
      const a=i*2.39996;
      line.position.set(Math.cos(a)*(.52+phase*.64),1.47+Math.sin(a)*.73,-phase*distance);
      line.scale.set(.26+phase*.82,.078,1);
      line.material.rotation=.12*Math.sin(a);
      line.material.opacity=alive*(1-phase)*.49;
    }
  };
}

function requiemArt(group,spell){
  const {capture,reset,finish,end}=standArrowTiming.requiem;
  const {actor,primary}=sculptStand(group,true);
  const halo=flare(group,'flash',0xffe6a0);
  const lens=effectSheet(group,0xb6ccff,0),floor=effectSheet(group,0xffd17d,1);
  lens.rotation.y=.72;
  floor.rotation.x=-Math.PI/2;
  const snaps=Array.from({length:9},()=>flare(group,'spark',0xffe7b4));
  const paths=Array.from({length:30},(_,i)=>flare(group,i%4?'trace':'magic',i%3?0xb3d4ff:0xf4d885));
  const echoRings=Array.from({length:3},()=>part(group,new T.TorusGeometry(1,.015,6,70),
    new T.MeshBasicMaterial({color:0xd2e8ff,transparent:true,opacity:0,depthWrite:false,
      blending:T.AdditiveBlending}),0,0,0));
  const ringMaterial=new T.MeshBasicMaterial({color:0xd4deff,transparent:true,opacity:0,
    depthWrite:false,blending:T.AdditiveBlending});
  const ring=part(group,new T.TorusGeometry(1,.019,7,72),ringMaterial,0,.07,0);
  ring.rotation.x=-Math.PI/2;
  return t=>{
    const active=envelope(t,.10,capture,finish+.21,end);
    const reversal=envelope(t,reset-.25,reset,finish+.045,1.66);
    const voidBurst=envelope(t,reset-.025,reset+.04,finish+.047,1.78);
    lens.position.set(0,1.22,-.8);
    lens.scale.set(2.5+(1-reversal)*5.1,5.7,1);
    paint(lens,t,voidBurst*1.08);
    const orbit=group.userData.requiemEchoes?.[0];
    floor.position.set(orbit?.x??0,.11,orbit?.z??0);
    floor.scale.setScalar(spell.range*(1.19-reversal*.78));
    paint(floor,t,active*.55+voidBurst*.73);
    actor.visible=active>.01;
    actor.position.set(0,active*.39,1.0);
    actor.scale.setScalar(.79+1.06*active);
    primary.emissiveIntensity=.23+active*.52+reversal*.49;
    halo.position.set(0,2.51,1.26);
    halo.scale.setScalar(2.0+reversal*3.4);
    halo.material.opacity=active*.52;
    ring.scale.setScalar(spell.range*(.24+.76*smooth(t,capture-.18,capture+.42))*(1-.80*reversal));
    ringMaterial.opacity=active*.68;
    for(const [index,rim] of echoRings.entries()){
      const at=reset-.31+index*.115;
      const shrink=smooth(t,at,at+.39);
      rim.rotation.set(-Math.PI/2+index*.18,index*.31,t*.63);
      rim.position.y=.35+index*.61;
      rim.scale.setScalar(spell.range*(1.13-shrink*1.04));
      rim.material.opacity=envelope(t,at-.035,at+.067,at+.20,at+.40)*.83;
    }
    const echoes=group.userData.requiemEchoes??[];
    for(const [i,flash] of snaps.entries()){
      const at=echoes[i];
      flash.material.opacity=at?envelope(t,reset-.021,reset+.044,finish+.035,1.65)*.90:0;
      if(at) flash.position.set(at.x,1.31,at.z);
      flash.scale.setScalar(1.1+reversal*1.16);
    }
    for(const [i,line] of paths.entries()){
      const a=i*2.39996;
      const phase=(i*.618034+(t<reset?-t:t)*.86+2)%1;
      const r=spell.range*(.18+phase*.82)*(1-reversal*.78);
      line.position.set(Math.cos(a)*r,.45+phase*2.41,Math.sin(a)*r);
      line.scale.set(.22+phase*.65,.096+phase*.16,1);
      line.material.rotation=a+(t<reset?0:Math.PI);
      line.material.opacity=active*(.28+phase*.43)+reversal*.23;
    }
  };
}

function sagittariusArt(group){
  const {launch,flight,end,reach}=standArrowTiming.sagittarius;
  const gold=new T.MeshStandardMaterial({color:0xffd06b,emissive:0xffa62a,emissiveIntensity:.73,
    metalness:.31,roughness:.31});
  const bow=new T.Group();
  group.add(bow);
  bow.position.set(.35,1.55,-.51);
  const insignia=new T.Group();
  group.add(insignia);
  const feather=armorPlate([[-.047,0],[.075,.036],[.30,.58],[.18,.62],[.04,.46],[-.10,.13]],.024);
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const vane=part(insignia,feather,gold,side*(.21+i*.139),.45+i*.083,.04+i*.019,
        side*(1+i*.09),1+i*.15,.62);
      vane.rotation.z=-side*(.41+i*.12);
    }
  }
  const releaseWave=effectSheet(group,0xffc65c,1),hitStar=effectSheet(group,0xffda86,2);
  releaseWave.rotation.x=-Math.PI/2;
  hitStar.rotation.y=.78;
  const paleGold=new T.MeshStandardMaterial({color:0xffedaa,emissive:0xffb629,emissiveIntensity:.41,
    metalness:.52,roughness:.27});
  const bronze=new T.MeshStandardMaterial({color:0x92541d,emissive:0xb16017,emissiveIntensity:.16,
    metalness:.60,roughness:.40});
  const grip=new T.Group();
  bow.add(grip);
  grip.position.z=-.44;
  part(grip,new T.CylinderGeometry(.107,.119,.52,12),bronze,0,0,0);
  const collars=new T.TorusGeometry(.111,.024,7,18);
  for(let i=0;i<7;i++){
    part(grip,collars,i%2?paleGold:gold,0,-.23+i*.077,0).rotation.x=Math.PI/2;
  }
  const limb=armorPlate([[.41,.14],[.50,.33],[.50,.64],[.38,.91],[.19,1.12],
    [-.07,1.34],[-.23,1.51],[-.29,1.40],[-.14,1.17],[.02,1.04],
    [.14,.85],[.22,.66],[.25,.37],[.33,.16]],.17);
  const ridge=armorPlate([[.36,.20],[.44,.36],[.43,.67],[.27,.96],[.03,1.19],
    [-.22,1.45],[-.16,1.31],[.10,1.06],[.22,.82],[.34,.59],[.31,.34]],.048);
  const plate=armorPlate([[.32,.13],[.63,.20],[.59,.40],[.48,.53],[.29,.42],[.22,.25]],.19);
  const boss=new T.OctahedronGeometry(.13);
  const inlay=new T.OctahedronGeometry(.088);
  const limbs=[];
  for(const side of [-1,1]){
    const assembly=new T.Group();
    bow.add(assembly);
    assembly.scale.y=side;
    limbs.push(assembly);
    part(assembly,limb,gold,-.095,0,0).rotation.y=Math.PI/2;
    part(assembly,ridge,paleGold,.094,0,0).rotation.y=Math.PI/2;
    part(assembly,plate,bronze,-.096,0,-.012).rotation.y=Math.PI/2;
    part(assembly,boss,paleGold,.112,.29,-.404,1,1.30,.83);
    part(assembly,inlay,bronze,.136,.67,-.35,.71,1.34,.53);
    part(assembly,inlay,paleGold,.117,.95,-.20,.77,1.21,.59);
    part(assembly,inlay,paleGold,.02,1.36,.19,.73,1.19,.72);
  }
  const stringPositions=new T.BufferAttribute(new Float32Array(9),3).setUsage(T.DynamicDrawUsage);
  const stringGeom=new T.BufferGeometry().setAttribute('position',stringPositions);
  const string=new T.Line(stringGeom,new T.LineBasicMaterial({color:0xffeac3}));
  string.frustumCulled=false;
  bow.add(string);
  const arrow=new T.Group();
  group.add(arrow);
  const shaft=part(arrow,new T.CylinderGeometry(.032,.044,1.95,9),gold,0,0,.54);
  shaft.rotation.x=Math.PI/2;
  const tip=part(arrow,new T.ConeGeometry(.156,.46,4),gold,0,0,-.59);
  tip.rotation.x=-Math.PI/2;
  const plume=new T.ConeGeometry(.108,.50,3);
  for(let i=0;i<3;i++){
    const fin=part(arrow,plume,gold,Math.cos(i*tau/3)*.077,Math.sin(i*tau/3)*.077,1.40);
    fin.rotation.set(-Math.PI/2,0,i*tau/3);
  }
  const burst=flare(group,'spark',0xffe49c);
  const streakGeometry=new T.BufferGeometry();
  const streakVertices=new T.BufferAttribute(new Float32Array(12*6),3).setUsage(T.DynamicDrawUsage);
  streakGeometry.setAttribute('position',streakVertices);
  const streak=new T.LineSegments(streakGeometry,new T.LineBasicMaterial({color:0xffd77b,
    transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  streak.frustumCulled=false;
  group.add(streak);
  const bowSpark=flare(group,'spark',0xffecae);
  const chargeRays=effectSheet(group,0xfcc160,0);
  chargeRays.rotation.y=.82;
  const arrowHead=effectSheet(group,0xffecc1,2);
  arrowHead.rotation.y=.70;
  const shards=Array.from({length:28},(_,i)=>flare(group,i%3?'trace':'spark',i%4?0xffc769:0xfff5d6));
  const tail=Array.from({length:18},(_,i)=>flare(group,i%4?'trace':'spark',0xffdd7d));
  const tracer=new T.PointLight(0xffc857,0,8);
  group.add(tracer);
  return t=>{
    const stop=group.userData.arrowStop??reach;
    const contact=group.userData.arrowImpact;
    const charge=smooth(t,0,launch-.05);
    const progress=T.MathUtils.clamp((t-launch)/flight,0,1);
    const distance=Math.min(stop,progress*reach);
    const age=contact?t-contact.at:-1;
    const drawGlow=envelope(t,.18,.66,launch+.045,launch+.25);
    insignia.visible=drawGlow>.015;
    insignia.position.set(0,.86,.12);
    insignia.rotation.y=.41;
    insignia.scale.setScalar(.27+drawGlow*.89);
    releaseWave.position.set(0,.13,-.44);
    releaseWave.scale.setScalar(1.1+smooth(t,launch,launch+.41)*9.8);
    paint(releaseWave,t,envelope(t,launch-.03,launch+.05,launch+.10,launch+.48)*1.09);
    hitStar.position.set(0,1.21,-(contact?.distance??stop));
    hitStar.scale.setScalar(2.35+smooth(age,0,.19)*8.2);
    paint(hitStar,t,envelope(age,0,.028,.067,.38)*1.42);
    bowSpark.position.set(.35,1.51,-.82);
    bowSpark.scale.set(1.25+charge*1.46,.32+charge*.49,1);
    bowSpark.material.rotation=.19;
    bowSpark.material.opacity=drawGlow*.77;
    chargeRays.position.set(.38,1.40,-.54);
    chargeRays.scale.set(2.7+charge*4.2,2.3+charge*2.9,1);
    paint(chargeRays,t,drawGlow*.74);
    arrowHead.position.set(.30*(1-progress),1.51,-distance-.40);
    arrowHead.scale.setScalar(1.1+progress*1.51);
    paint(arrowHead,t,envelope(t,launch,launch+.055,launch+flight,end-.37)*(age<.015?.97:0));
    for(const [i,piece] of shards.entries()){
      const seed=i*.618034%1,a=i*2.39996;
      const phase=(seed+t*.93)%1;
      const loose=Math.max(0,age);
      const size=age>=0?.55+loose*(4+seed*8):(2.46+seed*.78)*(1-phase);
      const z=age>=0?-(contact.distance)+Math.sin(a)*size*.53:-.52+Math.sin(a)*size*.57;
      piece.position.set(Math.cos(a)*size,1.34+Math.sin(a)*size*.51+loose*(1.5+seed*2.8),z);
      piece.scale.set(.14+seed*.46,.079+seed*.16,1);
      piece.material.rotation=a+phase*.62;
      piece.material.opacity=age>=0?envelope(age,0,.045,.19,.58)*(.55+seed*.42):
        drawGlow*Math.sin(phase*Math.PI)*(.28+seed*.64);
    }
    streak.material.opacity=envelope(t,launch,launch+.055,launch+flight,end-.15)*.85;
    for(let i=0;i<12;i++){
      const seed=i*.618034%1,a=i*2.39996+t*6.2;
      const r=seed*.38;
      const front=Math.max(0,distance-seed*2.65);
      const back=Math.max(0,front-(.55+seed*4.75));
      const x=Math.cos(a)*r,y=Math.sin(a)*r+1.56;
      streakVertices.setXYZ(i*2,x,y,-front);
      streakVertices.setXYZ(i*2+1,x*1.31,1.56+(y-1.56)*1.21,-back);
    }
    streakVertices.needsUpdate=true;
    bow.visible=t<launch+.19;
    bow.scale.setScalar(.53+charge*.47);
    bow.rotation.z=-.28+charge*.17;
    const pull=charge*(1-smooth(t,launch,launch+.12));
    const rebound=t>=launch?Math.sin((t-launch)*87)*Math.exp(-(t-launch)*19)*.057:0;
    for(const limb of limbs) limb.rotation.x=(pull*.066+rebound)*Math.sign(limb.scale.y);
    stringPositions.setXYZ(0,0,-1.40,.27+pull*.092);
    stringPositions.setXYZ(1,0,0,.27+pull*.94+rebound);
    stringPositions.setXYZ(2,0,1.40,.27+pull*.092);
    stringPositions.needsUpdate=true;
    arrow.visible=t<launch+flight+.035&&age<.022;
    arrow.position.set(.35*(1-progress),1.56,-.41+charge*.45*(1-progress)-distance);
    arrow.rotation.z=t>launch?progress*3.8:0;
    tracer.position.copy(arrow.position);
    tracer.intensity=arrow.visible?charge*13:envelope(age,0,.046,.081,.30)*29;
    burst.position.set(0,1.56,-(contact?.distance??stop));
    burst.scale.setScalar(1.05+smooth(age,0,.15)*4.18);
    burst.material.opacity=envelope(age,0,.035,.065,.33)*.92;
    for(const [i,line] of tail.entries()){
      const phase=i/(tail.length-1),r=phase*.49;
      const a=i*2.39996+t*16;
      line.position.set(Math.cos(a)*r,1.56+Math.sin(a)*r,-Math.max(0,distance-phase*6.5));
      line.scale.set(.21+phase*.83,.12+phase*.17,1);
      line.material.rotation=.21*Math.sin(a);
      line.material.opacity=envelope(t,launch,launch+.06,launch+flight,end-.12)*(1-phase)*.81;
    }
  };
}

export const standArrowArt={platinum:platinumArt,requiem:requiemArt,sagittarius:sagittariusArt};

export function standArrowCue(spell,t,group){
  const timing=standArrowTiming[spell.form];
  const impact=group?.userData.arrowImpact?.at??timing.launch+timing.flight;
  const marks=timing.beats??(timing.reset?[timing.reset,timing.finish]:[timing.launch,impact]);
  const shock=Math.max(...marks.map(at=>envelope(t,at-.022,at+.027,at+.048,at+.16)));
  const final=marks.at(-1);
  const climax=envelope(t,final-.032,final+.035,final+.120,final+.37);
  const anticipation=envelope(t,.12,.30,marks[0]-.04,marks[0]+.10);
  return {color:spell.color,
    shadow:envelope(t,.03,.33,final+.057,timing.end)*.42+anticipation*.31,
    flash:Math.max(shock*.29,climax*.58),
    shake:Math.max(shock*.62,climax*1.61),
    fov:-anticipation*3.6+climax*7.0};
}
