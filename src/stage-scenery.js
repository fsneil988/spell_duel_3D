import {buildBackdropRelief,buildStageRelief} from './model-details.js';
import * as T from 'three';

const themes=[
  {sky:0x30223d,fog:0x55445c,sun:0xffbf93,stone:0x594a57,dark:0x302638,trim:0xb99e82,glow:0xff9f74,ground:0x302a39,kind:'ruins'},
  {sky:0x1c3552,fog:0x476982,sun:0xabddff,stone:0x506d83,dark:0x263b50,trim:0xbce6f2,glow:0x6be6ff,ground:0x293e52,kind:'frost'},
  {sky:0x341716,fog:0x663021,sun:0xffb161,stone:0x57403b,dark:0x2a2029,trim:0xa67855,glow:0xff6c2e,ground:0x3d292b,kind:'forge'},
  {sky:0x1c3435,fog:0x4e7770,sun:0xc5efc9,stone:0x5d7770,dark:0x293e3c,trim:0xb2c79a,glow:0x9dffbe,ground:0x293d43,kind:'shrine'},
  {sky:0x180e31,fog:0x45234f,sun:0xfebbdc,stone:0x4d315e,dark:0x211830,trim:0xc991af,glow:0xf684ec,ground:0x291e3e,kind:'throne'}
];

// [x, z, width, depth, height] for solid cover and climbable steps.
const layouts=[
  {cover:[[-7,4,1.6,2.7,2.3],[7,1,1.6,2.8,2.6],[-4,-6,3.5,1.3,2.5]],steps:[[0,-8,7,4,.38]]},
  {cover:[[-4,5,2,2.8,2.55],[4,0,2.6,1.7,2.1],[-8,-4,2.1,1.9,2.9]],steps:[[7,7,4,3,.40],[8,5,4,3,.83],[9,3,4,3,1.26]]},
  {cover:[[-7,8,2.5,2.5,3.15],[7,8,2.5,2.5,3.15],[-5,-2,2.7,2.4,2.75],[6,-3,2.7,2.4,2.75]],
    steps:[[0,-7,7,3,.43],[0,-9,6,3,.89],[0,-11,5,3,1.34]]},
  {cover:[[-3,6,1.6,2.6,2.55],[5,-1,1.9,2.2,2.55],[-8,1,1.8,1.8,2.8]],
    steps:[[0,-2,5,3,.43],[0,-4,5,3,.86],[0,-6,5,3,1.30]]},
  {cover:[[-6,8,1.8,2.2,2.9],[6,8,1.8,2.2,2.9],[-7,-1,2.3,2.4,3.3],[7,-1,2.3,2.4,3.3]],
    steps:[[0,4,6,2,.36],[0,2.5,6,2,.72],[0,.5,7,2.8,1.1]]}
];

function stoneMesh(geometry,material,parent,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function beveled(w,h,d,bevel=.09){
  const x=w/2-bevel,y=h/2-bevel;
  const shape=new T.Shape();
  shape.moveTo(-x,-y);shape.lineTo(x,-y);shape.lineTo(x,y);shape.lineTo(-x,y);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:d-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,
    bevelSegments:1,steps:1,curveSegments:1});
  return geo.translate(0,0,-d/2+bevel);
}

