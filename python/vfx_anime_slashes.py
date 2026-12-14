"""Anime slashes spell geometry and animation."""
from vfx_bridge import Boolean, MISSING, Record, array_from, coalesce, construct, cos, floor, get, integer, invoke, loop_range, pi, remainder, sequence_map, sin
span = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))
vertexShader = """
  varying vec2 v;
  void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
"""
fragmentShader = """
  varying vec2 v;
  uniform float age,mode,alpha,head,tail;
  float hash(float x){return fract(sin(x*127.1)*43758.5453);}
  float bend(float x,float w){return exp(-abs(x)/w);}
  void main(){
    float u=v.x,y=v.y*2.-1.;
    float tip=smoothstep(0.,.11,u)*(1.-smoothstep(.90,1.,u));
    float run=smoothstep(tail,tail+.12,u)*(1.-smoothstep(head-.095,head,u));
    vec3 color;
    float glow;
    if(mode<.5){
      float phase=u*35.-age*8.;
      float cusp=pow(1.-abs(2.*fract(phase)-1.),1.35);
      float split=hash(floor(phase));
      float outline=.49+cusp*(.18+split*.19)+.065*sin(phase*2.7);
      float outer=1.-smoothstep(outline-.02,outline+.033,y);
      float inside=smoothstep(-.67,-.60,y);
      float white=(1.-smoothstep(.12,.23,y))*smoothstep(-.42,-.34,y);
      float gold=(1.-smoothstep(outline-.22,outline-.18,y))*inside;
      float filament=bend(y-.31-.065*sin(phase*3.4),.027);
      color=mix(vec3(.68,.036,.012),vec3(1.,.45,.025),gold);
      color=mix(color,vec3(1.,.96,.65),white);
      color+=vec3(.75,.32,.045)*filament*.48;
      glow=outer*inside*(.70+.30*white);
    }else{
      float lineWidth=(.10+.14*sin(u*3.14159))*(1.+.18*cos(u*42.));
      float white=1.-smoothstep(lineWidth*.6,lineWidth,abs(y));
      float wake=bend(y-.23,.12)*.35+bend(y+.31,.18)*.22;
      float notch=.71+.29*step(.19,hash(floor(u*46.)));
      float shadow=(1.-smoothstep(.34,.60,abs(y)))*.84;
      color=mode<1.5?mix(vec3(.28,.36,.40),vec3(.91,.97,1.),white):vec3(.015,.012,.014);
      glow=mode<1.5?(white+wake)*notch:shadow*notch;
    }
    gl_FragColor=vec4(color,clamp(glow*run*tip*alpha,0.,1.));
    #include <colorspace_fragment>
  }
"""

def ribbon(parent, point, mode):
    positions = []
    uv = []
    indices = []
    segments = 100
    for i in loop_range(0, integer(segments) + 1):
        u = i / segments
        for side in [-1, 1]:
            positions.extend((*point(u, side),))
            uv.extend((u, (side + 1) * 0.5))
        k = i * 2
        if i:
            indices.extend((k - 2, k - 1, k, k - 1, k + 1, k))
    geometry = construct(T.BufferGeometry)
    geometry.setAttribute('position', construct(T.Float32BufferAttribute, positions, 3))
    geometry.setAttribute('uv', construct(T.Float32BufferAttribute, uv, 2))
    invoke(geometry.setIndex, indices)
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'side': T.DoubleSide, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending if mode == 1 else T.NormalBlending, 'uniforms': Record({'age': Record({'value': 0}), 'mode': Record({'value': mode}), 'alpha': Record({'value': 0}), 'head': Record({'value': 0}), 'tail': Record({'value': 0})})}))
    mesh = construct(T.Mesh, geometry, material)
    parent.add(mesh)
    return mesh

def draw(mesh, t, opacity, head=1.12, tail=MISSING):
    if tail is MISSING:
        tail = -0.12
    mesh.visible = opacity > 0.005
    u = mesh.material.uniforms
    u.age.value = t
    u.alpha.value = opacity
    u.head.value = head
    u.tail.value = tail

def glow(group, map, color):
    sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    group.add(sprite)
    return sprite

def fragments(group, count, color):
    geometry = construct(T.TetrahedronGeometry, 1)
    material = construct(T.MeshBasicMaterial, Record({'color': color}))

    def animate_1():
        mesh = construct(T.Mesh, geometry, material)
        group.add(mesh)
        return mesh
    return array_from(Record({'length': count}), animate_1)

