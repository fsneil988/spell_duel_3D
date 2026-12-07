import {finishTrail} from './spell-finish.js';
import * as T from 'three';

const TAU=Math.PI*2;
const PI=Math.PI;
const clamp=t=>Math.max(0,Math.min(1,t));
const fade=t=>Math.sin(PI*clamp(t));
const ease=t=>1-(1-clamp(t))**3;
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
function swarm(group,count,geometry,color,pose,material) {
  const batch=new T.InstancedMesh(geometry,material??new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending}),count);
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(batch);
  const part=new T.Object3D();
  return t=>{
    for(let i=0;i<count;i++){
      pose(part,i/count,((i*19+7)%count)/count,t,i);
      part.updateMatrix();
      batch.setMatrixAt(i,part.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;
    batch.material.opacity=Math.min(1,fade(t)*2.1);
  };
}

const scenes={
  tidal(group,c,r) {
    const curtains=swarm(group,30,new T.PlaneGeometry(.6,1.15),0x53d9ff,(p,f,s,t)=>{
      const a=f*TAU, sweep=ease(t);
      const d=.45+r*sweep;
      p.position.set(Math.cos(a)*d,.19+fade(t)*(.53+s*.39),Math.sin(a)*d);
      p.rotation.set(-.12,a+PI/2,-.34);
      p.scale.set(1.15,.12+fade(t)*1.11,1);
    });
    const foam=ring(group,0xb8faff,1,.065,56);
    foam.rotation.x=PI/2;
    foam.position.y=.21;
    return t=>{foam.scale.setScalar(.2+r*ease(t));foam.material.opacity=fade(t);curtains(t);};
  },
  quake(group,c,r) {
    const basalt=new T.MeshStandardMaterial({color:0x63485c,emissive:0xff571e,emissiveIntensity:.53,
      transparent:true,depthWrite:false,flatShading:true});
    const facets=swarm(group,27,new T.DodecahedronGeometry(.44,0),0xffa341,(p,f,s,t,i)=>{
      const wave=Math.floor(i/9), burst=clamp(t*3.8-wave*.92);
      const a=f*TAU,dist=r*(.22+wave*.32)*(.75+s*.26);
      p.position.set(Math.cos(a)*dist,.035+fade(burst)*(.5+s*1.25),Math.sin(a)*dist);
      p.rotation.set(burst*3,a,burst*2);
      p.scale.set(1.1,.55+fade(burst)*.86,1.3).multiplyScalar(.02+fade(burst));
    },basalt);
    return facets;
  },
  aurora: (group,c,r)=>swarm(group,24,new T.ConeGeometry(.14,1.21,5),0xaafcff,(p,f,s,t,i)=>{
    const batch=Math.floor(i/8), phase=clamp(t*3.6-batch*.91), a=f*TAU;
    const dist=r*(.25+s*.58);
    p.position.set(Math.cos(a)*dist,.34+(1-phase)*4.6,Math.sin(a)*dist);
    p.rotation.set(.45,s*TAU,PI-.24);
    p.scale.set(.73,1.5,.73).multiplyScalar(.006+fade(phase)*(.56+s*.52));
  }),
  wyrm(group,c) {
    const wake=ring(group,0xff7745,.88,.04,30,PI*1.51);
    return t=>{
      wake.position.set(0,1.48+.4*fade(t),.05);
      wake.rotation.set(.91+t*.4,t*4,-t*6);
      wake.scale.setScalar(.61+fade(t)*.72);
      wake.material.opacity=fade(t)*.8;
    };
  },
  beetle: (group,c)=>swarm(group,14,new T.DodecahedronGeometry(.17,0),0xffc382,(p,f,s,t)=>{
    const d=(f+t*5)%1;
    p.position.set((f>.5?.61:-.61)*(.5+s*.65),.05+fade(d)*.33,d*1.42);
    p.rotation.set(d*9,s*TAU,0);
    p.scale.setScalar(.02+fade(d)*.86);
  }),
  jelly: (group,c)=>swarm(group,12,new T.TorusGeometry(.29,.021,6,21,PI*1.44),0x91d5ff,(p,f,s,t)=>{
    const a=f*TAU+t*6;
    const r=.38+s*.50;
    p.position.set(Math.cos(a)*r,.53+((f+t*3)%1)*1.26,Math.sin(a)*r);
    p.rotation.set(1.38,a,t*3);p.scale.setScalar(.50+s*.7);
  }),
  knight(group,c) {
    const banner=luminous(group,new T.PlaneGeometry(.69,1.14),0xaaa0ff);
    const spark=ring(group,0xfce1a9,.63,.029,18,PI*1.26);
    return t=>{
      banner.position.set(.28,1.02,.48);
      banner.rotation.set(.09,Math.sin(t*19)*.68,.20);
      banner.scale.set(.4+fade(t)*.64,1,1);
      banner.material.opacity=fade(t)*.39;
      spark.position.y=.26;
      spark.rotation.set(PI/2,t*.23,-t*7);
      spark.material.opacity=fade(t)*.73;
    };
  },
  sporemine(group,c,r) {
    const bulb=luminous(group,new T.IcosahedronGeometry(.45,1),0xc8f777,{wireframe:true});
    const nodes=swarm(group,21,new T.SphereGeometry(.087,6,5),0xecff87,(p,f,s,t)=>{
      const a=f*TAU,pulse=.56+.44*Math.sin(t*TAU*3+s);
      p.position.set(Math.cos(a)*r*.44*pulse,.13+(s+.22)*pulse,Math.sin(a)*r*.44*pulse);
      p.rotation.set(0,a,0);p.scale.setScalar(.26+pulse*.8);
    });
    return t=>{bulb.position.y=.38;bulb.scale.setScalar(.18+.79*fade(t)+.15*Math.sin(t*TAU*4));bulb.material.opacity=.79*fade(t);nodes(t);};
  },
  siphon: (group,c,r)=>swarm(group,22,new T.OctahedronGeometry(.09),0xe1ff98,(p,f,s,t)=>{
    const a=f*TAU+t*6,dist=r*(1-ease(t))*(.45+s*.54);
    p.position.set(Math.cos(a)*dist,.17+t*1.69,Math.sin(a)*dist);
    p.rotation.set(a,t*12,f*8);p.scale.set(.59,1.7,.59).multiplyScalar(.24+fade(t)*1.1);
  }),
  plague: (group,c,r)=>swarm(group,25,new T.TetrahedronGeometry(.115),0xbad46a,(p,f,s,t)=>{
    const a=f*TAU,o=((s+t*3.2)%1),d=r*o*(.6+s*.37);
    p.position.set(Math.cos(a)*d,.24+fade(o)*(1.05+s*.93),Math.sin(a)*d);
    p.rotation.set(o*PI,a,t*6);p.scale.setScalar(.1+fade(o)*.95);
  }),
  venomrain: (group,c,r)=>swarm(group,29,new T.ConeGeometry(.097,.52,5),0xc6ff4e,(p,f,s,t)=>{
    const a=f*TAU,k=(t*4+s)%1,d=r*(.22+s*.71);
    p.position.set(Math.cos(a)*d,.16+4.35*(1-k),Math.sin(a)*d);
    p.rotation.set(.18,0,PI);p.scale.set(.65,.91+k*.9,.65).multiplyScalar(.14+fade(k));
  }),
  sandfall(group,c,r) {
    const top=ring(group,0xffd48b,1,.045,40);
    const sand=swarm(group,32,new T.OctahedronGeometry(.093),0xffbe64,(p,f,s,t)=>{
      const a=f*TAU,drop=(s+t*4)%1;
      const d=r*(.56+.31*drop)*(1-.66*Math.sin(drop*PI));
      p.position.set(Math.cos(a)*d,.12+(1-drop)*3.65,Math.sin(a)*d);
      p.rotation.set(t*9,a,t*12);p.scale.set(.85,1.1+drop,.85).multiplyScalar(fade(drop));
    });
    top.rotation.x=PI/2;
    return t=>{top.position.y=3.8-t*.6;top.scale.setScalar(.07+r*.68*ease(t*4));top.material.opacity=fade(t)*.7;sand(t);};
  },
  borrow(group,c,r) {
    const dial=ring(group,0xd4e8ff,.94,.053,12);
    const hand=luminous(group,new T.BoxGeometry(.045,.80,.05),0xffd780);
    const hub=luminous(group,new T.OctahedronGeometry(.18),0xfff1b7);
    return t=>{
      for(const node of [dial,hand,hub]){node.position.y=1.34+t*.9;node.material.opacity=fade(t);}
      dial.rotation.z=-ease(t)*TAU*1.4;
      hand.rotation.z=dial.rotation.z*.53+TAU*t;
      dial.scale.setScalar(.19+ease(t)*1.15);
      hub.scale.setScalar(.22+fade(t)*1.68);
    };
  },
  fasttick: (group,c,r)=>swarm(group,18,new T.BoxGeometry(.084,.55,.068),0xc5ffad,(p,f,s,t)=>{
    const w=(t*t*8+s)%1,a=f*TAU+w*3.4;
    p.position.set(Math.cos(a)*r*(.21+s*.59),.20+w*1.34,Math.sin(a)*r*(.21+s*.59));
    p.rotation.set(.38,Math.atan2(Math.cos(a),-Math.sin(a)),s*1.9);
    p.scale.set(.65,.6+w*1.45,.65);
  }),
  afterimage(group,c) {
    const figure=new T.Group();
    group.add(figure);
    const body=luminous(figure,new T.CapsuleGeometry(.23,.65,4,9),0xe7c18a,{wireframe:true});
    body.position.y=.8;
    const head=luminous(figure,new T.IcosahedronGeometry(.17,1),0xe5edff,{wireframe:true});
    head.position.y=1.44;
    const echo=ring(group,0xffd9ab,1.05,.034,32);
    echo.rotation.x=PI/2;
    return t=>{
      figure.rotation.y=-t*1.4;
      const strength=fade(t)*(.75+.25*Math.cos(t*37));
      body.material.opacity=head.material.opacity=strength*.80;
      echo.position.y=.18+t*.52;
      echo.scale.setScalar(.5+t*.8);
      echo.material.opacity=strength;
    };
  },
  swap(group,c) {
    const petals=[ring(group,0xbfaefc,.73,.063,32,PI*1.42),ring(group,0xffc2ff,.73,.058,32,PI*1.42)];
    return t=>petals.forEach((p,i)=>{
      p.position.y=.83+i*.20;
      p.rotation.set(1.15+Math.sin(t*PI)*.36,t*3+i*PI*.5,(i===0?1:-1)*t*6);
      p.scale.setScalar(.35+fade(t)*1.08);
      p.material.opacity=fade(t);
    });
  },
  mirror(group,c) {
    const frame=luminous(group,new T.RingGeometry(.64,.77,4),0xffc9ff);
    const glass=luminous(group,new T.CircleGeometry(.67,4),0x9a75ec,{blending:T.NormalBlending});
    return t=>{
      const opening=.005+fade(t)**.6;
      for(const panel of [frame,glass]){
        panel.position.y=1.23;
        panel.rotation.set(0,t*1.4,PI/4);
        panel.scale.set(opening*.80,opening*1.61,1);
      }
      frame.material.opacity=fade(t)*.94;
      glass.material.opacity=fade(t)*.31;
    };
  },
  tunnel(group,c,r) {
    const mouths=[ring(group,0xd5a0ff,.78,.065),ring(group,0x8f80ff,.98,.042),ring(group,0xffc9f7,1.16,.020)];
    return t=>mouths.forEach((p,i)=>{
      p.position.set(0,.94+i*.10,-i*.38);
      p.rotation.set(0,fade(t)*.46,-t*(2+i));
      p.scale.setScalar(.01+ease(t)*( .68+i*.16));
      p.material.opacity=fade(t)*(1-i*.12);
    });
  },
  prison(group,c,r) {
    const walls=new T.Group();
    group.add(walls);
    const facets=luminous(walls,new T.CylinderGeometry(r,r,2.1,6,1,true),0x8b74dd,{opacity:.24});
    const braces=swarm(walls,6,new T.OctahedronGeometry(.20,0),0xe5bcff,(p,f,s,t)=>{
      const a=f*TAU;
      p.position.set(Math.cos(a)*r,1.18,Math.sin(a)*r);
      p.rotation.set(0,a,0);p.scale.set(.65,5.3+fade(t)*1.2,.65);
    });
    const top=ring(walls,0xf2c6ff,r,.046,6);
    top.rotation.x=PI/2;
    return t=>{
      const height=Math.max(.01,ease(t*5));
      walls.scale.y=height;
      facets.position.y=1.05;
      top.position.y=2.13;
      facets.material.opacity=fade(t)*.32;
      top.material.opacity=fade(t);
      braces(t);
    };
  },

  turret(group,c) {
    const grate=ring(group,c,.72,.045,8);
    grate.rotation.x=PI/2;
    const bolts=swarm(group,8,new T.BoxGeometry(.06,.31,.06),0xffc570,(p,f,s,t)=>{
      const a=f*TAU;const k=ease(t*5);
      p.position.set(Math.cos(a)*(.2+.62*k),.11+.21*k,Math.sin(a)*(.2+.62*k));
      p.rotation.set(0,a,k*.7);p.scale.setScalar(.1+k);
    });
    return t=>{grate.scale.setScalar(.4+ease(t*6)*.76);grate.material.opacity=fade(t)*.68;bolts(t);};
  },
  wolf: (group,c)=>swarm(group,12,new T.ConeGeometry(.095,.40,3),0x7ea6ff,(p,f,s,t)=>{
    const wave=(t*5+f)%1;
    p.position.set((f>.5?1:-1)*(.18+s*.68),.08+wave*.2, .2+wave*1.44);
    p.rotation.set(.68,0,(f>.5?1:-1)*.24);p.scale.setScalar(.02+(1-wave)*.9);
  }),
  familiar: (group,c)=>swarm(group,16,new T.OctahedronGeometry(.11),0xa5e7ff,(p,f,s,t)=>{
    const a=f*TAU+t*7;
    p.position.set(Math.cos(a)*(.42+s*.72),.90+s*.58,Math.sin(a)*(.42+s*.72));
    p.rotation.set(a,t*9+a,s*TAU);p.scale.set(.37,1.45,.47).multiplyScalar(.35+s*.69);
  }),
  guardian(group,c) {
    const plates=swarm(group,6,new T.CircleGeometry(.32,6),0x91defd,(p,f,s,t)=>{
      const a=f*TAU;
      const expand=.74+.21*Math.sin(t*TAU*4);
      p.position.set(Math.cos(a)*expand,.65+s*.62,Math.sin(a)*expand);
      p.rotation.set(0,PI/2-a,0);p.scale.setScalar(.6+.35*Math.sin(t*TAU*4));
    });
    return plates;
  },
  healer: (group,c)=>swarm(group,15,new T.TorusGeometry(.072,.014,4,10),0xffdf86,(p,f,s,t)=>{
    const y=(f+t*6)%1,a=f*TAU+t*4;
    p.position.set(Math.cos(a)*(.38+y*.55),y*1.62,Math.sin(a)*(.38+y*.55));
    p.rotation.set(a,t*4,f*TAU);p.scale.setScalar(.2+fade(y)*.72);
  }),
  prism(group,c) {
    const left=ring(group,0x9e9cff,.66,.021,6);
    const right=ring(group,0xff91e9,.81,.018,6);
    left.position.y=right.position.y=.71;
    return t=>{
      left.rotation.set(.7,t*8,.7);right.rotation.set(-.7,-t*8,-.7);
      left.material.opacity=right.material.opacity=.7*fade(t);
    };
  },

  venom: (group,c)=>swarm(group,10,new T.ConeGeometry(.074,.84,5),0xbafc56,(p,f,s,t)=>{
    const a=f*TAU, fall=clamp(t*2.75-s*.63);
    p.position.set(Math.cos(a)*(1.2-fall*.68),.13+2.35*(1-fall),Math.sin(a)*(1.2-fall*.68));
    p.rotation.set(.39,0,PI+(f-.5)*.56);p.scale.setScalar(.04+fade(t)*(.8+s*.46));
  }),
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
    const spores=swarm(group,22,new T.IcosahedronGeometry(.065,0),0xb2ef5b,(p,f,s,t)=>{
      const a=f*TAU+t*5,y=(s+t*3)%1;
      p.position.set(Math.cos(a)*r*(.18+s*.64),.14+y*1.46,Math.sin(a)*r*(.18+s*.64));
      p.rotation.set(t*4,a,0);p.scale.setScalar(.15+fade(y)*1.2);
    });
    return t=>{uniforms.time.value=t;mist.rotation.z=t*.45;spores(t);};
  },
  acid(group,c,r) {
    const pool=luminous(group,new T.CircleGeometry(1,42),0x60a638,{opacity:.5});
    pool.rotation.x=-PI/2;pool.position.y=.02;
    const drops=swarm(group,22,new T.SphereGeometry(.093,7,5),0xd5ff54,(p,f,s,t)=>{
      const y=clamp(t*1.7-s*.35),a=f*TAU;
      p.position.set(Math.cos(a)*r*y,.02+Math.sin(y*PI)*(.22+s*.98),Math.sin(a)*r*y);
      p.rotation.set(0,a,0);p.scale.set(.74,1.1+s*1.8,.74);
    });
    return t=>{pool.scale.setScalar(Math.max(.01,r*ease(t*2.2)));pool.material.opacity=.41*fade(t);drops(t);};
  },
  paralytic: (group,c,r)=>swarm(group,15,new T.BoxGeometry(.048,.78,.048),0xd8ff7d,(p,f,s,t)=>{
    const a=f*TAU,step=Math.floor(t*15+Math.floor(f*7))/15;
    const radius=r*(.2+s*.63)*(1-step*.3);
    p.position.set(Math.cos(a)*radius,.38+s*.82,Math.sin(a)*radius);
    p.rotation.set(PI/3+Math.sin(step*22+f*9),a,t*1.3);
    p.scale.set(.8,.65+step,1);
  }),
  rupture: (group,c,r)=>swarm(group,30,new T.TetrahedronGeometry(.16),0xe7ff53,(p,f,s,t)=>{
    const burst=clamp((t-.15)*1.23),a=f*TAU+burst*.47;
    const spread=r*(.11+ease(burst)*(.37+s*.50));
    p.position.set(Math.cos(a)*spread,Math.sin(burst*PI)*(.8+s*1.56),Math.sin(a)*spread);
    p.rotation.set(t*8,s*TAU,burst*3);p.scale.setScalar(.1+fade(t)*(.7+s));
  }),
  stasis(group,c,r) {
    const shell=luminous(group,new T.IcosahedronGeometry(1,1),0xd5f7ff,{wireframe:true});
    const ticks=swarm(group,12,new T.BoxGeometry(.053,.45,.065),0xffdc8e,(p,f,s,t)=>{
      const a=f*TAU;
      p.position.set(Math.cos(a)*r*.86, .43+s*.25,Math.sin(a)*r*.86);
      p.rotation.set(0,-a,0);p.scale.setScalar(.1+ease(t*6));
    });
    return t=>{
      const s=Math.max(.03,ease(t*6));
      shell.position.y=.5;
      shell.scale.set(r*s,.9*s,r*s);
      shell.material.opacity=.51*fade(t);
      ticks(t);
    };
  },
  rewind: (group,c,r)=>swarm(group,17,new T.TorusGeometry(.22,.024,5,18,PI*1.45),0xd7e7ff,(p,f,s,t)=>{
    const a=f*TAU-t*8,k=1-ease(t);
    p.position.set(Math.cos(a)*r*k,.18+s*(.2+k*2.35),Math.sin(a)*r*k);
    p.rotation.set(a,1.1-t*2,-t*4);p.scale.setScalar(.26+s*.8);
  }),
  haste: (group,c)=>swarm(group,18,new T.ConeGeometry(.08,.44,3),0xffde83,(p,f,s,t)=>{
    const up=(f+t*8)%1,a=f*TAU;
    p.position.set(Math.cos(a)*(.34+s*.84),up*2.1,Math.sin(a)*(.34+s*.84));
    p.rotation.set(0,a,0);p.scale.set(.8,1.8*(1-up)+.1,.8);
  }),
  dilation(group,c,r) {
    const hoops=[ring(group,0xffd285,1,.018),ring(group,0xd69aff,1,.022),ring(group,0xffe1ab,1,.019)];
    return t=>hoops.forEach((shape,i)=>{
      shape.rotation.set(PI/2+i*.11,t*.12,(i%2?1:-1)*t*2);
      shape.position.y=.18+i*.46;
      shape.scale.setScalar(Math.max(.02,r*(.70+i*.11)*ease(t*5)));
      shape.material.opacity=(.42+i*.12)*fade(t);
    });
  },
  echo(group,c,r) {
    const waves=[ring(group,0xffeacb,1,.054),ring(group,0xeeb3ff,1,.032),ring(group,0xe6dcff,1,.026)];
    return t=>waves.forEach((wave,i)=>{
      const beat=clamp(t*1.29-i*.17);
      wave.rotation.x=PI/2;
      wave.position.y=.16+i*.18+beat*.28;
      wave.scale.setScalar(.06+ease(beat)*r);
      wave.material.opacity=fade(beat)*.93;
    });
  },
  prophecy(group,c,r) {
    const clock=ring(group,0xffd574,.77,.039,12);
    const needle=luminous(group,new T.ConeGeometry(.11,2.15,4),0xfff3cb);
    const streaks=swarm(group,16,new T.OctahedronGeometry(.13),0xffe3aa,(p,f,s,t)=>{
      const a=f*TAU,rise=clamp(t*1.55-s*.3);
      p.position.set(Math.cos(a)*r*(1-rise*.88),.1+rise*2.62,Math.sin(a)*r*(1-rise*.88));
      p.rotation.set(t*8,0,a);p.scale.set(.5,1+s,.5);
    });
    return t=>{
      clock.position.y=2.0;
      clock.rotation.set(.2,t*.65,-t*TAU);
      clock.material.opacity=fade(t)*.9;
      needle.position.y=.66+ease(t)*1.35;
      needle.rotation.z=PI;
      needle.scale.set(.6+fade(t)*.7,.4+ease(t)*1.1,.6+fade(t)*.7);
      needle.material.opacity=fade(t);
      streaks(t);
    };
  },
  blink(group,c) {
    const slit=luminous(group,new T.PlaneGeometry(1,2.8),0xe1bdff);
    const strips=swarm(group,12,new T.BoxGeometry(.028,.7,.032),0xcb95ff,(p,f,s,t)=>{
      const a=f*TAU;
      p.position.set(Math.cos(a)*t*1.1,.14+s*1.45,Math.sin(a)*t*1.1);
      p.rotation.set(0,a,s*.82);p.scale.set(.63,fade(t)*1.5+.035,.63);
    });
    return t=>{
      slit.position.y=1.18;
      slit.rotation.y=t*1.45;
      slit.scale.set(.56*fade(t)**2+.015,.71+.42*t,1);
      slit.material.opacity=fade(t)*.77;
      strips(t);
    };
  },
  gravity(group,c,r) {
    const core=luminous(group,new T.SphereGeometry(.60,20,14),0x180d2d,{blending:T.NormalBlending});
    core.position.y=1.15;
    const disk=ring(group,0xdb9fff,1,.048,44);
    const matter=swarm(group,23,new T.DodecahedronGeometry(.16,0),0xc099ff,(p,f,s,t)=>{
      const drift=(s+t*3)%1,a=f*TAU+drift*5.8;
      const rad=.3+r*(1-drift)*(.61+s*.35);
      p.position.set(Math.cos(a)*rad,.1+drift*1.07,Math.sin(a)*rad);
      p.rotation.set(t*13,f*TAU,drift*3);p.scale.setScalar(.2+fade(drift)*1.29);
    });
    return t=>{
      core.scale.setScalar(.02+fade(t)*1.35);core.material.opacity=.96;
      disk.position.y=1.15;disk.rotation.set(1.1,t*2.4,t);
      disk.scale.setScalar(.2+fade(t)*1.47);disk.material.opacity=.79*fade(t);
      matter(t);
    };
  },
  repulse(group,c,r) {
    const front=luminous(group,new T.SphereGeometry(1,28,12,0,TAU,0,PI/2),0xb690ff,{wireframe:true});
    const spokes=swarm(group,18,new T.ConeGeometry(.072,.72,4),0xdfc2ff,(p,f,s,t)=>{
      const a=f*TAU,d=ease(t)*r;
      p.position.set(Math.cos(a)*d,.26+s*.66,Math.sin(a)*d);
      p.rotation.set(0,-a,PI/2);p.scale.setScalar(.15+fade(t)*1.43);
    });
    return t=>{
      const size=.04+ease(t)*r;
      front.scale.set(size,size*.53,size);
      front.material.opacity=fade(t)*.61;
      spokes(t);
    };
  },
  gate(group,c) {
    const arch=ring(group,0xe1b7ff,.87,.078,40);
    const inside=luminous(group,new T.CircleGeometry(.80,28),0x6b3d9b,{opacity:.35});
    const glyph=ring(group,0xffe2ff,1,.021,7);
    [arch,inside,glyph].forEach(part=>{part.position.y=1.01;});
    return t=>{
      const opening=Math.max(.01,Math.min(1,t*10,(1-t)*12));
      for(const part of [arch,inside,glyph]){
        part.rotation.y=t*.58;
        part.scale.set(opening*.81,opening*1.22,1);
      }
      glyph.rotation.z=t*TAU;
      arch.material.opacity=opening;
      inside.material.opacity=opening*(.22+.16*Math.sin(t*20));
      glyph.material.opacity=opening*.74;
    };
  }
};

