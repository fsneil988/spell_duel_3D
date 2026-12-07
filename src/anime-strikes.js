import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const animeStrikes={
  kingKong:{launch:.57,land:.84,end:1.68,reach:12,min:2.2},
  rasenshuriken:{launch:.62,land:1.19,end:2.52,reach:18,min:3.1},
  rasengan:{launch:.34,land:.55,end:1.29,reach:3.25,min:1}
};
const smooth=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));

export function animeStrikeCue(spell,t){
  const {launch,land,end}=animeStrikes[spell.form];
  const impact=envelope(t,land-.03,land+.032,land+.07,land+.25);
  const heavy=spell.form==='kingKong'?1.25:spell.form==='rasenshuriken'?.99:.62;
  return {color:spell.color,shadow:envelope(t,.05,launch,land+.13,end)*.32,
    flash:impact*.55*heavy,shake:impact*heavy,
    fov:envelope(t,launch-.12,land,land+.13,end)*3.2*heavy};
}

function glow(group,texture,color){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(texture),color,opacity:0,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  group.add(sprite);
  return sprite;
}

function windSheet(group,size,mode,tint){
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},alpha:{value:0},mode:{value:mode},tint:{value:new T.Color(tint)}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      varying vec2 tex;
      void main(){tex=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 tex;
      uniform float alpha,age,mode;
      uniform vec3 tint;
      float band(float x,float w){return exp(-abs(x)/w);}
      void main(){
        float r=length(tex),a=atan(tex.y,tex.x+.00001);
        float flow=a*4.-age*24.+r*5.1;
        float curl=.5+.5*cos(flow);
        float wing=.24+.71*pow(curl,2.8);
        float bevel=band(r-wing,.032);
        float fill=(1.-smoothstep(wing-.06,wing+.02,r))*smoothstep(.19,.37,r);
        float threads=pow(.5+.5*cos(flow*2.+r*47.),11.)*fill;
        float wave=band(r-.82+.045*sin(a*11.-age*10.),.047);
        float spiral=band(sin(a*5.+r*19.-age*26.),.19);
        float strength=mode<.5 ? bevel+fill*.39+threads*.43 :
          wave*.74+spiral*smoothstep(.15,.46,r)*.48;
        vec3 color=mix(tint,vec3(.95,.99,1.),clamp(bevel*.76+threads*.55+wave*.3,0.,1.));
        gl_FragColor=vec4(color,clamp(strength*alpha*(1.-smoothstep(.92,1.,r)),0.,1.));
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),material);
  group.add(mesh);
  return mesh;
}

function paint(mesh,t,alpha){
  mesh.visible=alpha>.005;
  mesh.material.uniforms.age.value=t;
  mesh.material.uniforms.alpha.value=alpha;
}

