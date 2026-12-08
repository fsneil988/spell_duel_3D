import * as T from 'three';

export function relief(parent,outline,depth,material,x,y,z){
  const shape=new T.Shape();
  outline.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));
  shape.closePath();
  const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,
    bevelSize:depth*.27,bevelThickness:depth*.22,bevelSegments:2}),material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

export function decorateAvatar(body,shoulders,materials){
  const {fabric,lining,leather,brass,glow}=materials;
  const coat=[[-.29,.12],[-.33,-.38],[-.18,-.57],[-.07,-.37],[0,-.05]];
  const shoulder=[[-.20,.04],[-.13,.14],[.09,.16],[.19,.02],[.07,-.13],[-.13,-.10]];
  const lapel=[[0,.14],[.14,.05],[.30,-.27],[.21,-.34],[.12,-.19]];
  for(const [i,side] of [-1,1].entries()){
    relief(body,coat,.027,fabric,side*.13,.79,.13).scale.x=side;
    relief(body,lapel,.027,lining,side*.045,1.39,-.186).scale.x=side;
    relief(shoulders[i],shoulder,.051,brass,0,-.048,-.019).scale.x=side;
    relief(shoulders[i],[[-.106,.12],[.09,.12],[.091,-.11],[0,-.18],[-.106,-.083]],
      .03,leather,0,-.277,-.054);
    relief(shoulders[i],[[-.058,.01],[.05,.02],[.044,-.071],[-.045,-.09]],.013,brass,0,-.30,-.090);
  }
  relief(body,[[0,.16],[.104,.035],[.068,-.11],[0,-.151],[-.068,-.11],[-.104,.035]],
    .035,brass,0,1.14,-.201);
  relief(body,[[0,.074],[.051,0],[0,-.076],[-.051,0]],.026,glow,0,1.14,-.226);
  const hood=new T.Mesh(new T.SphereGeometry(1,26,15,0,Math.PI*2,0,Math.PI*.57),fabric);
  hood.scale.set(.24,.258,.24);
  hood.position.set(0,1.64,.015);
  body.add(hood);
}

export function decorateEnemy(rig,id,{trim,dark,light}){
  const profile={
    blade:[.34,.17,.31,.31,.21],shooter:[.26,.14,.25,.25,.31],
    brute:[.48,.23,.46,.39,.33],oracle:[.32,.30,.31,.34,.48],warden:[.41,.23,.39,.38,.42]
  }[id];
  const [width,height,z,y,length]=profile;
  const shell=[[-width,.025],[-width*.77,height*.87],[0,height],[width*.77,height*.87],
    [width,.025],[width*.48,-height*.66],[0,-height],[-width*.48,-height*.66]];
  relief(rig,shell,.052,trim,0,y,z);
  for(const side of [-1,1]){
    relief(rig,[[0,.06],[width*.73,.11],[width*.58,-.04],[.04,-.10]],
      .025,dark,0,y-.056,z+.045).scale.x=side;
    relief(rig,[[.031,0],[width*.59,.067],[width*.56,.027],[.044,-.027]],
      .011,light,0,y+.012,z+.069).scale.x=side;
  }
  const fin=[[0,0],[.12,.072],[.17,.10],[.15,-length*.55],[.04,-length]];
  for(const side of [-1,1]){
    const piece=relief(rig,fin,.050,trim,side*width*.71,y+.13,-z*.92);
    piece.rotation.y=Math.PI+side*.25;
    piece.scale.x=side;
  }
}

export function decorateSummon(root,id){
  const tone={wyrm:0xff8f51,beetle:0xe8b45e,jelly:0x9cdfcd,knight:0xe6b896,
    turret:0x9af3dc,wolf:0x9fc8ff,familiar:0xc7a7ff,guardian:0xadf8ed,healer:0xffdd80,prism:0xcfa7ff}[id];
  const tall=['guardian','healer','prism','turret'].includes(id);
  const metal=new T.MeshStandardMaterial({color:tone,emissive:tone,emissiveIntensity:.24,
    roughness:.38,metalness:.54});
  const plate=new T.MeshStandardMaterial({color:0x30283b,roughness:.56,metalness:.34});
  const profile=[[-.14,0],[-.10,.08],[.064,.15],[.145,.068],[.104,-.071],[0,-.10]];
  const y=tall?.35:id==='knight'?.55:.19;
  for(const side of [-1,1]){
    const panel=relief(root,profile,.038,plate,side*.24,y,.16);
    panel.rotation.set(.27,side*.62,side*.36);
    relief(panel,[[-.092,0],[-.044,.058],[.09,.064],[.046,.023],[-.055,-.046]],.012,metal,0,0,.045);
  }
  const crown=new T.Mesh(new T.DodecahedronGeometry(tall?.081:.059,0),metal);
  crown.position.set(0,y+.19,.235);
  crown.scale.y=tall?1.8:1.17;
  root.add(crown);
}

