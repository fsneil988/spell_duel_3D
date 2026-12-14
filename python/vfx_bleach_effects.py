"""Bleach effects spell geometry and animation."""
from vfx_bridge import Record, array_from, construct, cos, floor, get, integer, loop_range, pi, remainder, sin
window = lambda t, a, b, c, d, *_unused: ease(t, a, b) * (1 - ease(t, c, d))
vertexShader = """
  varying vec2 p;
  uniform float age,shape;
  void main(){
    p=uv;
    vec3 vertex=position;
    if(shape>.5&&shape<1.5){
      vertex.z+=(sin(uv.x*11.-age*8.)*.083+sin(uv.x*24.+age*11.)*.036)*uv.y;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vertex,1.);
  }
"""
fragmentShader = """
  varying vec2 p;
  uniform float age,alpha,shape;
  float hash(float x){return fract(sin(x*127.1)*43758.5453);}
  float noise(float x){
    float i=floor(x),f=fract(x);
    return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
  }
  float band(float x,float width){return exp(-abs(x)/width);}
  void main(){
    float x=p.x,y=p.y;
    vec3 ink=vec3(.008,.004,.018);
    float opacity=alpha;
    if(shape<.5){
      float flow=x*36.;
      float vein=pow(noise(flow+sin(y*7.+age*3.)*.91+age*.63),12.);
      float broken=pow(noise(flow*1.52+age*.75),8.);
      float edge=band(min(min(x,1.-x),min(y,1.-y)),.019);
      float spill=pow(noise(x*12.-age*.37),4.)*(.32+.68*sin(y*3.1416));
      ink+=vec3(.27,.052,.64)*(vein*.51+broken*.24+edge*.52+spill*.28);
    }else if(shape<1.5){
      float u=x*48.-age*8.;
      float swell=.48*sin(x*3.14159)+.25*noise(u*.29);
      float crest=.35+swell+.12*noise(u)+.052*noise(u*3.2);
      float tip=smoothstep(.01,.08,x)*(1.-smoothstep(.89,1.,x));
      float border=band(y-crest,.021);
      float threads=pow(noise(u*1.6+y*2.),9.)*(1.-smoothstep(.76,1.,y));
      float base=1.-smoothstep(crest-.026,crest+.018,y);
      ink=mix(ink,vec3(.69,.77,.85),border*.84+threads*.19+band(y-.033,.024)*.61);
      opacity*=tip*(base+border*.77);
    }else if(shape<2.5){
      float a=abs(2.*y-1.);
      float shore=.17+.18*noise(x*36.-age*6.)+.10*noise(x*82.);
      float fissure=band(a,.069)+band(a-shore,.049)*.54;
      float soot=(1.-smoothstep(.37,.95,a))*(.46+.54*noise(x*47.+age));
      opacity*=(fissure+soot*.42)*smoothstep(0.,.056,x)*(1.-smoothstep(.94,1.,x));
      ink=mix(ink,vec3(.58,.66,.75),fissure*.72);
    }else if(shape<3.5){
      float blade=band(x-.5+.13*sin(7.*y-age*5.),.13);
      float strip=pow(noise(3.*y+age*.48),2.);
      opacity*=blade*(1.-smoothstep(.50,1.,y))*smoothstep(0.,.20,y)*(.55+strip);
      ink=mix(ink,vec3(.34,.40,.47),band(blade-.39,.11)*.50);
    }else{
      float cloud=noise(x*57.+sin(y*10.+age*.57)*5.)*.22+noise(x*123.-age*.81)*.07;
      ink=mix(vec3(.002,.003,.009),vec3(.072,.084,.119),cloud+y*.19);
    }
    gl_FragColor=vec4(ink,clamp(opacity,0.,1.));
    #include <colorspace_fragment>
  }
"""

def bleachCue(form, t):
    if form == 'blackCoffin':
        _value_1 = coffinTiming
        seal = get(_value_1, 'seal')
        collapse = get(_value_1, 'break')
        end = get(_value_1, 'end')
        impact = window(t, collapse - 0.054, collapse + 0.025, collapse + 0.057, collapse + 0.25)
        return Record({'color': 0x6230a9, 'shadow': window(t, 0.09, seal + 0.14, collapse + 0.26, end - 0.08) * 0.62, 'flash': impact * 0.31, 'shake': impact * 0.84, 'fov': window(t, 0.42, 0.83, 1.98, 2.48) * 3.3})
    _value_2 = mugetsuTiming
    launch = get(_value_2, 'launch')
    travel = get(_value_2, 'travel')
    end = get(_value_2, 'end')
    snap = window(t, launch + 0.018, launch + 0.056, launch + 0.081, launch + 0.173)
    surge = window(t, launch + 0.015, launch + 0.16, launch + travel, end - 0.14)
    gather = window(t, 0.19, 0.79, launch - 0.07, launch + 0.09)
    return Record({'color': 0x465167, 'shadow': gather * 0.69 + surge * 0.44, 'flash': snap * 0.64, 'shake': snap * 1.73 + surge * 0.91, 'fov': -gather * 4.3 + surge * 7.9})

