import {otherworldSpells} from './otherworld-spells.js';
import {smallMagicStyle} from './smallmagic-art.js';
import {smallMagicSpells} from './smallmagic-spells.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

// Form, accent color, number of arms/bands, curvature, speed, elevation, accent texture.
const profiles={
  fire:       ['flame',0xff4923,5, 1.4, 3.4,.83,'flame'],
  ice:        ['fracture',0x459aff,9,-.34,2.4,.42,'spark'],
  gust:       ['blade',0x73e3c3,3, .68,4.4,.38,'slash'],
  spark:      ['bolt',0xfeb742,4, -.75,5.5,1.40,'spark'],
  nova:       ['flame',0xff6432,12,-.46,4.6,.28,'flame'],
  stone:      ['fracture',0xf2a65e,6,.80,2.8,.69,'spark'],
  meteor:     ['flame',0xff372f,8,-1.2,4.1,.85,'flame'],
  tidal:      ['blade',0x258cee,4,-.85,2.3,.61,'trace'],
  quake:      ['fracture',0xfe9b56,7,-.22,3.1,.31,'spark'],
  aurora:     ['bolt',0x91fcce,7,1.3,2.7,1.20,'trace'],

  turret:     ['seal',0xff6f37,4,.40,2.9,.48,'flame'],
  wolf:       ['blade',0x8b95ff,3,-.61,3.8,.51,'slash'],
  familiar:   ['petals',0x7ae9ff,5,.92,3.2,.72,'magic'],
  guardian:   ['lattice',0xe8ac72,6,-.40,1.4,.58,'spark'],
  healer:     ['petals',0xd6edff,7,-.72,1.3,.68,'magic'],
  prism:      ['lattice',0xf492ff,2,1.33,3.9,.80,'trace'],
  wyrm:       ['flame',0xff7526,6,.92,3.9,.90,'flame'],
  beetle:     ['blade',0xe8aa59,2,-1.3,3.6,.36,'spark'],
  jelly:      ['mist',0x9c89ff,7,1.67,2.3,.80,'twirl'],
  knight:     ['seal',0x85cfff,8,1.12,2.8,.85,'slash'],

  snare:      ['fracture',0x78d738,8,1.38,2.5,.38,'trace'],
  venom:      ['bolt',0xb7ff49,3,-1.28,5.6,.95,'trace'],
  miasma:     ['mist',0x8fd343,5,1.04,1.0,.43,'smoke'],
  acid:       ['mist',0xf4df43,9,-.27,2.4,.25,'smoke'],
  paralytic:  ['lattice',0x9cef66,5,-.77,3.5,.59,'spark'],
  rupture:    ['fracture',0xd9f649,13,-1.1,5.1,.63,'spark'],
  sporemine:  ['petals',0xf5b948,6,.62,1.7,.53,'magic'],
  siphon:     ['portal',0x43e378,4,-1.25,3.9,.61,'twirl'],
  plague:     ['mist',0xa34bb2,6,1.7,1.9,.66,'smoke'],
  venomrain:  ['bolt',0xc2f774,11,.65,-3.8,1.14,'trace'],

  stasis:     ['lattice',0xf7c466,10,.15,1.35,.90,'spark'],
  rewind:     ['clock',0xffdb64,12,-.85,-4.5,.60,'trace'],
  haste:      ['blade',0xffad47,5,1.01,5.8,.52,'trace'],
  dilation:   ['clock',0xe6a771,15,.20,.92,.35,'magic'],
  echo:       ['echo',0xfece60,2,-.60,2.5,.44,'spark'],
  prophecy:   ['seal',0xff9e54,9,-1.27,2.1,.77,'magic'],
  sandfall:   ['bolt',0xf8be77,15,-1.3,-2.6,1.05,'trace'],
  borrow:     ['clock',0xfff1ad,8,1.22,5.0,.77,'spark'],
  fasttick:   ['clock',0x9be677,20,.91,7.0,.49,'spark'],
  afterimage: ['petals',0xf4d188,4,-1.4,1.5,.92,'magic'],

  shield:     ['lattice',0xbb9cff,7,.40,1.2,.96,'magic'],
  storm:      ['portal',0xa284ff,7,1.43,3.1,.73,'twirl'],
  blink:      ['portal',0x9982ff,3,.68,4.8,.93,'slash'],
  gravity:    ['portal',0xb558e9,5,-2.0,-2.1,.66,'twirl'],
  repulse:    ['echo',0xee8dff,3,1.55,4.1,.28,'spark'],
  gate:       ['portal',0x918fff,2,-.66,1.6,1.08,'twirl'],
  swap:       ['seal',0xed8aff,2,1.8,-3.9,.81,'trace'],
  mirror:     ['lattice',0x8fecff,3,1.61,2.3,.66,'slash'],
  tunnel:     ['portal',0x9778ff,9,-1.6,5.3,.89,'trace'],
  prison:     ['lattice',0xc084ff,6,-.13,.87,1.12,'magic']
};