export function buildStageRelief(parent,width,depth,height,theme,metal,stone){
  for(const side of [-1,1]){
    const trim=relief(parent,[[-width*.43,.05],[-width*.34,.14],[width*.34,.14],[width*.43,.05],
      [width*.33,-.10],[-width*.33,-.10]],.044,metal,0,height*.25,side*(depth*.5+.009));
    trim.rotation.y=side===1?0:Math.PI;
    trim.scale.y=Math.min(1,height*.75);
    const count=Math.max(2,Math.ceil(width/.74));
    for(let i=0;i<count;i++){
      const block=new T.Mesh(new T.BoxGeometry(width/count*.62,.081,.095),stone);
      block.position.set((i-(count-1)/2)*width/count,height-.036,side*depth*.467);
      parent.add(block);
    }
  }
  if(theme==='forge'||theme==='shrine'){
    for(const side of [-1,1]){
      const key=new T.Mesh(new T.CylinderGeometry(.081,.092,Math.min(.14,height*.19),7),metal);
      key.position.set(side*width*.42,height-.036,0);
      parent.add(key);
    }
  }
}

export function buildBackdropRelief(parent,theme,{trim,dark,light}){
  const kinds={
    ruins:{width:2.1,height:3.9,x:6.6,crest:[[-.60,-.23],[-.42,.23],[-.10,.56],[.32,.22],[.52,-.23]]},
    frost:{width:1.8,height:3.3,x:7.6,crest:[[-.43,-.30],[-.62,.20],[0,.78],[.57,.17],[.39,-.29]]},
    forge:{width:2.0,height:4.8,x:7.5,crest:[[-.50,-.33],[-.54,.31],[0,.52],[.54,.31],[.50,-.33]]},
    shrine:{width:2.2,height:4.6,x:7.9,crest:[[-.61,-.23],[-.43,.22],[0,.62],[.43,.22],[.61,-.23],[0,-.36]]},
    throne:{width:2.5,height:5.1,x:8.4,crest:[[-.67,-.25],[-.75,.30],[-.29,.11],[0,.76],[.29,.11],[.75,.30],[.67,-.25]]}
  };
  const {width,height,x,crest}=kinds[theme];
  const gravestone=[[-.49,0],[-.49,.63],[-.37,.92],[-.21,1],[.21,1],[.37,.92],[.49,.63],[.49,0]];
  for(const side of [-1,1]){
    const tower=new T.Group();
    parent.add(tower);
    tower.position.set(side*x,0,-1.65);
    tower.rotation.y=-side*.22;
    const base=relief(tower,gravestone,.70,dark,0,.03,0);
    base.scale.set(width,height,1);
    const front=relief(tower,gravestone,.29,trim,0,.26,.69);
    front.scale.set(width*.81,height*.85,1);
    const bevel=relief(tower,gravestone,.18,dark,0,.41,.94);
    bevel.scale.set(width*.67,height*.74,1);
    const medallion=relief(tower,crest,.15,trim,0,height*.65,1.17);
    medallion.scale.setScalar(width*.66);
    const sigil=relief(tower,[[0,.40],[.20,.026],[.04,-.06],[.15,-.10],[0,-.37],[-.17,-.075],[-.05,-.041],[-.21,.024]],
      .071,light,0,height*.65,1.37);
    sigil.scale.setScalar(width*.61);
    for(let i=0;i<4;i++){
      const insert=relief(tower,[[-.19,.055],[.15,.085],[.21,-.03],[-.13,-.08]],
        .043,i%2?trim:light,0,.70+i*.39,1.15);
      insert.rotation.z=side*.10;
    }
  }
}
