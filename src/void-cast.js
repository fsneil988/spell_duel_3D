import {extendSpellRange} from './spell-range.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const voidTiming={launch:1.26,land:1.91,end:3.08,reach:extendSpellRange(22)};

const ease=T.MathUtils.smoothstep;
const beat=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const vertexShader=`
  varying vec3 surface;
  varying vec3 normalView;
  varying vec2 pixel;
  void main(){
    surface=position;
    normalView=normalize(normalMatrix*normal);
    pixel=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragmentShader=`
  varying vec3 surface,normalView;
  varying vec2 pixel;
  uniform vec3 tint;
  uniform float age,power,part;
  float hash(vec3 v){return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453);}
  float noise(vec3 v){
    vec3 i=floor(v),f=fract(v);
    f=f*f*(3.-2.*f);
    float xy0=mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
    float xy1=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y);
    return mix(xy0,xy1,f.z);
  }
  float textureCloud(vec3 p){
    float sum=0.,amp=.53;
    for(int i=0;i<5;i++){sum+=amp*noise(p);p=p*2.06+vec3(4.7,2.1,-3.4);amp*=.51;}
    return sum;
  }
  void main(){
    float r=length(pixel),a=atan(pixel.y,pixel.x+.00001);
    vec3 p=normalize(surface+.00001);
    float turbulence=textureCloud(p*5.8+vec3(age*.7,-age*.6,age*.2));
    float rim=pow(1.-abs(normalView.z),2.3);
    float turn=sin(p.z*17.+p.x*3.1+age*7.0+turbulence*6.5);
    float rollers=pow(.5+.5*turn,3.4);
    float knots=pow(smoothstep(.52,.78,textureCloud(p*13.+age*.73)),2.);
    float edge=1.-smoothstep(.83,1.,max(abs(pixel.x),abs(pixel.y)));
    vec3 rgb=tint;
    float opacity=0.;
    if(part<.5){
      float heat=clamp(turbulence*.65+rollers*.43+knots*.31+rim*.71,0.,1.);
      rgb=mix(tint*.063,tint,heat);
      rgb=mix(rgb,vec3(.94,.94,1.),smoothstep(.83,1.,heat)*.89);
      opacity=power;
    }else if(part<1.5){
      float cloud=textureCloud(vec3(pixel*7.,age*.95));
      float swirl=pow(.5+.5*cos(a*6.-r*15.+age*9.+cloud*6.),5.);
      float ring=exp(-abs(r-.63+(cloud-.5)*.27)*22.);
      opacity=(ring*.59+swirl*smoothstep(.22,.52,r)*(1.-smoothstep(.63,.99,r))*.64)*power*edge;
      rgb=mix(tint,vec3(1.,.91,1.),ring*.61+swirl*.19);
    }else{
      float cloud=textureCloud(vec3(pixel*11.,age*1.7));
      float front=exp(-abs(r-.73+(cloud-.5)*.24)*27.);
      float splinters=pow(.5+.5*sin(a*27.+r*30.+cloud*7.),18.);
      rgb=mix(tint,vec3(1.,.90,1.),front*.81);
      opacity=(front*.83+splinters*(1.-smoothstep(.31,.96,r))*.67)*power*edge;
    }
    gl_FragColor=vec4(rgb,clamp(opacity,0.,1.));
    #include <colorspace_fragment>
  }
