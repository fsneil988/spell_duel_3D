import * as T from 'three';

// Sections trace the front and rear silhouettes of the supplied 1222 × 1340 sheet.
// Each row gives height, radii, front/rear image centers, half-widths and scanline.
const profiles={
  pelt:[
    [-.497,.006,.006,826,306,3,3,967],[-.438,.068,.016,825,306,37,38,931],
    [-.352,.09,.021,827,306,51,49,881],[-.246,.106,.027,823,304,55,54,812],
    [-.098,.115,.03,823,307,60,53,715],[.014,.103,.026,823,308,56,51,649]
  ],
  torso:[
    [-.047,.163,.118,852,324,93,92,543],[.055,.159,.117,852,324,93,92,487],
    [.164,.195,.135,853,324,110,108,416],[.238,.224,.16,853,324,123,119,369],
    [.317,.235,.141,853,324,132,136,307],[.37,.204,.118,853,324,118,113,279],
    [.42,.099,.084,853,324,56,52,249],[.475,.076,.077,853,324,41,40,216]
  ],
  skull:[
    [0,.041,.05,856,324,23,25,239],[.046,.067,.076,856,324,40,40,201],
    [.098,.083,.094,856,324,47,45,164],[.143,.086,.096,856,324,48,48,132],
    [.202,.084,.09,856,324,46,47,89],[.236,.061,.073,856,324,34,35,65],
    [.252,.002,.002,856,324,1,1,53]
  ]
};
// The rear view has a different stance. Track each arm independently.
const rearRight=[556,551,546,541,514,481,455,441,435];
for(const s of [-1,1]){
  profiles['arm'+s]=[
    [-.558,.043,.045,1054,132,21,20,714],[-.434,.053,.06,1042,144,27,25,624],
    [-.33,.073,.077,1023,159,34,32,535],[-.264,.066,.074,1007,170,31,31,471],
    [-.173,.082,.089,994,181,38,37,409],[-.076,.084,.092,987,190,39,43,345],
    [.012,.079,.087,977,203,27,28,315],[.047,.055,.062,966,212,19,20,303],[.062,.001,.001,958,218,1,1,294]
  ].map(([y,w,d,f,b,r,q,v],i)=>[y,w,d,s<0?1706-f:f,s<0?rearRight[i]:b,r*.72,q*.47,v]);
}

// The fourth boss has only a front view. The back of the head sits under a hair mesh.
const martialFace=[
  [0,.022,.032,214,188,8,2,155],[.029,.051,.057,214,188,15,3,147],
  [.072,.073,.078,215,188,19,3,133],[.119,.081,.092,216,188,21,4,114],
  [.176,.084,.092,215,188,23,5,95],[.21,.067,.074,213,188,20,5,82],
  [.232,.008,.01,210,188,3,2,74]
];
const sheets=new Map();
export function martialHead(){
  return surface('skull',martialFace,'martial',643,801);
}

export function raiderSkin(name){
  return surface(name,profiles[name],'raider',1222,1340);
}
function surface(name,rows,asset,width,height){
  if(!sheets.has(asset)&&typeof document!=='undefined'){
    const map=new T.TextureLoader().load('/assets/'+asset+'.jpg');
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    sheets.set(asset,map);
  }
  const sheet=sheets.get(asset);
  const material=new T.MeshStandardMaterial({map:sheet??null,roughness:.8,side:T.DoubleSide});
  const positions=[],uv=[],indices=[],cols=40;
  const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
  for(const side of [1,-1]){
    const start=positions.length/3;
    for(let j=0;j<=(rows.length-1)*6;j++){
      const k=Math.min(Math.floor(j/6),rows.length-2);
      const [y,w,d,f,b,r,q,v]=rows[k].map((val,i)=>T.MathUtils.lerp(val,rows[k+1][i],j/6-k));
      for(let i=0;i<=cols;i++){
        const a=(i/cols-.5)*Math.PI,t=Math.sin(a),x=t*w;
        let z=d;
        if(side===1&&name==='skull'){
          const [nose,eyes]=asset==='martial'?[130,114]:[159,133];
          z+=asset==='raider'
            ? .032*bell(x,.012)*bell(v-nose,16)-.01*bell(Math.abs(x)-.035,.017)*bell(v-eyes,8)
            : .021*bell(x,.012)*bell(v-nose,6)-.006*bell(Math.abs(x)-.034,.018)*bell(v-eyes,4);
        }else if(side===1&&name==='torso'){
          z+=.025*bell(Math.abs(x)-.099,.061)*bell(v-372,43);
        }
        positions.push(x,y,side*z*Math.cos(a)+(name==='skull' ? .052*bell(y,.074) : 0));
        uv.push((side===1?f+r*t:b-q*t)/width,1-v/height);
        if(i&&j){
          const p=start+j*(cols+1)+i;
          if(side===1) indices.push(p-cols-2,p-cols-1,p,p-cols-2,p,p-1);
          else indices.push(p-cols-2,p,p-cols-1,p-cols-2,p-1,p);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m=new T.Mesh(g,material);
  m.name=asset==='raider'?'tattoos':'portrait';
  return m;
}