def animeSlashCue(spell, t):
    _value_2 = get(slashTiming, spell.form)
    beats = get(_value_2, 'beats')
    launch = get(_value_2, 'launch')
    travel = get(_value_2, 'travel')
    fire = spell.form == 'kagura'
    marks = coalesce(beats, lambda: [launch, launch + travel])
    shock = max(sequence_map(marks, lambda at, *_unused: span(t, at - 0.012, at + 0.02, at + 0.036, at + 0.13)))
    return Record({'color': 0xff5a21 if fire else 0xb6c4c9, 'shadow': span(t, 0.07, 0.32, 1.03, 1.59) * 0.47 if fire else shock * 0.29, 'flash': shock * (0.28 if fire else 0.32), 'shake': shock * (0.83 if fire else 0.73), 'fov': shock * (1.65 if fire else 1.28)})

def kaguraArt(group):
    _value_3 = slashTiming.kagura
    beats = get(_value_3, 'beats')
    reach = get(_value_3, 'reach')
    stroke = construct(T.Group)
    group.add(stroke)

    def animate_4(u, side):
        angle = -0.45 - u * 8.3
        radius = 1.25 + u * 0.6 + side * (0.27 + u * 0.31)
        return [cos(angle) * radius, 0.49 + u * 0.96 + sin(angle) * 0.35 + side * 0.67, -u + sin(angle) * 0.11]
    flame = ribbon(stroke, animate_4, 0)
    crest = glow(group, 'flash', 0xffb04f)
    embers = array_from(Record({'length': 36}), lambda _, i, *_unused: glow(group, 'spark' if remainder(i, 3) else 'trace', 0xff6420 if remainder(i, 4) else 0xffd779))
    heat = construct(T.PointLight, 0xff6921, 0, 8)
    group.add(heat)

    def animate_5(t):
        distance = coalesce(get(group.userData, 'slashReach'), lambda: reach)
        first = beats[0]
        last = beats[-1]
        advance = smooth(t, first - 0.19, last + 0.1)
        intensity = span(t, first - 0.2, first - 0.015, last + 0.13, 1.56)
        stroke.scale.z = distance
        draw(flame, t, intensity, 0.12 + advance * 1.03, -0.12 + smooth(t, 0.77, 1.52) * 1.1)
        crest.position.set(cos(-0.45 - advance * 8.3) * 1.5, 0.65 + advance * 0.8, -advance * distance)
        crest.scale.set(2.25, 0.91, 1)
        crest.material.opacity = span(t, last - 0.045, last + 0.032, last + 0.065, last + 0.27) * 0.46
        heat.position.copy(crest.position)
        heat.intensity = intensity * 21
        for i, ember in enumerate(embers):
            seed = remainder(i * 0.618034, 1)
            phase = remainder(seed + t * 1.22, 1)
            path = max(0, advance - phase * 0.52)
            angle = -0.45 - path * 8.3 + i * 0.073
            r = 1.45 + phase * (0.62 + seed)
            ember.position.set(cos(angle) * r, 0.48 + path * 0.89 + phase * remainder(i, 5) * 0.38, -distance * path + sin(angle) * phase * 0.73)
            ember.material.opacity = intensity * sin(phase * pi) * (0.41 + seed * 0.46)
            ember.material.rotation = angle
            ember.scale.set(0.13 + seed * 0.24, 0.19 + phase * 0.58, 1)
    return animate_5

