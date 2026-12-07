import * as T from 'three';
import {armorPlate} from './stand-models.js';
import {vfxTexture} from './vfx-textures.js';

export const eclipseTiming={beats:Array.from({length:27},(_,i)=>i===26?1.91:.43+i*.054),end:2.68,reach:6.6};
export const kaguneTiming={beats:[.58,.84,1.12,1.52],end:2.32,reach:9.4};
const smooth=T.MathUtils.smoothstep;
const span=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
const tau=Math.PI*2;

function sprite(group,map,color){
  const item=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(map),color,opacity:0,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(item);
  return item;
}

export function duelCue(form,t){
  const eclipse=form==='eclipse';
  const {beats,end}=eclipse?eclipseTiming:kaguneTiming;
  const last=beats.at(-1);
  const tap=Math.max(...beats.map(at=>span(t,at-.018,at+.019,at+.026,at+.11)));
  const finish=span(t,last-.038,last+.026,last+.075,last+.31);
  return {color:eclipse?0x69c8ee:0x903249,
    shadow:span(t,.08,.44,last+.12,end-.05)*(eclipse?.33:.66),
    flash:Math.max(tap*(eclipse?.23:.38),finish*.54),
    shake:Math.max(tap*.46,finish*1.25),
    fov:span(t,.16,.39,.40,.67)*-2.4+finish*5.1};
}

