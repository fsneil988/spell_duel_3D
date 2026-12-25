import * as T from 'three';
import {python} from './python-runtime.js';

export const poolRadius=2*python.PLAYER_RADIUS;
const period=10, tau=Math.PI*2;

export class PoolCycle {
  constructor(terrain,random=Math.random){
    this.terrain=terrain;
    this.random=random;
    this.reset(0);
  }
  reset(bound,count=3){
    this.count=count;
    this.bound=bound;
    this.age=this.stay=0;
    this.sites=[];
    if(bound) this.spawn();
  }
  spawn(){
    this.sites=[];
    const limit=this.bound-poolRadius-.3;
    const tryPlace=(x,z)=>{
      const p=new T.Vector3(x,0,z);
      if(this.sites.some(q=>p.distanceTo(q)<poolRadius*2.6)) return;
      // Test the whole circle against scenery, including raised platforms.
      if(this.terrain.canOccupy(p,0,poolRadius+.08,0)) this.sites.push(p);
    };
    for(let i=0;i<96 && this.sites.length<this.count;i++){
      const a=this.random()*tau,d=Math.sqrt(this.random())*limit;
      tryPlace(d*Math.cos(a),d*Math.sin(a));
    }
    // Fallback for crowded arenas.
    for(let r=2;r<limit && this.sites.length<this.count;r+=2)
      for(let i=0;i<32 && this.sites.length<this.count;i++)
        tryPlace(r*Math.cos(i*tau/32),r*Math.sin(i*tau/32));
  }
  advance(dt,feet,grounded,heal){
    if(!this.bound) return;
    while(dt>0){
      const step=Math.min(dt,period-this.age);
      const inside=grounded && Math.abs(feet.y)<.15 &&
        this.sites.some(p=>Math.hypot(p.x-feet.x,p.z-feet.z)<=poolRadius);
      this.stay=inside?this.stay+step:0;
      while(this.stay>=1-1e-9){
        this.stay=Math.max(0,this.stay-1);
        heal(5);
      }
      this.age+=step;
      dt-=step;
      if(this.age>=period-1e-9){
        this.age=this.stay=0;
        this.spawn();
      }
    }
  }
}

// One reusable batch of camera-facing strips per pool. The shader draws
// tapered filaments, climbing glints and floating specks with soft edges.
function wisps(radius,uniforms){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const data=[];
  for(let i=0;i<70;i++){
    const a=(i+Math.random()*.7)*tau/34;
    const d=i<34?radius:radius*Math.sqrt(Math.random());
    data.push(Math.cos(a)*d,Math.sin(a)*d,Math.random(),i<34?1:0);
  }
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(data),4));
  geometry.instanceCount=70;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      attribute vec4 seed;
      uniform float age,fade,boost;
      varying vec2 v;
      varying float line,phase;
      void main(){
        line=seed.w;
        phase=fract(seed.z*17.+age*(.31+seed.z*.41));
        float height=(.18+.84*seed.z*seed.z)*(.84+.16*sin(age*3.+seed.z*55.))*fade;
        vec3 pos=vec3(seed.x,0.,seed.y);
        pos.y=mix(phase*(.63+boost*.74),uv.y*height,line);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        mv.x+=position.x*.083;
        mv.y+=position.y*.083*(1.-line);
        v=uv;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float fade,boost;
      varying vec2 v;
      varying float line,phase;
      void main(){
        float x=abs(v.x-.5);
        float stem=(exp(-x*53.)+.12*exp(-x*9.))*(1.-smoothstep(.04,1.,v.y));
        float head=length(vec2(x,(v.y-phase)*7.));
        float mote=length(v-.5);
        float glow=exp(-mix(mote,head,line)*11.)*sin(phase*3.14159);
        gl_FragColor=vec4(vec3(.19,1.,.55)*stem*line+vec3(.62,1.,.77)*glow*1.65,
                          fade*(.76+boost*.22));
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}

export function setupHealingPools(scene,terrain){
  const cycle=new PoolCycle(terrain);
  const age={value:0},fade={value:1};
  const disc=new T.PlaneGeometry(poolRadius*2.8,poolRadius*2.8);
  const groups=Array.from({length:5},()=>{
    const group=new T.Group();
    const uniforms={age,fade,boost:{value:0}};
    const light=new T.Mesh(disc,new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform float age,fade,boost;
        varying vec2 v;
        void main(){
          float r=length(v-.5)*2.8;
          float edge=abs(r-1.);
          float haze=exp(-edge*10.);
          float rim=exp(-edge*85.);
          float wash=(1.-smoothstep(.76,1.16,r))*(.22+.035*sin(4.*age-r*6.));
          vec3 c=vec3(.035,1.,.37)*(wash+.38*haze)+vec3(.47,1.,.71)*rim;
          gl_FragColor=vec4(c,fade*(.86+.09*sin(age*3.)+.05*boost));
        }`
    }));
    light.rotation.x=-Math.PI/2;
    group.add(light,wisps(poolRadius,uniforms));
    group.name='Healing pool';
    group.visible=false;
    scene.add(group);
    return {group,uniforms};
  });
  const feet=new T.Vector3();
  function draw(){
    age.value=cycle.age;
    fade.value=1-T.MathUtils.smoothstep(cycle.age,8,10);
    groups.forEach(({group,uniforms},i)=>{
      const site=cycle.sites[i];
      group.visible=!!site;
      if(!site) return;
      group.position.copy(site);
      group.position.y=.078;
      uniforms.boost.value=cycle.stay>0 && site.distanceTo(feet)<=poolRadius+.02?1:0;
    });
  }
  return {
    reset(bound=0,count=3){cycle.reset(bound,count);draw();},
    update(dt,player,eyeHeight,grounded,heal){
      feet.copy(player);
      feet.y-=eyeHeight;
      cycle.advance(dt,feet,grounded,heal);
      draw();
    }
  };
}
