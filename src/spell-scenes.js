import * as T from 'three';

const TAU=Math.PI*2;
const PI=Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));

function luminous(group,geometry,color,opacity=1) {
  const material=new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending});
  const object=new T.Mesh(geometry,material);
  group.add(object);
  return object;
}

function particles(group,count,geometry,color,pose,material) {
  const batch=new T.InstancedMesh(geometry,material??new T.MeshBasicMaterial({
    color,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),count);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;
  group.add(batch);
  const piece=new T.Object3D();
  return t=>{
    for(let i=0;i<count;i++) {
      const seed=((i*71+19)%count)/count;
      pose(piece,i/count,seed,t,i);
      piece.updateMatrix();
      batch.setMatrixAt(i,piece.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;
  };
}

function smoke(group,color,count,profile=0) {
  const base=new T.PlaneGeometry(1,1);
  const geometry=new T.InstancedBufferGeometry().copy(base);
  base.dispose();
  geometry.instanceCount=count;
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i/count),1));
  const uniforms={age:{value:0},tint:{value:new T.Color(color)},profile:{value:profile}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute float seed;
      uniform float age,profile;
      varying vec2 local;
      varying float life,phase;
      void main(){
        float random=fract(seed*27.9+.31);
        life=clamp((age-random*.25)*1.3,0.,1.);
        phase=seed;
        float a=seed*6.283185+life*.9;
        float d=(.2+life*(1.9+min(1.,profile)*2.3))*(.73+random*.55);
        vec3 center=vec3(cos(a)*d,.28+life*(.75+random*1.65),sin(a)*d);
        if(profile>1.5){
          float height=seed*7.1;
          a=seed*66.+age*13.+height;
          d=(.31+height*.30)*(.46+life*.64);
          center=vec3(cos(a)*d,height,sin(a)*d);
        }
        vec4 view=modelViewMatrix*vec4(center,1.);
        float depth=-view.z;
        life*=smoothstep(.18,.63,depth);
        view.xy+=position.xy*(.16+life*(1.8+random*.7));
        gl_Position=projectionMatrix*view;
        local=uv*2.-1.;
      }
    `,
    fragmentShader:`
      uniform vec3 tint;
      uniform float profile;
      varying vec2 local;
      varying float life,phase;
      void main(){
        float seed=phase*23.;
        float disrupt=.19*sin(local.x*12.+seed+life*8.)*sin(local.y*8.-seed);
        float mask=1.-smoothstep(.19,.96,length(local)+disrupt);
        float alpha=mask*smoothstep(0.,.08,life)*(1.-smoothstep(.35,1.,life));
        if(alpha<.012) discard;
        vec3 ember=vec3(.94,.24,.057);
        float hot=(1.-smoothstep(.07,.5,life))*mask;
        if(profile>1.5) hot=0.;
        gl_FragColor=vec4(mix(tint*(.45+.45*mask),ember,hot*.76),alpha*.72);
      }
    `
  });
  const cloud=new T.Mesh(geometry,material);
  cloud.frustumCulled=false;
  group.add(cloud);
  return t=>{uniforms.age.value=t;};
}

function orient(group,heading) {
  const space=new T.Group();
  if(heading) space.rotation.y=Math.atan2(-heading.x,-heading.z);
  group.add(space);
  return space;
}

function frostFront(group,range) {
  const uniforms={age:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform float age;
      varying vec2 vUv;
      void main(){
        vec2 p=vec2(vUv.x*2.-1.,1.-vUv.y);
        float front=min(.99,age*2.4);
        float wing=.29+p.y*.62;
        float spread=1.-smoothstep(wing*.73,wing,abs(p.x));
        float behind=1.-smoothstep(front-.1,front+.015,p.y);
        float seam=pow(abs(sin(p.x*36.+sin(p.y*37.)*.8)*sin(p.y*54.)),14.);
        float wave=exp(-abs(p.y-front)*36.)*.78;
        float alpha=(.22+seam*.42+wave)*spread*behind*(1.-smoothstep(.59,1.,age));
        if(alpha<.015) discard;
        gl_FragColor=vec4(mix(vec3(.13,.54,.94),vec3(.72,.97,1.),min(1.,seam+wave)),alpha);
      }
    `
  });
  const ice=new T.Mesh(new T.PlaneGeometry(range*.88,range),material);
  ice.rotation.x=-PI/2;
  ice.position.set(0,.035,-range/2);
  group.add(ice);
  return t=>{uniforms.age.value=t;};
}