`;

function energy(parent,geometry,color,part,solid=false){
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
    transparent:!solid,depthWrite:solid,toneMapped:false,blending:solid?T.NormalBlending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color(color)},age:{value:0},power:{value:0},part:{value:part}}});
  const mesh=new T.Mesh(geometry,material);
  parent.add(mesh);
  return mesh;
}

function glow(parent,map,color){
  const item=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,opacity:0,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
  parent.add(item);
  return item;
}

function draw(item,t,alpha){
  item.visible=alpha>.01;
  item.material.uniforms.age.value=t;
  item.material.uniforms.power.value=alpha;
}

export function voidCue(t){
  const launch=voidTiming.launch,land=voidTiming.land;
  return {
    color:0xb258ff,
    shadow:beat(t,.09,.57,land+.03,2.95)*.68,
    flash:beat(t,launch-.045,launch+.025,launch+.047,launch+.24)*.77+
      beat(t,land-.04,land+.025,land+.061,land+.26)*.86,
    shake:beat(t,.94,1.17,land+.12,2.74)*1.24,
    fov:beat(t,.45,.88,land+.19,2.85)*5.1
  };
}

export function voidCastArt(group,source){
  const ball=new T.SphereGeometry(1,48,30);
  const disc=new T.PlaneGeometry(2,2);
  const chargeGroup=new T.Group(); group.add(chargeGroup);
  const start=source?.clone().sub(group.position)??new T.Vector3(0,1.4,7);
  const end=new T.Vector3(0,.73,0);
  const direction=new T.Vector3(-start.x,0,-start.z).normalize();
  if(direction.lengthSq()<.005) direction.set(0,0,-1);
  const side=new T.Vector3(-direction.z,0,direction.x);
  const merge=start.clone().addScaledVector(direction,Math.min(2.7,start.length()*.38));
  merge.y=Math.max(1.28,start.y+.67);
  const powers=[0xff3f62,0x389aff];
  const pair=powers.map(color=>{
    const node=new T.Group();chargeGroup.add(node);
    const orb=energy(node,ball,color,0,true);
    const rings=Array.from({length:3},(_,i)=>energy(node,disc,i?color:0xf0e8ff,1));
    const bloom=glow(node,'flash',color);
    return {node,orb,rings,bloom};
  });
  const core=new T.Group(); group.add(core);
  const violet=energy(core,ball,0xb54dff,0,true);
  const corona=Array.from({length:4},(_,i)=>energy(core,disc,i===2?0x5d5cff:0xe281ff,1));
  const flash=glow(core,'flash',0xdb99ff);
  const arcs=Array.from({length:7},(_,arc)=>{
    const points=Array.from({length:12},(_,i)=>{
      const p=i/11, a=p*4.8+arc*2.42;
      const radius=.76+.36*Math.sin(p*Math.PI);
      return new T.Vector3(Math.cos(a)*radius+(i%2)*.21,p*2.14-1.04,Math.sin(a)*radius);
    });
    const material=new T.MeshBasicMaterial({color:arc%2?0xe6a3ff:0xffecff,transparent:true,
      depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
    const wire=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),23,.023+(arc%3)*.012,5,false),material);
    core.add(wire);
    return wire;
  });
  const wakes=Array.from({length:12},(_,i)=>glow(group,i%3?'twirl':'trace',i%2?0x9e69ff:0xe477fa));
  const shell=energy(group,disc,0xd379ff,2);
  shell.rotation.x=-Math.PI/2;
  shell.position.y=.09;
  const contact=glow(group,'flash',0xd7abff);
  const kicked=Array.from({length:10},(_,i)=>glow(group,i%3?'smoke':'spark',i%2?0x974aee:0xcf83ff));
  const streak=new T.Vector3();

  return t=>{
    const forming=ease(t,.06,.56);
    const fusion=ease(t,.54,1.02);
    for(const [i,{node,orb,rings,bloom}] of pair.entries()){
      const sign=i?1:-1;
      node.position.copy(merge).addScaledVector(side,sign*(1-fusion)*2.83);
      node.position.y+=Math.sin(t*9+i)*.16*(1-fusion);
      const size=(.54+forming*.76)*(1-fusion*.59);
      orb.scale.setScalar(size);
      draw(orb,t,forming*(1-ease(t,.86,1.02)));
      orb.rotation.set(t*.45,t*.58*(i?1:-1),t*.22);
      for(const [j,ring] of rings.entries()){
        ring.rotation.set(j*.81+j*t*.28,sign*j*.59,t*3.1*sign);
        ring.scale.setScalar(size*(1.30+j*.27));
        draw(ring,t,beat(t,.04,.22,.89,1.10)*(.84-j*.17));
      }
      bloom.scale.setScalar(size*2.9);
      bloom.material.opacity=beat(t,.12,.32,.89,1.02)*.64;
    }

    const flight=T.MathUtils.clamp((t-voidTiming.launch)/(voidTiming.land-voidTiming.launch),0,1);
    core.position.copy(merge).lerp(end,flight);
    core.position.y+=Math.sin(flight*Math.PI)*.76;
    const energized=beat(t,.69,1.01,voidTiming.land,voidTiming.land+.17);
    const size=.58+energized*(1.3+flight*.66);
    core.scale.setScalar(size);
    violet.rotation.set(t*.55,t*1.4,t*.27);
    draw(violet,t,energized);
    for(const [i,ring] of corona.entries()){
      ring.rotation.set(i*.83+t*.48,i*.93-t*.34,t*(2.4+i*.31));
      ring.scale.setScalar(1.32+i*.23);
      draw(ring,t,energized*(.95-i*.11));
    }
    for(const [i,arc] of arcs.entries()){
      arc.rotation.set(t*3.4+i*.77,i*1.6+t*5.4,i*.67+t*2);
      arc.material.opacity=energized*(.28+.72*Math.sin(t*17+i*.71)**2);
    }
    flash.scale.setScalar(2.0+.36*Math.sin(t*14));
    flash.material.opacity=energized*.94;
    for(const [i,wake] of wakes.entries()){
      const lag=i*.043;
      const age=Math.max(0,flight-lag);
      streak.copy(merge).lerp(end,age);
      streak.y+=.59+Math.sin(i*.89+t*7)*.5;
      streak.addScaledVector(side,Math.sin(i*2.4+t*8)*(.18+i*.12));
      wake.position.copy(streak);
      wake.scale.set(1.9+i*.11,1.3+i*.17,1);
      wake.material.rotation=t*4+i*.7;
      wake.material.opacity=beat(t,voidTiming.launch+.019*i,voidTiming.launch+.08+.019*i,
        voidTiming.land+.013*i,2.48+.022*i)*(.77-i*.039);
    }
    const elapsed=Math.max(0,t-voidTiming.land);
    const release=beat(t,voidTiming.land-.026,voidTiming.land+.045,2.08,voidTiming.end);
    shell.scale.setScalar(.20+elapsed*11.5);
    draw(shell,t,release*.91);
    contact.position.y=.77+elapsed*.38;
    contact.scale.setScalar(2.1+elapsed*10.7);
    contact.material.opacity=release*Math.exp(-elapsed*4.3);
    for(const [i,particle] of kicked.entries()){
      const a=i*2.399963;
      const r=elapsed*(2.8+i%3*1.88);
      particle.position.set(Math.cos(a)*r,.32+elapsed*(.9+i%4*.49),Math.sin(a)*r);
      particle.scale.setScalar(1.9+elapsed*3.7);
      particle.material.rotation=a+t*.37;
      particle.material.opacity=release*(i%3?.47:.72);
    }
  };
}
