import * as T from 'three';
const V=T.Vector3, tau=Math.PI*2;
export function part(parent,geometry,color,x=0,y=0,z=0,glow=false){
  const mat=glow?new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}):
    new T.MeshStandardMaterial({color,metalness:.36,roughness:.38,flatShading:true,emissive:color,emissiveIntensity:.18});
  const mesh=new T.Mesh(geometry,mat);
  parent.add(mesh);
  mesh.position.set(x,y,z);
  return mesh;
}
export function drop(root){
  root.removeFromParent();
  root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
}
export function ring(parent,r,color,width=.035){
  const m=part(parent,new T.TorusGeometry(r,width,6,80),color,0,0,0,true);
  m.rotation.x=Math.PI/2;
  return m;
}
export function knight(root,clock=false){
  const gold=clock?0xe8a83c:0xffca47,black=0x30233f;
  const box=(w,h,d,c,x,y,z)=>part(root,new T.BoxGeometry(w,h,d),c,x,y,z);
  box(.65,.82,.41,black,0,1.19,0);
  for(let i=0;i<4;i++) box(.71+i*.054,.19,.51,gold,0,.93+i*.18,0).rotation.x=-.14;
  part(root,new T.OctahedronGeometry(.15),0x60edff,0,1.45,.29,true);
  part(root,new T.CylinderGeometry(.25,.28,.49,8),gold,0,1.95,0);
  box(.46,.15,.1,black,0,1.96,.22);
  part(root,new T.BoxGeometry(.36,.045,.12),0x88eaff,0,1.97,.23,true);
  for(const side of [-1,1]){
    const x=side*.58;
    part(root,new T.ConeGeometry(.095,.42,5),gold,x*.39,2.26,0).rotation.z=-side*.46;
    part(root,new T.DodecahedronGeometry(.344),gold,x,1.6,0);
    box(.28,.57,.32,black,x,1.23,0);
    box(.37,.43,.47,gold,x,clock?1.38:1.04,clock?.47:.23);
    box(.28,.68,.32,black,x*.4,.49,0);
    box(.35,.41,.46,gold,x*.4,.26,.06);
  }
  if(clock){
    const dial=ring(root,1.16,0xffd45b);
    dial.rotation.x=0;dial.position.set(0,1.42,-.39);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      part(dial,new T.BoxGeometry(.046,.19,.05),0xffdb62,Math.sin(a),Math.cos(a),0,true).rotation.z=-a;
    }
    return dial;
  }
  box(.88,1.31,.09,0x9e243b,0,1,-.39).rotation.x=-.2;
  const sword=new T.Group();
  root.add(sword);sword.position.set(-.57,1.08,.3);
  part(sword,new T.BoxGeometry(.92,.12,.22),gold,0,0,.34);
  part(sword,new T.OctahedronGeometry(1),0xffec9a,0,0,1.63).scale.set(.25,.085,1.57);
  part(sword,new T.BoxGeometry(.047,.05,2.4),0xffbd32,0,.07,1.6,true);
  return sword;
}
export function vines(root){
  for(let i=0;i<6;i++){
    const pts=[];
    for(let j=0;j<=42;j++){
      const t=j/42,a=i*tau/6+t*5.5*(i%2?1:-1),r=.32+.19*t;
      const p=new V(Math.sin(a)*r,.08+t*1.42,Math.cos(a)*r);
      pts.push(p);
      if(j%7===3){
        const leaf=part(root,new T.OctahedronGeometry(.14),j%2?0x81e741:0x23a675,...p.toArray());
        leaf.scale.set(.42,1.25,.28);leaf.rotation.set(.5,a,.7);
      }
    }
    part(root,new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,.038,6),i%2?0x5bc742:0x176a38);
  }
}
export function stream(root,from,to,color,radius){
  const dir=to.clone().sub(from);
  root.position.copy(from);
  root.quaternion.setFromUnitVectors(new V(0,0,1),dir.clone().normalize());
  const length=dir.length();
  for(const scale of [1,.44,.13]){
    const m=part(root,new T.CylinderGeometry(radius*scale,radius*scale, length,12),color,0,0,length/2,true);
    m.rotation.x=Math.PI/2;m.material.opacity=.22/Math.sqrt(scale);
  }
}
export function flames(root){
  return Array.from({length:3},(_,i)=>{
    const orb=new T.Group();root.add(orb);
    for(let n=0;n<16;n++){
      const a=-n*.06,r=.31*(1-n/17);
      const m=part(orb,new T.IcosahedronGeometry(r,1),n===0?0xffed83:n<5?0xff811a:0xf43806,1.8*Math.sin(a),n*.009,1.8*Math.cos(a),true);
      m.material.opacity=1-n/17;
    }
    part(orb,new T.IcosahedronGeometry(.42,1),0xff4905,0,0,1.8,true).material.opacity=.35;
    return orb;
  });
}
