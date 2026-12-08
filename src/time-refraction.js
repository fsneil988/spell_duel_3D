import * as T from 'three';

const reverse=new Set(['rewind','echo','afterimage','borrow']);
const still=new Set(['stasis','dilation','sm_still']);
const vertexShader=`
  varying vec2 point;
  void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader=`
  varying vec2 point;
  uniform float time,direction,alpha,speed;
  uniform vec3 tint;
  float band(float value,float width){return exp(-abs(value)/width);}
  void main(){
    float r=length(point),a=atan(point.y,point.x+.00001),clock=time*speed*direction;
    float phase=fract(time*.79);
    float rim=band(r-.94,.011)*.76+band(r-.72,.011)*.47;
    float ticks=pow(.5+.5*cos(a*48.),29.)*band(r-.835,.036);
    float groups=pow(.5+.5*cos(a*12.),22.)*band(r-.84,.082)*.77;
    float hands=(band(sin(a-clock*2.1),.029)*step(.0,cos(a-clock*2.1))*
      (1.-smoothstep(.66,.72,r))+band(sin(a-clock*.58-1.8),.034)*
      step(0.,cos(a-clock*.58-1.8))*(1.-smoothstep(.43,.51,r)))*smoothstep(.04,.16,r);
    float pulse=band(r-(direction<0.?1.-phase:phase),.044)*pow(sin(phase*3.14159),2.);
    float flecks=pow(.5+.5*sin(a*67.+r*35.-clock*4.),20.)*band(r-.63,.22)*.36;
    vec3 color=mix(tint,vec3(.94,.98,1.),clamp(hands+groups*.38,0.,1.));
    float opacity=(rim+ticks+groups+hands+pulse*.42+flecks)*alpha*(1.-smoothstep(.965,1.,r));
    gl_FragColor=vec4(color,clamp(opacity,0.,1.));
    #include <colorspace_fragment>
  }
`;

export function addTimeRefraction(group,id,spell,duration){
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,
    uniforms:{time:{value:0},alpha:{value:0},direction:{value:reverse.has(id)?-1:1},
      speed:{value:still.has(id)?.23:id==='haste'||id==='fasttick'?2.9:1.2},
      tint:{value:new T.Color(spell.color)}}
  });
  const geometry=new T.PlaneGeometry(2,2);
  const clocks=[new T.Mesh(geometry,material),new T.Mesh(geometry,material.clone())];
  group.add(...clocks);
  clocks[0].rotation.x=-Math.PI/2;
  clocks[0].position.y=.075;
  clocks[1].rotation.set(-.76,.34,.10);
  clocks[1].position.y=.79;
  const size=Math.max(1,spell.range??2);
  return {draw(seconds){
    const smooth=T.MathUtils.smoothstep;
    const t=seconds/duration;
    const on=smooth(t,0,.14)*(1-smooth(t,.69,1));
    for(const [i,clock] of clocks.entries()){
      const u=clock.material.uniforms;
      u.time.value=seconds+i*.24;
      u.alpha.value=on*(i?.35:.71);
      clock.visible=on>.01;
      const extent=size*(i?.64:.97)*(.58+.42*smooth(t,0,.24));
      clock.scale.setScalar(extent);
    }
  },dispose(){
    for(const clock of clocks){
      clock.removeFromParent();
      clock.material.dispose();
    }
    geometry.dispose();
  }};
}
