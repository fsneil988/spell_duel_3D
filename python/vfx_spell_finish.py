"""Spell finish spell geometry and animation."""
from vfx_bridge import MISSING, Number, Record, array_from, atan2, coalesce, construct, cos, exp, floor, get, pi, remainder, sequence_indexOf, sin
getProfile = lambda id, *_unused: coalesce(profiles.get(id), lambda: smallMagicStyle(coalesce(get(smallMagicSpells, id), lambda: get(otherworldSpells, id)).form))
vertexShader = """
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec2 vUv;
  uniform vec3 primary, accent;
  uniform vec3 motion;
  uniform float clock, progress, strength, ground;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),v=fract(p);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(i),hash(i+vec2(1,0)),v.x),
      mix(hash(i+vec2(0,1)),hash(i+1.),v.x),v.y);
  }
  float streak(float x,float width){return exp(-abs(x)/width);}
  float crest(float x,float power){return pow(.5+.5*cos(x),power);}
  void main(){
    vec2 p=vUv*2.-1.;
    float r=length(p),a=atan(p.y,p.x+.0001);
    float arms=motion.x, twist=motion.y, w=clock*motion.z;
    float n=noise(6.*p+vec2(w*.19,-w*.35));
    float grit=noise(22.*p+vec2(w,-w));
    float ripple=(n-.5)*.12+(grit-.5)*.025;
    float grow=mix(.17,.88,1.-pow(1.-progress,2.7));
    float wave=0.;
    float body=0.;

    #if FORM == 0
      float tongue=crest(arms*a+twist*9.*r+n*4.-w*2.,5.);
      float edge=grow*.66+(.19+.08*cos(a*3.))*tongue;
      wave=streak(r+ripple-edge,.021);
      body=streak(r-edge+ripple,.12)*(.25+tongue);
    #elif FORM == 1
      float branches=crest(a*arms+n*2.6+r*twist*4.,21.);
      float reach=1.-smoothstep(grow*.71,grow+.10,r);
      wave=branches*reach;
      body=(branches*.75+streak(r-grow*.65+ripple,.06)*.47)*reach;
    #elif FORM == 2
      float sweep=crest(a*arms+twist*(r-.53)*12.-w*2.,4.);
      float crescent=grow*.78+sweep*.13;
      wave=streak(r+ripple*.37-crescent,.023)*sweep;
      body=streak(r-crescent+.04,.082)*sweep;
    #elif FORM == 3
      float path=ground>.5?crest(a*arms+r*twist*6.+n*3.,20.):
        crest(p.x*arms*3.+sin(p.y*8.+w)*1.8+twist*5.*p.y+n*1.4,24.);
      float current=ground>.5?1.-smoothstep(.28,.92,r):
        crest(11.*p.y+w*3.+p.x*6.,2.)*.75+.25;
      wave=path*current;
      body=path*.64+streak(r-grow*.71,.052)*.35;
    #elif FORM == 4
      float spoke=crest(arms*a+w*.5+twist*1.6,9.);
      float corners=abs(cos(arms*a*.5));
      float circle=grow*(.62+.095*corners);
      wave=streak(r-circle,.018)+.62*streak(r-circle*.66,.012)*spoke;
      body=streak(r-circle,.089)*(.3+spoke);
    #elif FORM == 5
      float petal=.49+.26*cos(arms*a+twist*r*5.+w);
      wave=streak(r-petal*grow,.018);
      body=streak(r-petal*grow+ripple,.080)+.4*streak(r-petal*grow*.59,.046);
    #elif FORM == 6
      float cell=abs(cos(arms*a*.5+w*.19));
      float face=grow*(.67+.13*cell);
      float seams=crest(a*arms+twist*r*5.+w*.4,17.);
      wave=streak(r-face,.016)+seams*streak(r-face*.66,.14)*.56;
      body=streak(r-face+ripple*.38,.07)+.23*seams;
    #elif FORM == 7
      float swirl=crest(arms*a+twist*r*12.-w*2.+n*4.,3.);
      float pockets=smoothstep(.26,.82,n*.7+grit*.3);
      body=(swirl*.62+pockets*.8)*(1.-smoothstep(grow*.44,grow+.12,r));
      wave=body*body*.70;
    #elif FORM == 8
      float vortex=crest(arms*a+twist*r*13.-w*2.+n*1.4,8.);
      float hollow=smoothstep(.10,.32,r)*(1.-smoothstep(grow*.53,grow+.13,r));
      wave=vortex*hollow;
      body=(vortex*.8+streak(r-grow*.42+ripple,.075))*hollow;
    #elif FORM == 9
      float ticks=crest(a*arms+w*.32,28.);
      float hands=crest(a+w*1.7,180.)+crest(a-w*.73+twist,260.);
      float rims=streak(r-grow*.76,.019)+.49*streak(r-grow*.61,.018);
      wave=rims+ticks*streak(r-grow*.69,.06)+hands*(1.-smoothstep(.09,grow*.64,r));
      body=streak(r-grow*.67,.115)*(.40+.60*ticks);
    #else
      for(int j=0;j<4;j++){
        float band=float(j);
        float t=clamp(progress-band*.155,0.,1.);
        float radius=.1+t*1.05;
        float edge=t*(1.-smoothstep(.55,.93,t))*step(band+.5,arms);
        float shape=streak(r+twist*.039*cos(a*6.+w)-radius,.024);
        wave+=shape*edge*2.4;
        body+=streak(r-radius+ripple,.075)*edge;
      }
    #endif

    float border=(1.-smoothstep(.69,1.,r))*(1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y))));
    vec3 color=mix(primary,accent,smoothstep(.13,.83,n));
    color=mix(color,vec3(1.,.96,.85),clamp(wave*.84,0.,1.));
    float opacity=clamp((wave*.87+body*.65)*strength*border,0.,.91);
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
  }
"""
trailFragment = """
  varying vec2 vUv;
  uniform vec3 color;
  uniform float head,opacity,twist;
  void main(){
    float along=vUv.x;
    float wake=smoothstep(head-.64,head-.08,along)*(1.-smoothstep(head-.05,head+.075,along));
    float seam=pow(.5+.5*cos(vUv.y*12.566+along*twist*9.-head*14.),4.);
    float glint=exp(-abs(head-along)*20.);
    vec3 tint=mix(color,vec3(1.,.95,.84),glint*.83+seam*.13);
    gl_FragColor=vec4(tint,opacity*wake*(.41+.59*seam));
    #include <colorspace_fragment>
  }
"""

