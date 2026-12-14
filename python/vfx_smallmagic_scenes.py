"""Smallmagic scenes spell geometry and animation."""
from vfx_bridge import (
    _mapper, MISSING, Record, absent, array_from, atan2, construct, cos, floor, get, hypot,
    loop_range, pi, remainder, sequence_map, sin,
)
from smallmagic_frames import smallmagic_frame
from vfx_otherworld_scenes import otherworld_scene
from vfx_otherworld_accents import otherworldAccent
vertexShader = """
  varying vec2 tex;varying vec3 vNormal;
  void main(){
    tex=uv;vNormal=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec2 tex;varying vec3 vNormal;
  uniform float age,strength,style;
  uniform vec3 color,hot;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
    return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+1.),q.x),q.y);
  }
  float line(float h,float w){return exp(-abs(h)/w);}
  void main(){
    vec2 p=tex*2.-1.;
    float r=length(p),a=atan(p.y,p.x+.00001);
    float rough=noise(p*7.+age*1.5)*.65+noise(p*21.-age*3.4)*.35;
    float core=0.,glow=0.;
    if(style<.5){
      float threads=pow(.5+.5*cos(a*7.+r*23.+rough*5.-age*10.),9.);
      float edge=line(r-.72+(rough-.5)*.12,.030);
      core=edge*.78+threads*(1.-smoothstep(.30,.85,r))*.82;
      glow=line(r-.69,.105)*(.30+.7*rough);
    }else if(style<1.5){
      float s=abs(sin(p.x*12.+sin(p.y*7.+age*9.)));
      float bend=line(p.y-.36+p.x*p.x*.69+(rough-.5)*.13,.043);
      core=bend*(.34+.66*s);
      glow=line(p.y-.33+p.x*p.x*.65,.17)*(.3+.7*rough);
    }else if(style<2.5){
      float vapor=pow(rough,1.6)*pow(.5+.5*sin(age*7.-p.y*12.+p.x*8.),1.85);
      glow=vapor*(1.-smoothstep(.27,.99,r));
      core=glow*glow*2.4;
    }else if(style<3.5){
      float rim=pow(1.-abs(vNormal.z),2.5);
      vec2 hex=abs(fract(tex*vec2(14.,8.)+vec2(floor(tex.y*8.)*.5,0))-.5);
      float cells=line(max(hex.x,hex.y*.74+hex.x*.44)-.43,.041);
      core=rim*.73+cells*(.18+.66*rough);
      glow=rim*.55+rough*.13;
    }else if(style<4.5){
      float shards=pow(.5+.5*sin(a*9.+r*11.+rough*4.+age*5.),13.);
      core=shards*line(r-.62,.22)+line(r-.82,.024);
      glow=line(r-.61,.10)*(.3+rough);
    }else{
      float flow=pow(.5+.5*cos(p.x*28.+p.y*7.+age*12.),12.);
      float sweep=1.-smoothstep(.16,1.,r);
      core=flow*sweep;
      glow=line(p.x,.28)*sweep*(.35+.65*rough);
    }
    float edge=style>2.5&&style<3.5?1.:1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y)));
    gl_FragColor=vec4(mix(color,hot,clamp(core*.91,0.,1.)),clamp((core*.90+glow*.61)*strength*edge,0.,.97));
    #include <colorspace_fragment>
  }
"""

