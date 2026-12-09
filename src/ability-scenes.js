import {finishTrail} from './spell-finish.js';
import {python,pythonTuple} from './python-runtime.js';
import * as T from 'three';

const TAU=Math.PI*2;
const PI=Math.PI;
function luminous(group,geometry,color,options={}) {
  const material=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,...options});
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return mesh;
}
function ring(group,color,r,width=.023,segments=48,arc=TAU) {
  return luminous(group,new T.TorusGeometry(r,width,5,segments,arc),color);
}
function swarm(group,count,geometry,color,kind,radius=0,material,trail) {
  const batch=new T.InstancedMesh(geometry,material??new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending}),count);
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(batch);
  const part=new T.Object3D();
  return t=>{
    const [opacity,particles]=pythonTuple(trail?
      python.swarm_frame(kind,count,t,radius,...trail):python.swarm_frame(kind,count,t,radius));
    for(const [i,[position,rotation,scale]] of particles.entries()){
      part.position.set(...position);
      part.rotation.set(...rotation);
      part.scale.set(...scale);
      part.updateMatrix();
      batch.setMatrixAt(i,part.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;
    batch.material.opacity=opacity;
  };
}

const scenes={
  tidal(group,c,r) {
    const curtains=swarm(group,30,new T.PlaneGeometry(.6,1.15),0x53d9ff,'tidal',r);
    const foam=ring(group,0xb8faff,1,.065,56);
    foam.rotation.x=PI/2;
    foam.position.y=.21;
    return t=>{python.ability_frame('tidal',t,foam,r);curtains(t);};
  },
  quake(group,c,r) {
    const basalt=new T.MeshStandardMaterial({color:0x63485c,emissive:0xff571e,emissiveIntensity:.53,
      transparent:true,depthWrite:false,flatShading:true});
    const facets=swarm(group,27,new T.DodecahedronGeometry(.44,0),0xffa341,'quake',r,basalt);
    return facets;
  },
  aurora: (group,c,r)=>swarm(group,24,new T.ConeGeometry(.14,1.21,5),0xaafcff,'aurora',r),
  wyrm(group,c) {
    const wake=ring(group,0xff7745,.88,.04,30,PI*1.51);
    return t=>python.ability_frame('wyrm',t,wake);
  },
  beetle: (group,c)=>swarm(group,14,new T.DodecahedronGeometry(.17,0),0xffc382,'beetle'),
  jelly: (group,c)=>swarm(group,12,new T.TorusGeometry(.29,.021,6,21,PI*1.44),0x91d5ff,'jelly'),
  knight(group,c) {
    const banner=luminous(group,new T.PlaneGeometry(.69,1.14),0xaaa0ff);
    const spark=ring(group,0xfce1a9,.63,.029,18,PI*1.26);
    return t=>python.ability_frame('knight',t,banner,spark);
  },
  sporemine(group,c,r) {
    const bulb=luminous(group,new T.IcosahedronGeometry(.45,1),0xc8f777,{wireframe:true});
    const nodes=swarm(group,21,new T.SphereGeometry(.087,6,5),0xecff87,'sporemine',r);
    return t=>{python.ability_frame('sporemine',t,bulb);nodes(t);};
  },
  siphon: (group,c,r)=>swarm(group,22,new T.OctahedronGeometry(.09),0xe1ff98,'siphon',r),
  plague: (group,c,r)=>swarm(group,25,new T.TetrahedronGeometry(.115),0xbad46a,'plague',r),
  venomrain: (group,c,r)=>swarm(group,29,new T.ConeGeometry(.097,.52,5),0xc6ff4e,'venomrain',r),
  sandfall(group,c,r) {
    const top=ring(group,0xffd48b,1,.045,40);
    const sand=swarm(group,32,new T.OctahedronGeometry(.093),0xffbe64,'sandfall',r);
    top.rotation.x=PI/2;
    return t=>{python.ability_frame('sandfall',t,top,r);sand(t);};
  },
  borrow(group,c,r) {
    const dial=ring(group,0xd4e8ff,.94,.053,12);
    const hand=luminous(group,new T.BoxGeometry(.045,.80,.05),0xffd780);
    const hub=luminous(group,new T.OctahedronGeometry(.18),0xfff1b7);
    return t=>python.ability_frame('borrow',t,dial,hand,hub);
  },
  fasttick: (group,c,r)=>swarm(group,18,new T.BoxGeometry(.084,.55,.068),0xc5ffad,'fasttick',r),
  afterimage(group,c) {
    const figure=new T.Group();
    group.add(figure);
    const body=luminous(figure,new T.CapsuleGeometry(.23,.65,4,9),0xe7c18a,{wireframe:true});
    body.position.y=.8;
    const head=luminous(figure,new T.IcosahedronGeometry(.17,1),0xe5edff,{wireframe:true});
    head.position.y=1.44;
    const echo=ring(group,0xffd9ab,1.05,.034,32);
    echo.rotation.x=PI/2;
    return t=>python.ability_frame('afterimage',t,figure,body,head,echo);
  },
  swap(group,c) {
    const petals=[ring(group,0xbfaefc,.73,.063,32,PI*1.42),ring(group,0xffc2ff,.73,.058,32,PI*1.42)];
    return t=>python.ability_frame('swap',t,petals);
  },
  mirror(group,c) {
    const frame=luminous(group,new T.RingGeometry(.64,.77,4),0xffc9ff);
    const glass=luminous(group,new T.CircleGeometry(.67,4),0x9a75ec,{blending:T.NormalBlending});
    return t=>python.ability_frame('mirror',t,frame,glass);
  },
  tunnel(group,c,r) {
    const mouths=[ring(group,0xd5a0ff,.78,.065),ring(group,0x8f80ff,.98,.042),ring(group,0xffc9f7,1.16,.020)];
    return t=>python.ability_frame('tunnel',t,mouths);
  },
  prison(group,c,r) {
    const walls=new T.Group();
    group.add(walls);
    const facets=luminous(walls,new T.CylinderGeometry(r,r,2.1,6,1,true),0x8b74dd,{opacity:.24});
    const braces=swarm(walls,6,new T.OctahedronGeometry(.20,0),0xe5bcff,'prison',r);
    const top=ring(walls,0xf2c6ff,r,.046,6);
    top.rotation.x=PI/2;
    return t=>{python.ability_frame('prison',t,walls,facets,top);braces(t);};
  },

  turret(group,c) {
    const grate=ring(group,c,.72,.045,8);
    grate.rotation.x=PI/2;
    const bolts=swarm(group,8,new T.BoxGeometry(.06,.31,.06),0xffc570,'turret');
    return t=>{python.ability_frame('turret',t,grate);bolts(t);};
  },
  wolf: (group,c)=>swarm(group,12,new T.ConeGeometry(.095,.40,3),0x7ea6ff,'wolf'),
  familiar: (group,c)=>swarm(group,16,new T.OctahedronGeometry(.11),0xa5e7ff,'familiar'),
  guardian(group,c) {
    const plates=swarm(group,6,new T.CircleGeometry(.32,6),0x91defd,'guardian');
    return plates;
  },
  healer: (group,c)=>swarm(group,15,new T.TorusGeometry(.072,.014,4,10),0xffdf86,'healer'),
  prism(group,c) {
    const left=ring(group,0x9e9cff,.66,.021,6);
    const right=ring(group,0xff91e9,.81,.018,6);
    left.position.y=right.position.y=.71;
    return t=>python.ability_frame('prism',t,left,right);
  },

  venom: (group,c)=>swarm(group,10,new T.ConeGeometry(.074,.84,5),0xbafc56,'venom'),
  miasma(group,c,r) {
    const geometry=new T.PlaneGeometry(2,2,1,1);
    const uniforms={time:{value:0},color:{value:new T.Color(0x81d655)}};
    const mist=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,fragmentShader:`
        uniform float time;uniform vec3 color;varying vec2 v;
        void main(){
          vec2 p=2.*v-1.;
          float curl=sin(p.x*8.+time*18.+p.y*4.)*sin(p.y*10.-time*13.);
          float mist=(1.-smoothstep(.18,.93,length(p)+curl*.19))*smoothstep(0.,.10,time)*(1.-smoothstep(.78,1.,time));
          gl_FragColor=vec4(color*(.58+curl*.28),mist*.54);
        }
      `
    }));
    group.add(mist);
    mist.rotation.x=-PI/2;
    mist.position.y=.12;
    mist.scale.set(r,r,1);
    const spores=swarm(group,22,new T.IcosahedronGeometry(.065,0),0xb2ef5b,'miasma',r);
    return t=>{python.ability_frame('miasma',t,uniforms.time,mist);spores(t);};
  },
  acid(group,c,r) {
    const pool=luminous(group,new T.CircleGeometry(1,42),0x60a638,{opacity:.5});
    pool.rotation.x=-PI/2;pool.position.y=.02;
    const drops=swarm(group,22,new T.SphereGeometry(.093,7,5),0xd5ff54,'acid',r);
    return t=>{python.ability_frame('acid',t,pool,r);drops(t);};
  },
  paralytic: (group,c,r)=>swarm(group,15,new T.BoxGeometry(.048,.78,.048),0xd8ff7d,'paralytic',r),
  rupture: (group,c,r)=>swarm(group,30,new T.TetrahedronGeometry(.16),0xe7ff53,'rupture',r),
  stasis(group,c,r) {
    const shell=luminous(group,new T.IcosahedronGeometry(1,1),0xd5f7ff,{wireframe:true});
    const ticks=swarm(group,12,new T.BoxGeometry(.053,.45,.065),0xffdc8e,'stasis',r);
    return t=>{python.ability_frame('stasis',t,shell,r);ticks(t);};
  },
  rewind: (group,c,r)=>swarm(group,17,new T.TorusGeometry(.22,.024,5,18,PI*1.45),0xd7e7ff,'rewind',r),
  haste: (group,c)=>swarm(group,18,new T.ConeGeometry(.08,.44,3),0xffde83,'haste'),
  dilation(group,c,r) {
    const hoops=[ring(group,0xffd285,1,.018),ring(group,0xd69aff,1,.022),ring(group,0xffe1ab,1,.019)];
    return t=>python.ability_frame('dilation',t,hoops,r);
  },
  echo(group,c,r) {
    const waves=[ring(group,0xffeacb,1,.054),ring(group,0xeeb3ff,1,.032),ring(group,0xe6dcff,1,.026)];
    return t=>python.ability_frame('echo',t,waves,r);
  },
  prophecy(group,c,r) {
    const clock=ring(group,0xffd574,.77,.039,12);
    const needle=luminous(group,new T.ConeGeometry(.11,2.15,4),0xfff3cb);
    const streaks=swarm(group,16,new T.OctahedronGeometry(.13),0xffe3aa,'prophecy',r);
    return t=>{python.ability_frame('prophecy',t,clock,needle);streaks(t);};
  },
  blink(group,c) {
    const slit=luminous(group,new T.PlaneGeometry(1,2.8),0xe1bdff);
    const strips=swarm(group,12,new T.BoxGeometry(.028,.7,.032),0xcb95ff,'blink');
    return t=>{python.ability_frame('blink',t,slit);strips(t);};
  },
  gravity(group,c,r) {
    const core=luminous(group,new T.SphereGeometry(.60,20,14),0x180d2d,{blending:T.NormalBlending});
    core.position.y=1.15;
    const disk=ring(group,0xdb9fff,1,.048,44);
    const matter=swarm(group,23,new T.DodecahedronGeometry(.16,0),0xc099ff,'gravity',r);
    return t=>{python.ability_frame('gravity',t,core,disk);matter(t);};
  },
  repulse(group,c,r) {
    const front=luminous(group,new T.SphereGeometry(1,28,12,0,TAU,0,PI/2),0xb690ff,{wireframe:true});
    const spokes=swarm(group,18,new T.ConeGeometry(.072,.72,4),0xdfc2ff,'repulse',r);
    return t=>{python.ability_frame('repulse',t,front,r);spokes(t);};
  },
  gate(group,c) {
    const arch=ring(group,0xe1b7ff,.87,.078,40);
    const inside=luminous(group,new T.CircleGeometry(.80,28),0x6b3d9b,{opacity:.35});
    const glyph=ring(group,0xffe2ff,1,.021,7);
    [arch,inside,glyph].forEach(part=>{part.position.y=1.01;});
    return t=>python.ability_frame('gate',t,arch,inside,glyph);
  }
};

