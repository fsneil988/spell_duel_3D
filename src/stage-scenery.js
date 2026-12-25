import {python} from './python-runtime.js';
import {buildBackdropRelief,buildStageRelief} from './model-details.js';
import * as T from 'three';

const [themes,layouts]=JSON.parse(python.stage_scenery());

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

function createFloor(root,theme,edge,layout){
  const footprints=layout?[...layout.cover,...layout.steps].map(([x,z,w,d])=>new T.Vector4(x,-z,w/2,d/2)):[];

  stoneMesh(new T.CylinderGeometry(edge,edge+.6,.78,96),new T.MeshStandardMaterial({color:theme.dark,roughness:.91}),root,0,-.40,0);
  const floor=new T.ShaderMaterial({
    defines:{FOOTPRINTS:footprints.length},
    uniforms:{footprints:{value:footprints},base:{value:new T.Color(theme.ground)},trim:{value:new T.Color(theme.trim)},glow:{value:new T.Color(theme.glow)},
      style:{value:['ruins','frost','forge','shrine','throne'].indexOf(theme.kind)},
      edge:{value:edge},castTint:{value:new T.Color()},castShade:{value:0},castFlash:{value:0}},
    vertexShader:`
      varying vec2 ground;
      void main(){ground=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 ground;
      uniform vec3 base,trim,glow,castTint;
      uniform float style,edge,castShade,castFlash;
      #if FOOTPRINTS > 0
      uniform vec4 footprints[FOOTPRINTS];
      #endif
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
        float rings=max(exp(-abs(r-(edge-1.3))*39.),exp(-abs(r-8.8)*33.)*.50);
        float ticks=step(.94,cos(a*72.))*exp(-abs(r-(edge-2.1))*7.);
        float center=exp(-abs(r-3.05)*29.)*(.55+.45*cos(a*8.));
        if(style>3.5) center+=exp(-abs(r-(3.65+.60*cos(a*8.)))*29.)*.62;
        #if FOOTPRINTS == 0
        col=mix(col,glow,clamp(rings*.76+ticks*.50+center*.63,0.,.94));
        #else
          // Weathered flagstones, drifted snow, riveted iron and cedar decking.
          vec2 q=p;
          q.x+=floor(p.y*.69)*.72;
          if(style<.5){
            vec2 seam=abs(fract(q*vec2(.36,.69))-.5);
            col=mix(base,trim,.12+.12*hash(floor(q*vec2(.36,.69))))*(.85+.24*grit);
            col*=1.-.54*smoothstep(.477,.5,max(seam.x,seam.y));
          }else if(style<1.5){
            float drift=sin(p.y*.53+sin(p.x*.67))+cos(p.x*.61)+.14*sin(p.x*3.2+p.y);
            float snow=smoothstep(-.45,1.3,drift+.18*grit);
            col=mix(col,trim*(.50+.12*grit),snow*.76);
          }else if(style<2.5){
            float rivet=length(abs(uv-.5)-.40);
            col=mix(col,trim,.6*(1.-smoothstep(.018,.034,rivet)));
            col+=glow*.75*exp(-abs(r-12.)*16.);
          }else{
            vec2 plank=q*vec2(.24,2.07);
            float grain=sin(p.y*94.+3.*sin(p.x*1.7+p.y*4.));
            col=mix(base,vec3(.17,.089,.062),hash(floor(plank))*.68)*(.88+.08*grain+.13*grit);
            vec2 seam=abs(fract(plank)-.5);
            col*=1.-.56*smoothstep(.463,.495,max(seam.x,seam.y));
          }
          col=mix(col,glow,clamp(rings*.53+ticks*.6+center*.48,0.,.85));
          for(int i=0;i<FOOTPRINTS;i++){
            vec4 rect=footprints[i];
            float dist=length(max(abs(p-rect.xy)-rect.zw,vec2(0.)));
            vec2 projected=p-rect.xy+vec2(.46,1.);
            float shade=length(max(abs(projected)-rect.zw,vec2(0.)));
            col*=(1.-.68*exp(-dist*2.8))*(1.-.29*exp(-shade*3.));
          }
        #endif
        col=mix(col,col*.27+castTint*.12,castShade*.79)+castTint*castFlash*.36;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `
  });
  const stage=stoneMesh(new T.CircleGeometry(edge,128),floor,root,0,.012,0);
  stage.rotation.x=-Math.PI/2;
  return floor.uniforms;
}

function classicHorizon(root,theme,rand,edge,style){
  const mountain=new T.MeshStandardMaterial({color:theme.dark,roughness:.94,flatShading:true});
  const ice=new T.MeshStandardMaterial({color:theme.stone,roughness:.49,metalness:.16,flatShading:true});
  const emission=new T.MeshBasicMaterial({color:theme.glow,toneMapped:false});
  const ridge=new T.ConeGeometry(1,1,5);
  const prism=new T.OctahedronGeometry(1);
  const pier=new T.CylinderGeometry(.73,1,1,6);
  const crown=new T.IcosahedronGeometry(1,1);
  const rock=new T.DodecahedronGeometry(1);
  const n=style===1?32:28;
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+.08*rand(),range=edge+6+rand()*16;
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
}

