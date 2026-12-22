import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {articulatedLeg,joint,loft,piece,plate} from './character-mesh.js';

const sides=[-1,1],tau=Math.PI*2;
const point=(...v)=>new T.Vector3(...v);
function thread(parent,material,path,radius){
  const curve=new T.CatmullRomCurve3(path.map(p=>point(...p)));
  return piece(parent,new T.TubeGeometry(curve,path.length*2,radius,6,false),material);
}
function oval(parent,material,x,y,z,w,h,d){
  return piece(parent,new T.SphereGeometry(1,20,14).scale(w,h,d),material,x,y,z);
}
function gem(parent,material,x,y,z,w,h,d){
  return piece(parent,new T.OctahedronGeometry(1).scale(w,h,d),material,x,y,z);
}
function rim(parent,material,x,y,z,r,w){
  return piece(parent,new T.TorusGeometry(r,w,7,48),material,x,y,z);
}

// Merge rigid pieces at each joint. Keep contact markers and hand sockets intact.
function batch(body){
  const groups=[];
  body.traverse(node=>{if(node.isGroup) groups.push(node);});
  const finishes=new Map();
  for(const group of groups){
    const sets=new Map();
    for(const mesh of [...group.children]){
      if(!mesh.isMesh) continue;
      const {material:m,geometry:g}=mesh;
      const key=m.isMeshBasicMaterial?'light':m.metalness>.2?'metal':'cloth';
      if(!finishes.has(key)){
        const finish=m.clone();
        finish.vertexColors=true;
        finish.color.setHex(0xffffff);
        finish.side=T.DoubleSide;
        finishes.set(key,finish);
      }
      const part=g.index?g.toNonIndexed():g;
      part.deleteAttribute('uv');
      mesh.updateMatrix();
      part.applyMatrix4(mesh.matrix);
      const colors=new Float32Array(part.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3) m.color.toArray(colors,i);
      part.setAttribute('color',new T.BufferAttribute(colors,3));
      if(!sets.has(key)) sets.set(key,[]);
      sets.get(key).push(part);
      group.remove(mesh);
    }
    for(const [key,parts] of sets){
      piece(group,mergeGeometries(parts),finishes.get(key)).name=key;
    }
  }
}

// Parameterise the embroidery and its backing together so the gold hem follows
// the folds all the way to the pointed ends.
function cloak(body,s,{velvet,gold,edge,light}){
  const panel=joint(body,0,1.37,.154);
  panel.name=s<0?'cloak-left':'cloak-right';
  function at(u,t,padding=0){
    const fold=Math.sin(u*12+t*.9);
    const x=.003+t*t*.036+u*(.194+.127*t+.035*Math.sin(t*Math.PI));
    const y=-t*(.894+.172*Math.sin(u*Math.PI)-.142*u);
    const z=.033+.19*t+.018*fold*(1+t)-.089*u*u+.024*Math.sin(Math.PI*t)+padding;
    return [s*x,y,z];
  }
  const pos=[],idx=[],cols=32,rows=32;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    pos.push(...at(i/cols,j/rows));
    const n=j*(cols+1)+i;
    if(i&&j) idx.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();
  piece(panel,g,velvet);
  function line(m,fn,r){
    thread(panel,m,Array.from({length:23},(_,i)=>at(...fn(i/22),.006)),r);
  }
  for(const u of [.01,.96]) line(gold,t=>[u,t],.006);
  line(edge,t=>[.904,t],.003);
  for(const t of [.924,.981]) line(gold,u=>[u,t],.004);
  line(edge,t=>[.095+.68*t,.36+.47*t],.004);
  line(gold,t=>[.8-.66*t,.38+.48*t],.003);
  for(const [u,t,k] of [[.18,.44,.013],[.414,.61,.018],[.69,.74,.009],[.29,.82,.012],[.73,.49,.009]]){
    gem(panel,light,...at(u,t,.011),k,k*1.9,.006);
  }
  for(let i=0;i<24;i++){
    const u=.1+.75*((i*.38197)%1),t=.3+.59*((i*.71321)%1);
    gem(panel,i%3?edge:light,...at(u,t,.009),.003,.005,.003);
  }
  return panel;
}