export function setupAbilityScene(group,id,color,range) {
  return scenes[id](group,color,range);
}

function trailShape(group,id,start,end,color) {
  if (id==='wolf'||id==='knight') {
    const arc=ring(group,id==='knight'?0xffe3a9:0x8dc9ff,id==='knight'?.78:.45,.055,24,PI*1.13);
    arc.position.copy(end);
    return t=>python.ability_frame('trail_arc',t,arc);
  }
  if (id==='wyrm'||id==='beetle'||id==='jelly') {
    const tint={wyrm:0xff7830,beetle:0xe7cd78,jelly:0x8ad5ff}[id];
    const count=id==='wyrm'?14:id==='jelly'?9:6;
    return swarm(group,count,id==='jelly'?new T.TorusGeometry(.15,.025,5,12,PI*1.7):
      new T.OctahedronGeometry(id==='wyrm'?.155:.21,0),tint,id,0,undefined,[start,end]);
  }
  if (id==='turret'||id==='familiar') {
    const projectile=luminous(group,id==='turret'?new T.IcosahedronGeometry(.17,1):
      new T.OctahedronGeometry(.18),id==='turret'?0xffa842:0xb4efff);
    projectile.scale.set(.68,.68,id==='turret'?2.3:1.64);
    projectile.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.clone().sub(start).normalize());
    return t=>python.ability_frame('trail_shot',t,id,projectile,start,end);
  }
  const midpoint=start.clone().lerp(end,.55);
  midpoint.y+=.24;
  const path=new T.CatmullRomCurve3([start,midpoint,end]);
  const tube=luminous(group,new T.TubeGeometry(path,12,id==='prism'?.043:id==='tunnel'?.10:.065,5,false),color);
  if(id==='mirror'||id==='swap') {
    const upper=path.clone();
    upper.points[1].y+=.57;
    const second=luminous(group,new T.TubeGeometry(upper,12,.048,5,false),0xffcdff);
    return t=>python.ability_frame('trail_tube',t,tube,second);
  }
  return t=>python.ability_frame('trail_tube',t,tube);
}

export function abilityTrail(group,id,from,to,color) {
  const fromY={wolf:.53,turret:.78,prism:.91,familiar:1.40,wyrm:1.50,beetle:.39,jelly:1.48,knight:1.16}[id]??-.56;
  const start=from.clone().add(new T.Vector3(0,fromY,0));
  const end=to.clone();
  const drawShape=trailShape(group,id,start,end,color);
  const drawFinish=finishTrail(group,id,start,end);
  return t=>{
    drawShape(t);
    drawFinish(t);
  };
}
