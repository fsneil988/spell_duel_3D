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
    this.age=0;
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
  advance(dt,feet,_grounded,heal){
    if(!this.bound) return;
    const touched=this.sites.findIndex(p=>Math.hypot(p.x-feet.x,p.z-feet.z,feet.y-.85)<=1.35);
    if(touched>=0){
      this.sites.splice(touched,1);
      heal(20);
    }
    this.age+=dt;
    if(this.age>=period){this.age%=period;this.spawn();}
  }
}

export function setupHealingPools(scene,terrain){
  const cycle=new PoolCycle(terrain);
  const groups=Array.from({length:5},()=>{
    const group=new T.Group();
    const geometry=new T.OctahedronGeometry(.42,0);
    const crystalMaterial=new T.MeshStandardMaterial({color:0x71ffc2,emissive:0x20ff9c,emissiveIntensity:1.05,
      metalness:.42,roughness:.2,flatShading:true});
    const crystal=new T.Mesh(geometry,crystalMaterial);
    crystal.scale.set(.78,1.22,.78);
    const core=new T.Mesh(new T.OctahedronGeometry(.19,0),new T.MeshBasicMaterial({color:0xe3fff3}));
    core.scale.set(.8,1.2,.8);
    const outline=new T.LineSegments(new T.EdgesGeometry(geometry),new T.LineBasicMaterial({color:0xd8ffed}));
    outline.scale.copy(crystal.scale);
    const halo=new T.Mesh(new T.TorusGeometry(.49,.016,6,40),new T.MeshBasicMaterial({color:0x66ffc0,transparent:true,opacity:.86}));
    halo.rotation.x=Math.PI/2;halo.position.y=-.3;
    const orbit=new T.Mesh(new T.TorusGeometry(.37,.012,6,36),new T.MeshBasicMaterial({color:0xd4fff0,transparent:true,opacity:.68}));
    orbit.rotation.set(Math.PI/2,.4,.55);
    const light=new T.PointLight(0x62ffb7,3.2,4.5);
    group.add(crystal,core,outline,halo,orbit,light);
    group.name='Healing diamond';
    group.visible=false;
    scene.add(group);
    return group;
  });
  const feet=new T.Vector3();
  function draw(){
    groups.forEach((group,i)=>{
      const site=cycle.sites[i];
      group.visible=!!site;
      if(!site) return;
      group.position.copy(site);
      group.position.y=.95+Math.sin(cycle.age*2.8+i*1.7)*.16;
      group.rotation.y=cycle.age*.8+i*.55;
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
