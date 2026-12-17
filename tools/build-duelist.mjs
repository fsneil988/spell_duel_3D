// Offline GLB authoring. Pass the original 946x838 portrait as argv[2].
// To rebuild only: npm install --no-save pngjs@7
// node tools/build-duelist.mjs /path/to/portrait.png
// The game loads the finished GLB without the decoder or source portrait.
import fs from 'node:fs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
const {PNG}=await import(process.env.PNG_DECODER||'pngjs');
const photo=PNG.sync.read(fs.readFileSync(process.argv[2]));
if(photo.width!==946||photo.height!==838) throw Error('Expected the 946x838 reference');
const {sin,cos,PI,exp,sqrt}=Math, tau=2*PI;
const v=(...xyz)=>new T.Vector3(...xyz);
const color=c=>new T.Color(c);
function sample(x,y){
  const i=4*(Math.round(y)*photo.width+Math.round(x));
  return new T.Color().setRGB(...Array.from(photo.data.subarray(i,i+3),x=>x/255),T.SRGBColorSpace);
}
const cloth=0x493944,coat=0x352d37,leather=0x211924,trim=0x896143,brass=0xd3a465,
      red=0x802e32,hair=0x651f2e,ash=0x948187,skin=0xe7bda3,gold=0xffbd24;
