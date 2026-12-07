import * as T from 'three';

export const coffinTiming={seal:.68,crush:1.36,break:1.83,end:2.55};
export const mugetsuTiming={launch:1.08,travel:.53,end:2.66,length:32};
const ease=T.MathUtils.smoothstep;
const window=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));

export function bleachCue(form,t){
  if(form==='blackCoffin'){
    const {seal,break:collapse,end}=coffinTiming;
    const impact=window(t,collapse-.054,collapse+.025,collapse+.057,collapse+.25);
    return {color:0x6230a9,shadow:window(t,.09,seal+.14,collapse+.26,end-.08)*.62,
      flash:impact*.31,shake:impact*.84,fov:window(t,.42,.83,1.98,2.48)*3.3};
  }
  const {launch,travel,end}=mugetsuTiming;
  const snap=window(t,launch+.018,launch+.056,launch+.081,launch+.173);
  const surge=window(t,launch+.015,launch+.16,launch+travel,end-.14);
  const gather=window(t,.19,.79,launch-.07,launch+.09);
  return {color:0x465167,
    shadow:gather*.69+surge*.44,
    flash:snap*.64,
    shake:snap*1.73+surge*.91,
    fov:-gather*4.3+surge*7.9};

}

const vertexShader=`
  varying vec2 p;
  uniform float age,shape;
  void main(){
    p=uv;
    vec3 vertex=position;
    if(shape>.5&&shape<1.5){
      vertex.z+=(sin(uv.x*11.-age*8.)*.083+sin(uv.x*24.+age*11.)*.036)*uv.y;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vertex,1.);
  }
`;
const fragmentShader=`
  varying vec2 p;
  uniform float age,alpha,shape;
  float hash(float x){return fract(sin(x*127.1)*43758.5453);}
  float noise(float x){
    float i=floor(x),f=fract(x);
    return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
  }
  float band(float x,float width){return exp(-abs(x)/width);}
  void main(){
    float x=p.x,y=p.y;
    vec3 ink=vec3(.008,.004,.018);
    float opacity=alpha;
    if(shape<.5){
      float flow=x*36.;
      float vein=pow(noise(flow+sin(y*7.+age*3.)*.91+age*.63),12.);
      float broken=pow(noise(flow*1.52+age*.75),8.);
      float edge=band(min(min(x,1.-x),min(y,1.-y)),.019);
      float spill=pow(noise(x*12.-age*.37),4.)*(.32+.68*sin(y*3.1416));
      ink+=vec3(.27,.052,.64)*(vein*.51+broken*.24+edge*.52+spill*.28);
    }else if(shape<1.5){
      float u=x*48.-age*8.;
      float swell=.48*sin(x*3.14159)+.25*noise(u*.29);
      float crest=.35+swell+.12*noise(u)+.052*noise(u*3.2);
      float tip=smoothstep(.01,.08,x)*(1.-smoothstep(.89,1.,x));
      float border=band(y-crest,.021);
      float threads=pow(noise(u*1.6+y*2.),9.)*(1.-smoothstep(.76,1.,y));
      float base=1.-smoothstep(crest-.026,crest+.018,y);
      ink=mix(ink,vec3(.69,.77,.85),border*.84+threads*.19+band(y-.033,.024)*.61);
      opacity*=tip*(base+border*.77);
    }else if(shape<2.5){
      float a=abs(2.*y-1.);
      float shore=.17+.18*noise(x*36.-age*6.)+.10*noise(x*82.);
      float fissure=band(a,.069)+band(a-shore,.049)*.54;
      float soot=(1.-smoothstep(.37,.95,a))*(.46+.54*noise(x*47.+age));
      opacity*=(fissure+soot*.42)*smoothstep(0.,.056,x)*(1.-smoothstep(.94,1.,x));
      ink=mix(ink,vec3(.58,.66,.75),fissure*.72);
    }else if(shape<3.5){
      float blade=band(x-.5+.13*sin(7.*y-age*5.),.13);
      float strip=pow(noise(3.*y+age*.48),2.);
      opacity*=blade*(1.-smoothstep(.50,1.,y))*smoothstep(0.,.20,y)*(.55+strip);
      ink=mix(ink,vec3(.34,.40,.47),band(blade-.39,.11)*.50);
    }else{
      float cloud=noise(x*57.+sin(y*10.+age*.57)*5.)*.22+noise(x*123.-age*.81)*.07;
      ink=mix(vec3(.002,.003,.009),vec3(.072,.084,.119),cloud+y*.19);
    }
    gl_FragColor=vec4(ink,clamp(opacity,0.,1.));
    #include <colorspace_fragment>
  }
`;

