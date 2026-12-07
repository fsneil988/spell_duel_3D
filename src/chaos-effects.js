import {vfxTexture} from './vfx-textures.js';
import * as T from 'three';

// Each spell pairs a live shader silhouette with a different set of textured accents.
const spells={
  fracture:[0,1.05,'spark',.82,1],
  vortex:[1,1.30,'twirl',1,1.1],
  shatter:[2,1.09,'magic',.93,.9],
  sever:[3,.82,'slash',1,1.15],
  orbit:[4,1.00,'trace',1,.55],
  singularity:[5,1.36,'twirl',.91,1],
  deluge:[6,1.23,'trace',.96,1.55],
  thorns:[7,1.11,'flame',.98,.75],
  aftershock:[8,1.29,'spark',1,.48],
  verdict:[9,1.42,'magic',1,1.27]
};

const vertexShader=`
  varying vec2 vUv;
  void main() {
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader=`
  varying vec2 vUv;
  uniform float time, layer;
  uniform vec3 tint;
  const float TAU=6.2831853;

  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p) {
    vec2 u=fract(p);
    vec2 i=floor(p);
    u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
      mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
  }
  float line(float d,float width) { return exp(-abs(d)/width); }
  float ring(float r,float radius,float width) { return line(r-radius,width); }
  float stage(float a,float b,float c,float d) {
    return smoothstep(a,b,time)*(1.-smoothstep(c,d,time));
  }
  vec2 turn(vec2 p,float angle) {
    float c=cos(angle),s=sin(angle);
    return mat2(c,-s,s,c)*p;
  }

  void main() {
    vec2 p=2.*vUv-1.;
    float n=noise(p*8.+vec2(-time*4.,time*6.));
    float wisps=noise(p*17.-time*9.);
    float r=length(p);
    float a=atan(p.y,p.x+.00001);
    float rise=clamp((time-.075)*2.25,0.,1.);
    float burst=stage(0.,.105,.21,.86);
    float fill=0., core=0.;
    vec3 color=tint;

    if (layer<.5) {
      // The ground layer makes every hit legible even when the target occludes the centre.
      float reach=.16+.74*sqrt(rise);
      float broken=smoothstep(.22,.62,noise(vec2(cos(a),sin(a))*7.+time*2.));
      fill=ring(r+(.5-n)*.075,reach,.04)*(.2+.8*broken)*burst;
      core=ring(r+(.5-wisps)*.027,reach-.02,.012)*broken*burst;
      #if STYLE == 0 || STYLE == 7
        float branches=pow(.5+.5*cos(a*11.+r*9.+n*3.),22.);
        fill+=branches*(1.-smoothstep(.17,max(.18,reach),r))*stage(.04,.14,.28,.95)*.9;
      #elif STYLE == 2
        vec2 grid=abs(fract(turn(p,.32)*4.+.5)-.5);
        core+=smoothstep(.43,.48,max(grid.x,grid.y))*(1.-smoothstep(.24,.83,r))*burst*.78;
      #elif STYLE == 5
        float funnel=.5+.5*cos(4.*a+15.*r+time*11.+n*2.);
        fill+=pow(funnel,6.)*(1.-smoothstep(.12,.90,r))*burst;
      #elif STYLE == 8
        fill=0.;
        core=0.;
        for (int i=0;i<3;i++) {
          float t=clamp((time-float(i)*.16)*2.,0.,1.);
          float wave=ring(r+(n-.5)*.025,.04+.88*t,.025);
          fill+=wave*smoothstep(0.,.08,t)*(1.-smoothstep(.66,1.,t));
        }
        core=.85*pow(fill,1.65);
      #elif STYLE == 9
        float petals=.55+.19*cos(a*8.+time*3.);
        core+=ring(r,petals*rise,.018)*burst;
      #endif
    } else {
      #if STYLE == 0
        // Jagged branches burst upward from a single fault.
        float root=p.x+sin(p.y*9.+n*3.)*.11;
        float cracks=abs(abs(root)-max(p.y+.48,0.)*.38);
        core=line(min(abs(root),cracks),.017)*(1.-smoothstep(.15,.77,r))*burst;
        fill=line(cracks+n*.035,.08)*burst*(1.-smoothstep(.25,.95,r));
      #elif STYLE == 1
        float spiral=pow(.5+.5*cos(2.*a-15.*r+time*13.+n*2.),13.);
        float envelope=smoothstep(.06,.23,r)*(1.-smoothstep(.48,.95,r));
        fill=spiral*envelope*stage(.015,.16,.48,.99);
        core=pow(spiral,2.)*envelope*burst;
      #elif STYLE == 2
        vec2 cell=floor(p*4.);
        vec2 tile=abs(fract(p*4.+vec2(0,time*(2.+hash(cell)*2.)))-.5);
        float reveal=smoothstep(.18,.57,hash(cell+18.));
        fill=(1.-smoothstep(.27,.46,max(tile.x,tile.y)))*reveal*burst*(1.-smoothstep(.4,.96,r));
        core=smoothstep(.29,.36,max(tile.x,tile.y))*fill;
      #elif STYLE == 3
        float cut=p.y+p.x*p.x*.45-.30;
        float sweep=smoothstep(-.91,-.52,p.x)*(1.-smoothstep(-.70+2.*rise,-.52+2.*rise,p.x));
        float tear=(n-.5)*.047;
        core=line(cut+tear,.014)*sweep*stage(.02,.10,.27,.73);
        fill=(line(cut+tear,.065)+.34*line(cut-.13+tear,.026))*sweep*burst;
      #elif STYLE == 4
        float gaps=smoothstep(.05,.63,sin(a*7.-time*9.)*.5+.5);
        float sweep=.25+.6*rise;
        core=ring(r+(n-.5)*.042,sweep,.019)*burst*gaps;
        fill=(ring(r,sweep,.063)+.55*ring(r,sweep*.69,.042))*gaps*burst;
      #elif STYLE == 5
        float horizon=.08+.32*stage(.02,.22,.55,.96);
        float arc=pow(.5+.5*cos(a*3.+r*24.+time*13.),5.);
        fill=ring(r,horizon+.04,.085)*(arc+.16)*burst;
        core=ring(r+(n-.5)*.035,horizon,.019)*stage(.01,.09,.58,.95);
      #elif STYLE == 6
        float streaks=pow(.5+.5*cos(p.x*44.+floor(p.x*5.)*3.),18.);
        float current=pow(.5+.5*sin(p.y*13.-time*26.+p.x*12.),5.);
        float envelope=(1.-smoothstep(.27,.91,r))*stage(.02,.13,.55,1.);
        core=streaks*current*envelope;
        fill=streaks*envelope*.55;
      #elif STYLE == 7
        float blade=p.x-(n-.4)*.21;
        float tongue=smoothstep(-.92,-.50,p.y)*(1.-smoothstep(.05,.77,p.y));
        fill=line(blade,.23*(1.1-p.y))*tongue*burst;
        core=line(blade,.036)*tongue*burst;
      #elif STYLE == 8
        float contour=r+.035*sin(a*7.+time*10.);
        for (int i=0;i<3;i++) {
          float t=clamp((time-float(i)*.15)*2.1,0.,1.);
          fill+=ring(contour,.08+.84*t,.037)*smoothstep(0.,.08,t)*(1.-smoothstep(.64,1.,t));
        }
        core=pow(fill,1.7)*(.3+.7*wisps);
      #else
        float petals=.51+.23*cos(8.*a+time*4.)+.043*sin(a*17.);
        float bloom=.18+.80*sqrt(rise);
        core=ring(r,petals*bloom,.016)*burst;
        fill=(ring(r,petals*bloom,.071)+ring(r,petals*bloom*.58,.052))*burst;
        color=mix(tint,vec3(.95,.25,.48),.48+.32*cos(a*4.+time*5.));
      #endif
    }
    vec3 rgb=mix(color,vec3(1.,.94,.87),clamp(core*.86,0.,1.));
    float edge=1.-smoothstep(.83,1.,max(abs(p.x),abs(p.y)));
    float alpha=clamp((fill*.82+core*1.25)*edge,0.,.99);
    gl_FragColor=vec4(rgb,alpha);
    #include <colorspace_fragment>
  }