def buildStage(group, spell, source):
    _value_69 = spell
    color = get(_value_69, 'color')
    range = get(_value_69, 'range')
    form = get(_value_69, 'form')
    _value_70 = smallMagicStyle(form)
    accent = get(_value_70, 1)
    map = get(_value_70, 6)
    radius = min(range, 6.2)
    origin = construct(T.Vector3, 0, 1.2, 5) if absent(source) else source.clone().sub(group.position)
    parts = []

    def paint(parent, geometry, style, tint=MISSING):
        if tint is MISSING:
            tint = color
        material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'toneMapped': False, 'uniforms': Record({'age': Record({'value': 0}), 'strength': Record({'value': 0}), 'style': Record({'value': style}), 'color': Record({'value': construct(T.Color, tint)}), 'hot': Record({'value': construct(T.Color, 0xfff0df)})})}))
        mesh = construct(T.Mesh, geometry, material)
        parent.add(mesh)
        parts.extend((material.uniforms.age,))
        return mesh

    def glow(name=MISSING, tint=MISSING, parent=MISSING):
        if name is MISSING:
            name = map
        if tint is MISSING:
            tint = color
        if parent is MISSING:
            parent = group
        item = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(name), 'color': tint, 'opacity': 0, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
        parent.add(item)
        return item

    def plane(style, tint=MISSING, parent=MISSING):
        if tint is MISSING:
            tint = color
        if parent is MISSING:
            parent = group
        return paint(parent, construct(T.PlaneGeometry, 2, 2), style, tint)

    def floor(style, tint=MISSING):
        if tint is MISSING:
            tint = color
        mesh = plane(style, tint)
        mesh.rotation.x = -pi / 2
        mesh.position.y = 0.026
        return mesh

    def link(path, width, tint=MISSING, parent=MISSING):
        if tint is MISSING:
            tint = color
        if parent is MISSING:
            parent = group
        geometry = construct(T.TubeGeometry, construct(T.CatmullRomCurve3, path), 36, width, 6, False)
        return paint(parent, geometry, 3, tint)

    def embers(count, name=MISSING):
        if name is MISSING:
            name = map
        return array_from(Record({'length': count}), lambda _, i, *_unused: Record({'item': glow(name, color if remainder(i, 3) else accent), 'a': i * 2.399963, 'seed': remainder(i * 17, count) / count}))

    def drawWithClock(draw):

        def animate_71(t, length):
            for uniform in parts:
                uniform.value = t
            draw(t, length)
        return animate_71
    return Record({'group': group, 'origin': origin, 'radius': radius, 'color': color, 'accent': accent, 'plane': plane, 'floor': floor, 'paint': paint, 'glow': glow, 'link': link, 'embers': embers, 'drawWithClock': drawWithClock})

def cone(fx, cold):
    _value_72 = fx
    glow = get(_value_72, 'glow')
    plane = get(_value_72, 'plane')
    radius = get(_value_72, 'radius')
    sheets = array_from(Record({'length': 3}), lambda *_unused: plane(2 if cold else 1))
    flecks = array_from(Record({'length': 12}), lambda _, i, *_unused: glow(('trace' if remainder(i, 3) else 'smoke') if cold else 'slash'))
    key = 'frost' if cold else 'wind'
    return lambda t, *_unused: smallmagic_frame('cone', t, key, cold, sheets, radius, flecks)

def strata(fx, earth):
    _value_73 = fx
    group = get(_value_73, 'group')
    plane = get(_value_73, 'plane')
    radius = get(_value_73, 'radius')
    glow = get(_value_73, 'glow')
    cluster = construct(T.Group)
    group.add(cluster)
    stone = construct(T.MeshStandardMaterial, Record({'color': 0x6d4a3b if earth else 0x603e53, 'roughness': 0.85, 'emissive': 0xff995d if earth else 0xfc7f94, 'emissiveIntensity': 0.29, 'flatShading': True}))
    geo = construct(T.DodecahedronGeometry, 0.55, 0)

    def animate_74(_, i):
        item = construct(T.Mesh, geo, stone)
        cluster.add(item)
        return Record({'item': item, 'angle': i * 2.399963, 'seed': remainder(i * 11, 23) / 23})
    chips = array_from(Record({'length': 10 if earth else 23}), animate_74)
    cracks = fx.floor(4)
    dust = glow('smoke', 0xfaa070 if earth else 0xd0819b)
    beam = plane(5, 0xffa06d if earth else 0xf4a57f)
    return lambda t, length, *_unused: smallmagic_frame('strata', t, length, earth, chips, radius, cluster, cracks, dust, beam)

def thunder(fx, chain):
    _value_75 = fx
    origin = get(_value_75, 'origin')
    group = get(_value_75, 'group')
    radius = get(_value_75, 'radius')
    glow = get(_value_75, 'glow')
    floor = get(_value_75, 'floor')

    def animate_76(_, branch):

        def animate_77(_, i):
            p = i / 11
            point = origin.clone().multiplyScalar(1 - p) if chain else construct(T.Vector3, 0, 6.1 * (1 - p), 0)
            bend = sin(p * pi) * (0.32 + branch * 0.13)
            point.x += sin(i * 2.5 + branch) * bend
            point.z += cos(i * 2.17 + branch) * bend
            return point
        path = array_from(Record({'length': 12}), animate_77)
        return fx.link(path, 0.058 + branch * 0.017, 0x90a7ff if remainder(branch, 2) else 0xcdecff)
    paths = array_from(Record({'length': 4 if chain else 3}), animate_76)
    javelin = construct(T.Group)
    group.add(javelin)
    edge = fx.link([construct(T.Vector3, 0, -1.23, 0), construct(T.Vector3, 0, 0.28, 0), construct(T.Vector3, 0, 1.55, 0)], 0.11, 0xc6eafa, javelin)
    floorGlow = floor(4)
    flash = glow('flash', 0x91c9ff)
    return lambda t, *_unused: smallmagic_frame('thunder', t, chain, paths, javelin, origin, edge, floorGlow, radius, flash)

