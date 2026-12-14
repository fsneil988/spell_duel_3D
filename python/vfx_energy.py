"""Energy spell geometry and animation."""
from vfx_bridge import Float32Array, Record, coalesce, construct, cos, integer, loop_range, pi, random, sin
planeVertex = """
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""

def additive(uniforms, vertexShader, fragmentShader):
    return construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending}))

def impactEnergy(group, id, spell, power, range):
    style = styles[id]
    color = construct(T.Color, spell.color)
    accent = construct(T.Color, style.secondary)
    extent = coalesce(coalesce(style.radius, lambda: range), lambda: 3)
    delay = 0.27 if id == 'meteor' else 0
    uniforms = Record({
        'age': Record({'value': 0}),
        'color': Record({'value': color}),
        'accent': Record({'value': accent}),
        'pattern': Record({'value': style.pattern}),
        'strength': Record({'value': 0.56 + power.layers * 0.12}),
        'warning': Record({'value': 0}),
    })
    sigil = construct(T.Mesh, construct(T.PlaneGeometry, extent * 2.35, extent * 2.35), additive(uniforms, planeVertex, """
        uniform float age,pattern,strength,warning;
        uniform vec3 color,accent;
        varying vec2 vUv;
        float band(float v,float w){return exp(-abs(v)/w);}
        void main(){
          vec2 p=vUv*2.-1.;
          float r=length(p);
          float a=atan(p.y,p.x);
          float envelope=smoothstep(0.,.06,age)*(1.-smoothstep(.26,1.,age));
          float edge=mix(.09,.86,pow(age,.57));
          float wave=band(r-edge,.019)+.38*band(r-edge+.046,.037);
          float spokes=.5+.5*sin(a*(pattern==2.?9.:16.)+r*8.);
          float design=wave;
          if(pattern==0.) design=wave*(.55+.65*spokes)+.46*band(r-edge+.13,.1);
          if(pattern==1.) design=band(r-.72,.016)+band(r-(.52+.07*cos(a*6.)),.017)+.63*pow(spokes,16.)*band(r-.65,.10);
          if(pattern==2.) design=wave*(.5+pow(spokes,3.))+.65*pow(spokes,9.)*band(r-edge*.72,.12);
          if(pattern==3.) design=wave*pow(.5+.5*cos(a*2.+age*5.),7.)*1.9;
          if(pattern==4.) design=band(r-.6-.09*cos(a*8.+age*40.),.017)+.32*wave;
          if(pattern==5.) design=pow(.5+.5*cos(a*4.-r*18.+age*12.),11.)*band(r-edge*.68,.25)*1.55+.3*wave;
          float haze=exp(-r*r*8.)*.40*(1.-age);
          float alpha=min(.86,(design+haze)*envelope*strength);
          vec3 tint=mix(accent,color,clamp(design,0.,1.));
          float target=(band(r-.72,.012)+.5*pow(spokes,17.)*band(r-.79,.08))*warning;
          gl_FragColor=vec4(mix(tint,vec3(1.),clamp(design-.56,0.,.66)),max(alpha,target));
        }
      """))
    sigil.rotation.x = -pi / 2
    sigil.position.y = -1.52 if id == 'shield' else 0.1
    group.add(sigil)
    count = min(108, 24 + power.layers * 16)
    geometry = construct(T.BufferGeometry)
    seeds = construct(Float32Array, count * 3)
    for i in loop_range(0, integer(count)):
        seeds.set([i / count, random(), random()], i * 3)
    geometry.setAttribute('position', construct(T.BufferAttribute, seeds, 3))
    particles = construct(T.Points, geometry, additive(Record({**uniforms, 'extent': Record({'value': extent}), 'height': Record({'value': style.height})}), """
        uniform float age,pattern,extent,height;
        varying float vLife,vSeed;
        void main(){
          float seed=position.y;
          float life=clamp((age-position.z*.19)*1.24,0.,1.);
          float a=position.x*6.283185;
          float r=extent*(.17+seed*.76)*pow(life,.64);
          float y=height*life*(1.-life*.73)*(.32+seed);
          if(pattern==1.){a+=life*4.;r=extent*(.28+seed*.58);y=height*life;}
          if(pattern==2.)y=height*sin(life*3.14159)*(.16+seed*.78);
          if(pattern==3.){a+=life*2.;r*=1.2;y+=.5*sin(a);}
          if(pattern==4.){r*=.58;y=height*(1.-life)*(.42+seed*.58);}
          if(pattern==5.){a+=life*8.;r=extent*(.18+seed*.63)*(1.-life*.40);y=height*life;}
          vec4 view=modelViewMatrix*vec4(cos(a)*r,y+.05,sin(a)*r,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp((14.+seed*31.)/max(1.,-view.z),1.5,16.);
          vLife=smoothstep(0.,.055,life)*(1.-smoothstep(.44,1.,life));
          vSeed=seed;
        }
      """, """
        uniform vec3 color,accent;
        varying float vLife,vSeed;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float core=exp(-dot(uv,uv)*8.);
          float rays=exp(-abs(uv.x)*16.-abs(uv.y)*3.)+exp(-abs(uv.y)*16.-abs(uv.x)*3.);
          float edge=1.-smoothstep(.65,1.,length(uv));
          gl_FragColor=vec4(mix(mix(accent,color,vSeed),vec3(1.),core*.88),
            min(1.,core+rays*.45)*edge*vLife);
        }
      """))
    particles.frustumCulled = False
    group.add(particles)

    def animate_1(t):
        uniforms.age.value = max(0, (t - delay) / (1 - delay))
        uniforms.warning.value = min(0.85, t * 4) if t < delay else 0
    return animate_1

def projectileEnergy(group, id, color):
    geometry = construct(T.BufferGeometry)
    vertices = []
    uv = []
    for angle in [0, pi / 3, pi * 2 / 3]:
        x = cos(angle)
        y = sin(angle)
        for u, v in [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]:
            side = (v - 0.5) * 2
            vertices.extend((x * side, y * side, -u * (4.9 if id == 'fire' else 3.8 if id == 'gust' else 2.9)))
            uv.extend((u, v))
    geometry.setAttribute('position', construct(T.Float32BufferAttribute, vertices, 3))
    geometry.setAttribute('uv', construct(T.Float32BufferAttribute, uv, 2))
    uniforms = Record({
        'age': Record({'value': 0}),
        'color': Record({'value': construct(T.Color, color)}),
        'variant': Record({'value': 0 if id == 'fire' else 1 if id == 'gust' else 2}),
    })
    material = additive(uniforms, """
        uniform float age,variant;
        varying vec2 vUv;
        void main(){
          vUv=uv;
          vec3 p=position;
          float taper=pow(1.-uv.x,.64);
          float width=variant==1.? .64:.46;
          p.xy*=taper*width;
          p.x+=sin(uv.x*11.-age*30.)*uv.x*(variant==0.?.24:.12);
          p.z*=min(1.,age*11.+.13);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      """, """
        uniform float age,variant;
        uniform vec3 color;
        varying vec2 vUv;
        void main(){
          float edge=abs(vUv.y-.5)*2.;
          float core=exp(-edge*edge*10.);
          float ripple=.55+.45*sin(vUv.x*32.-age*39.+edge*6.);
          float veil=pow(max(0.,1.-edge),1.7);
          float alpha=(core*.50+veil*.46*ripple)*pow(1.-vUv.x,.77);
          if(variant==1.) alpha*=.7+.3*cos(vUv.y*28.);
          if(variant==2.) alpha*=.36+.6*pow(ripple,4.);
          gl_FragColor=vec4(mix(color,vec3(1.),core*(1.-vUv.x)*.84),alpha);
        }
      """)
    group.add(construct(T.Mesh, geometry, material))

    def animate_2(seconds):
        uniforms.age.value = seconds
    return animate_2

def configure(dependencies):
    global T, styles
    T = dependencies.T
    styles = Record({
        'shield': Record({'pattern': 1, 'secondary': 0x805dff, 'height': 0.6, 'radius': 2.05}),
        'fire': Record({'pattern': 0, 'secondary': 0xff541c, 'height': 1.3, 'radius': 2.8}),
        'ice': Record({'pattern': 2, 'secondary': 0x4090ff, 'height': 1.8}),
        'gust': Record({'pattern': 3, 'secondary': 0x5effca, 'height': 0.9, 'radius': 2.7}),
        'spark': Record({'pattern': 4, 'secondary': 0x9bfaff, 'height': 5.2}),
        'nova': Record({'pattern': 0, 'secondary': 0xff471c, 'height': 2.6}),
        'stone': Record({'pattern': 2, 'secondary': 0xdd7343, 'height': 1.4}),
        'snare': Record({'pattern': 1, 'secondary': 0x96ff42, 'height': 2.5}),
        'meteor': Record({'pattern': 2, 'secondary': 0xff3f18, 'height': 4}),
        'storm': Record({'pattern': 5, 'secondary': 0x7044ff, 'height': 5}),
    })