export function setupAbilityScene(group,id,color,range) {
  return scenes[id](group,color,range);
}

function trailShape(group,id,start,end,color) {
  if (id==='wolf'||id==='knight') {
    const arc=ring(group,id==='knight'?0xffe3a9:0x8dc9ff,id==='knight'?.78:.45,.055,24,PI*1.13);
    arc.position.copy(end);
    return t=>{
      arc.rotation.set(.5+t,.6,t*3);
      arc.scale.setScalar(.45+t*.95);
      arc.material.opacity=fade(t);
    };
  }
  if (id==='wyrm'||id==='beetle'||id==='jelly') {
    const tint={wyrm:0xff7830,beetle:0xe7cd78,jelly:0x8ad5ff}[id];
    const count=id==='wyrm'?14:id==='jelly'?9:6;
    return swarm(group,count,id==='jelly'?new T.TorusGeometry(.15,.025,5,12,PI*1.7):
      new T.OctahedronGeometry(id==='wyrm'?.155:.21,0),tint,(p,f,s,t)=>{
      const k=clamp(ease(t)*1.26-f*.35);
      p.position.copy(start).lerp(end,k);
      p.position.x+=Math.sin(f*TAU+s)*(id==='beetle'?.76:.37)*fade(t);
      p.position.y+=fade(t)*(.15+s*.42);
      p.rotation.set(k*6,s*TAU,t*3);
      p.scale.setScalar(.04+fade(t)*(1+s*.9));
    });
  }
  if (id==='turret'||id==='familiar') {
    const projectile=luminous(group,id==='turret'?new T.IcosahedronGeometry(.17,1):
      new T.OctahedronGeometry(.18),id==='turret'?0xffa842:0xb4efff);
    projectile.scale.set(.68,.68,id==='turret'?2.3:1.64);
    projectile.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.clone().sub(start).normalize());
    return t=>{
      projectile.position.copy(start).lerp(end,ease(t));
      projectile.material.opacity=1-t*.7;
      if(id==='familiar') projectile.rotateZ(.14);
    };
  }
  const midpoint=start.clone().lerp(end,.55);
  midpoint.y+=.24;
  const path=new T.CatmullRomCurve3([start,midpoint,end]);
  const tube=luminous(group,new T.TubeGeometry(path,12,id==='prism'?.043:id==='tunnel'?.10:.065,5,false),color);
  if(id==='mirror'||id==='swap') {
    const upper=path.clone();
    upper.points[1].y+=.57;
    const second=luminous(group,new T.TubeGeometry(upper,12,.048,5,false),0xffcdff);
    return t=>{tube.material.opacity=fade(t);second.material.opacity=fade(t)*.80;};
  }
  return t=>{tube.material.opacity=fade(t);};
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
