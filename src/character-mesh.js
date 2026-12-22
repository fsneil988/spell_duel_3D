import * as T from 'three';

export function piece(parent,geometry,material,x=0,y=0,z=0){
  const object=new T.Mesh(geometry,material);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}

export function joint(parent,x=0,y=0,z=0){
  const group=new T.Group();
  group.position.set(x,y,z);
  parent.add(group);
  return group;
}

export function plate(parent,outline,depth,material,x=0,y=0,z=0,bevel=.025){
  const shape=new T.Shape();
  for(const [i,[a,b]] of outline.entries()){
    if(i) shape.lineTo(a,b);
    else shape.moveTo(a,b);
  }
  shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:bevel>0,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:2});
  geometry.translate(0,0,-depth/2);
  return piece(parent,geometry,material,x,y,z);
}

// Sections contain height, half-width, half-depth, and an optional forward offset.
export function loft(sections,sides=12){
  const positions=[],indices=[];
  for(const [y,width,depth,offset=0] of sections){
    for(let i=0;i<sides;i++){
      const angle=i/sides*Math.PI*2;
      positions.push(Math.cos(angle)*width,y,offset+Math.sin(angle)*depth);
    }
  }
  for(let row=0;row<sections.length-1;row++){
    for(let i=0;i<sides;i++){
      const lower=row*sides+i,neighbor=row*sides+(i+1)%sides;
      indices.push(lower,lower+sides,neighbor,neighbor,lower+sides,neighbor+sides);
    }
  }
  const top=(sections.length-1)*sides;
  for(let j=1;j<sides-1;j++) indices.push(0,j,j+1,top,top+j+1,top+j);
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

export function cloth(width,length,depth){
  const positions=[],indices=[];
  const rows=10,columns=12;
  for(let y=0;y<=rows;y++){
    const t=y/rows;
    for(let x=0;x<=columns;x++){
      const edge=x/columns*2-1;
      const fold=Math.cos(edge*Math.PI*3)*(.02+t*.055);
      positions.push(edge*width*(.7+.46*t),-t*length+(edge*edge*.12+.043*Math.cos(edge*11))*t,
        depth*t+fold*(.4+t*.6)-edge*edge*.085);
    }
  }
  for(let y=0;y<rows;y++){
    for(let x=0;x<columns;x++){
      const i=y*(columns+1)+x;
      indices.push(i,i+columns+1,i+1,i+1,i+columns+1,i+columns+2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function articulatedLeg(parent,x,y,width,length,materials,forward=-1,kneeGuard=true){
  const hip=joint(parent,x,y,0);
  const knee=joint(hip,0,-length*.48,0);
  const ankle=joint(knee,0,-length*.39,0);
  piece(hip,loft([[-length*.46,width*.66,width*.72],[-length*.22,width*.78,width*.84],
    [-.035,width*.87,width*.92]],10),materials.dark);
  piece(knee,loft([[-length*.36,width*.60,width*.65],[-length*.19,width*.72,width*.74],
    [.055,width*.74,width*.77]],10),materials.shell);
  if(kneeGuard){
    const guard=plate(knee,[[-.68,.48],[0,.91],[.68,.48],[.51,-.68],[0,-.98],[-.51,-.68]],
      .048,materials.trim,0,-length*.08,forward*width*.70,.006);
    guard.scale.set(width,Math.min(width*(1.2+length),length*.36),1);
  }
  const soleY=-length*.125;
  piece(ankle,loft([[soleY,width*.76,width*1.71,forward*width*.62],
    [soleY+.035,width*.81,width*1.75,forward*width*.62],[.055,width*.65,width*1.01,forward*width*.20]],10),
    materials.dark);
  piece(ankle,loft([[soleY+.037,width*.79,width*1.66,forward*width*.64],
    [soleY+.077,width*.73,width*1.52,forward*width*.70],[.082,width*.56,width*.76,forward*width*.23]],10),
    materials.shell);
  const points=[joint(ankle,0,soleY,forward*width*2.30),joint(ankle,0,soleY,-forward*width),
    joint(ankle,width*.73,soleY,forward*width*.62),joint(ankle,-width*.73,soleY,forward*width*.62)];
  for(const point of points) point.name='sole-contact';
  return {hip,knee,ankle,points};
}

export function strideLeg(leg,swing,bend,level=1){
  leg.hip.rotation.x=swing;
  leg.knee.rotation.x=bend;
  leg.ankle.rotation.x=-(swing+bend)*level;
}

const world=new T.Vector3();
export function lowestSole(joints){
  let baseline=Infinity;
  for(const foot of joints){
    for(const sole of foot.points) baseline=Math.min(baseline,sole.getWorldPosition(world).y);
  }
  return baseline;
}