def sheet(group, geometry, form, primary, accent, motion, ground):
    material = construct(T.ShaderMaterial, Record({'defines': Record({'FORM': sequence_indexOf(forms, form)}), 'uniforms': Record({'primary': Record({'value': primary}), 'accent': Record({'value': accent}), 'motion': Record({'value': motion}), 'clock': Record({'value': 0}), 'progress': Record({'value': 0}), 'strength': Record({'value': 0}), 'ground': Record({'value': Number(ground)})}), 'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'toneMapped': False}))
    object = construct(T.Mesh, geometry, material)
    group.add(object)
    return object

def sprite(group, name, color):
    material = construct(T.SpriteMaterial, Record({'map': vfxTexture(name), 'color': color, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False}))
    object = construct(T.Sprite, material)
    group.add(object)
    return object

def stageFinish(group, id, color, range, duration, _argument_5=MISSING):
    if _argument_5 is MISSING:
        _argument_5 = Record({})
    _value_1 = _argument_5
    persistent = coalesce(get(_value_1, 'persistent'), lambda: False)
    heading = get(_value_1, 'heading')
    form, accent, arms, twist, speed, height, map = getProfile(id)
    primary = construct(T.Color, color)
    tint = construct(T.Color, accent)
    motion = construct(T.Vector3, arms, twist, speed)
    quad = construct(T.PlaneGeometry, 2, 2)
    floor = sheet(group, quad, form, primary, tint, motion, True)
    floor.rotation.x = -pi / 2
    floor.scale.setScalar(range * 1.11)
    aerial = sheet(group, quad, form, primary, tint, motion, False)
    angled = sheet(group, quad, form, primary, tint, motion, False)
    bearing = atan2(heading.x, heading.z) if heading else 0
    aerial.rotation.y = bearing + 0.44
    angled.rotation.y = bearing + 2.02
    flash = sprite(group, 'flash', tint)
    wisps = array_from(Record({'length': 4 if persistent else 8}), lambda _, i, *_unused: sprite(group, map, tint if remainder(i, 3) else primary))
    onset = 0.27 if id == 'meteor' else 0
    flash.position.y = range * 0.34

    def animate_3(progress):
        age = max(0, (progress - onset) / (1 - onset))
        seconds = age * duration
        peak = min(1, seconds * 15)
        release = 1 - T.MathUtils.smoothstep(progress, 0.78, 1)
        carry = 0.31 * (1 - exp(-seconds * 4)) if persistent else 0
        burst = peak * exp(-seconds * 2.7)
        power = release * (burst + carry)
        for index, object in enumerate([floor, aerial, angled]):
            phase = max(0, seconds - index * 0.037)
            u = object.material.uniforms
            u.clock.value = phase
            u.progress.value = min(1, phase / (1.16 if persistent else max(0.35, duration * (1 - onset))))
            u.strength.value = power * (1.38 if index == 0 else 1.24)
            if index:
                widen = 0.69 + min(0.37, seconds * 0.54)
                object.position.y = range * (0.16 + height * 0.28)
                object.rotation.z = twist * 0.15 * (1 if index == 1 else -1)
                object.scale.set(range * widen, range * height * widen, 1)
        flash.material.opacity = peak * exp(-seconds * 13) * release * 0.95
        flash.scale.setScalar(range * (0.62 + min(0.95, seconds * 4)))
        for i, object in enumerate(wisps):
            seed = remainder(i * 17, 13) / 13
            t = max(0, seconds - i * 0.023)
            angle = i * 2.399963 + twist * t
            radius = range * (0.08 + seed * 0.39 + min(0.65, t * 0.7)) * (max(0.16, 1 - t * 0.75) if form == 'portal' else 1)
            lift = range * (0.075 + height * (0.28 + seed * 0.44) * sin(min(2.1, t * 2.6)))
            object.position.set(cos(angle) * radius, lift, sin(angle) * radius)
            size = range * (0.13 + seed * 0.13)
            object.scale.set(size * (2.4 if form == 'blade' else 1), size * (3.3 if form == 'bolt' else 1.55), 1)
            object.material.rotation = angle + t * speed * 0.5
            object.material.opacity = power * min(1, t * 13) * (0.46 + seed * 0.42)
    return animate_3

def ribbon(group, path, id, width):
    _value_4 = getProfile(id)
    accent = get(_value_4, 1)
    twist = get(_value_4, 3)
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': trailFragment, 'uniforms': Record({'color': Record({'value': construct(T.Color, accent)}), 'head': Record({'value': 0}), 'opacity': Record({'value': 0}), 'twist': Record({'value': twist})}), 'blending': T.AdditiveBlending, 'transparent': True, 'depthWrite': False, 'toneMapped': False}))
    object = construct(T.Mesh, construct(T.TubeGeometry, path, 20, width, 7, False), material)
    group.add(object)
    return material.uniforms

def finishTrail(group, id, from_, to):
    _value_5 = getProfile(id)
    form = get(_value_5, 0)
    accent = get(_value_5, 1)
    twist = get(_value_5, 3)
    map = get(_value_5, 6)
    midpoint = from_.clone().lerp(to, 0.52)
    direction = to.clone().sub(from_)
    midpoint.y += min(0.92, 0.23 + direction.length() * 0.13)
    midpoint.addScaledVector(construct(T.Vector3, direction.z, 0, -direction.x), twist * 0.09)
    path = construct(T.CatmullRomCurve3, [from_, midpoint, to])
    uniforms = ribbon(group, path, id, 0.14 if form == 'blade' else 0.16 if form == 'portal' else 0.115)
    fleck = sprite(group, map, accent)

    def animate_6(t):
        head = 1 - pow(1 - t, 2.1)
        uniforms.head.value = head
        uniforms.opacity.value = sin(pi * t) * 1.2
        path.getPoint(head, fleck.position)
        fleck.scale.set(0.45 + t * 0.3, 0.73 + t * 0.3, 1)
        fleck.material.rotation = t * twist
        fleck.material.opacity = sin(pi * t) * 0.9
    return animate_6

def finishProjectile(group, id):
    _value_7 = getProfile(id)
    accent = get(_value_7, 1)
    twist = get(_value_7, 3)
    map = get(_value_7, 6)
    path = construct(T.CatmullRomCurve3, [construct(T.Vector3, 0, 0, -2.45), construct(T.Vector3, 0.16 * twist, 0.11, -1.08), construct(T.Vector3, 0, 0, 0.12)])
    uniforms = ribbon(group, path, id, 0.17 if id == 'gust' else 0.14)
    wisps = array_from(Record({'length': 5}), lambda *_unused: sprite(group, map, accent))

    def animate_8(seconds):
        uniforms.head.value = 0.91 + 0.08 * sin(seconds * 18)
        uniforms.opacity.value = 0.78
        for i, object in enumerate(wisps):
            phase = remainder(seconds * 2.2 + i / len(wisps), 1)
            angle = i * 2.3 + seconds * 8
            object.position.set(cos(angle) * phase * 0.36, sin(angle) * phase * 0.31, -phase * 2.28)
            object.scale.set(0.33 + phase * 0.52, 0.56 + phase * 0.24, 1)
            object.material.rotation = angle
            object.material.opacity = (1 - phase) * 0.76
    return animate_8

def configure(dependencies):
    global otherworldSpells, smallMagicStyle, smallMagicSpells, T, vfxTexture, profiles, forms
    otherworldSpells = dependencies.otherworldSpells
    smallMagicStyle = dependencies.smallMagicStyle
    smallMagicSpells = dependencies.smallMagicSpells
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    profiles = Record({
        'fire': ['flame', 0xff4923, 5, 1.4, 3.4, 0.83, 'flame'],
        'ice': ['fracture', 0x459aff, 9, -0.34, 2.4, 0.42, 'spark'],
        'gust': ['blade', 0x73e3c3, 3, 0.68, 4.4, 0.38, 'slash'],
        'spark': ['bolt', 0xfeb742, 4, -0.75, 5.5, 1.4, 'spark'],
        'nova': ['flame', 0xff6432, 12, -0.46, 4.6, 0.28, 'flame'],
        'stone': ['fracture', 0xf2a65e, 6, 0.8, 2.8, 0.69, 'spark'],
        'meteor': ['flame', 0xff372f, 8, -1.2, 4.1, 0.85, 'flame'],
        'tidal': ['blade', 0x258cee, 4, -0.85, 2.3, 0.61, 'trace'],
        'quake': ['fracture', 0xfe9b56, 7, -0.22, 3.1, 0.31, 'spark'],
        'aurora': ['bolt', 0x91fcce, 7, 1.3, 2.7, 1.2, 'trace'],
        'turret': ['seal', 0xff6f37, 4, 0.4, 2.9, 0.48, 'flame'],
        'wolf': ['blade', 0x8b95ff, 3, -0.61, 3.8, 0.51, 'slash'],
        'familiar': ['petals', 0x7ae9ff, 5, 0.92, 3.2, 0.72, 'magic'],
        'guardian': ['lattice', 0xe8ac72, 6, -0.4, 1.4, 0.58, 'spark'],
        'healer': ['petals', 0xd6edff, 7, -0.72, 1.3, 0.68, 'magic'],
        'prism': ['lattice', 0xf492ff, 2, 1.33, 3.9, 0.8, 'trace'],
        'wyrm': ['flame', 0xff7526, 6, 0.92, 3.9, 0.9, 'flame'],
        'beetle': ['blade', 0xe8aa59, 2, -1.3, 3.6, 0.36, 'spark'],
        'jelly': ['mist', 0x9c89ff, 7, 1.67, 2.3, 0.8, 'twirl'],
        'knight': ['seal', 0x85cfff, 8, 1.12, 2.8, 0.85, 'slash'],
        'snare': ['fracture', 0x78d738, 8, 1.38, 2.5, 0.38, 'trace'],
        'venom': ['bolt', 0xb7ff49, 3, -1.28, 5.6, 0.95, 'trace'],
        'miasma': ['mist', 0x8fd343, 5, 1.04, 1.0, 0.43, 'smoke'],
        'acid': ['mist', 0xf4df43, 9, -0.27, 2.4, 0.25, 'smoke'],
        'paralytic': ['lattice', 0x9cef66, 5, -0.77, 3.5, 0.59, 'spark'],
        'rupture': ['fracture', 0xd9f649, 13, -1.1, 5.1, 0.63, 'spark'],
        'sporemine': ['petals', 0xf5b948, 6, 0.62, 1.7, 0.53, 'magic'],
        'siphon': ['portal', 0x43e378, 4, -1.25, 3.9, 0.61, 'twirl'],
        'plague': ['mist', 0xa34bb2, 6, 1.7, 1.9, 0.66, 'smoke'],
        'venomrain': ['bolt', 0xc2f774, 11, 0.65, -3.8, 1.14, 'trace'],
        'stasis': ['lattice', 0xf7c466, 10, 0.15, 1.35, 0.9, 'spark'],
        'rewind': ['clock', 0xffdb64, 12, -0.85, -4.5, 0.6, 'trace'],
        'haste': ['blade', 0xffad47, 5, 1.01, 5.8, 0.52, 'trace'],
        'dilation': ['clock', 0xe6a771, 15, 0.2, 0.92, 0.35, 'magic'],
        'echo': ['echo', 0xfece60, 2, -0.6, 2.5, 0.44, 'spark'],
        'prophecy': ['seal', 0xff9e54, 9, -1.27, 2.1, 0.77, 'magic'],
        'sandfall': ['bolt', 0xf8be77, 15, -1.3, -2.6, 1.05, 'trace'],
        'borrow': ['clock', 0xfff1ad, 8, 1.22, 5.0, 0.77, 'spark'],
        'fasttick': ['clock', 0x9be677, 20, 0.91, 7.0, 0.49, 'spark'],
        'afterimage': ['petals', 0xf4d188, 4, -1.4, 1.5, 0.92, 'magic'],
        'shield': ['lattice', 0xbb9cff, 7, 0.4, 1.2, 0.96, 'magic'],
        'storm': ['portal', 0xa284ff, 7, 1.43, 3.1, 0.73, 'twirl'],
        'blink': ['portal', 0x9982ff, 3, 0.68, 4.8, 0.93, 'slash'],
        'gravity': ['portal', 0xb558e9, 5, -2.0, -2.1, 0.66, 'twirl'],
        'repulse': ['echo', 0xee8dff, 3, 1.55, 4.1, 0.28, 'spark'],
        'gate': ['portal', 0x918fff, 2, -0.66, 1.6, 1.08, 'twirl'],
        'swap': ['seal', 0xed8aff, 2, 1.8, -3.9, 0.81, 'trace'],
        'mirror': ['lattice', 0x8fecff, 3, 1.61, 2.3, 0.66, 'slash'],
        'tunnel': ['portal', 0x9778ff, 9, -1.6, 5.3, 0.89, 'trace'],
        'prison': ['lattice', 0xc084ff, 6, -0.13, 0.87, 1.12, 'magic'],
    })
    forms = ['flame', 'fracture', 'blade', 'bolt', 'seal', 'petals', 'lattice', 'mist', 'portal', 'clock', 'echo']
