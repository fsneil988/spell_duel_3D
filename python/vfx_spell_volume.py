"""Spell volume spell geometry and animation."""
from vfx_bridge import Record, construct, pi, sequence_includes, sin

def spellVolume(group, id, color, range=1, layers=2):
    type, width, height = profiles[id]
    shape = family[type]
    area = width * (range if sequence_includes(['ice', 'nova', 'stone', 'snare', 'meteor', 'storm'], id) else 1)
    uniforms = Record({
        'age': Record({'value': 0}),
        'shape': Record({'value': shape}),
        'tint': Record({'value': construct(T.Color, color)}),
        'power': Record({'value': 0.62 + layers * 0.13}),
    })
    material = construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'vertexShader': """
          varying vec2 vUv;
          void main(){
            vUv=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }
        """, 'fragmentShader': """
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
        """}))
    geometry = None
    if type == 'shell' or type == 'blast':
        geometry = construct(T.SphereGeometry, 1, 32, 13)
    elif type == 'slash':
        geometry = construct(T.PlaneGeometry, 2, 2)
    else:
        geometry = construct(T.CylinderGeometry, 0.77 if type == 'vortex' else 1, 1, 1, 48, 1, True)
    volume = construct(T.Mesh, geometry, material)
    group.add(volume)
    delay = 0.27 if id == 'meteor' else 0

    def animate_1(t):
        age = max(0, (t - delay) / (1 - delay))
        uniforms.age.value = age
        radius = area * (0.17 + age * 0.36 if type == 'beam' else 0.34 + age * 0.55 if type == 'vortex' else 0.22 + 0.78 * (1 - (1 - age) ** 2))
        rise = height * (1 if type == 'beam' else 0.34 + age * 0.81 if type == 'vortex' else 0.62 + 0.38 * sin(age * PI))
        volume.rotation.y = age * 3.6 if type == 'vortex' else 0.4 + age * 0.22 if type == 'slash' else age * 0.52
        volume.scale.set(radius, rise, radius)
        volume.position.set(0, 0 if type == 'shell' else 0.48 if type == 'blast' else rise * 0.49, 0)
    return animate_1

def configure(dependencies):
    global T, PI, profiles, family
    T = dependencies.T
    PI = pi
    profiles = Record({
        'shield': ['shell', 1.6, 0.62],
        'fire': ['blast', 2.3, 1.35],
        'ice': ['shards', 1.0, 1.28],
        'gust': ['slash', 2.4, 0.56],
        'spark': ['beam', 2.1, 8.9],
        'nova': ['wall', 1.0, 2.7],
        'stone': ['rubble', 1.0, 1.8],
        'snare': ['roots', 1.0, 1.6],
        'meteor': ['blast', 1.1, 5.1],
        'storm': ['vortex', 1.0, 8.7],
    })
    family = Record({
        'shell': 0,
        'blast': 1,
        'shards': 2,
        'slash': 3,
        'beam': 4,
        'wall': 5,
        'rubble': 6,
        'roots': 7,
        'vortex': 8,
    })