function material(shape){
  return new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:T.DoubleSide,toneMapped:false,uniforms:{age:{value:0},alpha:{value:0},shape:{value:shape}}});
}

function paint(object,t,alpha){
  object.visible=alpha>.009;
  object.material.uniforms.age.value=t;
  object.material.uniforms.alpha.value=alpha;
}

export function coffinArt(group,radius){
  const {seal,crush,break:collapse,end}=coffinTiming;
  const face=new T.PlaneGeometry(1,1);
  const panelWidth=radius/4;
  const height=radius*2.82;
  const panels=[];
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,sin=Math.sin(a),cos=Math.cos(a);
    for(let j=0;j<8;j++){
      const panel=new T.Mesh(face,material(0));
      panel.name='coffin-wall-panel';
      panel.rotation.y=a;
      group.add(panel);
      const across=(j-3.5)*panelWidth;
      const seed=((i*8+j+1)*.618034)%1;
      panels.push({panel,sin,cos,across,seed});
    }
  }
  const lid=new T.Mesh(face,material(0));
  lid.rotation.x=-Math.PI/2;
  lid.position.y=height;
  lid.scale.setScalar(radius*2);
  group.add(lid);

  const spikeGeo=new T.ConeGeometry(1,1,4), spikeMat=new T.MeshStandardMaterial({
    color:0x130b20,emissive:0x432078,emissiveIntensity:.43,roughness:.71
  });
  const stakes=Array.from({length:26},(_,i)=>{
    const stake=new T.Mesh(spikeGeo,spikeMat);
    group.add(stake);
    const a=Math.PI/2*Math.floor(i/7);
    const across=(i*.618034%1-.5)*radius*1.8;
    stake.position.set(Math.sin(a)*radius+Math.cos(a)*across,0,Math.cos(a)*radius-Math.sin(a)*across);
    stake.rotation.x=Math.cos(a)*-.92;
    stake.rotation.z=Math.sin(a)*.92;
    return stake;
  });
  const light=new T.PointLight(0x782dff,0,radius*4.5);
  group.add(light);
  return t=>{
    const mass=window(t,.12,seal+.13,collapse-.035,collapse+.22);
    for(const {panel,sin,cos,across,seed} of panels){
      const start=.11+seed*.34;
      const rise=ease(t,start,start+.37);
      const settle=ease(t,seal+.03,seal+.25);
      const lift=height*rise*(1+Math.sin(rise*Math.PI)*(.14+seed*.18)*(1-settle));
      const fall=ease(t,collapse,collapse+.36+seed*.12);
      const outward=(1-rise)*radius*(.05+seed*.12)+fall*radius*(.14+seed*.24);
      const edge=radius+outward;
      panel.position.set(sin*edge+cos*across,lift*.5+fall*(seed-.3)*1.3,cos*edge-sin*across);
      panel.scale.set(panelWidth*(.81+.187*settle)*(1-fall*.24),Math.max(.012,lift*(1-fall*.48)),1);
      panel.rotation.z=(seed-.5)*(.29*(1-settle)+fall*.56);
      paint(panel,t+seed*.49,window(t,start,start+.13,collapse+.028,collapse+.33+seed*.12)*.997);
    }
    paint(lid,t,window(t,seal+.13,seal+.26,collapse-.02,collapse+.16));
    light.position.y=height*.42;
    light.intensity=mass*36+window(t,collapse-.08,collapse+.035,collapse+.08,end)*23;
    for(const [i,stake] of stakes.entries()){
      const seed=i*.618034%1;
      const raise=window(t,.32+seed*.28,seal+.23+seed*.17,collapse,collapse+.30+seed*.23);
      const thrust=window(t,crush-.18,crush,crush+.09,crush+.38);
      stake.visible=raise>.01;
      stake.position.y=(.22+seed*.74)*height*raise;
      stake.scale.set(.09+seed*.14,.3+raise*(.68+seed*1.6)+thrust*1.05,.09+seed*.14);
    }
  };
}