function createFloor(root,theme){
  stoneMesh(new T.CylinderGeometry(22.1,22.7,.78,96),new T.MeshStandardMaterial({color:theme.dark,roughness:.91}),root,0,-.40,0);
  const floor=new T.ShaderMaterial({
    uniforms:{base:{value:new T.Color(theme.ground)},trim:{value:new T.Color(theme.trim)},glow:{value:new T.Color(theme.glow)},
      style:{value:['ruins','frost','forge','shrine','throne'].indexOf(theme.kind)},
      castTint:{value:new T.Color()},castShade:{value:0},castFlash:{value:0}},
    vertexShader:`
      varying vec2 ground;
      void main(){ground=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 ground;
      uniform vec3 base,trim,glow,castTint;
      uniform float style,castShade,castFlash;
      float hash(vec2 p){return fract(sin(dot(p,vec2(117.9,311.5)))*43758.5453);}
      void main(){
        vec2 p=ground, cell=floor(p*.69), uv=fract(p*.69);
        float n=hash(cell), grit=hash(floor(p*45.));
        float r=length(p), a=atan(p.y,p.x+.00001);
        float joint=smoothstep(.457,.491,max(abs(uv.x-.5),abs(uv.y-.5)));
        vec3 col=base*(.75+.58*n+.18*grit);
        if(style>0.5&&style<1.5){
          float vein=exp(-abs(sin(p.x*.79+p.y*.62+sin(p.y*.47)*2.))*54.);
          col=mix(col,trim,vein*.47);
        }
        if(style>1.5&&style<2.5){
          float fissure=exp(-abs(sin(p.x*.42+p.y*.24+sin(p.y*.42)*1.26))*59.);
          col=mix(col,glow,fissure*.91);
        }
        if(style>2.5&&style<3.5) col=mix(col,trim,smoothstep(.58,.88,n)*.32);
        col=mix(col,base*.33,joint*.62);
        float rings=max(exp(-abs(r-20.7)*39.),exp(-abs(r-8.8)*33.)*.50);
        float ticks=step(.94,cos(a*72.))*exp(-abs(r-19.9)*7.);
        float center=exp(-abs(r-3.05)*29.)*(.55+.45*cos(a*8.));
        if(style>3.5) center+=exp(-abs(r-(3.65+.60*cos(a*8.)))*29.)*.62;
        col=mix(col,glow,clamp(rings*.76+ticks*.50+center*.63,0.,.94));
        col=mix(col,col*.27+castTint*.12,castShade*.79)+castTint*castFlash*.36;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `
  });
  const stage=stoneMesh(new T.CircleGeometry(22,128),floor,root,0,.012,0);
  stage.rotation.x=-Math.PI/2;
  return floor.uniforms;
}