const materials={
  cloth:new T.MeshStandardMaterial({roughness:.9,vertexColors:true,side:T.DoubleSide}),
  metal:new T.MeshStandardMaterial({metalness:.54,roughness:.33,vertexColors:true,side:T.DoubleSide}),
  steel:new T.MeshStandardMaterial({metalness:.38,roughness:.24,vertexColors:true,emissive:0xff9607,emissiveIntensity:.55,side:T.DoubleSide}),
  glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
  face:new T.MeshStandardMaterial({roughness:.81,vertexColors:true,side:T.DoubleSide})
};
const groups=[];
function bone(parent,name,x=0,y=0,z=0){
  const b=new T.Group();b.name=name;b.position.set(x,y,z);parent?.add(b);
  b.userData={};groups.push(b);return b;
}
function mesh(parent,g,c,kind='cloth'){
  if(!g.attributes.color){
    const colors=[],p=g.attributes.position;
    for(let i=0;i<p.count;i++) colors.push(...color(c).toArray());
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  if(!g.attributes.normal) g.computeVertexNormals();
  const m=new T.Mesh(g,materials[kind]);parent.add(m);return m;
}
// Parametric patches use a welded seam on closed rings.
function grid(b,n,m,fn,c,kind='cloth',closed=true){
  const pos=[],cols=[],ind=[],w=closed?n:n+1;
  for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
    const u=i/n,t=j/m,p=fn(u,t,i,j);
    pos.push(...p);
    cols.push(...(typeof c==='function'?c(u,t,p,i,j):color(c)).toArray());
    if(i<n&&j<m){
      const a=j*w+i,d=j*w+(i+1)%w;
      ind.push(a,d,a+w,d,d+w,a+w);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(ind);
  return mesh(b,g,null,kind);
}
function loft(b,rows,c,kind='cloth',n=28){
  return grid(b,n,rows.length-1,(u,t,i,j)=>{
    const [y,rx,rz,z=0,x=0]=rows[j];
    return [x+rx*sin(tau*u),y,z+rz*cos(tau*u)];
  },c,kind);
}
function ell(b,c,x,y,z,rx,ry,rz,kind='cloth'){
  return mesh(b,new T.SphereGeometry(1,16,12).scale(rx,ry,rz).translate(x,y,z),c,kind);
}
function sweep(b,c,points,width,kind='cloth',aspect=1,n=8){
  const curve=new T.CatmullRomCurve3(points.map(x=>v(...x)));
  const m=points.length===2?1:points.length*3;
  const frames=curve.computeFrenetFrames(m,false);
  return grid(b,n,m,(u,t,i,j)=>{
    const r=typeof width==='number'?width:width(t);
    return curve.getPointAt(t).addScaledVector(frames.normals[j],cos(u*tau)*r)
      .addScaledVector(frames.binormals[j],sin(u*tau)*r*aspect).toArray();
  },c,kind);
}
function ring(b,c,x,y,z,r,w,kind='metal'){
  return mesh(b,new T.TorusGeometry(r,w,7,36).translate(x,y,z),c,kind);
}
function disc(b,x,y,z,r){
  ell(b,trim,x,y,z,r,r,r*.28,'metal');
  ring(b,brass,x,y,z+r*.22,r*.91,r*.067);
  ring(b,leather,x,y,z+r*.27,r*.64,r*.043);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    sweep(b,brass,[[x,y,z+r*.32],[x+sin(a)*r*.52,y+cos(a)*r*.52,z+r*.29]],r*.041,'metal');
  }
  ell(b,brass,x,y,z+r*.32,r*.2,r*.2,r*.09,'metal');
}
const root=bone(null,'Aurelia'),pelvis=bone(root,'Hips',0,.984),body=bone(pelvis,'Chest',0,.072);
const head=bone(body,'Head',0,.57,.018),tail=bone(head,'Ponytail',0,.108,-.116);
const sides=[-1,1];
const bell=(a,w)=>exp(-(a*a)/(w*w));
// Cross-sections from jaw to scalp, in portrait scanlines.
const skull=[[216,.009,.014,.071],[209,.033,.045,.041],[194,.052,.065,.023],
 [176,.065,.078,.011],[154,.075,.089,.003],[135,.077,.094,0],[112,.077,.095,0],
 [89,.078,.092,-.004],[69,.073,.08,-.009],[50,.052,.06,-.01],[38,.001,.001,-.012]];
function face(u,t){
  const row=216-t*178;
  let k=1;while(row<skull[k][0]&&k<skull.length-1)k++;
  const a=skull[k-1],b=skull[k],q=(a[0]-row)/(a[0]-b[0]);
  const [,rx,rz,z]=a.map((x,i)=>x+(b[i]-x)*q);
  const angle=u*tau,x=rx*sin(angle),front=Math.max(0,cos(angle));
  const relief=.017*bell(x,.012)*bell(row-172,12)+.011*bell(x,.009)*bell(row-155,24)
    -.009*bell(Math.abs(x)-.035,.019)*bell(row-142,9)+.005*bell(x,.03)*bell(row-191,6)
    +.005*bell(Math.abs(x)-.033,.023)*bell(row-132,6);
  return [x,t*.254,z+rz*cos(angle)+front*relief];
}
grid(head,164,128,face,(u,t,[x])=>{
  const row=216-t*178,sign=x<0?-1:1;
  const px=474+x*687+(x<0?0:5)*Math.min(1,Math.abs(x)*28);
  const blend=T.MathUtils.smoothstep(cos(u*tau),.06,.55);
  const base=color(row<107?hair:skin);
  return base.lerp(sample(Math.min(528,Math.max(432,px)),Math.min(211,row-sign*1.3)),blend);
},'face');
for(const s of sides){
  ell(head,skin,.076*s,.095,-.004,.013,.026,.015,'face');
  ell(head,0x9c5a52,.08*s,.097,.005,.007,.017,.009);
  ell(head,brass,.081*s,.073,.002,.005,.007,.005,'metal');
  const x=s*.035;
  ell(head,0xffcd44,x,.107,.079,.005,.004,.002,'glow');
  ell(head,0x2b1809,x,.107,.081,.002,.003,.001);
}
// Combed locks swept from a widow's peak into a low tied tail.
ell(head,hair,0,.147,-.035,.093,.109,.098);
for(let i=-17;i<=17;i++){
  const f=i/17,s=Math.sign(f),a=Math.abs(f);
  const shade=[0x752434,0x993f42,0x813034,0x59202c,0xa04d47][(i+20)%5];
  const strand=[[f*.076,.176+.014*sin(a*PI)-.067*a**5,.081-.059*a*a],
    [f*.086,.220-.067*a*a,.058-.04*a*a],[f*.092,.259-.097*a*a,-.007],
    [f*.079,.236-.094*a*a,-.079+.03*a],[f*.057,.158,-.11],[f*.017,.102,-.129]];
  sweep(head,shade,strand,t=>.001+(.009+.005*a)*sin(PI*t)**.56,'cloth',1.27);
  sweep(head,0xb35148,strand.map(([x,y,z])=>[x+s*.003,y+.007,z+.005]),t=>.0013*sin(t*PI));
}
for(const s of sides){
  for(let j=0;j<3;j++){
    sweep(head,j===1?red:hair,[[s*(.043+j*.009),.208,.059],[s*.067,.164,.064-j*.007],
      [s*(.072+.004*j),.096,.053],[s*(.084-j*.017),.034,.037+j*.032],
      [s*(.107-j*.032),-.017-j*.008,.018+j*.05]],t=>.011*(1-t)**.74+.0004);
  }
}
for(let i=-5;i<=5;i++){
  sweep(tail,i%2?red:hair,[[0,.015,0],[.006*i,-.04,-.028],[.009*i,-.131,-.066],
    [.008*i+.026,-.226+.011*Math.abs(i),-.075],[.011*i+.05,-.281+.015*Math.abs(i),-.046]],t=>.014*(1-t**2)+.0003);
}
ell(tail,trim,0,-.012,-.014,.041,.015,.029,'metal');
loft(body,[[.485,.073,.067],[.54,.058,.052],[.59,.051,.052,.008],[.659,.052,.048,.017]],skin,'face');
loft(body,[[-.15,.182,.122],[-.072,.171,.116],[.05,.141,.101],[.132,.145,.101],
 [.24,.169,.112],[.318,.206,.144,.014],[.397,.217,.133],[.458,.236,.12],[.494,.198,.094],[.53,.077,.074]],cloth);
loft(body,[[.472,.128,.101],[.534,.087,.081],[.578,.078,.067],[.578,.053,.05]],leather);
loft(body,[[.557,.082,.074],[.565,.081,.073]],trim,'metal');
for(const s of sides){
  sweep(body,leather,[[s*.074,.02,.087],[s*.09,.193,.096],[s*.121,.328,.143],[s*.138,.438,.105]],.016);
  sweep(body,trim,[[s*.073,.02,.102],[s*.091,.193,.11],[s*.121,.328,.158],[s*.138,.438,.122]],.003,'metal');
}
for(let i=0;i<4;i++){
  const y=.159+i*.064,w=.065+.008*i,z=[.106,.119,.155,.162][i];
  sweep(body,0x755958,[[-w,y,z-.011],[0,y-.01,z],[w,y,z-.011]],.006);
  for(const s of sides) ell(body,brass,w*s,y,z-.009,.009,.009,.008,'metal');
}
loft(body,[[.006,.161,.119],[.019,.169,.12],[.085,.161,.119],[.093,.156,.107]],leather);
for(const y of [.013,.082]) loft(body,[[y,.169,.124],[y+.006,.168,.124]],trim,'metal');
disc(body,0,.049,.125,.046);
for(const s of sides)for(let i=0;i<3;i++)disc(body,s*(.06+.032*i),.049,.117-i*.016,.013);
// The asymmetric wool wrap has folded sections that travel around the shoulder.
function shawl(u,t){
  const a=tau*u,r=sin(a),fold=.008*sin(t*PI*7+cos(a)*2);
  return [( .099+t*(.184+.043*r)+fold)*r,.552-t*(.15+.082*r)-.021*sin(a*3+t*2),
    (.084+.107*t+fold)*cos(a)+.014];
}
grid(body,92,43,shawl,(u,t)=>color(ash).lerp(color(0x4f3642),.37+.25*sin(t*PI*7+cos(u*tau)*2)+.14*sin(23*u+4*t)));
sweep(body,0x60424a,Array.from({length:37},(_,i)=>shawl(i/36,1)),.006);
for(const t of [.9,.949]){
  sweep(body,t>.93?0x4d3741:0xb69888,Array.from({length:47},(_,i)=>shawl(i/46,t)),.002);
}
disc(body,.037,.441,.172,.033);
const limbs=[];
for(const s of sides){
  const name=s<0?'Right':'Left';
  const arm=bone(body,name+'Arm',s*.229,.421,0),elbow=bone(arm,name+'Elbow',s*.034,-.292,0);
  const hand=bone(elbow,name+'Hand',s*.017,-.275,.006);
  loft(arm,[[-.323,.053,.064,0,s*.034],[-.257,.066,.073,0,s*.028],[-.155,.078,.081,0,s*.018],
    [-.033,.092,.105],[.023,.084,.091],[.065,.052,.067],[.075,.001,.001]],cloth);
  loft(arm,[[-.292,.074,.079,0,s*.032],[-.27,.079,.082,0,s*.032],[-.208,.074,.079,0,s*.024]],0x665257);
  if(s>0){
    ell(arm,0x7d666e,-.003,.029,0,.1,.082,.108);
    // The drape continues over the moving upper arm.
    for(let i=0;i<3;i++){
      const y=-.075+.047*i;
      grid(arm,52,12,(u,t)=>{
        const a=tau*u,r=.103+.012*sin(PI*t)-.015*t*i-(i===2 ? .075*t**4 : 0);
        return [.005+r*sin(a),y+t*.081+(-.044*sin(a)+.015*cos(a*2+i*.6))*(i===2 ? 1-t*t : 1),1.11*r*cos(a)];
      },(u,t)=>color(ash).lerp(color(0x533e48),.56+.28*cos(t*PI*2)+.1*sin(u*20)));
    }
  }
  if(s<0){
    loft(arm,[[-.129,.115,.125],[-.05,.127,.132],[.038,.12,.125],[.088,.086,.101],[.112,.025,.047],[.113,.002,.002]],0x694937,'metal');
    for(let i=0;i<3;i++){
      const y=-.156+i*.043,w=.102+i*.01;
      loft(arm,[[y,w,.123],[y+.01,w+.005,.127],[y+.036,w,.122]],i%2?trim:brass,'metal');
    }
    for(const z of [.09,.114]) sweep(arm,brass,[[-.11,-.08,z*.68],[-.083,.056,z*.77],[0,.10,z*.42],[.084,.03,z*.74],[.107,-.081,z*.6]],.006,'metal');
    disc(arm,-.018,-.025,.129,.056);
    for(const s of sides){
      for(let i=0;i<4;i++){
        const x=-.018+s*(.05-i*.011), y=.018+i*.014;
        sweep(arm,brass,[[x,y,.124],[x+s*.016,y+.015,.116],[x+s*.016,y+.031,.107]],
          t=>.001+.005*sin(PI*t),'metal');
      }
    }
    for(let i=0;i<9;i++)ell(arm,brass,-.11+i*.025,-.109,.13*cos((i-4)*.25),.006,.006,.006,'metal');
  }
  loft(elbow,[[-.286,.046,.042,0,s*.016],[-.24,.046,.05,0,s*.012],[-.132,.061,.072],[-.042,.066,.073],[.04,.055,.052]],leather);
  for(let i=0;i<6;i++){
    const y=-.246+.035*i,r=.049+.004*i;
    loft(elbow,[[y,r,r+.006,0,s*.009],[y+.012,r+.002,r+.008,0,s*.009]],s<0?brass:0x513d40,'metal');
  }
  ell(hand,leather,0,-.028,.009,.054,.072,.054);
  for(let i=0;i<4;i++)ell(hand,0x342735,.003,-.068+i*.023,.048,.045,.015,.027);
  ell(hand,0x4a3541,-s*.039,-.019,.052,.023,.041,.019);
  const hip=bone(pelvis,name+'Thigh',s*.099,0),knee=bone(hip,name+'Knee',0,-.45),foot=bone(knee,name+'Foot',0,-.444);
  loft(hip,[[-.498,.057,.064],[-.41,.072,.077],[-.222,.09,.096],[-.073,.098,.12],[.054,.085,.098]],0x281e2a);
  ell(knee,leather,0,0,0,.072,.073,.078);
  loft(knee,[[-.46,.053,.059],[-.375,.048,.053],[-.193,.074,.079,-.009],[-.076,.068,.069],[.012,.075,.078]],leather);
  for(const y of [-.361,-.124,-.085]){
    const w=y<-.3?.054:.075;
    loft(knee,[[y,w,w+.011],[y+.016,w+.002,w+.013]],trim,'metal');
  }
  disc(knee,0,-.019,.077,.037);
  loft(foot,[[-.09,.001,.001,.074],[-.09,.069,.144,.074],[-.065,.069,.144,.074],[-.04,.066,.139,.074],[.003,.059,.092,.034],[.062,.051,.058]],leather);
  loft(foot,[[-.077,.07,.145,.074],[-.067,.07,.145,.074]],trim,'metal');
  const skirt=bone(pelvis,name+'Coat',s*.055,.066,0);
  function panel(u,t){
    const a=.024+(PI-.032)*u+t*(.42-.58*u);
    const fold=sin(7*a)*(.004+.013*t),w=.16+.134*t+.042*sin(PI*t)+.026*sin(PI*Math.min(1,t*3.6));
    return [s*((w+fold)*sin(a)-.055),.024-t*(.71+.199*u+.02*sin(a*4)),
      (.116+.176*t+fold+.055*sin(PI*t))*cos(a)-.1*t*t];
  }
  grid(skirt,44,24,panel,(u,t)=>color(coat).lerp(color(0x635358),.44+.23*cos(u*44)+.06*sin(t*125)),'cloth',false);
  for(const u of [0,.025,.51])sweep(skirt,u===.025?trim:leather,Array.from({length:9},(_,i)=>panel(u,i/8)),u===.025?.003:.008);
  limbs.push({s,arm,elbow,hip,knee,foot,skirt,hand});
}
const blade=bone(limbs[0].hand,'GoldenSabre',0,-.042,.021);
loft(blade,[[-.24,.024,.024],[-.22,.021,.02],[.115,.021,.019]],leather);
for(let i=0;i<13;i++){
  const y=-.222+i*.026;
  loft(blade,[[y,.022,.022],[y+.005,.022,.022]],gold,'steel');
}
ell(blade,brass,0,-.252,0,.032,.048,.032,'steel');
loft(blade,[[.108,.023,.022],[.142,.036,.019]],gold,'steel');
function bevel(u,t){
  const w=.054*(1-.23*t)*(1-Math.max(0,(t-.86)/.14)**1.5);
  const a=u*tau;
  return [w*sin(a)+.18*t**3,.14+1.409*t,.35*w*cos(a)];
}
grid(blade,12,42,bevel,(u,t)=>color([0xffef96,0xffc22b,0xed820d,0xfff69b,0xffdd36,0xffbc11,
  0xffef96,0xffc22b,0xed820d,0xfff69b,0xffdd36,0xffbc11][Math.round(u*12)]),'steel');
for(const u of [.25,.75])sweep(blade,0xfff4ae,Array.from({length:22},(_,i)=>bevel(u,i/21)),t=>.0035*(1-t*.7),'glow');
for(let j=0;j<6;j++) {
  const y=.29+j*.076,x=.18*((y-.14)/1.409)**3;
  for(const s of sides){
    const z=.019*(1-.23*(y-.14)/1.409);
    sweep(blade,0xa35312,[[x,y,z],[x+s*.018,y+.025,z],[x,y+.059,z]],
      t=>.001+.0025*sin(t*PI),'metal');
  }
}
// Rigid joints share a batch per surface. No deforming the portrait in screen space.
for(const b of groups){
  for(const [key,material] of Object.entries(materials)){
    const parts=b.children.filter(p=>p.material===material);
    if(!parts.length)continue;
    const list=parts.map(p=>{
      const g=p.geometry;g.deleteAttribute('uv');
      p.updateMatrix();g.applyMatrix4(p.matrix);b.remove(p);return g;
    });
    const geometry=mergeGeometries(list);
    // Narrow the sleeves and bracers without scaling the joints or weapon.
    if(b.name.endsWith('Arm')) geometry.scale(.84,1,.84);
    if(b.name.endsWith('Elbow')) geometry.scale(.8,1,.8);
    if(b.name.endsWith('Hand')) geometry.scale(.9,1,.9);
    const mesh=new T.Mesh(geometry,material);mesh.name=b.name+'_'+key;
    b.add(mesh);
  }
}
// One full left/right gait cycle. Solve the two leg links from each ankle's
// forward travel and foot lift so the supporting boot stays on the floor.
function pose(t,walk,charge,cut){
  const a=tau*t;
  pelvis.position.y=.974-.021*walk*cos(a)**2;
  body.rotation.set(.02+.035*walk-.12*charge+.13*cut,-.093*walk*cos(a)+.63*charge-.58*cut,-.026*walk*sin(a));
  head.rotation.set(-.02-.019*cos(2*a),-body.rotation.y*.68,.019*walk*sin(a));
  tail.rotation.set(.06+.16*walk+.08*sin(2*a),0,.175*sin(a)*walk+.25*cut);
  for(const {s,hip,knee,foot,arm,elbow,skirt} of limbs){
    const p=(a+(s<0?0:PI))%tau;
    // The planted boot travels backward at the same speed as the body.
    const z=walk*.229*(p<PI ? 1-2*p/PI : cos(p));
    const drop=pelvis.position.y-.09-.108*walk*Math.max(0,-sin(p))**2;
    const r=Math.hypot(z,drop);
    const bend=Math.acos(T.MathUtils.clamp((r*r-.45**2-.444**2)/(2*.45*.444),-1,1));
    hip.rotation.x=-Math.atan2(z,drop)-Math.atan2(.444*sin(bend),.45+.444*cos(bend));
    knee.rotation.x=bend;
    foot.rotation.x=-hip.rotation.x-bend;
    skirt.rotation.set(-.053-walk*(.162*cos(p)+.095),0,s*(.018+.054*walk*sin(p)));
    arm.rotation.set(.31*walk*cos(p)-.053-(s<0?1.16*charge+.92*cut:.28*charge),0,s*(.118+.072*walk+.21*charge));
    elbow.rotation.x=-.27-(s<0?.12+.45*charge:.117*walk);
  }
  blade.rotation.set(1.05+.68*charge+1.44*cut,.07,.61+.22*charge-1.51*cut);
}
function clip(name,duration,fn){
  const frames=40, times=[],data=groups.map(()=>[]),positions=[];
  for(let i=0;i<=frames;i++){
    const t=i/frames;
    times.push(t*duration);fn(t);
    groups.forEach((g,j)=>data[j].push(...g.quaternion.toArray()));
    positions.push(...pelvis.position.toArray());
  }
  const tracks=groups.map((g,j)=>new T.QuaternionKeyframeTrack(g.name+'.quaternion',times,data[j]));
  tracks.push(new T.VectorKeyframeTrack('Hips.position',times,positions));
  return new T.AnimationClip(name,duration,tracks);
}
const animations=[
  clip('Walk',1,t=>pose(t,1,0,0)),
  clip('Idle',3,t=>pose(t,0,.026*(1-cos(t*tau)),0)),
  clip('Slash',1,t=>{
    const sweep=T.MathUtils.smoothstep(t,.405,.535);
    pose(t,0,T.MathUtils.smoothstep(t,0,.405)*(1-sweep),sweep*(1-T.MathUtils.smoothstep(t,.56,1)));
  })
];
pose(0,0,0,0);
globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend();});}
};
const glb=await new GLTFExporter().parseAsync(root,{binary:true,animations,trs:true});
fs.writeFileSync('assets/duelist.glb',new Uint8Array(glb));