export function mugetsuArt(group,width){
  const {launch,travel,end,length}=mugetsuTiming;
  const surface=new T.PlaneGeometry(1,1,35,1);
  const skyMaterial=material(4);
  skyMaterial.side=T.BackSide;
  const sky=new T.Mesh(new T.SphereGeometry(64,40,24),skyMaterial);
  sky.renderOrder=-3;
  group.add(sky);

  const curtains=Array.from({length:3},()=>{
    const mesh=new T.Mesh(surface,material(1));
    group.add(mesh);
    return mesh;
  });
  const ground=new T.Mesh(surface,material(2));
  ground.rotation.set(-Math.PI/2,0,Math.PI/2);
  ground.position.y=.065;
  group.add(ground);
  const fumes=Array.from({length:11},(_,i)=>{
    const plume=new T.Mesh(surface,material(3));
    plume.rotation.y=i*.83;
    group.add(plume);
    return plume;
  });
  const rubbleGeo=new T.TetrahedronGeometry(1,0);
  const rubbleMat=new T.MeshBasicMaterial({color:0x252a36});
  const rubble=Array.from({length:35},()=>{
    const chip=new T.Mesh(rubbleGeo,rubbleMat);
    group.add(chip);
    return chip;
  });
  const edgeLight=new T.PointLight(0xa4c9ff,0,18);
  group.add(edgeLight);

  return t=>{
    const flight=T.MathUtils.clamp((t-launch)/travel,0,1);
    const reach=Math.max(.05,length*flight);
    const power=window(t,launch,launch+.07,launch+travel+.27,end-.14);
    const blackout=window(t,.24,launch+.09,launch+travel+.31,end-.06);
    paint(sky,t,blackout*.98);
    for(const [i,mesh] of curtains.entries()){
      const height=(i===0?14.4:6.8+i*1.4)*(.66+.34*power);
      mesh.position.set(i===0?0:(i===1?-1:1)*width*.37,height*.49,-reach*.5);
      mesh.rotation.set(.02*i,Math.PI/2,i===0?-.035:(i===1?.14:-.14),'YXZ');
      mesh.scale.set(reach,height,1);
      paint(mesh,t+i*.11,power*(i===0?1:.64));
    }
    ground.position.z=-reach*.5;
    ground.scale.set(reach,width*4.6,1);
    paint(ground,t,window(t,launch+.02,launch+.18,launch+travel+.37,end)*.91);
    const gather=window(t,.12,.79,launch,launch+.22);
    for(const [i,plume] of fumes.entries()){
      const phase=(i*.618034+t*.53)%1;
      const radius=.64+phase*.86;
      const a=i*2.39996-t*.81;
      plume.position.set(Math.cos(a)*radius,.61+phase*1.98,Math.sin(a)*radius);
      plume.rotation.z=.62*Math.sin(a);
      plume.scale.set(1.12+phase*1.04,2.1+phase*3.52,1);
      paint(plume,t+i*.21,gather*(1-phase)*.95);
    }
    for(const [i,chip] of rubble.entries()){
      const seed=i*.618034%1;
      const along=length*(.045+seed*.93);
      const age=t-launch-(along/length)*travel;
      chip.visible=age>=0&&age<.71;
      if(!chip.visible) continue;
      const side=i%2?1:-1;
      chip.position.set(side*(.32+age*(3.6+seed*8.5)),.12+age*(6.3+seed*6.4)-age*age*9.3,-along-age*2.3);
      chip.rotation.set(i+age*8,i*2+age*11,age*7);
      chip.scale.setScalar((.11+seed*.23)*(1-ease(age,.39,.71)));
    }
    edgeLight.position.set(0,1.7,-reach*.91);
    edgeLight.intensity=window(t,launch,launch+.063,launch+travel,end-.25)*74;
  };
}
