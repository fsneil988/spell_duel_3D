import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const ritualTiming={
  cruelSun:{launch:.63,land:1.24,end:2.83,reach:22},
  guanyin:{beats:[.85,1.17,1.55],end:2.42,reach:10.4},
  compass:{beats:[.52,1.36,2.21],end:3.18}
};
const ease=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));

function glow(parent,texture,color){
  const item=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(texture),color,opacity:0,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
  parent.add(item);
  return item;
}

const haloSize=64;
const haloPixels=new Uint8Array(haloSize*haloSize*4);
for(let i=0;i<haloSize*haloSize;i++){
  const x=2*(i%haloSize+.5)/haloSize-1;
  const y=2*(Math.floor(i/haloSize)+.5)/haloSize-1;
  const radius=Math.hypot(x,y);
  const alpha=(1-ease(radius,0,1))**2.4;
  haloPixels.set([255,255,255,Math.round(255*alpha)],i*4);
}
const solarHalo=new T.DataTexture(haloPixels,haloSize,haloSize);
solarHalo.magFilter=T.LinearFilter;
solarHalo.needsUpdate=true;

export function ritualCue(spell,t){
  const {beats,launch,land,end}=ritualTiming[spell.form];
  const marks=beats??[land];
  const pulse=Math.max(...marks.map(at=>envelope(t,at-.027,at+.039,at+.076,at+.24)));
  const weight=spell.form==='compass'?.52:spell.form==='guanyin'?1.14:1.25;
  return {color:spell.color,shadow:envelope(t,.03,launch??.48,marks.at(-1),end)*weight*.39,
    flash:pulse*weight*.48,shake:pulse*weight,fov:pulse*weight*3};
}