const scenes={
  shield(group,{color}) {
    const orbit=particles(group,24,new T.OctahedronGeometry(.12),color,(p,f,s,t)=>{
      const a=f*TAU+(t<.62?t:.62-(t-.62)*1.9)*8;
      const r=1.4+Math.sin(t*PI)*.42;
      p.position.set(Math.cos(a)*r,Math.sin(f*TAU*3)*.77,Math.sin(a)*r);
      p.rotation.set(f*TAU,a,0);
      p.scale.setScalar(.1+Math.sin(t*PI)*(.65+s));
    });
    return orbit;
  },
  fire(group) {
    const ash=smoke(group,0x453240,13);
    const tongues=particles(group,30,new T.OctahedronGeometry(.12),0xff8b30,(p,f,s,t)=>{
      const a=f*TAU+t*.7;
      const r=Math.sqrt(t)*(1.9+s*1.7);
      p.position.set(Math.cos(a)*r,Math.sin(t*PI)*(.45+s*1.9),Math.sin(a)*r);
      p.rotation.set(f*TAU+t*7,t*7,f*TAU);
      p.scale.set(.62,1.1+s*2.4,.62).multiplyScalar((1-t)*(.61+s));
    });
    return t=>{ash(t);tongues(t);};
  },
  ice(group,{range,heading}) {
    const space=orient(group,heading);
    const freezing=frostFront(space,range);
    const frost=particles(space,45,new T.ConeGeometry(.12,.52,5),0xb3f7ff,(p,f,s,t,i)=>{
      const row=(i%9)/8;
      const lateral=((i%5)-2)*.265;
      const grow=clamp(t*3.3-row*1.5);
      const z=-range*(.11+.86*row);
      p.position.set(lateral*(1+row*1.85),grow*(.38+s*.33),z);
      p.rotation.set(-.33-row*.55,0,lateral*.48);
      p.scale.set(1+row*.57,grow*(1.7+s*2.7),1+row*.57);
    });
    return t=>{frost(t);freezing(t);};
  },
  gust(group,{heading}) {
    const space=orient(group,heading);
    const stream=particles(space,35,new T.BoxGeometry(.038,.025,.86),0xa9ffe8,(p,f,s,t)=>{
      const a=f*TAU+t*4;
      const r=.2+t*(.46+s*1.7);
      p.position.set(Math.cos(a)*r,.33+Math.sin(a)*r*.58,-t*(2+s*4));
      p.rotation.set(.05,Math.sin(a)*.34,0);
      p.scale.set(.52+f,.7,1+t*1.6);
    });
    return stream;
  },
  spark(group,{color,source}) {
    const spear=new T.Group();
    group.add(spear);
    luminous(spear,new T.CylinderGeometry(.065,.105,2.6,6),0xfff5c3);
    const heads=luminous(spear,new T.OctahedronGeometry(.23,0),color);
    heads.position.y=1.25;
    const lenses=particles(group,2,new T.OctahedronGeometry(.57,0),0xa9efff,(p,f,s,t)=>{
      const x=(f>.1?1:-1)*(1.15+.5*t);
      p.position.set(x,6.6+Math.sin(t*PI)*.5,0);
      p.rotation.set(0,t*3,PI/4);
      p.scale.set(.15+Math.sin(t*PI),.25,.55);
    });
    const a=source?.clone()??new T.Vector3(-2,1.4,4);
    const start=a.clone().lerp(new T.Vector3(0,3,0),.22);
    const path=new T.QuadraticBezierCurve3(start,new T.Vector3(start.x*.36,5.4,start.z*.32),new T.Vector3(0,.85,0));
    const shift=new T.Vector3(),tangent=new T.Vector3(),up=new T.Vector3(0,1,0);
    return t=>{
      const flight=clamp(t*3.15);
      path.getPoint(flight,shift);
      tangent.copy(path.getTangent(flight));
      spear.position.copy(shift);
      spear.quaternion.setFromUnitVectors(up,tangent);
      spear.scale.setScalar(.22+.72*clamp(t*8));
      lenses(t);
    };
  },
  nova(group,{range,color}) {
    const circles=particles(group,5,new T.TorusGeometry(1,.03,5,30),color,(p,f,s,t)=>{
      const lift=clamp(t*3.4-f*.74);
      const out=clamp((t-.34)*1.55);
      p.position.set(0,lift*(.52+f*4.2)*(1-out*.75),0);
      p.rotation.set(PI/2,0,t*3+f*4);
      p.scale.setScalar(.001+range*lift*(.36+f*.29+out*.58));
    });
    const ash=smoke(group,0x493744,16,1);
    return t=>{circles(t);ash(clamp((t-.21)*1.18));};
  },
  stone(group,{heading}) {
    const space=orient(group,heading);
    const fracture=particles(space,19,new T.DodecahedronGeometry(.33,0),0xbe946e,(p,f,s,t,i)=>{
      const side=i%2===0?1:-1;
      const row=Math.floor(i/2)/9;
      const step=clamp(t*3-row*.7);
      p.position.set(side*(.2+step*(.68+s*.46)),Math.sin(step*PI)*.83,-row*4.7);
      p.scale.set(1.35,.43+step*.5,1.6);
      p.rotation.set(step*2.2,side*row,side*step*2.8);
    },new T.MeshStandardMaterial({color:0x4b3640,emissive:0x9f4e28,emissiveIntensity:.35,roughness:.76,
      transparent:true,depthWrite:false,flatShading:true}));
    return fracture;
  },
  snare(group,{range}) {
    const leaves=particles(group,40,new T.OctahedronGeometry(.12),0xbaf56b,(p,f,s,t)=>{
      const grow=clamp(t*2.8-s*1.5);
      const a=f*TAU+grow*1.4;
      const r=range*(.19+s*.65);
      p.position.set(Math.cos(a)*r,.15+grow*(.27+s*1.25),Math.sin(a)*r);
      p.rotation.set(a,TAU*s,PI*.25);
      p.scale.set(1.4,.28,.92).multiplyScalar(grow*(.7+s*.81));
    });
    const buds=particles(group,15,new T.IcosahedronGeometry(.14,0),0xf1c0d3,(p,f,s,t)=>{
      const a=f*TAU;
      const bloom=clamp((t-s*.35-.21)*3.4);
      p.position.set(Math.cos(a)*range*(.4+s*.37),.19+bloom*(.41+s*.74),Math.sin(a)*range*(.4+s*.37));
      p.rotation.set(a,s*3,bloom*2);
      p.scale.set(.86,.40,.86).multiplyScalar(bloom);
    });
    return t=>{leaves(t);buds(t);};
  },
  meteor(group,{range,color}) {
    const ember=luminous(group,new T.SphereGeometry(.91,20,12),color,.83);
    const ring=luminous(group,new T.TorusGeometry(1.42,.05,6,36),0xffe29e,.81);
    const feed=particles(group,26,new T.IcosahedronGeometry(.23,0),0xefa861,(p,f,s,t)=>{
      const aim=clamp(t/.27), a=f*TAU+aim*3;
      const shock=clamp((t-.27)/.73);
      const r=t<.27?(1-aim)*(1+s*5):shock*range*(.73+s*.68);
      p.position.set(Math.cos(a)*r+t*.4,t<.27?(.70+s*5.3)*(1-aim)+5.7*aim:Math.sin(shock*PI)*(1.3+s*3.6),Math.sin(a)*r);
      p.rotation.set(t*9,t*7,0);
      p.scale.setScalar(1.1+s);
    });
    return t=>{
      const flight=clamp(t/.27);
      ember.visible=flight<1;
      ember.position.set((1-flight)*3,(1-flight)*9,flight-1);
      ember.scale.setScalar(.50+flight*.88);
      ring.position.copy(ember.position);
      ring.rotation.set(1+t*4,.35,t*7);
      ring.visible=ember.visible;
      feed(t);
    };
  },
  storm(group,{range,color}) {
    const aperture=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshBasicMaterial({color:0x0c071b,transparent:true,depthWrite:false,opacity:.97}));
    aperture.position.y=3.7;
    group.add(aperture);
    const rim=luminous(group,new T.TorusGeometry(1,.12,8,42),0xff7d74);
    const shards=particles(group,34,new T.OctahedronGeometry(.16,0),color,(p,f,s,t)=>{
      const inwards=clamp(t/.64);
      const burst=clamp((t-.68)*3.1);
      const a=f*TAU+inwards*TAU*.96+burst*3;
      const radius=range*((1-inwards)*(.34+s*.57)+.085+burst*(.35+s*.47));
      p.position.set(Math.cos(a)*radius,.24+inwards*3.35+Math.sin(a*2)*s-burst*2.3,Math.sin(a)*radius);
      p.rotation.set(t*10,f*TAU,a);
      p.scale.set(.30+s*.65,.35+s,2.2+s*2.1);
    });
    const funnel=smoke(group,0x70668e,20,2);
    const cleavers=particles(group,8,new T.BoxGeometry(3.7,.036,.095),0xff696c,(p,f,s,t)=>{
      const tick=clamp((t-.60-f*.20)*10);
      const a=f*TAU;
      p.position.set(Math.cos(a)*range*tick*.52,.35+s*2.1,Math.sin(a)*range*tick*.52);
      p.rotation.set(s*.9,a,tick*.3);
      p.scale.setScalar(.001+Math.sin(tick*PI)*1.25);
    });
    return t=>{
      const eclipse=Math.pow(Math.max(0,Math.sin(t*PI)),.67);
      aperture.scale.setScalar(.001+eclipse*1.22);
      rim.position.copy(aperture.position);
      rim.rotation.set(.56+t*1.2,t*2.4,0);
      rim.scale.setScalar(.001+eclipse*1.43);
      shards(t);
      funnel(t);
      cleavers(t);
    };
  }
};

export function stageSpell(group,id,options) {
  return scenes[id](group,options);
}