export function buildPlayer(body){
  const fabric=color=>new T.MeshStandardMaterial({color,roughness:.83});
  const metal=color=>new T.MeshStandardMaterial({color,roughness:.34,metalness:.46});
  const ink=fabric(0x110f20),velvet=fabric(0x43287a),night=fabric(0x241934);
  const armor=metal(0x443859),gold=metal(0xf0bd72),edge=metal(0xa18ac6),purple=metal(0x8858bc);
  const light=new T.MeshBasicMaterial({color:0xb9eeff,toneMapped:false});
  const lilac=new T.MeshBasicMaterial({color:0xd5a3ff});
  const legs=sides.map(s=>{
    const leg=articulatedLeg(body,s*.125,.81,.121,.8,{dark:ink,shell:armor,trim:gold},-1,false);
    const {hip,knee,ankle}=leg;
    piece(hip,loft([[-.406,.077,.083],[-.32,.109,.115],[-.14,.114,.116],[.034,.106,.101]],16),night);
    piece(knee,loft([[-.301,.077,.085],[-.218,.084,.083],[-.051,.106,.107],[.02,.102,.112]],18),armor);
    for(const [y,w] of [[-.267,.084],[-.064,.111],[-.033,.112]]){
      piece(knee,loft([[y,w,w+.004],[y+.013,w+.001,w+.005]],18),gold);
    }
    gem(knee,gold,0,-.081,-.11,.064,.119,.022);
    gem(knee,purple,0,-.071,-.129,.04,.076,.013);
    gem(knee,edge,0,-.154,.094,.018,.085,.01);
    piece(ankle,loft([[-.063,.101,.216,-.075],[-.05,.101,.216,-.075]],16),gold);
    return leg;
  });
  piece(body,loft([[.732,.209,.137],[.85,.198,.135],[.952,.165,.119],[1.106,.191,.136],
    [1.24,.246,.162],[1.326,.252,.131],[1.408,.102,.103]],24),night);
  for(const [y,w,m] of [[.87,.214,gold],[.885,.211,ink],[.943,.194,gold]]){
    piece(body,loft([[y,w,.152],[y+(m===ink ? .06 : .014),w-.003,.15]],24),m);
  }
  gem(body,gold,0,.915,-.156,.065,.058,.026);
  gem(body,light,0,.915,-.181,.023,.029,.01);
  for(const s of sides){
    for(let i=0;i<4;i++){
      const y=1.024+i*.069;
      plate(body,[[0,-.053],[s*(.158+i*.015),.003],[s*(.174+i*.014),.071],[0,.027]],.032,
        i%2?armor:night,0,y,-.129-i*.008,.007).rotation.y=-s*.25;
      thread(body,gold,[[0,y-.054,-.157-i*.008],[s*.095,y-.023,-.132-i*.009],
        [s*(.158+i*.015),y+.006,-.117-i*.005]],.005);
    }
    const skirt=joint(legs[s>0?1:0].hip,0,.04,0);
    plate(skirt,[[s*-.076,0],[s*.083,.005],[s*.15,-.36],[s*.048,-.477],[s*-.046,-.351]],
      .027,velvet,0,0,-.125,.007).rotation.y=-s*.18;
    thread(skirt,gold,[[s*-.074,0,-.169],[s*-.052,-.348,-.164],[s*.047,-.478,-.146],[s*.14,-.355,-.129]],.006);
    gem(skirt,edge,s*.04,-.334,-.153,.024,.085,.013);
    const pouch=piece(body,loft([[-.13,.061,.061],[-.09,.073,.07],[.033,.064,.06]],12),ink,s*.212,.886,.025);
    gem(pouch,gold,s*.057,-.06,.034,.014,.028,.013);
  }
  for(const s of sides){
    thread(body,edge,[[s*.182,.95,-.079],[s*.139,1.051,-.122],[s*.198,1.246,-.145],
      [s*.159,1.315,-.163]],.009);
    for(let i=0;i<3;i++){
      gem(body,lilac,s*(.105+i*.013),1.044+i*.069,-.14-i*.006,.007,.012,.006);
    }
  }
  const hood=joint(body,0,1.58,0);
  hood.name='moon-hood';
  piece(hood,loft([[-.171,.132,.124,.018],[-.086,.157,.144,.028],[.047,.164,.163,.03],
    [.135,.137,.139,.047],[.19,.077,.083,.072],[.212,.009,.02,.093]],32),velvet);
  oval(hood,ink,0,.001,-.094,.136,.158,.083);
  for(const s of sides){
    const border=[[0,.158,-.079],[s*.09,.113,-.137],[s*.14,.019,-.125],[s*.098,-.105,-.131],[0,-.167,-.125]];
    thread(hood,night,border,.028);
    thread(hood,gold,border.map(([x,y,z])=>[x,y,z-.026]),.006);
    plate(hood,[[0,-.017],[s*.115,.027],[s*.086,-.068],[0,-.148]],.019,armor,0,-.006,-.159,.004).rotation.y=-s*.27;
    plate(hood,[[s*.012,.005],[s*.1,.039],[s*.072,.008],[s*.021,-.004]],.012,light,0,.012,-.181,.002);
    thread(hood,gold,[[0,-.134,-.17],[s*.046,-.078,-.174],[s*.091,-.049,-.161]],.004);
    thread(hood,gold,[[s*.161,-.044,0],[s*.154,.04,.109],[s*.104,.067,.166],
      [s*.047,.05,.191],[0,.026,.202]],.005);
    thread(hood,edge,[[s*.156,-.058,.025],[s*.134,.002,.132],[s*.07,-.021,.174],[0,-.052,.187]],.004);
    thread(hood,gold,[[s*.139,.035,-.087],[s*.144,.127,.011],[s*.109,.16,.089],
      [s*.086,.164,.145],[s*.052,.155,.174],[0,.103,.199]],.0035);
    gem(hood,lilac,s*.092,.063,.178,.009,.015,.005);
    plate(hood,[[0,-.05],[s*.075,.038],[s*.107,.18],[s*.045,.1],[0,.07]],.026,
      gold,s*.129,.006,-.007,.005).rotation.x=.36;
    plate(hood,[[0,-.023],[s*.059,.049],[s*.086,.144],[s*.032,.09]],.034,
      armor,s*.131,.011,-.008,.003).rotation.x=.36;
    rim(hood,gold,s*.154,-.004,-.038,.03,.005);
    gem(hood,lilac,s*.154,-.007,-.045,.014,.025,.01);
  }
  gem(hood,gold,0,.122,-.158,.037,.077,.013);
  gem(hood,light,0,.114,-.172,.015,.035,.007);
  gem(hood,gold,0,.018,.205,.026,.05,.008);
  gem(hood,lilac,0,.018,.215,.01,.022,.006);
  // Scarf folds rotate about their own centres.
  for(let i=0;i<3;i++){
    const y=1.317+i*.049,r=.297-.042*i;
    piece(body,loft([[0,r,.191],[.044,r-.034,.179],[.075,r-.07,.142]],24),i===1?velvet:night,0,y,0).rotation.z=.059*(i-1);
    piece(body,loft([[0,r+.004,.194],[.009,r,.193]],24),gold,0,y,0).rotation.z=.059*(i-1);
  }
  gem(body,gold,0,1.285,-.197,.064,.096,.029);
  gem(body,light,0,1.285,-.226,.028,.052,.016);
  for(const s of sides){
    const clasp=plate(body,[[0,.037],[s*.205,.039],[s*.191,-.025],[s*.093,-.086],[0,-.048]],
      .035,armor,0,1.324,.203,.006);
    clasp.rotation.y=s*.13;
    thread(body,gold,[[0,1.282,.226],[s*.093,1.238,.215],[s*.19,1.299,.203]],.006);
  }
  const panels=sides.map(s=>cloak(body,s,{velvet,gold,edge,light}));
  const crest=joint(body,0,1.176,.292);
  crest.name='lunar-crest';
  oval(crest,night,0,0,-.011,.154,.154,.017);
  rim(crest,gold,0,0,0,.151,.008);
  rim(crest,edge,0,0,0,.173,.003);
  const arc=[];
  for(let i=0;i<=32;i++){
    const a=-2.32+i*4.64/32;
    arc.push([.124*Math.sin(a),-.124*Math.cos(a)]);
  }
  for(let i=31;i>0;i--){
    const a=-1.91+i*3.82/32;
    arc.push([.096*Math.sin(a),.052-.096*Math.cos(a)]);
  }
  plate(crest,arc,.012,gold,0,0,.007,.002);
  gem(crest,light,0,.033,.021,.031,.081,.012);
  gem(crest,lilac,0,.033,.02,.079,.016,.009);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    gem(crest,i%3===0?light:gold,.163*Math.sin(a),.163*Math.cos(a),0,.009,i%3===0 ? .036 : .016,.007).rotation.z=-a;
  }
  const arms=sides.map(s=>{
    const shoulder=joint(body,s*.288,1.343,0);
    const elbow=joint(shoulder,0,-.262,0);
    piece(shoulder,loft([[-.299,.062,.07],[-.206,.079,.082],[-.05,.092,.105],[.033,.056,.076]],16),night);
    for(let i=0;i<3;i++){
      const y=-.149+i*.052,w=.104+i*.014;
      piece(shoulder,loft([[y,w,w+.01],[y+.051,w-.008,w],[y+.104,.042,.052],[y+.108,.002,.002]],18),i===2?armor:velvet);
      piece(shoulder,loft([[y,w+.004,w+.013],[y+.011,w+.004,w+.014]],18),gold);
      for(const facing of sides){
        plate(shoulder,[[0,-.051],[s*.084,.011],[s*.163,.128],[s*.068,.078],[0,.057]],.018,
          i===2?gold:edge,s*.032,y+.011,facing*.064,.004).rotation.y=-s*facing*.27;
      }
    }
    for(const facing of sides){
      gem(shoulder,gold,s*.028,-.044,facing*.136,.044,.079,.024);
      gem(shoulder,lilac,s*.028,-.044,facing*.158,.016,.043,.009);
    }
    oval(elbow,ink,0,0,0,.073,.079,.076);
    piece(elbow,loft([[-.224,.052,.051],[-.146,.066,.069],[-.042,.088,.09],[.022,.067,.067]],16),armor);
    for(const [y,w] of [[-.224,.056],[-.198,.06],[-.073,.085],[-.038,.091]]){
      piece(elbow,loft([[y,w,w],[y+.013,w+.002,w+.002]],16),gold);
    }
    gem(elbow,edge,s*.076,-.111,0,.022,.091,.048);
    gem(elbow,light,s*.096,-.111,0,.009,.051,.019);
    const palm=joint(elbow,0,-.26,-.014);
    palm.name=s===1?'cast-palm':'left-palm';
    oval(palm,ink,0,0,0,.053,.071,.043);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.022;
      oval(palm,ink,x,-.057,-.009,.013,.043-.004*Math.abs(i-1.5),.017);
      oval(palm,gold,x,-.041,-.022,.011,.012,.005);
    }
    oval(palm,ink,-s*.043,-.017,-.023,.018,.044,.02).rotation.z=-s*.38;
    return {shoulder,elbow,palm};
  });
  batch(body);
  return {arms,legs,hood,panels,crest};
}
