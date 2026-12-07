import {extendSpellRange} from './spell-range.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const slashTiming={
  kagura:{beats:[.43,.69,.97],end:1.75,reach:extendSpellRange(5.2)},
  dismantle:{launch:.26,travel:.46,end:1.21,reach:extendSpellRange(17)},
  cleave:{beats:[.39,.50,.63],end:1.19,reach:extendSpellRange(3.1)}
};
const smooth=T.MathUtils.smoothstep;
const span=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));

const vertexShader=`
  varying vec2 v;
  void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader=`
  varying vec2 v;
  uniform float age,mode,alpha,head,tail;
  float hash(float x){return fract(sin(x*127.1)*43758.5453);}
  float bend(float x,float w){return exp(-abs(x)/w);}
  void main(){
    float u=v.x,y=v.y*2.-1.;
    float tip=smoothstep(0.,.11,u)*(1.-smoothstep(.90,1.,u));
    float run=smoothstep(tail,tail+.12,u)*(1.-smoothstep(head-.095,head,u));
    vec3 color;
    float glow;
    if(mode<.5){
      float phase=u*35.-age*8.;
      float cusp=pow(1.-abs(2.*fract(phase)-1.),1.35);
      float split=hash(floor(phase));
      float outline=.49+cusp*(.18+split*.19)+.065*sin(phase*2.7);
      float outer=1.-smoothstep(outline-.02,outline+.033,y);
      float inside=smoothstep(-.67,-.60,y);
      float white=(1.-smoothstep(.12,.23,y))*smoothstep(-.42,-.34,y);
      float gold=(1.-smoothstep(outline-.22,outline-.18,y))*inside;
      float filament=bend(y-.31-.065*sin(phase*3.4),.027);
      color=mix(vec3(.68,.036,.012),vec3(1.,.45,.025),gold);
      color=mix(color,vec3(1.,.96,.65),white);
      color+=vec3(.75,.32,.045)*filament*.48;
      glow=outer*inside*(.70+.30*white);
    }else{
      float lineWidth=(.10+.14*sin(u*3.14159))*(1.+.18*cos(u*42.));
      float white=1.-smoothstep(lineWidth*.6,lineWidth,abs(y));
      float wake=bend(y-.23,.12)*.35+bend(y+.31,.18)*.22;
      float notch=.71+.29*step(.19,hash(floor(u*46.)));
      float shadow=(1.-smoothstep(.34,.60,abs(y)))*.84;
      color=mode<1.5?mix(vec3(.28,.36,.40),vec3(.91,.97,1.),white):vec3(.015,.012,.014);
      glow=mode<1.5?(white+wake)*notch:shadow*notch;
    }
    gl_FragColor=vec4(color,clamp(glow*run*tip*alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

function ribbon(parent,point,mode){
  const positions=[],uv=[],indices=[];
  const segments=100;
  for(let i=0;i<=segments;i++){
    const u=i/segments;
    for(const side of [-1,1]){
      positions.push(...point(u,side));
      uv.push(u,(side+1)*.5);
    }
    const k=i*2;
    if(i) indices.push(k-2,k-1,k,k-1,k+1,k);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
    transparent:true,depthWrite:false,toneMapped:false,
    blending:mode===1?T.AdditiveBlending:T.NormalBlending,
    uniforms:{age:{value:0},mode:{value:mode},alpha:{value:0},head:{value:0},tail:{value:0}}});
  const mesh=new T.Mesh(geometry,material);
  parent.add(mesh);
  return mesh;
}

function draw(mesh,t,opacity,head=1.12,tail=-.12){
  mesh.visible=opacity>.005;
  const u=mesh.material.uniforms;
  u.age.value=t;u.alpha.value=opacity;u.head.value=head;u.tail.value=tail;
}

function glow(group,map,color){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,transparent:true,
    opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(sprite);
  return sprite;
}

function fragments(group,count,color){
  const geometry=new T.TetrahedronGeometry(1);
  const material=new T.MeshBasicMaterial({color});
  return Array.from({length:count},()=>{
    const mesh=new T.Mesh(geometry,material);
    group.add(mesh);
    return mesh;
  });
}

export function animeSlashCue(spell,t){
  const {beats,launch,travel}=slashTiming[spell.form];
  const fire=spell.form==='kagura';
  const marks=beats??[launch,launch+travel];
  const shock=Math.max(...marks.map(at=>span(t,at-.012,at+.020,at+.036,at+.13)));
  return {color:fire?0xff5a21:0xb6c4c9,shadow:fire?span(t,.07,.32,1.03,1.59)*.47:shock*.29,
    flash:shock*(fire?.28:.32),shake:shock*(fire?.83:.73),fov:shock*(fire?1.65:1.28)};
}

function kaguraArt(group){
  const {beats,reach}=slashTiming.kagura;
  const stroke=new T.Group();
  group.add(stroke);
  // One connected, rising stroke with flattened yellow and vermilion bands.
  const flame=ribbon(stroke,(u,side)=>{
    const angle=-.45-u*8.3;
    const radius=1.25+u*.60+side*(.27+u*.31);
    return [Math.cos(angle)*radius,.49+u*.96+Math.sin(angle)*.35+side*.67,
      -u+Math.sin(angle)*.11];
  },0);
  const crest=glow(group,'flash',0xffb04f);
  const embers=Array.from({length:36},(_,i)=>glow(group,i%3?'spark':'trace',i%4?0xff6420:0xffd779));
  const heat=new T.PointLight(0xff6921,0,8);
  group.add(heat);
  return t=>{
    const distance=group.userData.slashReach??reach;
    const first=beats[0],last=beats.at(-1);
    const advance=smooth(t,first-.19,last+.10);
    const intensity=span(t,first-.20,first-.015,last+.13,1.56);
    stroke.scale.z=distance;
    draw(flame,t,intensity,.12+advance*1.03,-.12+smooth(t,.77,1.52)*1.10);
    crest.position.set(Math.cos(-.45-advance*8.3)*1.5,.65+advance*.8,-advance*distance);
    crest.scale.set(2.25,.91,1);
    crest.material.opacity=span(t,last-.045,last+.032,last+.065,last+.27)*.46;
    heat.position.copy(crest.position);
    heat.intensity=intensity*21;
    for(const [i,ember] of embers.entries()){
      const seed=i*.618034%1;
      const phase=(seed+t*1.22)%1;
      const path=Math.max(0,advance-phase*.52);
      const angle=-.45-path*8.3+i*.073;
      const r=1.45+phase*(.62+seed);
      ember.position.set(Math.cos(angle)*r,.48+path*.89+phase*(i%5)*.38,
        -distance*path+Math.sin(angle)*phase*.73);
      ember.material.opacity=intensity*Math.sin(phase*Math.PI)*(.41+seed*.46);
      ember.material.rotation=angle;
      ember.scale.set(.13+seed*.24,.19+phase*.58,1);
    }
  };
}

function dismantleArt(group){
  const {launch,travel,reach}=slashTiming.dismantle;
  const sliver=ribbon(group,(u,side)=>[(u-.5)*4.4,.19+.98*u+Math.sin(u*3.14)*.12+side*.27,-u*.36],1);
  const tail=ribbon(group,(u,side)=>[(u-.5)*3.8,.19+.96*u+side*.34,-u*.36],2);
  const cuts=Array.from({length:6},()=>{
    const streak=ribbon(group,(u,side)=>[(u-.5)*2.6,.12+u*.80+side*.17,0],1);
    const dust=glow(group,'smoke',0xc8d8db);
    return {streak,dust};
  });
  return t=>{
    const progress=T.MathUtils.clamp((t-launch)/travel,0,1);
    const alpha=span(t,launch-.01,launch+.043,launch+travel-.02,launch+travel+.08);
    sliver.position.z=-progress*reach;
    tail.position.z=sliver.position.z+.43;
    draw(sliver,t,alpha);
    draw(tail,t,alpha*.90);
    const strikes=group.userData.slashContacts??[];
    for(const [i,{streak,dust}] of cuts.entries()){
      const contact=strikes[i];
      const age=contact?t-contact.time:-1;
      if(contact){
        streak.position.set(contact.x,.65,-contact.distance);
        dust.position.set(contact.x,.55+Math.max(0,age)*.75,-contact.distance);
      }
      draw(streak,t,span(age,-.012,.025,.049,.17));
      dust.scale.setScalar(.8+Math.max(0,age)*4);
      dust.material.opacity=span(age,0,.04,.12,.37)*.52;
    }
  };
}

function cleaveArt(group){
  const {beats}=slashTiming.cleave;
  const scars=new T.Group();
  group.add(scars);
  const cuts=Array.from({length:6},(_,i)=>{
    const shape=(u,side)=>[(u-.5)*(1.77+i*.15),Math.sin(u*3.14)*.075+side*.14,0];
    const dark=ribbon(scars,shape,2),white=ribbon(scars,shape,1);
    const angle=[-.61,.69,.21,-1.11,.96,-.26][i];
    for(const line of [dark,white]){
      line.rotation.set(.06+i*.18,.17-i*.08,angle);
      line.position.set(i%2?.07:-.03,.68+(i%3)*.29,0);
    }
    white.position.z=.025;
    return {dark,white};
  });
  const chips=fragments(scars,18,0x211f25);
  const snap=glow(scars,'flash',0xe6edf3);
  return t=>{
    const contact=group.userData.cleaveContact;
    const distance=group.userData.slashReach??0;
    scars.position.set(contact?.x??0,0,-(contact?.distance??distance));
    const flash=span(t,.32,.38,.40,.47)*.53;
    snap.position.y=1.03;
    snap.scale.set(1.46,1.85,1);
    snap.material.opacity=flash+(contact?span(t,.61,.647,.67,.79)*.54:0);
    for(const [i,{dark,white}] of cuts.entries()){
      const age=t-beats[Math.floor(i/2)];
      const hit=contact?1:0;
      draw(white,t,hit*span(age,-.012,.021,.043,.117),.18+smooth(age,-.012,.048));
      draw(dark,t,hit*span(age,.015,.050,.20,.45));
    }
    const age=t-beats.at(-1);
    const flying=Boolean(contact)&&age>=0&&age<.45;
    for(const [i,chip] of chips.entries()){
      const a=i*2.39996,seed=i*.618034%1;
      chip.visible=flying;
      if(!flying) continue;
      const radius=.18+age*(2.2+seed*4.7);
      chip.position.set(Math.cos(a)*radius,.91+age*(1.79+seed*2.49)-age*age*5,Math.sin(a)*radius);
      chip.rotation.set(a+age*11,a+age*15,a);
      chip.scale.setScalar((.044+seed*.10)*(1-smooth(age,.21,.45)));
    }
  };
}

export const animeSlashArt={kagura:kaguraArt,dismantle:dismantleArt,cleave:cleaveArt};
