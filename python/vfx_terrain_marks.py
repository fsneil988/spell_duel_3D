"""Terrain marks spell geometry and animation."""
from vfx_bridge import Record, construct, floor, get, hypot, integer, loop_range, pi

def createTerrainMarks(scene):
    marks = []
    geometry = construct(T.PlaneGeometry, 2, 2)

    def drop(index):
        mark = marks.pop(index)
        scene.remove(mark.mesh)
        mark.mesh.material.dispose()

    def add(id, position, angle=0, floor=0):
        if id not in style:
            return
        pattern, radius, duration = style[id]
        if hypot(position.x, position.z) > 22:
            return
        if len(marks) >= 8:
            drop(0)
        tint = construct(T.Color, get(spells, id).color)
        material = construct(T.ShaderMaterial, Record({'transparent': True, 'depthWrite': False, 'uniforms': Record({'pattern': Record({'value': pattern}), 'age': Record({'value': 0}), 'tint': Record({'value': tint}), 'center': Record({'value': construct(T.Vector2, position.x, position.z)}), 'extent': Record({'value': radius}), 'rotation': Record({'value': angle})}), 'vertexShader': """
                varying vec2 local,world;
                void main(){
                  local=position.xy;
                  vec4 p=modelMatrix*vec4(position,1.);
                  world=p.xz;
                  gl_Position=projectionMatrix*viewMatrix*p;
                }
              """, 'fragmentShader': """
                uniform float pattern,age,extent,rotation;
                uniform vec3 tint;
                uniform vec2 center;
                varying vec2 local,world;
                float line(float x,float width){return exp(-abs(x)/width);}
                float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
                void main(){
                  vec2 d=world-center;
                  float cs=cos(rotation),sn=sin(rotation);
                  vec2 p=mat2(cs,sn,-sn,cs)*d/extent;
                  float r=length(local),a=atan(p.y,p.x);
                  float scatter=hash(floor(p*78.));
                  float grain=.56+.44*scatter;
                  float mask=0.,glow=0.;
                  vec3 dark=vec3(.062,.036,.086);
                  if(pattern<.5){
                    mask=line(r-.66-.06*cos(a*6.),.022)*.66;
                    glow=mask;
                  } else if(pattern<1.5){
                    mask=exp(-r*r*4.)*grain;
                    glow=line(r-.37-.07*sin(a*6.),.035)*.8;
                  } else if(pattern<2.5){
                    mask=(1.-smoothstep(.5,1.,r))*(.17+grain*.43+.34*pow(abs(sin(a*8.+r*8.)),18.));
                    glow=pow(abs(sin(a*8.+r*8.)),22.)*(1.-r)*.9;
                    dark=tint*.35;
                  } else if(pattern<3.5){
                    mask=line(p.y-.13*sin(p.x*3.),.034)*(1.-smoothstep(.15,1.,abs(p.x)));
                    glow=mask*.92;
                    dark=tint*.25;
                  } else if(pattern<4.5){
                    mask=pow(abs(sin(a*5.+sin(r*24.)*.55)),20.)*(1.-r);
                    glow=mask;
                  } else if(pattern<5.5){
                    mask=line(r-.71-.06*sin(a*11.),.16)*grain;
                    glow=line(r-.78-.038*sin(a*14.),.032)*.78;
                  } else if(pattern<6.5){
                    mask=.5*exp(-r*r*3.)+pow(abs(sin(a*8.+r*7.)),17.)*(1.-r);
                    glow=mask*.27;
                  } else if(pattern<7.5){
                    mask=pow(.5+.5*cos(a*7.+r*11.),8.)*(1.-r)*.92;
                    glow=mask*.78;
                    dark=tint*.25;
                  } else if(pattern<8.5){
                    mask=exp(-r*r*3.)*.72+line(r-.67-.055*sin(a*9.),.072)*grain;
                    glow=line(r-.67-.055*sin(a*9.),.035)*.95;
                  } else {
                    mask=pow(.5+.5*cos(a*4.-r*19.),9.)*(1.-smoothstep(.3,1.,r));
                    glow=mask*.86;
                  }
                  glow*=pow(1.-age,3.)*(.55+grain*.45);
                  float edge=(1.-smoothstep(.86,1.,r))*(1.-smoothstep(20.35,21.,length(world)));
                  float opacity=clamp(mask*.72+glow*.58,0.,.83)*edge*(1.-smoothstep(.48,1.,age))*smoothstep(0.,.04,age);
                  if(opacity<.012) discard;
                  gl_FragColor=vec4(mix(dark,tint,clamp(glow,0.,1.)),opacity);
                }
              """}))
        mesh = construct(T.Mesh, geometry, material)
        mesh.userData.transientSpell = True
        mesh.rotation.x = -pi / 2
        mesh.position.set(position.x, floor + 0.101 + len(marks) * 0.001, position.z)
        mesh.scale.setScalar(radius)
        mesh.renderOrder = -1
        scene.add(mesh)
        marks.extend((Record({'mesh': mesh, 'duration': duration, 'age': 0}),))

    def animate_1():
        while len(marks):
            drop(len(marks) - 1)

    def animate_2(dt):
        for i in loop_range(len(marks) - 1, integer(0) + -1, -1):
            mark = marks[i]
            mark.age += dt
            if mark.age >= mark.duration:
                drop(i)
            else:
                mark.mesh.material.uniforms.age.value = mark.age / mark.duration
    return Record({'add': add, 'clear': animate_1, 'update': animate_2})

def configure(dependencies):
    global T, spells, style
    T = dependencies.T
    spells = dependencies.spells
    style = Record({
        'shield': [0, 1.6, 1.45],
        'fire': [1, 2.2, 2.6],
        'ice': [2, 6.4, 3.8],
        'gust': [3, 2.65, 1.8],
        'spark': [4, 2.2, 2.2],
        'nova': [5, 4.2, 3.4],
        'stone': [6, 2.7, 3.1],
        'snare': [7, 2.8, 3.9],
        'meteor': [8, 4.7, 4.4],
        'storm': [9, 8, 4],
        'sm_detonate': [8, 4.7, 5.4],
        'sm_helios': [5, 5.2, 5.8],
        'sm_umbra': [9, 6.2, 5.7],
        'ow_void': [9, 5.3, 6.1],
        'ow_infinity': [9, 7.8, 4.9],
        'ow_shrine': [8, 7.4, 5.8],
    })