function energyBall(parent,shuriken){
  const group=new T.Group();
  parent.add(group);
  const tint=shuriken?0xff5bdc:0x79dfff;
  const sphere=new T.Mesh(new T.SphereGeometry(1,32,20),
    new T.ShaderMaterial({
      uniforms:{age:{value:0},tint:{value:new T.Color(tint)}},toneMapped:false,
      vertexShader:`varying vec3 p;
        void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`varying vec3 p;uniform float age;uniform vec3 tint;
        void main(){
          vec3 n=normalize(p);
          float a=atan(n.z,n.x+.00001);
          float weave=pow(.5+.5*sin(a*7.+n.y*15.+sin(n.y*8.-age*17.)*3.-age*31.),5.);
          float rip=pow(.5+.5*cos(a*13.-n.y*24.+age*36.),10.);
          vec3 base=mix(tint*.44,tint,weave*.88);
          gl_FragColor=vec4(mix(base,vec3(.92,.99,1.),weave*.67+rip*.25),1.);
          #include <colorspace_fragment>
        }
      `
    }));
  group.add(sphere);
  const halo=glow(group,'flash',tint);
  const streams=[windSheet(group,2.75,1,tint),windSheet(group,2.9,1,0x8cf0ff)];
  streams[0].rotation.x=Math.PI*.35;
  streams[1].rotation.y=Math.PI*.31;
  const knives=shuriken?windSheet(group,5.85,0,0xaaf1ff):null;
  if(knives) knives.rotation.x=-Math.PI*.36;
  return {group,draw(t,size){
    group.visible=size>.035;
    group.scale.setScalar(size);
    sphere.material.uniforms.age.value=t;
    sphere.rotation.y=t*5;
    halo.scale.setScalar(3.45);
    halo.material.opacity=.52;
    streams.forEach(mesh=>paint(mesh,t,.66));
    if(knives) paint(knives,t,.99);
  }};
}

function giantFist(parent){
  const group=new T.Group();
  parent.add(group);
  const geometry=new T.SphereGeometry(1,32,22);
  const skin=new T.MeshStandardMaterial({color:0x09080c,emissive:0x4e0718,
    emissiveIntensity:.32,roughness:.3,metalness:.34});
  const edge=new T.MeshStandardMaterial({color:0x190a10,emissive:0x9e102d,
    emissiveIntensity:.72,roughness:.39,metalness:.18});
  function knuckle(mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    group.add(mesh);
    return mesh;
  }
  knuckle(skin,0,-.04,.16,1.06,.79,.89);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.49;
    knuckle(skin,x,.33,-.50,.30,.49-i*.035,.58-i*.025);
    knuckle(edge,x,.48,-.78,.232,.28-i*.025,.28);
  }
  knuckle(skin,.91,-.24,-.28,.36,.49,.59).rotation.z=-.53;
  knuckle(edge,.76,-.25,-.61,.30,.30,.32).rotation.z=-.31;
  // Jagged red Haki seams across the black coated knuckles and back of the fist.
  const haki=new T.MeshStandardMaterial({color:0xff183b,emissive:0xff082a,
    emissiveIntensity:2.1,roughness:.24,metalness:.12});
  const seams=[
    [[-.77,.46,-.72],[-.53,.36,-.88],[-.43,.63,-.78],[-.19,.52,-.88]],
    [[-.34,.72,-.60],[-.15,.53,-.88],[.04,.73,-.74],[.24,.52,-.86]],
    [[.18,.75,-.59],[.38,.53,-.84],[.55,.69,-.70],[.78,.45,-.63]],
    [[-.72,-.13,-.68],[-.43,.02,-.91],[-.18,-.12,-.89],[.05,.02,-.93],[.31,-.12,-.85],[.57,.01,-.75]]
  ];
  for(const points of seams){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    group.add(new T.Mesh(new T.TubeGeometry(curve,24,.018,5,false),haki));
  }
  return group;
}

export function animeStrikeArt(group,spell){
  const form=spell.form;
  const {launch,land,end}=animeStrikes[form];
  const fist=form==='kingKong',shuriken=form==='rasenshuriken';
  const cast=new T.Group();
  group.add(cast);
  const hand=fist?giantFist(cast):null;
  const ball=fist?null:energyBall(cast,shuriken);
  const steam=Array.from({length:fist?12:shuriken?14:8},(_,i)=>
    glow(group,i%3===0?'smoke':'trace',fist?0xffe7ec:0xa5efff));
  const wake=windSheet(group,2,1,fist?0xffc7c1:0x7be9ff);
  wake.rotation.x=-Math.PI/2;
  const shock=fist?windSheet(group,2,1,0xffe8da):null;
  const forearm=fist?new T.Mesh(new T.CylinderGeometry(.46,.80,1,24,1),
    new T.MeshStandardMaterial({color:0x241328,emissive:0xa12236,emissiveIntensity:.18,roughness:.53})):null;
  if(forearm){
    group.add(forearm);
    forearm.rotation.x=Math.PI/2;
  }
  const blast=glow(group,'flash',fist?0xffc4b2:shuriken?0xff9ce8:0xa9f2ff);
  const storm=shuriken?windSheet(group,2,0,0xccedff):null;
  return t=>{
    const reach=group.userData.strikeReach??0;
    const flight=smooth(t,launch,land);
    const charge=smooth(t,0,launch);
    const impact=smooth(t,land,land+.12);
    const lingering=1-smooth(t,land+.09,end);
    const rise=shuriken?(1-flight)*.92+.7*Math.sin(flight*Math.PI):.13;
    // Hold the oversized fist above and behind the caster, then drive it in a
    // nearly level straight line. Keep the path free of an arcing throw motion.
    const start=fist?.34:-.52;
    const z=T.MathUtils.lerp(start,-reach,flight);
    cast.position.set(fist?T.MathUtils.lerp(.22,0,flight):(1-flight)*.35,rise,z);
    const visible=(.12+.88*charge)*(1-smooth(t,land+.025,land+.24));
    if(hand){
      hand.visible=visible>.035;
      const powerPulse=1+.035*Math.sin(t*31)*charge;
      hand.scale.setScalar(visible*(.96+.70*flight)*powerPulse);
      hand.rotation.set(.08-.12*flight,-.10*(1-flight),.09*(1-flight));
      const extension=Math.max(.08,-z-.34);
      forearm.visible=extension>.10&&visible>.18;
      forearm.position.set(cast.position.x,cast.position.y,-extension*.5);
      forearm.scale.set(visible,extension,visible);
    }else{
      ball.draw(t,visible*(shuriken?1.19:.73));
    }
    const radius=spell.range*(.36+.70*smooth(t,land,land+.43));
    wake.position.set(0,-.86,-reach);
    wake.scale.setScalar(radius);
    paint(wake,t,impact*lingering*.85);
    blast.position.set(0,.07,-reach);
    blast.scale.setScalar(1.1+radius*1.74);
    blast.material.opacity=envelope(t,land-.017,land+.035,land+.07,land+.36)*.84;
    if(shock){
      shock.position.set(0,.16,-reach);
      shock.scale.setScalar(.55+radius*1.42);
      paint(shock,t,envelope(t,land-.025,land+.065,land+.12,land+.46)*1.10);
    }
    if(storm){
      storm.position.set(0,.11,-reach);
      storm.rotation.set(-1.10,.17*Math.sin(t*5),t*4);
      storm.scale.setScalar(radius);
      paint(storm,t,impact*lingering*.93);
    }
    for(const [i,puff] of steam.entries()){
      const seed=i/steam.length;
      const angle=i*2.39996+t*(fist?7:12);
      const phase=(seed+t*(fist?1.65:2.15))%1;
      const spread=(fist?1.45:.86)*(1-phase)+impact*radius*(.38+seed*.68);
      puff.position.set(Math.cos(angle)*spread,.19+Math.sin(angle)*spread*.58,
        z+(1-phase)*Math.min(3.8,.40+flight*reach*.22));
      puff.material.rotation=angle;
      puff.material.opacity=(fist?.90:.59)*(.39+seed*.68)*(1-phase)*charge*lingering;
      puff.scale.set(1.05+phase*1.3,.42+seed*.48,1);
    }
  };
}