function sunArt(group,spell){
  const {launch,land,end}=ritualTiming.cruelSun;
  const star=new T.Group();
  group.add(star);
  const material=new T.ShaderMaterial({toneMapped:false,uniforms:{age:{value:0}},
    vertexShader:`varying vec3 ray;varying vec3 nView;
      void main(){ray=position;nView=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`varying vec3 ray,nView;uniform float age;
      float hash(vec3 p){return fract(sin(dot(p,vec3(126.1,311.7,63.2)))*43758.54);}
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        float a=mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
        float b=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y);
        return mix(a,b,f.z);
      }
      void main(){
        vec3 n=normalize(ray);
        float fuel=noise(n*4.+age*.4)*.58+noise(n*13.-age*.89)*.32+noise(n*39.+age)*.10;
        float loops=.5+.5*sin(fuel*41.+dot(n,vec3(11.,-7.,9.))-age*6.);
        float dark=pow(1.-abs(nView.z),2.);
        float raised=smoothstep(.25,.69,fuel+.14*loops);
        vec3 melt=mix(vec3(.84,.073,.004),vec3(1.,.78,.27),raised);
        vec3 light=mix(melt,vec3(1.,.97,.75),smoothstep(.41,.83,raised)*(1.-dark*.52));
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`
  });
  star.add(new T.Mesh(new T.SphereGeometry(1,48,32),material));
  const halo=glow(star,'flash',0xffa436);
  halo.material.map=solarHalo;
  const tongues=Array.from({length:20},()=>glow(star,'flame',0xff9b27));
  const blast=glow(group,'flash',0xffc761);
  blast.material.map=solarHalo;
  const hot=new T.PointLight(0xffa345,0,19);
  group.add(hot);
  const embers=Array.from({length:24},(_,i)=>glow(group,i%4?'spark':'smoke',i%4?0xffaa44:0xb24b20));
  return t=>{
    const reach=group.userData.ritualReach??0;
    const flight=ease(t,launch,land);
    const charge=ease(t,.01,launch);
    const live=1-ease(t,land+.015,land+.23);
    star.visible=live>.01;
    star.position.set((1-flight)*.65,.95+charge*.58+Math.sin(flight*Math.PI)*1.82,-.46-flight*(reach-.46));
    star.scale.setScalar((.13+charge*1.28+flight*.61)*live);
    material.uniforms.age.value=t;
    halo.scale.setScalar(4.52);
    halo.material.opacity=.90;
    for(const [i,tongue] of tongues.entries()){
      const a=i*2.39996+t*.72,phase=(i*.618034+t*2.5)%1;
      tongue.position.set(Math.sin(a)*.94,Math.cos(a)*.94,(i%4-1.5)*.27);
      tongue.material.rotation=-a;
      tongue.material.opacity=Math.sin(phase*Math.PI)*.69;
      tongue.scale.set(.41+phase*.36,.57+phase*.88,1);
    }
    const shock=envelope(t,land-.015,land+.084,land+.16,land+.63);
    blast.position.set(0,1.15,-reach);
    blast.scale.setScalar(1.2+spell.range*2.5*ease(t,land-.02,land+.21));
    blast.material.opacity=shock*.93;
    hot.position.copy(t<land?star.position:blast.position);
    hot.intensity=charge*live*69+shock*121;
    const age=Math.max(0,t-land);
    for(const [i,ember] of embers.entries()){
      const a=i*2.39996,seed=i*.618034%1;
      const r=.71+age*(2.6+seed*spell.range*1.44);
      ember.position.set(Math.cos(a)*r,.56+age*(2.65+seed*2.41),-reach+Math.sin(a)*r);
      ember.scale.set(.26+seed*.72,.42+seed*.81,1);
      ember.material.rotation=a;
      ember.material.opacity=envelope(t,land,land+.062,land+.32,end)*(.51+seed*.42);
    }
  };
}

function guanyinArt(group,spell){
  const {beats,end}=ritualTiming.guanyin;
  const statue=new T.Group();
  group.add(statue);
  const gold=new T.MeshStandardMaterial({color:0xfbd67e,emissive:0xa96718,emissiveIntensity:.52,
    roughness:.37,metalness:.31});
  const trim=new T.MeshStandardMaterial({color:0x9f6023,emissive:0xdd8419,emissiveIntensity:.34,roughness:.55});
  const oval=new T.SphereGeometry(1,24,16);
  const cylinder=new T.CylinderGeometry(1,1,1,16);
  const up=new T.Vector3(0,1,0);
  function part(parent,geometry,mat,x,y,z,width,height,depth){
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(width,height,depth);
    parent.add(mesh);
    return mesh;
  }
  const body=new T.LatheGeometry([[0,0],[1.33,0],[1.47,.29],[1.19,.54],[.83,1.16],[.57,1.68],
    [.66,2.21],[.41,2.46],[.31,2.65],[0,2.65]].map(([x,y])=>new T.Vector2(x,y)),36);
  part(statue,body,gold,0,.53,0,1,1,1);
  part(statue,oval,gold,0,3.70,-.06,.51,.69,.48);
  part(statue,oval,trim,0,4.23,-.065,.44,.29,.42);
  part(statue,oval,gold,0,4.49,-.045,.22,.38,.20);
  for(const side of [-1,1]){
    part(statue,oval,gold,side*.48,3.63,-.10,.115,.33,.14);
    const eye=part(statue,oval,trim,side*.18,3.77,-.43,.123,.025,.024);
    eye.rotation.z=side*.12;
    part(statue,oval,gold,side*.61,.84,-.19,.82,.32,.63);
  }
  part(statue,oval,gold,0,3.62,-.49,.087,.145,.088);
  part(statue,oval,trim,0,3.45,-.48,.14,.024,.028);
  const halo=part(statue,new T.TorusGeometry(1,.022,7,76),gold,0,3.47,.43,2.43,2.25,1);
  const wrist=new T.Vector3(),elbow=new T.Vector3(),shoulder=new T.Vector3(),axis=new T.Vector3();
  function bone(parent){
    return part(parent,cylinder,gold,0,0,0,.14,1,.14);
  }
  function link(mesh,start,stop,radius){
    axis.subVectors(stop,start);
    mesh.position.copy(start).lerp(stop,.5);
    mesh.scale.set(radius,axis.length(),radius);
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  function makeArm(){
    const upper=bone(statue),lower=bone(statue);
    const palm=new T.Group();
    statue.add(palm);
    part(palm,oval,gold,0,.15,0,.28,.37,.13);
    for(let i=0;i<4;i++){
      part(palm,oval,gold,(i-1.5)*.132,.46+(1-Math.abs(i-1.5)*.28)*.14,0,.067,.27,.08);
    }
    part(palm,oval,gold,-.27,.31,.01,.10,.24,.085).rotation.z=.46;
    return {upper,lower,palm};
  }
  const arms=Array.from({length:16},makeArm);
  const flash=glow(group,'flash',0xffdb91);
  const dust=Array.from({length:12},(_,i)=>glow(group,i%3?'trace':'smoke',0xffc16d));
  return t=>{
    const reach=group.userData.ritualReach??0;
    const appear=envelope(t,.12,.62,beats.at(-1)+.16,end);
    statue.visible=appear>.01;
    statue.scale.setScalar(.8+appear*.55);
    statue.position.set(0,-2.5*(1-appear),1.68);
    gold.emissiveIntensity=.48+appear*.46;
    halo.rotation.z=t*.13;
    for(const [i,{upper,lower,palm}] of arms.entries()){
      const side=i%2?-1:1,index=Math.floor(i/2);
      const spread=(index+.6)/8;
      const angle=-.46+spread*2.34;
      shoulder.set(side*.46,2.0+spread*.56,.02+spread*.68);
      const beat=i===0?beats[0]:i===1?beats[1]:i===2?beats[2]:null;
      const thrust=beat===null?0:envelope(t,beat-.16,beat,beat+.032,beat+.25);
      wrist.set(side*(.79+Math.sin(angle+.65)*2.15),1.29+Math.sin(angle)*2.26,.40+spread*.82);
      if(thrust>0) wrist.lerp(axis.set((i-1)*.22,.70,(-reach-statue.position.z)/statue.scale.z),thrust);
      elbow.copy(shoulder).lerp(wrist,.45);
      elbow.x+=side*(.38+spread*.29);elbow.y+=.22+thrust*.48;
      link(upper,shoulder,elbow,.18);
      link(lower,elbow,wrist,.145);
      palm.position.copy(wrist);
      palm.rotation.set(thrust*-1.49,.04,side*(.21+spread*.45)*(1-thrust));
      palm.scale.setScalar(1+thrust*1.45);
    }
    const at=beats.reduce((last,beat)=>t>=beat?beat:last,-4);
    const age=t-at;
    const impact=envelope(age,0,.037,.075,.26);
    flash.position.set(0,.52,-reach);
    flash.scale.setScalar(1.24+spell.range*1.69*ease(age,0,.20));
    flash.material.opacity=impact*.82;
    for(const [i,puff] of dust.entries()){
      const a=i*2.39996,rad=(.21+i*.052+age)*spell.range;
      puff.position.set(Math.cos(a)*rad,.19+age*(.81+i%4*.49),-reach+Math.sin(a)*rad);
      puff.material.rotation=a;
      puff.scale.set(.62+age*.91,.34+age*.68,1);
      puff.material.opacity=envelope(age,0,.04,.09,.32)*.62;
    }
  };
}

function compassArt(group,spell){
  const {end}=ritualTiming.compass;
  const {range}=spell;
  const floor=new T.Mesh(new T.PlaneGeometry(range*2.23,range*2.23),new T.ShaderMaterial({
    uniforms:{strength:{value:0},front:{value:0}},
    side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float strength,front;
      float band(float x,float w){return exp(-abs(x)/w);}
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float wedge=mod(a+3.14159265/6.,3.14159265/3.)-3.14159265/6.;
        float d=abs(sin(wedge))*r,q=cos(wedge)*r;
        float spine=band(d-.022,.008)*(1.-smoothstep(.855,.934,q));
        float split=band(d-.80*abs(q-.45),.009)*smoothstep(.33,.53,q)*(1.-smoothstep(.66,.78,q));
        float split2=band(d-.70*abs(q-.22),.010)*smoothstep(.18,.36,q)*(1.-smoothstep(.47,.58,q));
        float tip=band(length(vec2(q-.904,d))-.041,.009);
        float angleTicks=pow(.5+.5*cos(a*12.),12.);
        float ticks=band(r-.931,.009)*angleTicks;
        float core=band(r-.14,.011)+band(r-.24,.008);
        float diamond=band(abs(q-.75)+d*.81-.077,.008);
        float scan=band(r-front*.91,.035);
        float key=spine+split+split2+tip+core+ticks+diamond;
        vec3 color=mix(vec3(.045,.39,1.),vec3(.83,.98,1.),clamp(key,0.,1.));
        float alpha=(key*.87+scan*.47+exp(-r*r*5.)*.17)*strength*(1.-smoothstep(front-.06,front+.04,r));
        gl_FragColor=vec4(color,clamp(alpha,0.,1.));
        #include <colorspace_fragment>
      }`
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=.028;
  group.add(floor);
  const targets=Array.from({length:8},()=>({
    marker:glow(group,'magic',0x58caff), flash:glow(group,'flash',0xe1f5ff)
  }));
  const needles=Array.from({length:22},()=>glow(group,'trace',0x69d6ff));
  return t=>{
    const rise=envelope(t,.09,.53,2.67,end);
    floor.material.uniforms.front.value=ease(t,.04,.63)*1.08;
    floor.material.uniforms.strength.value=rise;
    const marks=group.userData.compassTargets??[];
    for(const [i,{marker,flash}] of targets.entries()){
      const mark=marks[i];
      const kick=mark?envelope(t-mark.hit,0,.029,.056,.23):0;
      marker.material.opacity=mark?rise*.70:0;
      flash.material.opacity=kick*.94;
      if(!mark) continue;
      marker.position.set(mark.x,1.48,mark.z);
      marker.scale.setScalar(.83+kick*.47);
      marker.material.rotation=t*1.7;
      flash.position.copy(marker.position);
      flash.position.y=.93;
      flash.scale.set(1.25+kick*1.21,.49+kick*.68,1);
    }
    for(const [i,needle] of needles.entries()){
      const a=i*2.39996,phase=(i*.618034+t*.64)%1;
      const r=range*(.27+(i%7)*.106);
      needle.position.set(Math.sin(a)*r,.15+phase*(1.35+i%4*.43),Math.cos(a)*r);
      needle.scale.set(.095,.34+phase*.84,1);
      needle.material.rotation=Math.sin(a)*.39;
      needle.material.opacity=rise*Math.sin(phase*Math.PI)*.28;
    }
  };
}

export const ritualArt={cruelSun:sunArt,guanyin:guanyinArt,compass:compassArt};
