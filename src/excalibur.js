import {extendSpellRange} from './spell-range.js';
import * as T from 'three';
import {vfxTexture} from './vfx-textures.js';

export const excalibur={launch:.98,travel:.42,end:2.46,length:extendSpellRange(24)};
const smooth=T.MathUtils.smoothstep;
const window=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));

export function excaliburPose(t){
  return {
    lift:smooth(t,.03,.69),
    swing:smooth(t,excalibur.launch-.035,excalibur.launch+.17)
  };
}

export function excaliburCue(t){
  const {launch,end}=excalibur;
  return {color:0xffd26b,
    shadow:window(t,.05,.68,1.48,end)*.51,
    flash:window(t,launch-.03,launch+.03,launch+.064,launch+.25)*.67,
    shake:window(t,launch-.02,launch+.055,1.23,1.96)*1.09,
    fov:window(t,launch-.06,launch+.13,1.44,end)*4.2};
}

function makeSword(parent){
  const blade=new T.Shape().moveTo(-.13,0).lineTo(-.24,.22).lineTo(-.18,2.04)
    .lineTo(0,2.43).lineTo(.18,2.04).lineTo(.24,.22).lineTo(.13,0).closePath();
  const sword=new T.Mesh(new T.ExtrudeGeometry(blade,{depth:.055,bevelEnabled:true,
    bevelThickness:.027,bevelSize:.025,bevelSegments:2}),new T.MeshStandardMaterial({
    color:0xffedb1,emissive:0xffc453,emissiveIntensity:.65,metalness:.40,roughness:.25
  }));
  parent.add(sword);
  const bronze=new T.MeshStandardMaterial({color:0xcd8c2c,emissive:0xffac27,emissiveIntensity:.25});
  const gold=new T.Mesh(new T.TorusGeometry(.31,.054,8,28,Math.PI*1.55),bronze);
  gold.rotation.z=-Math.PI*.27;
  gold.scale.y=.45;
  const handle=new T.Mesh(new T.CylinderGeometry(.059,.072,.43,10),
    new T.MeshStandardMaterial({color:0x1d263b,roughness:.69}));
  handle.position.y=-.24;
  sword.add(gold,handle);
  return sword;
}

function flare(parent,texture,tint){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:vfxTexture(texture),color:tint,opacity:0,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
  parent.add(sprite);
  return sprite;
}

function lightCurrent(parent){
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},opacity:{value:0},ground:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`varying vec2 p;uniform float age,opacity,ground;
      float band(float a,float width){return exp(-abs(a)/width);}
      void main(){
        float x=p.x,y=p.y*2.-1.;
        float roll=x*40.+age*47.;
        float wave=sin(roll)*.095+sin(roll*2.17)*.043;
        float tip=smoothstep(0.,.10,x)*(1.-smoothstep(.94,1.,x));
        float spread=mix(.56,1.05,smoothstep(.12,.95,x));
        float r=abs(y-wave)/spread;
        float spine=band(r,.155), flame=band(r,.43);
        float threads=pow(.5+.5*sin(y*34.+sin(roll*.5)*3.+roll),10.);
        float wakes=band(abs(y+wave*.5)-.59,.065)*(.53+.47*sin(roll*.5));
        vec3 gold=mix(vec3(1.,.28,.012),vec3(1.,.92,.59),clamp(spine*1.42+flame*.38,0.,1.));
        vec3 color=mix(gold,vec3(1.,.99,.90),spine*.83);
        float energy=mix(spine+flame*.58,wakes*.88+flame*.46,ground);
        float alpha=(energy+threads*flame*.40)*tip*(1.-smoothstep(.76,1.,abs(y)))*opacity;
        gl_FragColor=vec4(color,clamp(alpha,0.,1.));
        #include <colorspace_fragment>
      }
    `
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(1,1),material);
  sheet.rotation.y=Math.PI/2;
  parent.add(sheet);
  return sheet;
}

export function excaliburArt(group,width){
  const {launch,travel,end,length}=excalibur;
  const sword=makeSword(group);
  const chime=flare(group,'flash',0xffd26d);
  const crest=flare(group,'flash',0xffdf8d);
  const sheets=Array.from({length:3},()=>lightCurrent(group));
  sheets[1].rotation.order='YXZ';
  sheets[1].rotation.x=Math.PI/2;
  sheets[1].material.uniforms.ground.value=1;
  sheets[2].rotation.order='YXZ';
  sheets[2].rotation.x=-.52;
  const motes=Array.from({length:44},(_,i)=>flare(group,i%4?'spark':'trace',i%3?0xffa529:0xfff0ae));
  const goldLight=new T.PointLight(0xffc857,0,12);
  group.add(goldLight);

  return t=>{
    const gather=window(t,0,.78,launch,1.34);
    const {lift,swing}=excaliburPose(t);
    const front=T.MathUtils.clamp((t-launch)/travel,0,1);
    const flow=window(t,launch,launch+.08,1.43,end);
    sword.visible=t<1.45;
    sword.position.set(.31*(1-lift),.15+.64*lift-.83*swing,-.32+.34*lift-.73*swing);
    const angle=T.MathUtils.lerp(-.30,1.29,lift);
    sword.rotation.set(T.MathUtils.lerp(angle,-1.62,swing),.04,
      -.36*(1-lift)+.14*swing);
    sword.scale.setScalar(.61+.42*gather);
    sword.material.emissiveIntensity=.39+gather*1.45;
    chime.position.set(0,1.82,0).applyQuaternion(sword.quaternion)
      .multiplyScalar(sword.scale.x).add(sword.position);
    chime.scale.setScalar(.18+gather*4.2);
    chime.material.opacity=gather*.45;
    crest.position.set(0,.44,-front*length);
    crest.scale.set(2.25+flow*4.5,1.04+flow*1.9,1);
    crest.material.opacity=flow*(1-smooth(t,1.42,1.8))*.78;
    goldLight.position.copy(t<launch?chime.position:crest.position);
    goldLight.intensity=gather*15+flow*27;

    for(const [i,sheet] of sheets.entries()){
      const distance=Math.max(.05,front*length);
      sheet.position.set(0,i===1?-1.1:i===2?.48:.17,-distance*.5);
      sheet.scale.set(distance,width*(i===1?3.1:i===2?1.75:1.51),1);
      sheet.visible=flow>.005;
      sheet.material.uniforms.age.value=t;
      sheet.material.uniforms.opacity.value=flow*[1,.65,.56][i];
    }
    for(const [i,mote] of motes.entries()){
      const seed=i*.61803398875%1,a=i*2.39996+t*.49;
      const phase=(seed+t*(.39+seed*.38))%1;
      const radius=(1-phase)*(3.8-gather*1.27);
      const wake=front>0?(1-phase)*front*length:0;
      mote.position.set(Math.cos(a)*radius*(front>0?.65:1),-.86+phase*3.6,-wake+Math.sin(a)*radius*.45);
      mote.material.opacity=(.3+.62*seed)*Math.sin(phase*Math.PI)*Math.max(gather,flow*.91);
      mote.material.rotation=a;
      mote.scale.set(.12+seed*.28,.14+seed*(front>0?.71:.37),1);
    }
  };
}
