import {setupWhiteFlash} from './combat-feedback.js';
import * as T from 'three';

export function createTrainingDummy() {
  const wood=new T.MeshStandardMaterial({color:0x935631,emissive:0xff751e});
  const iron=new T.MeshStandardMaterial({color:0x423240,metalness:.45});
  const straw=new T.MeshStandardMaterial({color:0xd6a451});
  const body=new T.Mesh(new T.CylinderGeometry(.36,.44,1.1,12),wood);
  const anchor=new T.Vector3(0,1,6);
  body.position.copy(anchor);

  function attach(geometry,material,x,y,z) {
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    body.add(part);
    return part;
  }
  attach(new T.CylinderGeometry(.72,.83,.18,12),iron,0,-.9,0);
  attach(new T.CylinderGeometry(.12,.18,.7,8),wood,0,-.61,0);
  attach(new T.SphereGeometry(.27,12,8),straw,0,.79,0);
  attach(new T.CylinderGeometry(.12,.12,1.72,8),wood,0,.29,0).rotation.z=Math.PI/2;
  for (const y of [-.35,.37]) attach(new T.CylinderGeometry(.39,.41,.1,12),iron,0,y,0);
  attach(new T.CircleGeometry(.27,24),straw,0,0,.407);
  attach(new T.RingGeometry(.11,.17,24),iron,0,0,.411);
  attach(new T.CircleGeometry(.057,16),iron,0,0,.413);

  const flashSurface=setupWhiteFlash([wood,iron,straw]);
  return {
    body,immovable:true,flash:0,slow:0,windup:0,attack:0,
    lastDamage:0,totalDamage:0,hits:0,
    record(damage) {
      flashSurface(1);
      wood.emissive.setHex(0xffffff);
      wood.emissiveIntensity=1.75;
      this.lastDamage=damage;
      this.totalDamage+=damage;
      this.hits++;
    },
    update(dt) {
      body.position.copy(anchor);
      this.flash=Math.max(0,this.flash-dt);
      const intensity=Math.pow(this.flash/.18,1.3);
      flashSurface(intensity);
      wood.emissive.setHex(intensity>0?0xffffff:0xff751e);
      wood.emissiveIntensity=intensity*1.75;
      body.rotation.z=intensity*.13;
    },
    dispose() {
      body.traverse(object=>object.geometry.dispose());
      for (const material of [wood,iron,straw]) material.dispose();
    }
  };
}
