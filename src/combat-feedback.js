import * as T from 'three';

const limit=24;
const fade=T.MathUtils.smoothstep;
const swatches={element:0xffbf8a,summon:0xffe2ae,poison:0xb8f969,time:0xffdc78,
  space:0xc0a5ff,chaos:0xff88ca,otherworld:0xffe0b0};

const vertexShader=`
  varying vec2 p;
  void main(){
    p=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader=`
  varying vec2 p;
  uniform float age,seed,compression;
  uniform vec3 tint;
  float rand(float x){return fract(sin(x*173.13+seed*71.3)*45531.54);}
  float band(float x,float width){return exp(-abs(x)/width);}
  void main(){
    float r=length(p),a=atan(p.y,p.x+.0001);
    float rays=6.+floor(rand(11.)*5.);
    float sector=(a/6.2831853+.5)*rays;
    float id=floor(sector);
    float angle=fract(sector)-.5;
    float reach=.57+rand(id)*.27;
    float cusp=exp(-abs(angle)*(12.+compression*4.));
    float edge=1.-smoothstep(reach*cusp+.16,reach*cusp+.21,r);
    float centre=1.-smoothstep(.13,.38,r);
    float snap=1.-smoothstep(.11,.33,age);
    float ring=.30+age*.54;
    float sparks=band(r-ring-.12*rand(id+18.),.050)*cusp*smoothstep(.18,.41,age);
    float streak=band(p.y+.14*sin(p.x*5.+seed),.054)*band(p.x,.40);
    float energy=(edge*snap+centre*(1.-age)*.76+sparks*1.14+streak*snap*.71);
    vec3 color=mix(tint,vec3(1.,.985,.88),clamp(snap*.88+centre*.93,0.,1.));
    float alpha=clamp(energy*(1.-smoothstep(.65,1.,age)),0.,.99);
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
  }
`;

export function setupWhiteFlash(materials){
  const white=new T.Color(0xfffbf1);
  const originals=materials.map(material=>[material,material.color.clone()]);
  return intensity=>{
    for(const [material,base] of originals) material.color.copy(base).lerp(white,intensity);
  };
}

export function impactStrength(amount){
  return T.MathUtils.clamp(Math.sqrt(Math.max(0,amount)/75),.12,1.15);
}

export function setupCombatFeedback(scene,camera){
  const quad=new T.PlaneGeometry(2,2);
  const slots=Array.from({length:limit},()=>{
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false,uniforms:{
        age:{value:0},seed:{value:0},compression:{value:0},tint:{value:new T.Color()}
      }});
    const mesh=new T.Mesh(quad,material);
    mesh.visible=false;
    mesh.renderOrder=29;
    mesh.userData.transientSpell=true;
    scene.add(mesh);
    return {mesh,age:1,life:.24,anchor:new T.Vector3(),size:1,turn:0};
  });
  const toward=new T.Vector3();
  const shardsPerHit=7;
  const shardGeometry=new T.OctahedronGeometry(1);
  const shards=new T.InstancedMesh(shardGeometry,new T.MeshBasicMaterial({
    color:0xffffff,transparent:true,opacity:.80,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false
  }),limit*shardsPerHit);
  shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shards.frustumCulled=false;
  shards.renderOrder=28;
  shards.userData.transientSpell=true;
  shards.visible=false;
  scene.add(shards);
  const piece=new T.Object3D();
  const shardColor=new T.Color();
  const right=new T.Vector3(),up=new T.Vector3();
  const axis=new T.Vector3(0,0,1);
  const spin=new T.Quaternion();
  let serial=0,real=0,hold=0,nextStop=0,shake=0,shove=0;
  function impulse(amount,stop){
    const force=impactStrength(amount);
    shake=Math.max(shake,force);
    shove=Math.max(shove,force*.74);
    if(stop&&amount>=18&&real>=nextStop){
      hold=amount>=55?.047:.030;
      nextStop=real+.14;
    }
  }

  return {
    hit(position,amount,spell,stop=true){
      const force=impactStrength(amount);
      const slot=slots[serial%slots.length];
      serial++;
      const uniforms=slot.mesh.material.uniforms;
      uniforms.tint.value.setHex(spell?.color??swatches[spell?.category]??0xfff0bd);
      uniforms.age.value=0;
      uniforms.seed.value=(serial%113)*.317;
      uniforms.compression.value=force;
      slot.age=0;
      slot.life=.14+force*.15;
      slot.size=.31+force*.95;
      slot.anchor.copy(position);
      slot.turn=serial*2.399963;
      if(amount>=8) impulse(amount,stop);
    },
    release(power){
      shove=Math.max(shove,.13+impactStrength(power)*.23);
    },
    step(dt,gentle){
      real+=dt;
      shake*=Math.exp(-dt*11);
      shove*=Math.exp(-dt*9);
      for(const slot of slots) if(slot.age<slot.life) slot.age+=dt;
      const slowed=gentle?0:Math.min(hold,dt);
      hold=Math.max(0,hold-dt);
      return dt-slowed*.70;
    },
    draw(){
      let count=0;
      right.set(1,0,0).applyQuaternion(camera.quaternion);
      up.set(0,1,0).applyQuaternion(camera.quaternion);
      for(const slot of slots){
        const mesh=slot.mesh;
        mesh.visible=slot.age<slot.life;
        if(!mesh.visible) continue;
        const normalized=slot.age/slot.life;
        toward.subVectors(camera.position,slot.anchor).normalize();
        mesh.position.copy(slot.anchor).addScaledVector(toward,.65);
        mesh.quaternion.copy(camera.quaternion);
        mesh.rotateZ(slot.turn);
        mesh.scale.setScalar(slot.size*(.64+fade(normalized,0,.55)*.71));
        mesh.material.uniforms.age.value=normalized;
        const scatter=fade(normalized,.05,1);
        const light=(1-normalized)**1.45;
        for(let i=0;i<shardsPerHit;i++){
          const a=slot.turn+i*2.399963;
          const reach=slot.size*scatter*(.48+i*.13);
          piece.position.copy(slot.anchor)
            .addScaledVector(right,Math.cos(a)*reach)
            .addScaledVector(up,Math.sin(a)*reach-normalized*normalized*.30)
            .addScaledVector(toward,.45+i*.035);
          piece.quaternion.copy(camera.quaternion);
          piece.quaternion.multiply(spin.setFromAxisAngle(axis,a));
          const length=slot.size*(.062+scatter*.17)*light;
          piece.scale.set(length,length*.24,.012);
          piece.updateMatrix();
          shards.setMatrixAt(count,piece.matrix);
          shardColor.copy(mesh.material.uniforms.tint.value).multiplyScalar(.29+light*.93);
          shards.setColorAt(count,shardColor);
          count++;
        }
      }
      shards.count=count;
      shards.visible=count>0;
      if(count){
        shards.instanceMatrix.needsUpdate=true;
        shards.instanceColor.needsUpdate=true;
      }
    },
    cue(gentle){
      if(gentle) return {shake:0,fov:0};
      return {shake:shake*1.22,fov:shove*2.25};
    },
    clear(){
      for(const slot of slots){slot.mesh.visible=false;slot.age=slot.life;}
      shards.visible=false;
      shake=shove=hold=nextStop=real=0;
    }
  };
}
