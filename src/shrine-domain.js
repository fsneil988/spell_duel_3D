import * as T from 'three';
import {infiniteDomainArt,infiniteDomainCue} from './infinite-domain.js';
import {vfxTexture} from './vfx-textures.js';

const TAU=Math.PI*2;
const smooth=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));

export const shrineEnd=4.05;
export const shrineWaves=[
  {time:.70,angle:.12,lanes:[0,-.54,.50],width:.63,power:.26},
  {time:1.05,angle:1.51,lanes:[0,-.48,.52],width:.61,power:.26},
  {time:1.40,angle:.79,lanes:[0,-.35,.59],width:.65,power:.25},
  {time:1.75,angle:2.30,lanes:[0,-.56,.37],width:.64,power:.25},
  {time:2.10,angle:.33,lanes:[0,-.37,.57],width:.65,power:.25},
  {time:2.45,angle:1.85,lanes:[0,-.59,.41],width:.68,power:.27},
  {time:2.80,angle:2.76,lanes:[0,-.46,.56],width:.71,power:.28},
  {time:3.20,angle:1.11,cross:2.62,lanes:[0,-.57,-.31,.32,.56],width:.87,power:.55}
];

function slashLanes(wave){
  const lanes=wave.lanes.map(offset=>({angle:wave.angle,offset}));
  if(wave.cross!==undefined){
    for(const offset of [0,-.40,.40]) lanes.push({angle:wave.cross,offset});
  }
  return lanes;
}
const patterns=new Map(shrineWaves.map(wave=>[wave,slashLanes(wave)]));

function arcDepth(along,radius){
  const curveRadius=radius*1.48;
  return curveRadius-Math.sqrt(Math.max(0,curveRadius*curveRadius-along*along));
}

export function shrineHits(x,z,radius,wave){
  if(x*x+z*z>radius*radius) return false;
  return patterns.get(wave).some(({angle,offset})=>{
    const across=x*Math.cos(angle)+z*Math.sin(angle);
    const along=-x*Math.sin(angle)+z*Math.cos(angle);
    return Math.abs(across-offset*radius-arcDepth(along,radius))<=wave.width;
  });
}

export function shrineCue(t){
  const opening=infiniteDomainCue(t);
  const wave=Math.max(0,...shrineWaves.map(({time})=>t<time?0:Math.exp(-(t-time)*12)));
  return {color:0xe74254,
    shadow:opening.shadow,
    flash:Math.max(opening.flash*.78,wave*.24),
    shake:opening.shake+wave*.54,
    fov:opening.fov};
}

const vertexShader=`
  varying vec2 tex;
  void main(){
    tex=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragmentShader=`
  varying vec2 tex;
  uniform float opacity,front,telegraph;
  void main(){
    float taper=pow(max(0.,sin(tex.x*3.14159265)),.58);
    float v=tex.y/max(.002,taper);
    float point=smoothstep(0.,.09,tex.x)*(1.-smoothstep(.93,1.,tex.x));
    float motion=1.-smoothstep(front-.12,front,tex.x);
    float edge=exp(-abs(v-.12)*23.);
    float bevel=smoothstep(.025,.14,v)*(1.-smoothstep(.43,1.,v));
    float sparks=pow(.5+.5*sin(tex.x*173.+v*9.),14.)*bevel;
    vec3 red=mix(vec3(.85,.017,.043),vec3(1.,.91,.79),max(edge,bevel*.46));
    float alpha=(edge+bevel*.71+sparks*.18)*point*motion;
    if(telegraph>.5){
      alpha=(edge*.74+bevel*.46)*point;
      red=vec3(.92,.16,.20);
    }
    gl_FragColor=vec4(red,clamp(alpha*opacity,0.,1.));
    #include <colorspace_fragment>
  }