`;

function surface(group,geometry,style,color,layer) {
  const item=new T.Mesh(geometry,new T.ShaderMaterial({
    defines:{STYLE:style},uniforms:{time:{value:0},layer:{value:layer},tint:{value:color}},
    vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
  }));
  group.add(item);
  return item;
}

function sprite(group,map,color,shadow=false) {
  const image=vfxTexture(map);
  const item=new T.Sprite(new T.SpriteMaterial({
    map:shadow?null:image,alphaMap:shadow?image:null,color,
    blending:shadow?T.NormalBlending:T.AdditiveBlending,
    transparent:true,depthWrite:false,toneMapped:false
  }));
  group.add(item);
  return item;
}

function particleCloud(group,map,color,count) {
  return Array.from({length:count},(_,index)=>({
    item:sprite(group,map,index%4?color:0xfff0d2),
    angle:index*2.39996323,
    seed:((index*17)%23)/23
  }));
}

export function chaosImpact(group,id,{color,range}) {
  const [style,duration,accent,width,height]=spells[id];
  const tint=new T.Color(color);
  const plane=new T.PlaneGeometry(2,2);
  const ground=surface(group,plane,style,tint,0);
  ground.rotation.x=-Math.PI/2;
  ground.scale.setScalar(range*1.07);

  const sheets=Array.from({length:style===7?6:3},()=>surface(group,plane,style,tint,1));
  const flash=sprite(group,'flash',tint);
  const fog=Array.from({length:4},()=>sprite(group,'smoke',tint.clone().multiplyScalar(.42)));
  const flecks=particleCloud(group,accent,tint,style===3?9:16);
  const darkCore=style===5?sprite(group,'flash',0x080315,true):null;

  return {duration,animate(t){
    const rise=1-Math.pow(1-t,3);
    const fade=1-t;
    const pulse=Math.sin(Math.PI*t);
    ground.material.uniforms.time.value=t;
    for (const [index,sheet] of sheets.entries()) {
      sheet.material.uniforms.time.value=Math.max(0,t-index*(style===3?.045:.023));
      sheet.position.y=range*(style===6?.59:.34);
      const size=range*(.75+rise*.25);
      sheet.scale.set(size*width,size*height,1);
      sheet.rotation.y=index*Math.PI/3+t*(style===1?1.32:style===9?.68:.12);
      sheet.rotation.z=style===3?(index%2?-.58:.46):0;
      if (style===7) {
        const angle=index*Math.PI/3;
        sheet.position.set(Math.cos(angle)*range*.58*rise,.75,Math.sin(angle)*range*.58*rise);
        sheet.scale.set(range*.36,range*.65,1);
        sheet.rotation.z=(index%2?-.23:.23)*rise;
      }
    }
    flash.position.y=range*.31;
    flash.scale.setScalar(range*(.58+rise*1.1));
    flash.material.opacity=Math.min(1,t*17)*Math.pow(fade,9)*1.45;

    for (const [i,cloud] of fog.entries()) {
      const a=i*Math.PI/2+t*.55;
      const radius=range*(.16+rise*.38);
      cloud.position.set(Math.cos(a)*radius,.33+range*.13*t,Math.sin(a)*radius);
      cloud.scale.setScalar(range*(.65+t*.52));
      cloud.material.rotation=a;
      cloud.material.opacity=Math.sin(Math.PI*Math.pow(t,.85))*.26;
    }
    for (const {item,angle,seed} of flecks) {
      const age=Math.max(0,(t-seed*.22)/(1-seed*.22));
      const inward=style===5;
      const spin=angle+age*(style===1?5.2:inward?3.8:style===9?2:.43);
      const distance=range*(.34+seed*.70)*(inward?1-age:Math.sqrt(age));
      const lift=style===6?age*range*1.8:style===4||style===8?.17:Math.sin(Math.PI*age*.9)*range*(.10+seed*.42);
      item.position.set(Math.cos(spin)*distance,.12+lift,Math.sin(spin)*distance);
      const size=range*(.086+seed*.10)*(1-age*.68);
      item.scale.set(size*(style===3?3.6:1),size*(style===6?4.8:style===2?1.4:2),1);
      item.material.rotation=style===6?0:-spin+age*.4;
      item.material.opacity=Math.min(1,age*16)*(1-age)**1.5;
    }
    if (darkCore) {
      darkCore.position.y=range*.38;
      darkCore.scale.setScalar(range*(.28+.63*pulse));
      darkCore.material.opacity=pulse*.94;
    }
  }};
}
