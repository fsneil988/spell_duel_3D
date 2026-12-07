import * as T from 'three';

const PI=Math.PI;
const profiles={
  shield:['shell',1.6,.62],
  fire:['blast',2.3,1.35],
  ice:['shards',1.0,1.28],
  gust:['slash',2.4,.56],
  spark:['beam',2.1,8.9],
  nova:['wall',1.0,2.7],
  stone:['rubble',1.0,1.8],
  snare:['roots',1.0,1.6],
  meteor:['blast',1.1,5.1],
  storm:['vortex',1.0,8.7]
};
const family={shell:0,blast:1,shards:2,slash:3,beam:4,wall:5,rubble:6,roots:7,vortex:8};

export function spellVolume(group,id,color,range=1,layers=2) {
  const [type,width,height]=profiles[id];
  const shape=family[type];
  const area=width*(['ice','nova','stone','snare','meteor','storm'].includes(id)?range:1);
  const uniforms={age:{value:0},shape:{value:shape},tint:{value:new T.Color(color)},power:{value:.62+layers*.13}};
  const material=new T.ShaderMaterial({
    uniforms,
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float age,shape,power;
      uniform vec3 tint;
      varying vec2 vUv;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        vec2 s=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
      }
      float streak(float value,float sharp){return pow(max(0.,1.-abs(value)),sharp);}
      void main(){
        float x=vUv.x,y=vUv.y;
        float n=noise(vec2(x*29.+age*5.,y*11.-age*8.))*.65+noise(vec2(x*57.,y*23.-age*16.))*.35;
        float envelope=smoothstep(0.,.035,age)*(1.-smoothstep(.24,1.,age));
        float edge=smoothstep(0.,.13,y)*(1.-smoothstep(.64,1.,y));
        float shapeMask=0.;
        if(shape<.5){
          shapeMask=streak(sin(x*37.7)*sin(y*21.5),22.)*(.41+.59*cos(y*9.-age*22.)*.5);
        }else if(shape<1.5){
          shapeMask=edge*streak((y-.22-n*.55)*1.45,4.)*(.49+n);
        }else if(shape<2.5){
          shapeMask=edge*pow(max(0.,1.-abs(fract(x*17.+y*.32)-.5)*2.),9.)*(.4+n);
        }else if(shape<3.5){
          shapeMask=streak((y-.48-.25*sin(x*3.14159))*2.,13.)*edge;
        }else if(shape<4.5){
          shapeMask=edge*streak(sin(x*31.4+y*22.+age*29.+n*4.),12.)*(.38+n);
        }else if(shape<5.5){
          shapeMask=edge*smoothstep(.22,.77,n+y*.27)*(.65+streak(sin(x*57.+y*8.),10.)*.52);
        }else if(shape<6.5){
          shapeMask=edge*smoothstep(.4,.72,n)*(1.-y)*1.45;
        }else if(shape<7.5){
          shapeMask=edge*streak(sin(x*43.98+y*15.+sin(y*11.)),14.)*(1.-y*.63);
        }else{
          shapeMask=edge*(.24+n*.28+streak(sin(x*25.13-y*25.+age*9.),19.)*.85);
        }
        float alpha=min(.66,shapeMask*envelope*power);
        if(alpha<.01) discard;
        gl_FragColor=vec4(mix(tint,vec3(1.),pow(shapeMask,.8)*.75),alpha);
      }
    `
  });
  let geometry;
  if(type==='shell'||type==='blast') geometry=new T.SphereGeometry(1,32,13);
  else if(type==='slash') geometry=new T.PlaneGeometry(2,2);
  else geometry=new T.CylinderGeometry(type==='vortex'?.77:1,1,1,48,1,true);
  const volume=new T.Mesh(geometry,material);
  group.add(volume);
  const delay=id==='meteor'?.27:0;
  return t=>{
    const age=Math.max(0,(t-delay)/(1-delay));
    uniforms.age.value=age;
    const radius=area*(type==='beam'?.17+age*.36:type==='vortex'?.34+age*.55:.22+.78*(1-(1-age)**2));
    const rise=height*(type==='beam'?1:type==='vortex'?.34+age*.81:.62+.38*Math.sin(age*PI));
    volume.rotation.y=type==='vortex'?age*3.6:type==='slash'?.4+age*.22:age*.52;
    volume.scale.set(radius,rise,radius);
    volume.position.set(0,type==='shell'?0:type==='blast'?.48:rise*.49,0);
  };
}