function backdrop(root,theme,rand,edge,custom){
  const style=['ruins','frost','forge','shrine','throne'].indexOf(theme.kind);
  if(!custom) classicHorizon(root,theme,rand,edge,style);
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
    const emission=new T.MeshBasicMaterial({color:theme.glow,toneMapped:false});
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const coal=stoneMesh(new T.RingGeometry(edge+.5+i%2,edge+3.4+i%2,18,1,a,.40),emission,root,0,-.22,0);
      coal.rotation.x=-Math.PI/2;
    }
  }
  return mist.material.uniforms;
}

export function createStageScenery(index,terrain,cameraObstacles,edge){
  const theme=themes[index];
  const root=new T.Group();
  root.name='stage-scenery-'+index;
  let seed=(index+1)*1619;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const custom=index<4;
  const layout=index>=4?{cover:[],steps:[]}:layouts[index];
  const surfaces=[createFloor(root,theme,edge,custom?layout:null),backdrop(root,theme,random,edge,custom)];
  const floating=[];
  for(const items of [layout.cover,layout.steps]){
    for(const [x,z,w,d,h] of items){
      const box=new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h,z+d/2));
      terrain.add(box,items===layout.steps);
      cameraObstacles.push(box);
    }
  }
  if(custom) buildArchitecture(root,index,edge);
  else buildClassic(root,theme,index,edge,random,floating);


  return {
    root,theme,fogDensity:custom ? .018 : .027,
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
        if(object.isInstancedMesh) object.dispose();
        if(object.geometry) geometries.add(object.geometry);
        if(object.material) materials.add(object.material);
      });
      for(const geometry of geometries) geometry.dispose();
      for(const material of materials) material.dispose();
    }
  };
}

function buildArchitecture(root,index,edge){
  const shapes={
    box:()=>new T.BoxGeometry(),
    drum:()=>new T.CylinderGeometry(.5,.5,1,12),
    stack:()=>new T.CylinderGeometry(.37,.56,1,10),
    roof:()=>new T.CylinderGeometry(.23,.71,1,4,1,false,Math.PI/4),
    spire:()=>new T.ConeGeometry(.5,1,8),
    rock:()=>new T.DodecahedronGeometry(.5),
    wheel:()=>new T.TorusGeometry(.5,.034,6,48),
    gem:()=>new T.OctahedronGeometry(.5)
  };
  const pose=new T.Object3D(),tint=new T.Color();
  const batches=JSON.parse(python.stage_models(index,edge));
  for(const [key,rows] of Object.entries(batches)){
    const [kind,lit]=key.split('-');
    const material=lit?new T.MeshBasicMaterial({toneMapped:false}):
      new T.MeshStandardMaterial({roughness:.84,flatShading:true});
    const mesh=new T.InstancedMesh(shapes[kind](),material,rows.length);
    rows.forEach(([color,x,y,z,w,h,d,yaw,roll,pitch],i)=>{
      pose.position.set(x,y,z);
      pose.rotation.set(pitch,yaw,roll,'YZX');
      pose.scale.set(w,h,d);
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
      mesh.setColorAt(i,tint.setHex(color));
    });
    root.add(mesh);
  }
}

function buildClassic(root,theme,index,edge,random,floating){
  const primary=new T.MeshStandardMaterial({color:theme.stone,roughness:.67,metalness:.24,flatShading:true});
  const dark=new T.MeshStandardMaterial({color:theme.dark,roughness:.80,metalness:.19});
  const trim=new T.MeshStandardMaterial({color:theme.trim,roughness:.41,metalness:.55});
  const light=new T.MeshStandardMaterial({color:theme.glow,emissive:theme.glow,emissiveIntensity:1.65,roughness:.31});
  const crystal=new T.OctahedronGeometry(1);
  const bar=new T.BoxGeometry(.06,.06,1);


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
  }

  if(index<4)for(const [i,item] of layouts[index].cover.entries()) addStructure(item,false,i);
  if(index<4)for(const [i,item] of layouts[index].steps.entries()) addStructure(item,true,i);

  function column(parent,x,z,height,width){
    stoneMesh(beveled(width*1.42,.24,width*1.42,.055),dark,parent,x,.12,z);
    stoneMesh(new T.CylinderGeometry(width*.39,width*.47,height-.43,8),primary,parent,x,height*.48,z);
    for(const y of [.29,height*.40,height*.82,height-.10]){
      stoneMesh(new T.CylinderGeometry(width*.52,width*.52,.12,8),trim,parent,x,y,z);
    }
    stoneMesh(beveled(width*1.24,.24,width*1.24,.045),dark,parent,x,height,z);
  }

  const scenery=new T.Group();
  scenery.position.set(0,0,-edge-1.6);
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
    const x=Math.sin(a)*(edge+.4),z=Math.cos(a)*(edge+.4);
    const h=1+random()*.9;
    column(root,x,z,h,.73);
    if(i%3===0){
      const stand=new T.Group();
      root.add(stand);
      stand.position.set(x,0,z);
      crystalCluster(stand,h,.67,a);
    }
  }

}