const getProfile=id=>profiles[id]??smallMagicStyle((smallMagicSpells[id]??otherworldSpells[id]).form);

const forms=['flame','fracture','blade','bolt','seal','petals','lattice','mist','portal','clock','echo'];
const vertexShader=`
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragmentShader=`
  varying vec2 vUv;
  uniform vec3 primary, accent;
  uniform vec3 motion;
  uniform float clock, progress, strength, ground;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),v=fract(p);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(i),hash(i+vec2(1,0)),v.x),
      mix(hash(i+vec2(0,1)),hash(i+1.),v.x),v.y);
  }
  float streak(float x,float width){return exp(-abs(x)/width);}
  float crest(float x,float power){return pow(.5+.5*cos(x),power);}
  void main(){
    vec2 p=vUv*2.-1.;
    float r=length(p),a=atan(p.y,p.x+.0001);
    float arms=motion.x, twist=motion.y, w=clock*motion.z;
    float n=noise(6.*p+vec2(w*.19,-w*.35));
    float grit=noise(22.*p+vec2(w,-w));
    float ripple=(n-.5)*.12+(grit-.5)*.025;
    float grow=mix(.17,.88,1.-pow(1.-progress,2.7));
    float wave=0.;
    float body=0.;

    #if FORM == 0
      float tongue=crest(arms*a+twist*9.*r+n*4.-w*2.,5.);
      float edge=grow*.66+(.19+.08*cos(a*3.))*tongue;
      wave=streak(r+ripple-edge,.021);
      body=streak(r-edge+ripple,.12)*(.25+tongue);
    #elif FORM == 1
      float branches=crest(a*arms+n*2.6+r*twist*4.,21.);
      float reach=1.-smoothstep(grow*.71,grow+.10,r);
      wave=branches*reach;
      body=(branches*.75+streak(r-grow*.65+ripple,.06)*.47)*reach;
    #elif FORM == 2
      float sweep=crest(a*arms+twist*(r-.53)*12.-w*2.,4.);
      float crescent=grow*.78+sweep*.13;
      wave=streak(r+ripple*.37-crescent,.023)*sweep;
      body=streak(r-crescent+.04,.082)*sweep;
    #elif FORM == 3
      float path=ground>.5?crest(a*arms+r*twist*6.+n*3.,20.):
        crest(p.x*arms*3.+sin(p.y*8.+w)*1.8+twist*5.*p.y+n*1.4,24.);
      float current=ground>.5?1.-smoothstep(.28,.92,r):
        crest(11.*p.y+w*3.+p.x*6.,2.)*.75+.25;
      wave=path*current;
      body=path*.64+streak(r-grow*.71,.052)*.35;
    #elif FORM == 4
      float spoke=crest(arms*a+w*.5+twist*1.6,9.);
      float corners=abs(cos(arms*a*.5));
      float circle=grow*(.62+.095*corners);
      wave=streak(r-circle,.018)+.62*streak(r-circle*.66,.012)*spoke;
      body=streak(r-circle,.089)*(.3+spoke);
    #elif FORM == 5
      float petal=.49+.26*cos(arms*a+twist*r*5.+w);
      wave=streak(r-petal*grow,.018);
      body=streak(r-petal*grow+ripple,.080)+.4*streak(r-petal*grow*.59,.046);
    #elif FORM == 6
      float cell=abs(cos(arms*a*.5+w*.19));
      float face=grow*(.67+.13*cell);
      float seams=crest(a*arms+twist*r*5.+w*.4,17.);
      wave=streak(r-face,.016)+seams*streak(r-face*.66,.14)*.56;
      body=streak(r-face+ripple*.38,.07)+.23*seams;
    #elif FORM == 7
      float swirl=crest(arms*a+twist*r*12.-w*2.+n*4.,3.);
      float pockets=smoothstep(.26,.82,n*.7+grit*.3);
      body=(swirl*.62+pockets*.8)*(1.-smoothstep(grow*.44,grow+.12,r));
      wave=body*body*.70;
    #elif FORM == 8
      float vortex=crest(arms*a+twist*r*13.-w*2.+n*1.4,8.);
      float hollow=smoothstep(.10,.32,r)*(1.-smoothstep(grow*.53,grow+.13,r));
      wave=vortex*hollow;
      body=(vortex*.8+streak(r-grow*.42+ripple,.075))*hollow;
    #elif FORM == 9
      float ticks=crest(a*arms+w*.32,28.);
      float hands=crest(a+w*1.7,180.)+crest(a-w*.73+twist,260.);
      float rims=streak(r-grow*.76,.019)+.49*streak(r-grow*.61,.018);
      wave=rims+ticks*streak(r-grow*.69,.06)+hands*(1.-smoothstep(.09,grow*.64,r));
      body=streak(r-grow*.67,.115)*(.40+.60*ticks);
    #else
      for(int j=0;j<4;j++){
        float band=float(j);
        float t=clamp(progress-band*.155,0.,1.);
        float radius=.1+t*1.05;
        float edge=t*(1.-smoothstep(.55,.93,t))*step(band+.5,arms);
        float shape=streak(r+twist*.039*cos(a*6.+w)-radius,.024);
        wave+=shape*edge*2.4;
        body+=streak(r-radius+ripple,.075)*edge;
      }
    #endif

    float border=(1.-smoothstep(.69,1.,r))*(1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y))));
    vec3 color=mix(primary,accent,smoothstep(.13,.83,n));
    color=mix(color,vec3(1.,.96,.85),clamp(wave*.84,0.,1.));
    float opacity=clamp((wave*.87+body*.65)*strength*border,0.,.91);
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
  }