function bladeWake(group){
  const material=new T.ShaderMaterial({
    uniforms:{opacity:{value:0},tint:{value:new T.Color(0x61dcff)},motion:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float opacity,motion;uniform vec3 tint;
      float band(float x,float w){return exp(-abs(x)/w);}
      void main(){
        float curve=p.y+.68-p.x*p.x*.94;
        float tip=(1.-smoothstep(.80,1.,abs(p.x)));
        float line=band(curve,.052);
        float haze=band(curve+.18,.16)*.63+band(curve+.34,.083)*.23;
        float fine=pow(.5+.5*cos(p.x*81.+p.y*36.-motion*29.),9.)*haze;
        vec3 color=mix(tint,vec3(.91,1.,1.),line*.92);
        gl_FragColor=vec4(color,clamp((line+haze+fine*.22)*tip*opacity,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const wake=new T.Mesh(new T.PlaneGeometry(1,1),material);
  group.add(wake);
  return wake;
}

function sword(group,pale){
  const root=new T.Group();
  group.add(root);
  const spine=new T.MeshStandardMaterial({color:pale?0x367d72:0x181b29,metalness:.63,roughness:.31,
    emissive:pale?0x147a62:0x12364b,emissiveIntensity:.36});
  const trim=new T.MeshStandardMaterial({color:pale?0x8befc6:0x7faecb,metalness:.51,roughness:.26,
    emissive:pale?0x237a65:0x235877,emissiveIntensity:.37});
  const grip=new T.MeshStandardMaterial({color:0x1b2030,roughness:.66});
  const parts=[
    [armorPlate([[-.14,0],[-.18,.18],[-.12,1.73],[0,2.15],[.14,1.72],[.18,.18],[.14,0]],.067),spine,0,0,0],
    [armorPlate([[0,.11],[.055,.40],[.039,1.72],[0,2.09],[-.046,1.62],[-.056,.36]],.019),trim,0,0,.091],
    [armorPlate([[-.31,.025],[-.20,.133],[0,.07],[.20,.133],[.31,.025],[.14,-.07],[-.14,-.07]],.15),trim,0,0,-.036],
    [new T.CylinderGeometry(.063,.066,.45,9),grip,0,-.25,.035],
    [new T.OctahedronGeometry(.094),trim,0,-.51,.035]
  ];
  for(const [geo,mat,x,y,z] of parts){
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    root.add(mesh);
  }
  return root;
}

export function eclipseArt(group){
  const {beats,end}=eclipseTiming;
  const swords=[sword(group,false),sword(group,true)];
  const ribbons=Array.from({length:7},()=>bladeWake(group));
  const glints=Array.from({length:21},(_,i)=>sprite(group,i%4?'trace':'spark',i%3?0x78dfff:0x89ffbd));
  const crossing=[bladeWake(group),bladeWake(group)];
  const flare=sprite(group,'spark',0xb3f6ff);
  return t=>{
    const reach=group.userData.duelReach??0;
    const elapsed=beats.findLastIndex(beat=>beat<=t+.078);
    const live=span(t,.02,.20,1.97,end-.24);
    for(const [i,blade] of swords.entries()){
      const side=i===0?-1:1;
      const drive=elapsed<0?0:Math.sin((t-beats[elapsed])*19+i*Math.PI)*.5+.5;
      blade.visible=live>.01;
      blade.position.set(side*(.53+.27*drive),1.19+.40*drive,-Math.min(reach,reach*.57+drive*reach*.34));
      blade.rotation.set(-.55-drive*1.63,side*(.34+drive*1.06),side*(.30+drive*.83));
      blade.scale.setScalar(live*(.65+drive*.26));
    }
    for(const [i,wake] of ribbons.entries()){
      const index=elapsed-i,age=index<0?-1:t-beats[index];
      const alpha=span(age,-.086,.008,.06,.26);
      wake.visible=alpha>.009;
      if(!wake.visible) continue;
      const a=index*2.39996;
      wake.position.set(.33*Math.sin(a),1.42+.51*Math.cos(a),-reach+.6*Math.sin(a*.7));
      wake.rotation.set(.50*Math.sin(a),.73*Math.cos(a),a);
      wake.scale.set(3.0+alpha*.91,1.32+alpha,1);
      wake.material.uniforms.tint.value.setHex(index%2?0x52f0af:0x47b8ff);
      wake.material.uniforms.opacity.value=alpha*.83;
      wake.material.uniforms.motion.value=t;
    }
    const finish=span(t,1.86,1.94,2.03,2.38);
    for(const [i,wake] of crossing.entries()){
      wake.visible=finish>.01;
      wake.position.set(0,1.47,-reach);
      wake.rotation.set(.25,.40,i===0?-.72:.81);
      wake.scale.set(5.8+finish*1.5,2.14,1);
      wake.material.uniforms.tint.value.setHex(i?0x79ffd0:0x9edcff);
      wake.material.uniforms.opacity.value=finish;
      wake.material.uniforms.motion.value=t;
    }
    flare.position.set(0,1.29,-reach);
    flare.scale.setScalar(2.72+finish*3.19);
    flare.material.opacity=finish*.83;
    for(const [i,shard] of glints.entries()){
      const seed=i*.618034%1,phase=(seed+t*2.8)%1,a=i*2.39996;
      const r=.43+phase*(1.1+finish*2.7);
      shard.position.set(Math.cos(a)*r,1.3+Math.sin(a)*r,-reach+phase*2.9);
      shard.scale.set(.28+seed*.91,.08+phase*.11,1);
      shard.material.rotation=a;
      shard.material.opacity=live*(1-phase)*(.34+seed*.60);
    }
  };
}

function tendril(group,index){
  const positions=[],uvs=[],indices=[];
  const ribs=44,sides=12;
  for(let i=0;i<=ribs;i++){
    for(let j=0;j<=sides;j++){
      positions.push(0,i/ribs,0);
      uvs.push(j/sides,i/ribs);
      const k=i*(sides+1)+j;
      if(i&&j) indices.push(k,k-1,k-sides-1,k-1,k-sides-2,k-sides-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},extension:{value:0},strike:{value:0},reach:{value:0},index:{value:index}},
    side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      varying vec2 p;varying float facet;
      uniform float age,extension,strike,reach,index;
      vec3 path(float u){
        float side=mod(index,2.)<.5?-1.:1.;
        float lift=floor(index*.5);
        float spread=sin(u*3.14159265);
        return vec3(side*(.14+spread*(1.47+.63*lift)+u*(.85-.74*strike+lift*.37))+
          sin(age*9.-u*7.+index)*spread*.31,
          .82+spread*(1.15+lift*.94)+u*(.45-.48*strike)+sin(age*12.-u*9.)*spread*.15,
          .30+spread*(1.39-lift*.34)-u*reach*(.58+strike*.45));
      }
      void main(){
        p=uv;
        float u=uv.y*extension;
        vec3 c=path(u);
        vec3 tangent=normalize(path(u+.006)-path(u-.006));
        vec3 side=normalize(cross(tangent,vec3(0.,1.,.05)));
        vec3 rise=cross(side,tangent);
        float angle=uv.x*6.2831853;
        float rib=pow(.5+.5*cos(uv.y*106.-angle*2.),7.);
        float radius=(.14+.22*sin(uv.y*2.9))*(1.-pow(uv.y,3.9))*(1.+.34*rib);
        radius*=min(1.,extension*3.);
        vec3 normal=cos(angle)*side+sin(angle)*rise;
        facet=.35+.65*max(0.,dot(normal,normalize(vec3(.35,.82,.45))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(c+radius*normal,1.);
      }`,
    fragmentShader:`
      varying vec2 p;varying float facet;
      uniform float age,strike;
      void main(){
        float rib=p.y*107.+sin(p.x*18.)*1.42;
        float shell=pow(.5+.5*cos(rib),9.);
        float vein=pow(.5+.5*sin(rib*.55+p.x*47.+age*2.4),17.);
        vec3 base=mix(vec3(.043,.006,.026),vec3(.53,.016,.059),facet*.68);
        base+=vec3(.48,.020,.033)*(shell*.71+vein*.53);
        base+=vec3(.62,.095,.20)*vein*strike*.69;
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  group.add(mesh);
  return mesh;
}

export function kaguneArt(group){
  const {beats,end}=kaguneTiming;
  const coils=Array.from({length:4},(_,i)=>tendril(group,i));
  const shadow=sprite(group,'smoke',0x9a294f);
  const flash=sprite(group,'spark',0xff6285);
  const grit=Array.from({length:23},(_,i)=>sprite(group,i%5?'trace':'spark',i%2?0xea2954:0xb94889));
  const light=new T.PointLight(0xd8224c,0,10);
  group.add(light);
  return t=>{
    const reach=group.userData.duelReach??0;
    const ext=span(t,.06,.43,1.64,end-.12);
    let hit=0;
    for(const at of beats) hit=Math.max(hit,span(t,at-.018,at+.036,at+.069,at+.24));
    for(const [i,coil] of coils.entries()){
      const lash=span(t,beats[i]-.14,beats[i]+.025,beats[i]+.075,beats[i]+.28);
      const final=span(t,1.41,1.54,1.59,1.83);
      coil.visible=ext>.014;
      const u=coil.material.uniforms;
      u.age.value=t;
      u.extension.value=ext*(.82+.18*Math.max(lash,final));
      u.strike.value=Math.max(lash,final);
      u.reach.value=reach;
    }
    shadow.position.set(0,1.24,-reach*.17);
    shadow.scale.set(4.3,3.4,1);
    shadow.material.opacity=ext*.38;
    flash.position.set(0,1.13,-reach);
    flash.scale.setScalar(1.67+hit*2.78);
    flash.material.opacity=hit*.77;
    light.position.set(0,1.7,-reach*.56);
    light.intensity=ext*18+hit*28;
    for(const [i,chip] of grit.entries()){
      const seed=i*.618034%1,phase=(seed+t*2.1)%1,a=i*2.39996;
      const r=.54+phase*(1.7+seed*.72);
      chip.position.set(Math.cos(a)*r,.8+Math.sin(a)*r*.54+phase,-reach+phase*2.65);
      chip.scale.set(.22+phase*.47,.10+phase*.12,1);
      chip.material.rotation=a;
      chip.material.opacity=hit*(1-phase)*(.49+seed*.49);
    }
  };
}