def material(shape):
    return construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'toneMapped': False, 'uniforms': Record({'age': Record({'value': 0}), 'alpha': Record({'value': 0}), 'shape': Record({'value': shape})})}))

def paint(object, t, alpha):
    object.visible = alpha > 0.009
    object.material.uniforms.age.value = t
    object.material.uniforms.alpha.value = alpha

def coffinArt(group, radius):
    _value_3 = coffinTiming
    seal = get(_value_3, 'seal')
    crush = get(_value_3, 'crush')
    collapse = get(_value_3, 'break')
    end = get(_value_3, 'end')
    face = construct(T.PlaneGeometry, 1, 1)
    panelWidth = radius / 4
    height = radius * 2.82
    panels = []
    for i in loop_range(0, integer(4)):
        a = i * pi / 2
        sine = sin(a)
        cosine = cos(a)
        for j in loop_range(0, integer(8)):
            panel = construct(T.Mesh, face, material(0))
            panel.name = 'coffin-wall-panel'
            panel.rotation.y = a
            group.add(panel)
            across = (j - 3.5) * panelWidth
            seed = remainder((i * 8 + j + 1) * 0.618034, 1)
            panels.extend((Record({'panel': panel, 'sin': sine, 'cos': cosine, 'across': across, 'seed': seed}),))
    lid = construct(T.Mesh, face, material(0))
    lid.rotation.x = -pi / 2
    lid.position.y = height
    lid.scale.setScalar(radius * 2)
    group.add(lid)
    spikeGeo = construct(T.ConeGeometry, 1, 1, 4)
    spikeMat = construct(T.MeshStandardMaterial, Record({'color': 0x130b20, 'emissive': 0x432078, 'emissiveIntensity': 0.43, 'roughness': 0.71}))

    def animate_4(_, i):
        stake = construct(T.Mesh, spikeGeo, spikeMat)
        group.add(stake)
        a = pi / 2 * floor(i / 7)
        across = (remainder(i * 0.618034, 1) - 0.5) * radius * 1.8
        stake.position.set(sin(a) * radius + cos(a) * across, 0, cos(a) * radius - sin(a) * across)
        stake.rotation.x = cos(a) * -0.92
        stake.rotation.z = sin(a) * 0.92
        return stake
    stakes = array_from(Record({'length': 26}), animate_4)
    light = construct(T.PointLight, 0x782dff, 0, radius * 4.5)
    group.add(light)

    def animate_5(t):
        mass = window(t, 0.12, seal + 0.13, collapse - 0.035, collapse + 0.22)
        for _entry in panels:
            _value_6 = _entry
            panel = get(_value_6, 'panel')
            sine = get(_value_6, 'sin')
            cosine = get(_value_6, 'cos')
            across = get(_value_6, 'across')
            seed = get(_value_6, 'seed')
            start = 0.11 + seed * 0.34
            rise = ease(t, start, start + 0.37)
            settle = ease(t, seal + 0.03, seal + 0.25)
            lift = height * rise * (1 + sin(rise * pi) * (0.14 + seed * 0.18) * (1 - settle))
            fall = ease(t, collapse, collapse + 0.36 + seed * 0.12)
            outward = (1 - rise) * radius * (0.05 + seed * 0.12) + fall * radius * (0.14 + seed * 0.24)
            edge = radius + outward
            panel.position.set(sine * edge + cosine * across, lift * 0.5 + fall * (seed - 0.3) * 1.3, cosine * edge - sine * across)
            panel.scale.set(panelWidth * (0.81 + 0.187 * settle) * (1 - fall * 0.24), max(0.012, lift * (1 - fall * 0.48)), 1)
            panel.rotation.z = (seed - 0.5) * (0.29 * (1 - settle) + fall * 0.56)
            paint(panel, t + seed * 0.49, window(t, start, start + 0.13, collapse + 0.028, collapse + 0.33 + seed * 0.12) * 0.997)
        paint(lid, t, window(t, seal + 0.13, seal + 0.26, collapse - 0.02, collapse + 0.16))
        light.position.y = height * 0.42
        light.intensity = mass * 36 + window(t, collapse - 0.08, collapse + 0.035, collapse + 0.08, end) * 23
        for i, stake in enumerate(stakes):
            seed = remainder(i * 0.618034, 1)
            raise_ = window(t, 0.32 + seed * 0.28, seal + 0.23 + seed * 0.17, collapse, collapse + 0.3 + seed * 0.23)
            thrust = window(t, crush - 0.18, crush, crush + 0.09, crush + 0.38)
            stake.visible = raise_ > 0.01
            stake.position.y = (0.22 + seed * 0.74) * height * raise_
            stake.scale.set(0.09 + seed * 0.14, 0.3 + raise_ * (0.68 + seed * 1.6) + thrust * 1.05, 0.09 + seed * 0.14)
    return animate_5