def dismantleArt(group):
    _value_6 = slashTiming.dismantle
    launch = get(_value_6, 'launch')
    travel = get(_value_6, 'travel')
    reach = get(_value_6, 'reach')
    sliver = ribbon(group, lambda u, side, *_unused: [(u - 0.5) * 4.4, 0.19 + 0.98 * u + sin(u * 3.14) * 0.12 + side * 0.27, -u * 0.36], 1)
    tail = ribbon(group, lambda u, side, *_unused: [(u - 0.5) * 3.8, 0.19 + 0.96 * u + side * 0.34, -u * 0.36], 2)

    def animate_7():
        streak = ribbon(group, lambda u, side, *_unused: [(u - 0.5) * 2.6, 0.12 + u * 0.8 + side * 0.17, 0], 1)
        dust = glow(group, 'smoke', 0xc8d8db)
        return Record({'streak': streak, 'dust': dust})
    cuts = array_from(Record({'length': 6}), animate_7)

    def animate_8(t):
        progress = T.MathUtils.clamp((t - launch) / travel, 0, 1)
        alpha = span(t, launch - 0.01, launch + 0.043, launch + travel - 0.02, launch + travel + 0.08)
        sliver.position.z = -progress * reach
        tail.position.z = sliver.position.z + 0.43
        draw(sliver, t, alpha)
        draw(tail, t, alpha * 0.9)
        strikes = coalesce(get(group.userData, 'slashContacts'), lambda: [])
        for _entry in enumerate(cuts):
            _value_9 = _entry
            i = get(_value_9, 0)
            _value_10 = get(_value_9, 1)
            streak = get(_value_10, 'streak')
            dust = get(_value_10, 'dust')
            contact = get(strikes, i)
            age = t - contact.time if contact else -1
            if contact:
                streak.position.set(contact.x, 0.65, -contact.distance)
                dust.position.set(contact.x, 0.55 + max(0, age) * 0.75, -contact.distance)
            draw(streak, t, span(age, -0.012, 0.025, 0.049, 0.17))
            dust.scale.setScalar(0.8 + max(0, age) * 4)
            dust.material.opacity = span(age, 0, 0.04, 0.12, 0.37) * 0.52
    return animate_8

def cleaveArt(group):
    _value_11 = slashTiming.cleave
    beats = get(_value_11, 'beats')
    scars = construct(T.Group)
    group.add(scars)

    def animate_12(_, i):
        shape = lambda u, side, *_unused: [(u - 0.5) * (1.77 + i * 0.15), sin(u * 3.14) * 0.075 + side * 0.14, 0]
        dark = ribbon(scars, shape, 2)
        white = ribbon(scars, shape, 1)
        angle = [-0.61, 0.69, 0.21, -1.11, 0.96, -0.26][i]
        for line in [dark, white]:
            line.rotation.set(0.06 + i * 0.18, 0.17 - i * 0.08, angle)
            line.position.set(0.07 if remainder(i, 2) else -0.03, 0.68 + remainder(i, 3) * 0.29, 0)
        white.position.z = 0.025
        return Record({'dark': dark, 'white': white})
    cuts = array_from(Record({'length': 6}), animate_12)
    chips = fragments(scars, 18, 0x211f25)
    snap = glow(scars, 'flash', 0xe6edf3)

    def animate_13(t):
        contact = get(group.userData, 'cleaveContact')
        distance = coalesce(get(group.userData, 'slashReach'), lambda: 0)
        scars.position.set(coalesce(get(contact, 'x'), lambda: 0), 0, -coalesce(get(contact, 'distance'), lambda: distance))
        flash = span(t, 0.32, 0.38, 0.4, 0.47) * 0.53
        snap.position.y = 1.03
        snap.scale.set(1.46, 1.85, 1)
        snap.material.opacity = flash + (span(t, 0.61, 0.647, 0.67, 0.79) * 0.54 if contact else 0)
        for _entry in enumerate(cuts):
            _value_14 = _entry
            i = get(_value_14, 0)
            _value_15 = get(_value_14, 1)
            dark = get(_value_15, 'dark')
            white = get(_value_15, 'white')
            age = t - beats[floor(i / 2)]
            hit = 1 if contact else 0
            draw(white, t, hit * span(age, -0.012, 0.021, 0.043, 0.117), 0.18 + smooth(age, -0.012, 0.048))
            draw(dark, t, hit * span(age, 0.015, 0.05, 0.2, 0.45))
        age = t - beats[-1]
        flying = (Boolean(contact) and age >= 0) and age < 0.45
        for i, chip in enumerate(chips):
            a = i * 2.39996
            seed = remainder(i * 0.618034, 1)
            chip.visible = flying
            if not flying:
                continue
            radius = 0.18 + age * (2.2 + seed * 4.7)
            chip.position.set(cos(a) * radius, 0.91 + age * (1.79 + seed * 2.49) - age * age * 5, sin(a) * radius)
            chip.rotation.set(a + age * 11, a + age * 15, a)
            chip.scale.setScalar((0.044 + seed * 0.1) * (1 - smooth(age, 0.21, 0.45)))
    return animate_13

def configure(dependencies):
    global slashTiming, T, vfxTexture, smooth, animeSlashArt
    slashTiming = dependencies.slashTiming
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
    animeSlashArt = Record({'kagura': kaguraArt, 'dismantle': dismantleArt, 'cleave': cleaveArt})