`;

function sheet(group,geometry,form,primary,accent,motion,ground) {
  const material=new T.ShaderMaterial({
    defines:{FORM:forms.indexOf(form)},
    uniforms:{primary:{value:primary},accent:{value:accent},motion:{value:motion},
      clock:{value:0},progress:{value:0},strength:{value:0},ground:{value:Number(ground)}},
    vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,toneMapped:false
  });
  const object=new T.Mesh(geometry,material);
  group.add(object);
  return object;
}

function sprite(group,name,color) {
  const material=new T.SpriteMaterial({map:vfxTexture(name),color,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const object=new T.Sprite(material);
  group.add(object);
  return object;
}

export function stageFinish(group,id,color,range,duration,{persistent=false,heading}={}) {
  const [form,accent,arms,twist,speed,height,map]=getProfile(id);
  const primary=new T.Color(color);
  const tint=new T.Color(accent);
  const motion=new T.Vector3(arms,twist,speed);
  const quad=new T.PlaneGeometry(2,2);
  const floor=sheet(group,quad,form,primary,tint,motion,true);
  floor.rotation.x=-Math.PI/2;
  floor.scale.setScalar(range*1.11);
  const aerial=sheet(group,quad,form,primary,tint,motion,false);
  const angled=sheet(group,quad,form,primary,tint,motion,false);
  const bearing=heading?Math.atan2(heading.x,heading.z):0;
  aerial.rotation.y=bearing+.44;
  angled.rotation.y=bearing+2.02;
  const flash=sprite(group,'flash',tint);
  const wisps=Array.from({length:persistent?4:8},(_,i)=>sprite(group,map,i%3?tint:primary));
  const onset=id==='meteor'?.27:0;
  flash.position.y=range*.34;

  return progress=>{
    const age=Math.max(0,(progress-onset)/(1-onset));
    const seconds=age*duration;
    const peak=Math.min(1,seconds*15);
    const release=1-T.MathUtils.smoothstep(progress,.78,1);
    const carry=persistent?.31*(1-Math.exp(-seconds*4)):0;
    const burst=peak*Math.exp(-seconds*2.7);
    const power=release*(burst+carry);
    for (const [index,object] of [floor,aerial,angled].entries()) {
      const phase=Math.max(0,seconds-index*.037);
      const u=object.material.uniforms;
      u.clock.value=phase;
      u.progress.value=Math.min(1,phase/(persistent?1.16:Math.max(.35,duration*(1-onset))));
      u.strength.value=power*(index===0?1.38:1.24);
      if (index) {
        const widen=.69+Math.min(.37,seconds*.54);
        object.position.y=range*(.16+height*.28);
        object.rotation.z=twist*.15*(index===1?1:-1);
        object.scale.set(range*widen,range*height*widen,1);
      }
    }
    flash.material.opacity=peak*Math.exp(-seconds*13)*release*.95;
    flash.scale.setScalar(range*(.62+Math.min(.95,seconds*4)));
    for (const [i,object] of wisps.entries()) {
      const seed=((i*17)%13)/13;
      const t=Math.max(0,seconds-i*.023);
      const angle=i*2.399963+twist*t;
      const radius=range*(.08+seed*.39+Math.min(.65,t*.7))*(form==='portal'?Math.max(.16,1-t*.75):1);
      const lift=range*(.075+height*(.28+seed*.44)*Math.sin(Math.min(2.1, t*2.6)));
      object.position.set(Math.cos(angle)*radius,lift,Math.sin(angle)*radius);
      const size=range*(.13+seed*.13);
      object.scale.set(size*(form==='blade'?2.4:1),size*(form==='bolt'?3.3:1.55),1);
      object.material.rotation=angle+t*speed*.5;
      object.material.opacity=power*Math.min(1,t*13)*(.46+seed*.42);
    }
  };
}

const trailFragment=`
  varying vec2 vUv;
  uniform vec3 color;
  uniform float head,opacity,twist;
  void main(){
    float along=vUv.x;
    float wake=smoothstep(head-.64,head-.08,along)*(1.-smoothstep(head-.05,head+.075,along));
    float seam=pow(.5+.5*cos(vUv.y*12.566+along*twist*9.-head*14.),4.);
    float glint=exp(-abs(head-along)*20.);
    vec3 tint=mix(color,vec3(1.,.95,.84),glint*.83+seam*.13);
    gl_FragColor=vec4(tint,opacity*wake*(.41+.59*seam));
    #include <colorspace_fragment>
  }