def mugetsuArt(group, width):
    _value_7 = mugetsuTiming
    launch = get(_value_7, 'launch')
    travel = get(_value_7, 'travel')
    end = get(_value_7, 'end')
    length = get(_value_7, 'length')
    surface = construct(T.PlaneGeometry, 1, 1, 35, 1)
    skyMaterial = material(4)
    skyMaterial.side = T.BackSide
    sky = construct(T.Mesh, construct(T.SphereGeometry, 64, 40, 24), skyMaterial)
    sky.renderOrder = -3
    group.add(sky)

    def animate_8():
        mesh = construct(T.Mesh, surface, material(1))
        group.add(mesh)
        return mesh
    curtains = array_from(Record({'length': 3}), animate_8)
    ground = construct(T.Mesh, surface, material(2))
    ground.rotation.set(-pi / 2, 0, pi / 2)
    ground.position.y = 0.065
    group.add(ground)

    def animate_9(_, i):
        plume = construct(T.Mesh, surface, material(3))
        plume.rotation.y = i * 0.83
        group.add(plume)
        return plume
    fumes = array_from(Record({'length': 11}), animate_9)
    rubbleGeo = construct(T.TetrahedronGeometry, 1, 0)
    rubbleMat = construct(T.MeshBasicMaterial, Record({'color': 0x252a36}))

    def animate_10():
        chip = construct(T.Mesh, rubbleGeo, rubbleMat)
        group.add(chip)
        return chip
    rubble = array_from(Record({'length': 35}), animate_10)
    edgeLight = construct(T.PointLight, 0xa4c9ff, 0, 18)
    group.add(edgeLight)

    def animate_11(t):
        flight = T.MathUtils.clamp((t - launch) / travel, 0, 1)
        reach = max(0.05, length * flight)
        power = window(t, launch, launch + 0.07, launch + travel + 0.27, end - 0.14)
        blackout = window(t, 0.24, launch + 0.09, launch + travel + 0.31, end - 0.06)
        paint(sky, t, blackout * 0.98)
        for i, mesh in enumerate(curtains):
            height = (14.4 if i == 0 else 6.8 + i * 1.4) * (0.66 + 0.34 * power)
            mesh.position.set(0 if i == 0 else (-1 if i == 1 else 1) * width * 0.37, height * 0.49, -reach * 0.5)
            mesh.rotation.set(0.02 * i, pi / 2, -0.035 if i == 0 else 0.14 if i == 1 else -0.14, 'YXZ')
            mesh.scale.set(reach, height, 1)
            paint(mesh, t + i * 0.11, power * (1 if i == 0 else 0.64))
        ground.position.z = -reach * 0.5
        ground.scale.set(reach, width * 4.6, 1)
        paint(ground, t, window(t, launch + 0.02, launch + 0.18, launch + travel + 0.37, end) * 0.91)
        gather = window(t, 0.12, 0.79, launch, launch + 0.22)
        for i, plume in enumerate(fumes):
            phase = remainder(i * 0.618034 + t * 0.53, 1)
            radius = 0.64 + phase * 0.86
            a = i * 2.39996 - t * 0.81
            plume.position.set(cos(a) * radius, 0.61 + phase * 1.98, sin(a) * radius)
            plume.rotation.z = 0.62 * sin(a)
            plume.scale.set(1.12 + phase * 1.04, 2.1 + phase * 3.52, 1)
            paint(plume, t + i * 0.21, gather * (1 - phase) * 0.95)
        for i, chip in enumerate(rubble):
            seed = remainder(i * 0.618034, 1)
            along = length * (0.045 + seed * 0.93)
            age = t - launch - along / length * travel
            chip.visible = age >= 0 and age < 0.71
            if not chip.visible:
                continue
            side = 1 if remainder(i, 2) else -1
            chip.position.set(side * (0.32 + age * (3.6 + seed * 8.5)), 0.12 + age * (6.3 + seed * 6.4) - age * age * 9.3, -along - age * 2.3)
            chip.rotation.set(i + age * 8, i * 2 + age * 11, age * 7)
            chip.scale.setScalar((0.11 + seed * 0.23) * (1 - ease(age, 0.39, 0.71)))
        edgeLight.position.set(0, 1.7, -reach * 0.91)
        edgeLight.intensity = window(t, launch, launch + 0.063, launch + travel, end - 0.25) * 74
    return animate_11

def configure(dependencies):
    global coffinTiming, mugetsuTiming, T, ease
    coffinTiming = dependencies.coffinTiming
    mugetsuTiming = dependencies.mugetsuTiming
    T = dependencies.T
    ease = T.MathUtils.smoothstep