def salvo(fx, red):
    _value_78 = fx
    glow = get(_value_78, 'glow')
    floor = get(_value_78, 'floor')
    origin = get(_value_78, 'origin')
    radius = get(_value_78, 'radius')
    reticle = floor(0 if red else 4)
    bolts = array_from(Record({'length': 3 if red else 9}), lambda _, i, *_unused: glow('trace' if remainder(i, 3) else 'flash', 0xff4c6c if red else 0xb8a2ff))
    return lambda t, *_unused: smallmagic_frame('salvo', t, red, reticle, radius, bolts, origin)

def layered_scene(group, spell, duration, source=None):
    stage = buildStage(group, spell, source)
    director = directors.get(spell.form)
    base = director(stage) if director else otherworld_scene(spell.form, stage)
    accent = otherworldAccent(stage, spell.form)
    draw_base = stage.drawWithClock(_mapper(base))

    def draw(progress):
        time = progress * duration
        draw_base(time, duration)
        if accent is not None:
            accent(time)
    return draw

def configure(dependencies):
    global T, vfxTexture, smallMagicStyle, TAU, directors
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smallMagicStyle = dependencies.smallMagicStyle
    TAU = pi * 2

    def animate_35(fx):
        _value_36 = fx
        glow = get(_value_36, 'glow')
        floor = get(_value_36, 'floor')
        embers = get(_value_36, 'embers')
        origin = get(_value_36, 'origin')
        radius = get(_value_36, 'radius')
        flame = glow('flame')
        core = glow('flash', 0xfff5bc)
        sparks = embers(16, 'spark')
        burn = floor(0)
        after = glow('smoke')
        return lambda t, *_unused: smallmagic_frame('ember', t, flame, core, origin, burn, radius, after, sparks)

    def animate_37(fx):
        return cone(fx, True)

    def animate_38(fx):
        return cone(fx, False)

    def animate_39(fx):
        _value_40 = fx
        group = get(_value_40, 'group')
        floor = get(_value_40, 'floor')
        glow = get(_value_40, 'glow')
        radius = get(_value_40, 'radius')
        seal = floor(4)

        def animate_41(_, i):
            base = construct(T.Group)
            group.add(base)
            angle = i * 2.4
            dist = radius * (0.22 + remainder(i, 6) * 0.116)
            base.position.set(cos(angle) * dist, 0.05, sin(angle) * dist)
            stem = fx.link([construct(T.Vector3), construct(T.Vector3, 0.08, 0.48, 0), construct(T.Vector3, -0.16, 0.84, 0)], 0.038, 0x83f8a0, base)
            petal = glow('magic', 0xaafa72 if remainder(i, 3) else 0xffd7b7, base)
            petal.position.y = 0.85
            return Record({'base': base, 'stem': stem, 'petal': petal, 'i': i})
        flora = array_from(Record({'length': 15}), animate_41)
        return lambda t, *_unused: smallmagic_frame('bloom', t, seal, radius, flora)

    def animate_42(fx):
        _value_43 = fx
        group = get(_value_43, 'group')
        plane = get(_value_43, 'plane')
        floor = get(_value_43, 'floor')
        glow = get(_value_43, 'glow')
        radius = get(_value_43, 'radius')
        origin = get(_value_43, 'origin')
        basin = floor(0, 0xa667ff)
        halo = plane(0)
        hollow = construct(T.Mesh, construct(T.SphereGeometry, 1, 28, 18), construct(T.MeshBasicMaterial, Record({'color': 0x09071a})))
        group.add(hollow)
        flecks = fx.embers(17, 'trace')
        rupture = glow('twirl', 0xc6a6ff)
        return lambda t, *_unused: smallmagic_frame('well', t, halo, origin, radius, hollow, basin, flecks, rupture)

    def animate_44(fx):
        _value_45 = fx
        radius = get(_value_45, 'radius')
        glow = get(_value_45, 'glow')
        floor = get(_value_45, 'floor')

        def spiral(index):
            points = []
            for step in loop_range(39):
                progress = step / 38
                angle = progress * TAU * 2.1 + index * TAU / 4
                reach = radius * (0.17 + progress * 0.59)
                points.append(construct(T.Vector3, cos(angle) * reach, progress * radius * 2.75, sin(angle) * reach))
            return fx.link(points, 0.079 + index * 0.022, 0xd7ffea if index % 2 else 0x71dac5)
        spirals = [spiral(index) for index in loop_range(4)]
        mist = glow('twirl')
        foot = floor(0)
        return lambda t, *_unused: smallmagic_frame('funnel', t, spirals, foot, radius, mist)

    def animate_47(fx):
        _value_48 = fx
        radius = get(_value_48, 'radius')
        floor = get(_value_48, 'floor')
        link = get(_value_48, 'link')
        glow = get(_value_48, 'glow')
        dial = floor(4, 0xffd395)

        def animate_49(_, i):
            a = i * TAU / 12
            return link([construct(T.Vector3, sin(a) * radius * 0.72, 0.14, cos(a) * radius * 0.72), construct(T.Vector3, sin(a) * radius * (0.82 if remainder(i, 3) else 0.92), 0.14, cos(a) * radius * (0.82 if remainder(i, 3) else 0.92))], 0.043)
        ticks = array_from(Record({'length': 12}), animate_49)
        hand = link([construct(T.Vector3, 0, 0.19, 0), construct(T.Vector3, 0.1, 0.19, radius * 0.44), construct(T.Vector3, 0, 0.19, radius * 0.69)], 0.049, 0xffeba8)
        ghosts = array_from(Record({'length': 3}), lambda *_unused: glow('trace'))
        return lambda t, *_unused: smallmagic_frame('clock', t, dial, radius, hand, ticks, ghosts)

    def animate_50(fx):
        _value_51 = fx
        origin = get(_value_51, 'origin')
        group = get(_value_51, 'group')
        plane = get(_value_51, 'plane')
        radius = get(_value_51, 'radius')
        glow = get(_value_51, 'glow')
        cut = construct(T.Group)
        group.add(cut)
        cut.position.copy(origin).multiplyScalar(0.46)
        cut.position.y = 0.95
        cut.rotation.y = atan2(origin.x, origin.z) - pi / 2
        edge = plane(1, 0xffd59d, cut)
        halo = plane(1, 0xff9a72, cut)
        edge.scale.set(max(radius, hypot(origin.x, origin.z)) * 0.69, 1.5, 1)
        halo.scale.copy(edge.scale).multiplyScalar(1.15)
        halo.position.z = 0.11
        trace = glow('slash', 0xffcdaa, cut)
        return lambda t, *_unused: smallmagic_frame('blade', t, cut, edge, halo, trace, radius)

    def animate_52(fx):
        return strata(fx, False)

    def animate_53(fx):
        return strata(fx, True)

    def animate_54(fx):
        _value_55 = fx
        group = get(_value_55, 'group')
        floor = get(_value_55, 'floor')
        plane = get(_value_55, 'plane')
        paint = get(_value_55, 'paint')
        radius = get(_value_55, 'radius')
        roof = paint(group, construct(T.SphereGeometry, 1, 40, 24, 0, TAU, 0, pi / 2), 3, 0xd963b7)
        roof.position.y = 0.05
        boundary = floor(0)
        cuts = array_from(Record({'length': 3}), lambda *_unused: plane(1, 0xff87c9))
        return lambda t, *_unused: smallmagic_frame('dome', t, roof, radius, boundary, cuts)

    def animate_56(fx):
        _value_57 = fx
        floor = get(_value_57, 'floor')
        plane = get(_value_57, 'plane')
        radius = get(_value_57, 'radius')
        glow = get(_value_57, 'glow')
        rings = array_from(Record({'length': 3}), lambda _, i, *_unused: floor(0 if remainder(i, 2) else 4))
        beam = plane(5, 0xff6a69)
        flash = glow('flash')
        beam.scale.set(radius * 0.66, radius * 1.55, 1)
        beam.position.y = radius * 0.93
        return lambda t, *_unused: smallmagic_frame('weight', t, rings, radius, beam, flash)

    def animate_58(fx):
        return thunder(fx, False)

    def animate_59(fx):
        return thunder(fx, True)

    def animate_60(fx):
        _value_61 = fx
        group = get(_value_61, 'group')
        paint = get(_value_61, 'paint')
        link = get(_value_61, 'link')
        glow = get(_value_61, 'glow')
        radius = get(_value_61, 'radius')
        origin = get(_value_61, 'origin')
        sentinel = construct(T.Group)
        group.add(sentinel)
        sentinel.rotation.y = atan2(origin.x, origin.z) + pi
        sentinel.position.z = -radius * 0.36
        head = paint(sentinel, construct(T.DodecahedronGeometry, 0.64, 0), 3, 0xffb45e)
        head.position.y = 4.82
        helm = link([construct(T.Vector3, -0.81, 4.92, 0), construct(T.Vector3, 0, 5.51, 0), construct(T.Vector3, 0.81, 4.92, 0)], 0.15, 0xffe6ab, sentinel)
        chest = paint(sentinel, construct(T.CylinderGeometry, 0.94, 0.52, 1.9, 6), 3, 0xffb45e)
        chest.position.y = 3.48

        def animate_62(side):
            arm = construct(T.Group)
            sentinel.add(arm)
            arm.position.set(side * 1.1, 3.96, 0)
            sleeve = link([construct(T.Vector3), construct(T.Vector3, side * 0.29, -0.66, 0.25), construct(T.Vector3, side * 0.18, -1.21, 1.02)], 0.24, 0xffbf76, arm)
            greave = link([construct(T.Vector3, side * 0.42, 2.57, 0), construct(T.Vector3, side * 0.65, 1.61, 0.18), construct(T.Vector3, side * 0.7, 0.56, 0.34)], 0.28, 0xffd394, sentinel)
            return Record({'arm': arm, 'sleeve': sleeve, 'greave': greave})
        joints = sequence_map([-1, 1], animate_62)
        hammer = link([construct(T.Vector3, 0, -1.22, 1.0), construct(T.Vector3, 0, -1.3, 2.0), construct(T.Vector3, 0, -1.15, 2.95)], 0.15, 0xffedb3, joints[1].arm)
        headFlare = glow('flash')
        impact = fx.floor(4)
        return lambda t, *_unused: smallmagic_frame('giant', t, sentinel, head, helm, chest, hammer, joints, headFlare, impact, radius)

    def animate_63(fx):
        _value_64 = fx
        group = get(_value_64, 'group')
        paint = get(_value_64, 'paint')
        floor = get(_value_64, 'floor')
        radius = get(_value_64, 'radius')
        glow = get(_value_64, 'glow')
        shield = paint(group, construct(T.SphereGeometry, 1, 36, 25), 3, 0x7edbed)
        circuit = floor(0, 0x9cedef)
        sparks = array_from(Record({'length': 8}), lambda *_unused: glow('spark'))
        return lambda t, *_unused: smallmagic_frame('ward', t, shield, radius, circuit, sparks)

    def animate_65(fx):
        return salvo(fx, False)

    def animate_66(fx):
        return salvo(fx, True)

    def animate_67(fx):
        _value_68 = fx
        glow = get(_value_68, 'glow')
        origin = get(_value_68, 'origin')
        plane = get(_value_68, 'plane')
        floor = get(_value_68, 'floor')
        radius = get(_value_68, 'radius')
        bird = plane(1, 0xa6f4ff)
        streak = glow('trace', 0xc1ebff)
        shock = floor(4)
        return lambda t, *_unused: smallmagic_frame('dive', t, bird, origin, radius, streak, shock)
    directors = Record({
        'ember': animate_35,
        'frost': animate_37,
        'wind': animate_38,
        'bloom': animate_39,
        'well': animate_42,
        'funnel': animate_44,
        'clock': animate_47,
        'blade': animate_50,
        'rock': animate_52,
        'earth': animate_53,
        'dome': animate_54,
        'weight': animate_56,
        'spear': animate_58,
        'bolt': animate_59,
        'giant': animate_60,
        'ward': animate_63,
        'stars': animate_65,
        'dart': animate_66,
        'dive': animate_67,
    })