`;

function ribbon(group,path,id,width) {
  const [,accent,,twist]=getProfile(id);
  const material=new T.ShaderMaterial({vertexShader,fragmentShader:trailFragment,
    uniforms:{color:{value:new T.Color(accent)},head:{value:0},opacity:{value:0},twist:{value:twist}},
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false});
  const object=new T.Mesh(new T.TubeGeometry(path,20,width,7,false),material);
  group.add(object);
  return material.uniforms;
}

export function finishTrail(group,id,from,to) {
  const [form,accent,,twist,,,map]=getProfile(id);
  const midpoint=from.clone().lerp(to,.52);
  const direction=to.clone().sub(from);
  midpoint.y+=Math.min(.92,.23+direction.length()*.13);
  midpoint.addScaledVector(new T.Vector3(direction.z,0,-direction.x),twist*.09);
  const path=new T.CatmullRomCurve3([from,midpoint,to]);
  const uniforms=ribbon(group,path,id,form==='blade'?.14:form==='portal'?.16:.115);
  const fleck=sprite(group,map,accent);
  return t=>{
    const head=1-Math.pow(1-t,2.1);
    uniforms.head.value=head;
    uniforms.opacity.value=Math.sin(Math.PI*t)*1.2;
    path.getPoint(head,fleck.position);
    fleck.scale.set(.45+t*.30,.73+t*.30,1);
    fleck.material.rotation=t*twist;
    fleck.material.opacity=Math.sin(Math.PI*t)*.9;
  };
}

export function finishProjectile(group,id) {
  const [,accent,,twist,,,map]=getProfile(id);
  const path=new T.CatmullRomCurve3([new T.Vector3(0,0,-2.45),
    new T.Vector3(.16*twist,.11,-1.08),new T.Vector3(0,0,.12)]);
  const uniforms=ribbon(group,path,id,id==='gust'?.17:.14);
  const wisps=Array.from({length:5},()=>sprite(group,map,accent));
  return seconds=>{
    uniforms.head.value=.91+.08*Math.sin(seconds*18);
    uniforms.opacity.value=.78;
    for (const [i,object] of wisps.entries()) {
      const phase=(seconds*2.2+i/wisps.length)%1;
      const angle=i*2.3+seconds*8;
      object.position.set(Math.cos(angle)*phase*.36,Math.sin(angle)*phase*.31,-phase*2.28);
      object.scale.set(.33+phase*.52,.56+phase*.24,1);
      object.material.rotation=angle;
      object.material.opacity=(1-phase)*.76;
    }
  };
}
