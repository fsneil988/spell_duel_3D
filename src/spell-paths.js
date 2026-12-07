import * as T from 'three';

const PI=Math.PI;
const TAU=PI*2;
const up=new T.Vector3(0,1,0);
const point=(x,y,z)=>new T.Vector3(x,y,z);
const polar=(angle,r,y)=>point(Math.cos(angle)*r,y,Math.sin(angle)*r);

const patterns={
  shield(n) {
    return chain(3+n*2,25,(i,t)=>{
      const edge=t*6, a=TAU*Math.floor(edge)/6, b=a+TAU/6;
      const panel=polar(a,1.42,.2).lerp(polar(b,1.42,.2),edge%1);
      panel.applyAxisAngle(new T.Vector3(1,0,0),i*.42);
      return panel.applyAxisAngle(up,i*.58);
    },.11);
  },
  fire(n,r) {
    return chain(n+4,20,(i,t)=>polar(i*2.399+t*.7,r*t*(.7+i%3*.15),Math.sin(t*Math.PI)*(1+i%4*.31)),.18);
  },
  ice(n,r) {
    return chain(n+5,23,(i,t)=>polar(i*2.399+Math.sin(t*36+i)*.063,r*t,.045+Math.sin(t*19)**2*.10),.11);
  },
  gust(n,r) {
    return chain(n+2,26,(i,t)=>point((t-.5)*r*2.45,Math.sin(t*Math.PI)*(.45+i*.15),Math.sin(t*2.7+i*.4)*-.85+i*.23),.19);
  },
  spark(n,r) {
    return [
      ...chain(n+2,13,(i,t)=>point(Math.sin(t*49+i)*.46*t,6.8*(1-t),Math.cos(t*37+i)*.39*t),.17),
      ...chain(7,13,(i,t)=>polar(i*2.399+Math.sin(t*35)*.13,t*r*1.3,.08),.09)
    ];
  },
  nova(n,r) {
    return chain(n+3,29,(i,t)=>polar(i*TAU/(n+3)+t*TAU*.33,r*(.15+t*.86),Math.sin(t*Math.PI)*1.24),.30);
  },
  stone(n,r) {
    return chain(n+5,14,(i,t)=>polar(i*2.399+Math.sin(t*28)*.08,r*t,.11+Math.sin(t*PI)*(.16+i%3*.19)),.16);
  },
  snare(n,r,source) {
    const roots=chain(n+4,24,(i,t)=>polar(i*2.399+t*.8+Math.sin(t*13)*.17,r*t,.08+Math.sin(t*12)**2*.13),.16);
    if (!source) return roots;
    return [...chain(3,28,(i,t)=>{
      const p=source.clone().multiplyScalar(1-t);
      p.y=.11+.47*Math.sin(t*PI);
      p.x+=Math.sin(t*12+i*2)*Math.sin(t*PI)*.36;
      p.z+=Math.cos(t*12+i*2)*Math.sin(t*PI)*.36;
      return p;
    },.22),...roots];
  },
  meteor(n,r) {
    return [
      ...chain(n+5,17,(i,t)=>polar(i*2.399+t*.45,t*r*1.22,.06+Math.sin(t*PI)*(.5+i%4*.48)),.25),
      ...chain(3,30,(i,t)=>polar(t*TAU+i*2.1,r*(.82+i*.12),.13+i*.12),.25)
    ];
  },
  storm(n,r) {
    return chain(n,34,(i,t)=>polar(i*TAU/n+t*TAU*1.28,r*(.91-.73*t),t*7.7),.32);
  }
};

function chain(count,steps,position,width) {
  return Array.from({length:count},(_,i)=>({
    points:Array.from({length:steps},(_,j)=>position(i,j/(steps-1))),width
  }));
}

export function worldPaths(group,id,color,layers,range,source) {
  const paths=patterns[id](layers,range??2.6,source);
  const vertices=[],uvs=[];
  for (const [index,{points,width}] of paths.entries()) {
    const sides=points.map((p,i)=>{
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]);
      const direction=tangent.clone().cross(up);
      if (direction.lengthSq()<1e-5) direction.set(1,0,0);
      return direction.normalize().multiplyScalar(width*(.72+.28*Math.sin(i/points.length*PI)));
    });
    for(let j=1;j<points.length;j++) {
      for(const [i,v] of [[j-1,-1],[j,-1],[j,1],[j-1,-1],[j,1],[j-1,1]]) {
        const p=points[i].clone().addScaledVector(sides[i],v);
        vertices.push(p.x,p.y,p.z);
        uvs.push(i/(points.length-1),v,index/paths.length);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('pathData',new T.Float32BufferAttribute(uvs,3));
  const uniforms={t:{value:0},color:{value:new T.Color(color)},intensity:{value:.76+layers*.10}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 pathData;
      varying vec3 path;
      void main(){
        path=pathData;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 path;
      uniform float t,intensity;
      uniform vec3 color;
      void main(){
        float local=max(0.,t-path.z*.10);
        float front=min(1.05,local*3.9);
        float reveal=1.-smoothstep(front-.07,front,path.x);
        float endFade=1.-smoothstep(.25,1.,local);
        float streak=.58+.42*cos(25.*path.x-18.*local+path.z*14.);
        float edge=max(0.,1.-abs(path.y));
        float core=pow(edge,7.);
        float alpha=clamp((pow(edge,1.45)*streak+core*.5)*reveal*endFade*intensity,0.,.95);
        gl_FragColor=vec4(mix(color,vec3(1.),core*.94),alpha);
      }
    `
  });
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return t=>{uniforms.t.value=id==='meteor'?Math.max(0,(t-.27)/.73):t;};
}