`;

function bladeRibbon(group,angle,offset,radius,width,height,tilt,telegraph){
  const positions=[],uvs=[],indices=[];
  const segments=64;
  const c=Math.cos(angle),s=Math.sin(angle);
  // Find where the circular blade meets the domain boundary.
  let low=0,high=radius;
  for(let i=0;i<16;i++){
    const mid=(low+high)*.5;
    if(Math.hypot(mid,offset*radius+arcDepth(mid,radius))<=radius) low=mid;
    else high=mid;
  }
  for(let i=0;i<=segments;i++){
    const fraction=i/segments;
    const along=(fraction*2-1)*low;
    const bend=offset*radius+arcDepth(along,radius);
    const middleX=c*bend-s*along,middleZ=s*bend+c*along;
    for(const side of [0,1]){
      const thickness=side*width;
      positions.push(middleX+c*thickness*Math.cos(tilt),
        height+thickness*Math.sin(tilt),middleZ+s*thickness*Math.cos(tilt));
      uvs.push(fraction,side);
    }
    const k=i*2;
    if(i) indices.push(k-2,k-1,k,k-1,k+1,k);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,
    depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{opacity:{value:0},front:{value:0},telegraph:{value:telegraph}}});
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return (opacity,front)=>{
    mesh.visible=opacity>.006;
    material.uniforms.opacity.value=opacity;
    material.uniforms.front.value=front;
  };
}

function sprite(group,texture,color){
  const material=new T.SpriteMaterial({map:vfxTexture(texture),color,transparent:true,
    opacity:0,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
  const object=new T.Sprite(material);
  group.add(object);
  return object;
}

function monument(group,radius){
  const altar=new T.Group();group.add(altar);
  altar.name='shrine-backdrop';
  altar.position.set(0,0,-radius*1.75);
  const rock=new T.MeshStandardMaterial({color:0x1b1524,roughness:.63,metalness:.31,flatShading:true});
  const lacquer=new T.MeshStandardMaterial({color:0x542532,emissive:0xa62d4d,emissiveIntensity:.39,
    roughness:.49,metalness:.47,flatShading:true});
  const glyph=new T.MeshBasicMaterial({color:0xff8d69,toneMapped:false});
  function install(geometry,material,x,y,z){
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    altar.add(part);
    return part;
  }
  install(new T.CylinderGeometry(1.62,1.91,.28,8),rock,0,.14,0);
  install(new T.CylinderGeometry(1.31,1.57,.21,8),lacquer,0,.36,0);
  const platform=install(new T.TorusGeometry(1.25,.041,6,64),glyph,0,.48,0);
  platform.rotation.x=-Math.PI/2;
  const pillars=[];
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    const x=1.16*Math.sin(a),z=1.16*Math.cos(a);
    const pillar=install(new T.CylinderGeometry(.19,.28,1.78,5),rock,x,1.35,z);
    pillar.rotation.z=Math.sin(a)*.20;
    pillar.rotation.x=-Math.cos(a)*.20;
    const fixture=install(new T.OctahedronGeometry(.25),lacquer,x,2.30,z);
    fixture.scale.set(.82,1.94,.78);
    install(new T.CylinderGeometry(.26,.28,.07,5),glyph,x,.79,z);
    pillars.push(pillar);
  }
  const cage=install(new T.TorusGeometry(.83,.069,8,7),lacquer,0,2.27,0);
  cage.rotation.x=Math.PI/2;
  const stone=install(new T.DodecahedronGeometry(.48),lacquer,0,2.67,0);
  const crown=install(new T.TorusGeometry(.71,.036,7,36,TAU*.81),glyph,0,2.72,0);
  crown.rotation.x=.41;
  return (t,alive)=>{
    altar.visible=alive>.01;
    altar.position.y=3.2-3.5*(1-alive);
    altar.scale.setScalar(1.85+alive*.95);
    for(const [i,pillar] of pillars.entries()) pillar.scale.y=.83+alive*.27+.03*Math.sin(t*2+i);
    stone.position.y=2.55+Math.sin(t*2.6)*.17;
    stone.rotation.set(t*.71,t*1.26,t*.47);
    crown.rotation.y=t*.83;
    crown.rotation.z=-t*1.4;
    lacquer.emissiveIntensity=.30+alive*.57;
  };
}

function streak(group,wave,{angle,offset},radius,number){
  const trace=bladeRibbon(group,angle,offset,radius,wave.width,.058+number*.002,0,1);
  const blade=bladeRibbon(group,angle,offset,radius,1.66,.78+number%3*.38,
    (number%2?1:-1)*.89,0);
  const ghost=bladeRibbon(group,angle,offset,radius,1.13,1.18+number%3*.38,
    (number%2?1:-1)*1.10,0);
  return t=>{
    const moment=t-wave.time;
    const wake=envelope(t,wave.time-.26,wave.time-.14,wave.time-.06,wave.time+.01);
    const scar=moment<0?0:Math.exp(-moment*5);
    trace(wake*.61+scar*.30,1);
    const active=envelope(t,wave.time-.065,wave.time+.01,wave.time+.11,wave.time+.25);
    const front=.12+smooth(moment,-.065,.12);
    blade(active*.96,front);
    ghost(active*.39,front-.18);
  };
}

export function shrineDomainArt(group,spell,source){
  const {range}=spell;
  const drawBackdrop=infiniteDomainArt(group,spell,source,{
    timing:{open:.51,close:3.32,end:shrineEnd,beats:shrineWaves.map(wave=>wave.time)},tint:0xff4e64
  });
  const drawMonument=monument(group,range);
  const lanes=shrineWaves.flatMap((wave,i)=>patterns.get(wave).map((lane,j)=>streak(group,wave,lane,range,i+j)));
  const sparks=Array.from({length:18},(_,i)=>sprite(group,i%3?'spark':'smoke',i%3?0xff827a:0xb74d60));
  const flare=sprite(group,'flash',0xff805d);
  return t=>{
    const on=envelope(t,.04,.58,3.25,shrineEnd);
    drawMonument(t,on);
    drawBackdrop(t);
    for(const drawLane of lanes) drawLane(t);
    const last=shrineWaves.reduce((value,wave)=>wave.time<=t?wave.time:value,0);
    const age=t-last;
    const collision=last>0?Math.exp(-age*6)*(1-smooth(age,.19,.36)):0;
    const final=pulseEnd(t);
    flare.position.y=1.05;
    flare.scale.setScalar(1.44+final*3.56);
    flare.material.opacity=collision*.37+final*.56;
    for(const [i,spark] of sparks.entries()){
      const a=i*2.399963+t*.91;
      const radius=range*(.26+(i%6)*.109)*Math.min(1,age*2.8+.42);
      spark.position.set(Math.sin(a)*radius,.26+age*(1.2+i%4*.79),Math.cos(a)*radius);
      spark.scale.set(.28+i%5*.11,.54+i%3*.43,1);
      spark.material.rotation=a;
      spark.material.opacity=collision*(.24+i%4*.17);
    }
  };
}

function pulseEnd(t){return t<3.20?0:Math.exp(-(t-3.20)*6.1);}