function backdrop(root,theme,rand){
  const mountain=new T.MeshStandardMaterial({color:theme.dark,roughness:.94,flatShading:true});
  const ice=new T.MeshStandardMaterial({color:theme.stone,roughness:.49,metalness:.16,flatShading:true});
  const emission=new T.MeshBasicMaterial({color:theme.glow,toneMapped:false});
  const style=['ruins','frost','forge','shrine','throne'].indexOf(theme.kind);
  const ridge=new T.ConeGeometry(1,1,5);
  const prism=new T.OctahedronGeometry(1);
  const pier=new T.CylinderGeometry(.73,1,1,6);
  const crown=new T.IcosahedronGeometry(1,1);
  const rock=new T.DodecahedronGeometry(1);
  const n=style===1?32:28;
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+.08*rand(),range=28+rand()*16;
    const h=5+rand()*17,w=2+rand()*4;
    const x=Math.sin(a)*range,z=Math.cos(a)*range;
    if(style===0){
      const ruin=stoneMesh(i%3?pier:ridge,mountain,root,x,h*.29-4,z);
      ruin.scale.set(w,h*.89,w*.86);
      ruin.rotation.set(0,a,(rand()-.5)*.54);
      if(i%3===0){
        const cap=stoneMesh(rock,ice,root,x,h*.64-3.8,z);
        cap.scale.set(w*.85,h*.16,w*.70);
      }
    }else if(style===1){
      const shard=stoneMesh(i%3?prism:ridge,i%4===0?ice:mountain,root,x,h*.32-5,z);
      shard.scale.set(w*.8,h*.79,w*.83);
      shard.rotation.set(.12,a,(rand()-.5)*.67);
    }else if(style===2){
      const tower=stoneMesh(pier,mountain,root,x,h*.46-5,z);
      tower.scale.set(w*.53,h,w*.53);
      const brim=stoneMesh(pier,ice,root,x,h*.96-5,z);
      brim.scale.set(w*.66,.85,w*.66);
      if(i%4===0){
        const rim=stoneMesh(new T.TorusGeometry(w*.41,.10,6,22),emission,root,x,h*.96-4.55,z);
        rim.rotation.x=-Math.PI/2;
      }
    }else if(style===3){
      const trunk=stoneMesh(pier,mountain,root,x,h*.35-4,z);
      trunk.scale.set(w*.25,h*.83,w*.25);
      for(let k=0;k<3;k++){
        const leaves=stoneMesh(crown,k?mountain:ice,root,x+w*(k-1)*.64,h*.73+k*.71-4,z+(k%2)*1.1);
        leaves.scale.set(w*(1.22-k*.13),w*.56,w*.88);
        leaves.rotation.y=a+k;
      }
    }else{
      const island=stoneMesh(rock,mountain,root,x,3+rand()*15,z);
      island.scale.set(w*.84,h*.21,w*.87);
      island.rotation.set(a*.7,a,(rand()-.5)*.85);
      if(i%3===0){
        const core=stoneMesh(prism,ice,root,x,island.position.y+h*.22,z);
        core.scale.set(.45,1.45,.47);
        core.rotation.z=.40;
      }
    }
  }
  const mist=new T.Mesh(new T.SphereGeometry(72,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:{value:new T.Color(theme.sky)},fog:{value:new T.Color(theme.fog)},sun:{value:new T.Color(theme.sun)},style:{value:style},castTint:{value:new T.Color()},castShade:{value:0},castFlash:{value:0}},
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 ray;uniform vec3 sky,fog,sun,castTint;uniform float style,castShade,castFlash;
      float noise(vec2 p){return fract(sin(dot(p,vec2(114.1,317.7)))*43758.5453);}
      void main(){
        vec3 d=normalize(ray);
        float horizon=pow(1.-clamp(abs(d.y+.03)*1.78,0.,1.),3.);
        vec3 sunDir=normalize(vec3(-.42+style*.11,.34+style*.035,-.95));
        float angle=dot(d,sunDir);
        float halo=pow(max(0.,angle),15.);
        float disc=smoothstep(.9965,.998,angle);
        float clouds=.5+.5*sin(d.x*18.+sin(d.z*8.)*2.+d.y*32.);
        float stars=step(.998,noise(floor(d.xz*280.)))*smoothstep(.10,.48,d.y);
        vec3 col=mix(sky*.69,fog,horizon*.78)+sun*(halo*.37+disc*.87)+stars*.33;
        col+=fog*clouds*horizon*.12;
        if(style>.5&&style<1.5){
          float ribbon=d.y-.25-.12*sin(d.x*5.+d.z*3.);
          col+=vec3(.19,.79,.64)*exp(-abs(ribbon)*15.)*(.7+.3*sin(d.x*41.))*.30;
        }else if(style>1.5&&style<2.5){
          float layers=pow(.5+.5*sin(d.y*22.+sin(d.x*6.5)*1.5),4.);
          col+=sun*layers*horizon*.12;
        }else if(style>2.5&&style<3.5){
          float veil=exp(-abs(d.y-.18-.11*cos(d.x*7.))*8.);
          col+=vec3(.33,.64,.48)*veil*.19;
        }else if(style>3.5){
          float ring=exp(-abs(angle-.9946)*1590.);
          float shadow=smoothstep(.9945,.9953,angle);
          col=mix(col,vec3(.026,.016,.064),shadow*.99)+sun*ring*.65;
          col+=pow(.5+.5*cos(d.y*18.+d.x*10.+d.z*6.),8.)*sun*.09;
        }
        col=mix(col,col*.22+castTint*(.13+horizon*.36),castShade*.90)+castTint*castFlash*.41;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `
  }));
  mist.renderOrder=-5;
  root.add(mist);
  if(theme.kind==='forge'){
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const coal=stoneMesh(new T.RingGeometry(22.5+i%2,25.4+i%2,18,1,a,.40),emission,root,0,-.22,0);
      coal.rotation.x=-Math.PI/2;
    }
  }
  return mist.material.uniforms;
}

export function createStageScenery(index,terrain,cameraObstacles){
  const theme=themes[index];
  const root=new T.Group();
  root.name='stage-scenery-'+index;
  let seed=(index+1)*1619;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const surfaces=[createFloor(root,theme),backdrop(root,theme,random)];

  const primary=new T.MeshStandardMaterial({color:theme.stone,roughness:.67,metalness:.24,flatShading:true});
  const dark=new T.MeshStandardMaterial({color:theme.dark,roughness:.80,metalness:.19});
  const trim=new T.MeshStandardMaterial({color:theme.trim,roughness:.41,metalness:.55});
  const light=new T.MeshStandardMaterial({color:theme.glow,emissive:theme.glow,emissiveIntensity:1.65,roughness:.31});
  const crystal=new T.OctahedronGeometry(1);
  const bar=new T.BoxGeometry(.06,.06,1);
  const floating=[];

  function crystalCluster(group,height,size,phase){
    for(let i=0;i<5;i++){
      const a=i*2.39996+phase;
      const shard=stoneMesh(crystal,i===0?light:primary,group,
        i?Math.cos(a)*size*.38:0,height+(i?.04:size*.22),i?Math.sin(a)*size*.38:0);
      shard.scale.set(size*(i?.15:.28),size*(i?.38:.66),size*(i?.16:.27));
      shard.rotation.set(Math.sin(a)*.34,a,Math.cos(a)*.34);
      if(i===0) floating.push({object:shard,base:shard.position.y,phase});
    }
  }

  function addStructure([x,z,w,d,h],walkable,index){
    const group=new T.Group();
    group.position.set(x,0,z);
    root.add(group);
    stoneMesh(beveled(w,h,d,Math.min(.10,h*.23)),primary,group,0,h/2,0);
    const cap=.085;
    stoneMesh(beveled(w*.97,cap,d*.97,.022),trim,group,0,h-cap/2+.004,0);
    const plinth=stoneMesh(beveled(w*.99,Math.min(.19,h*.48),d*.99,.025),dark,group,0,Math.min(.095,h*.24),0);
    plinth.position.y+=.01;
    for(const front of [-1,1]){
      const rune=stoneMesh(bar,light,group,0,h*.84,front*d*.502);
      rune.rotation.y=Math.PI/2;
      rune.scale.z=w*.64;
      const pilasterCount=Math.ceil(w/.68);
      for(let i=0;i<pilasterCount;i++){
        const pilaster=stoneMesh(beveled(.12,h*.60,.08,.018),dark,group,
          (i/pilasterCount-.5)*w+.23,h*.42,front*d*.505);
        pilaster.rotation.z=front*.06;
      }
    }
    if(!walkable){
      if(theme.kind==='forge'){
        for(const side of [-1,1]){
          const grill=stoneMesh(beveled(w*.69,h*.42,.13,.048),dark,group,0,h*.44,side*(d*.5+.017));
          for(let i=0;i<5;i++){
            const fin=stoneMesh(bar,i%2?trim:light,group,(i-2)*w*.108,h*.44,side*(d*.5+.095));
            fin.rotation.x=Math.PI/2;
            fin.scale.z=h*.31;
          }
          grill.rotation.y=side===1?0:Math.PI;
        }
      }
      if(theme.kind==='shrine'){
        for(const side of [-1,1]){
          const tablets=stoneMesh(beveled(w*.68,h*.62,.085,.033),trim,group,0,h*.48,side*(d*.5+.025));
          tablets.rotation.z=side*.025;
          const seal=stoneMesh(new T.OctahedronGeometry(w*.23),light,group,0,h*.49,side*(d*.5+.09));
          seal.scale.set(.55,1.17,.24);
        }
      }
      if(theme.kind==='frost'||theme.kind==='throne') crystalCluster(group,h,.72,index);
      else {
        const lattice=new T.TorusGeometry(.31,.038,5,8);
        for (const side of [-1,1]){
          const crest=stoneMesh(lattice,light,group,0,h*.58,side*d*.523);
          crest.rotation.z=Math.PI/8;
        }
      }
    }
    buildStageRelief(group,w,d,h,theme.kind,trim,dark);
    const box=new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2));
    terrain.add(box,walkable);
    cameraObstacles.push(box);
  }

  for(const [i,item] of layouts[index].cover.entries()) addStructure(item,false,i);
  for(const [i,item] of layouts[index].steps.entries()) addStructure(item,true,i);

  function column(parent,x,z,height,width){
    stoneMesh(beveled(width*1.42,.24,width*1.42,.055),dark,parent,x,.12,z);
    stoneMesh(new T.CylinderGeometry(width*.39,width*.47,height-.43,8),primary,parent,x,height*.48,z);
    for(const y of [.29,height*.40,height*.82,height-.10]){
      stoneMesh(new T.CylinderGeometry(width*.52,width*.52,.12,8),trim,parent,x,y,z);
    }
    stoneMesh(beveled(width*1.24,.24,width*1.24,.045),dark,parent,x,height,z);
  }

  const scenery=new T.Group();
  scenery.position.set(0,0,-20.6);
  root.add(scenery);
  if(theme.kind==='forge'){
    for(let i=-3;i<=3;i++){
      const h=5+Math.abs(i)*1.7;
      column(scenery,i*2.05,0,h,1.13);
      const stack=stoneMesh(new T.CylinderGeometry(.43,.66,h*.55,9),dark,scenery,i*2.05,h*.25-.2,1.15);
      stack.rotation.z=i*.055;
      stoneMesh(new T.TorusGeometry(.44,.08,6,22),light,scenery,i*2.05,h+.16,0).rotation.x=-Math.PI/2;
    }
    stoneMesh(beveled(14,.43,1.1,.09),trim,scenery,0,3.74,.36);
  } else if(theme.kind==='frost'){
    for(let i=-4;i<=4;i++){
      const p=new T.Group();
      scenery.add(p);
      p.position.set(i*2.3,0,Math.abs(i)*.29);
      crystalCluster(p,1.25+random()*1.45,3.6,i);
    }
  } else {
    const height=theme.kind==='throne'?8.5:theme.kind==='shrine'?7.3:6.1;
    const width=theme.kind==='throne'?2.3:1.6;
    for (const sign of [-1,1]){
      column(scenery,sign*3.5,0,height*.72,width);
      column(scenery,sign*7,-.55,height*.60,width*.8);
      if(theme.kind==='shrine'){
        for(let i=0;i<3;i++) stoneMesh(beveled(12-i*.75,.62,1.42,.12),i%2?trim:primary,scenery,0,height*.70+i*.68,0);
      }
    }
    if(theme.kind==='shrine'){
      for(const sign of [-1,1]){
        const crown=stoneMesh(new T.ConeGeometry(1.46,2.7,7),dark,scenery,sign*5.3,height*.61,-.65);
        crown.rotation.z=sign*.14;
      }
      crystalCluster(scenery,height*.40,2.45,2);
    }else{
      for(let i=0;i<13;i++){
        const angle=i*Math.PI/12;
        const x=Math.cos(angle)*3.49,y=height*.70+Math.sin(angle)*height*.36;
        const block=stoneMesh(beveled(width*.91,.66,1.26,.10),i%3===0?trim:primary,scenery,x,y,0);
        block.rotation.z=angle;
      }
      if(theme.kind==='throne'){
        crystalCluster(scenery,4.16,2.8,3);
        for(const sign of [-1,1]){
          const banner=stoneMesh(beveled(1.13,4.1,.12,.045),dark,scenery,sign*5.5,3,.51);
          banner.rotation.z=sign*.12;
        }
      }
    }
  }
  buildBackdropRelief(scenery,theme.kind,{trim,dark,light});
  for(let i=0;i<22;i++){
    const a=i/22*Math.PI*2;
    const x=Math.sin(a)*22.4,z=Math.cos(a)*22.4;
    const h=1+random()*.9;
    column(root,x,z,h,.73);
    if(i%3===0){
      const stand=new T.Group();
      root.add(stand);
      stand.position.set(x,0,z);
      crystalCluster(stand,h,.67,a);
    }
  }

  return {
    root,theme,
    setCeremony(tint,shadow,flash){
      for(const surface of surfaces){
        surface.castTint.value.copy(tint);
        surface.castShade.value=shadow;
        surface.castFlash.value=flash;
      }
    },
    draw(time){
      for(const {object,base,phase} of floating){
        object.position.y=base+Math.sin(time*.0017+phase)*.13;
        object.rotation.y=time*.00053+phase;
      }
    },
    dispose(){
      root.removeFromParent();
      const geometries=new Set(),materials=new Set();
      root.traverse(object=>{
        if(object.geometry) geometries.add(object.geometry);
        if(object.material) materials.add(object.material);
      });
      for(const geometry of geometries) geometry.dispose();
      for(const material of materials) material.dispose();
    }
  };
}
