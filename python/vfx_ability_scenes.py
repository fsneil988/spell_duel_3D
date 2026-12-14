"""Ability scenes spell geometry and animation."""
from vfx_bridge import (
    _mapper, MISSING, Record, coalesce, construct, get, pi, sequence_forEach,
)
from ability_frames import ability_frame
from effect_swarms import swarm_frame

def luminous(group, geometry, color, options=None):
    if options is None:
        options = Record({})
    material = construct(T.MeshBasicMaterial, Record({'color': color, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, **options}))
    mesh = construct(T.Mesh, geometry, material)
    group.add(mesh)
    return mesh

def ring(group, color, r, width=0.023, segments=48, arc=MISSING):
    if arc is MISSING:
        arc = TAU
    return luminous(group, construct(T.TorusGeometry, r, width, 5, segments, arc), color)

def swarm(group, count, geometry, color, kind, radius=0, material=None, trail=None):
    batch = construct(T.InstancedMesh, geometry, coalesce(material, lambda: construct(T.MeshBasicMaterial, Record({'color': color, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending}))), count)
    batch.frustumCulled = False
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(batch)
    part = construct(T.Object3D)

    def animate_77(t):
        opacity, particles = swarm_frame(kind, count, t, radius, *(trail or ()))
        for _entry in enumerate(particles):
            _value_78 = _entry
            i = get(_value_78, 0)
            position, rotation, scale = get(_value_78, 1)
            part.position.set(*position)
            part.rotation.set(*rotation)
            part.scale.set(*scale)
            part.updateMatrix()
            batch.setMatrixAt(i, part.matrix)
        batch.instanceMatrix.needsUpdate = True
        batch.material.opacity = opacity
    return animate_77

def setupAbilityScene(group, id, color, range):
    return _mapper(scenes[id])(group, color, range)

def trailShape(group, id, start, end, color):
    if id == 'wolf' or id == 'knight':
        arc = ring(group, 0xffe3a9 if id == 'knight' else 0x8dc9ff, 0.78 if id == 'knight' else 0.45, 0.055, 24, PI * 1.13)
        arc.position.copy(end)
        return lambda t, *_unused: ability_frame('trail_arc', t, arc)
    if (id == 'wyrm' or id == 'beetle') or id == 'jelly':
        tint = Record({'wyrm': 0xff7830, 'beetle': 0xe7cd78, 'jelly': 0x8ad5ff})[id]
        count = 14 if id == 'wyrm' else 9 if id == 'jelly' else 6
        return swarm(group, count, construct(T.TorusGeometry, 0.15, 0.025, 5, 12, PI * 1.7) if id == 'jelly' else construct(T.OctahedronGeometry, 0.155 if id == 'wyrm' else 0.21, 0), tint, id, 0, None, [start, end])
    if id == 'turret' or id == 'familiar':
        projectile = luminous(group, construct(T.IcosahedronGeometry, 0.17, 1) if id == 'turret' else construct(T.OctahedronGeometry, 0.18), 0xffa842 if id == 'turret' else 0xb4efff)
        projectile.scale.set(0.68, 0.68, 2.3 if id == 'turret' else 1.64)
        projectile.quaternion.setFromUnitVectors(construct(T.Vector3, 0, 0, 1), end.clone().sub(start).normalize())
        return lambda t, *_unused: ability_frame('trail_shot', t, id, projectile, start, end)
    midpoint = start.clone().lerp(end, 0.55)
    midpoint.y += 0.24
    path = construct(T.CatmullRomCurve3, [start, midpoint, end])
    tube = luminous(group, construct(T.TubeGeometry, path, 12, 0.043 if id == 'prism' else 0.1 if id == 'tunnel' else 0.065, 5, False), color)
    if id == 'mirror' or id == 'swap':
        upper = path.clone()
        upper.points[1].y += 0.57
        second = luminous(group, construct(T.TubeGeometry, upper, 12, 0.048, 5, False), 0xffcdff)
        return lambda t, *_unused: ability_frame('trail_tube', t, tube, second)
    return lambda t, *_unused: ability_frame('trail_tube', t, tube)

def abilityTrail(group, id, from_, to, color):
    fromY = coalesce(Record({'wolf': 0.53, 'turret': 0.78, 'prism': 0.91, 'familiar': 1.4, 'wyrm': 1.5, 'beetle': 0.39, 'jelly': 1.48, 'knight': 1.16}).get(id), lambda: -0.56)
    start = from_.clone().add(construct(T.Vector3, 0, fromY, 0))
    end = to.clone()
    drawShape = trailShape(group, id, start, end, color)
    drawFinish = finishTrail(group, id, start, end)

    def animate_79(t):
        drawShape(t)
        drawFinish(t)
    return animate_79

def configure(dependencies):
    global finishTrail, T, TAU, PI, scenes
    finishTrail = dependencies.finishTrail
    T = dependencies.T
    TAU = pi * 2
    PI = pi

    def animate_39(group, c, r):
        curtains = swarm(group, 30, construct(T.PlaneGeometry, 0.6, 1.15), 0x53d9ff, 'tidal', r)
        foam = ring(group, 0xb8faff, 1, 0.065, 56)
        foam.rotation.x = PI / 2
        foam.position.y = 0.21

        def animate_40(t):
            ability_frame('tidal', t, foam, r)
            curtains(t)
        return animate_40

    def animate_41(group, c, r):
        basalt = construct(T.MeshStandardMaterial, Record({'color': 0x63485c, 'emissive': 0xff571e, 'emissiveIntensity': 0.53, 'transparent': True, 'depthWrite': False, 'flatShading': True}))
        facets = swarm(group, 27, construct(T.DodecahedronGeometry, 0.44, 0), 0xffa341, 'quake', r, basalt)
        return facets

    def animate_42(group, c):
        wake = ring(group, 0xff7745, 0.88, 0.04, 30, PI * 1.51)
        return lambda t, *_unused: ability_frame('wyrm', t, wake)

    def animate_43(group, c):
        banner = luminous(group, construct(T.PlaneGeometry, 0.69, 1.14), 0xaaa0ff)
        spark = ring(group, 0xfce1a9, 0.63, 0.029, 18, PI * 1.26)
        return lambda t, *_unused: ability_frame('knight', t, banner, spark)

    def animate_44(group, c, r):
        bulb = luminous(group, construct(T.IcosahedronGeometry, 0.45, 1), 0xc8f777, Record({'wireframe': True}))
        nodes = swarm(group, 21, construct(T.SphereGeometry, 0.087, 6, 5), 0xecff87, 'sporemine', r)

        def animate_45(t):
            ability_frame('sporemine', t, bulb)
            nodes(t)
        return animate_45

    def animate_46(group, c, r):
        top = ring(group, 0xffd48b, 1, 0.045, 40)
        sand = swarm(group, 32, construct(T.OctahedronGeometry, 0.093), 0xffbe64, 'sandfall', r)
        top.rotation.x = PI / 2

        def animate_47(t):
            ability_frame('sandfall', t, top, r)
            sand(t)
        return animate_47

    def animate_48(group, c, r):
        dial = ring(group, 0xd4e8ff, 0.94, 0.053, 12)
        hand = luminous(group, construct(T.BoxGeometry, 0.045, 0.8, 0.05), 0xffd780)
        hub = luminous(group, construct(T.OctahedronGeometry, 0.18), 0xfff1b7)
        return lambda t, *_unused: ability_frame('borrow', t, dial, hand, hub)

    def animate_49(group, c):
        figure = construct(T.Group)
        group.add(figure)
        body = luminous(figure, construct(T.CapsuleGeometry, 0.23, 0.65, 4, 9), 0xe7c18a, Record({'wireframe': True}))
        body.position.y = 0.8
        head = luminous(figure, construct(T.IcosahedronGeometry, 0.17, 1), 0xe5edff, Record({'wireframe': True}))
        head.position.y = 1.44
        echo = ring(group, 0xffd9ab, 1.05, 0.034, 32)
        echo.rotation.x = PI / 2
        return lambda t, *_unused: ability_frame('afterimage', t, figure, body, head, echo)

    def animate_50(group, c):
        petals = [ring(group, 0xbfaefc, 0.73, 0.063, 32, PI * 1.42), ring(group, 0xffc2ff, 0.73, 0.058, 32, PI * 1.42)]
        return lambda t, *_unused: ability_frame('swap', t, petals)

    def animate_51(group, c):
        frame = luminous(group, construct(T.RingGeometry, 0.64, 0.77, 4), 0xffc9ff)
        glass = luminous(group, construct(T.CircleGeometry, 0.67, 4), 0x9a75ec, Record({'blending': T.NormalBlending}))
        return lambda t, *_unused: ability_frame('mirror', t, frame, glass)

    def animate_52(group, c, r):
        mouths = [ring(group, 0xd5a0ff, 0.78, 0.065), ring(group, 0x8f80ff, 0.98, 0.042), ring(group, 0xffc9f7, 1.16, 0.02)]
        return lambda t, *_unused: ability_frame('tunnel', t, mouths)

    def animate_53(group, c, r):
        walls = construct(T.Group)
        group.add(walls)
        facets = luminous(walls, construct(T.CylinderGeometry, r, r, 2.1, 6, 1, True), 0x8b74dd, Record({'opacity': 0.24}))
        braces = swarm(walls, 6, construct(T.OctahedronGeometry, 0.2, 0), 0xe5bcff, 'prison', r)
        top = ring(walls, 0xf2c6ff, r, 0.046, 6)
        top.rotation.x = PI / 2

        def animate_54(t):
            ability_frame('prison', t, walls, facets, top)
            braces(t)
        return animate_54

    def animate_55(group, c):
        grate = ring(group, c, 0.72, 0.045, 8)
        grate.rotation.x = PI / 2
        bolts = swarm(group, 8, construct(T.BoxGeometry, 0.06, 0.31, 0.06), 0xffc570, 'turret')

        def animate_56(t):
            ability_frame('turret', t, grate)
            bolts(t)
        return animate_56

    def animate_57(group, c):
        plates = swarm(group, 6, construct(T.CircleGeometry, 0.32, 6), 0x91defd, 'guardian')
        return plates

    def animate_58(group, c):
        left = ring(group, 0x9e9cff, 0.66, 0.021, 6)
        right = ring(group, 0xff91e9, 0.81, 0.018, 6)
        left.position.y = right.position.y = 0.71
        return lambda t, *_unused: ability_frame('prism', t, left, right)

    def animate_59(group, c, r):
        geometry = construct(T.PlaneGeometry, 2, 2, 1, 1)
        uniforms = Record({
            'time': Record({'value': 0}),
            'color': Record({'value': construct(T.Color, 0x81d655)}),
        })
        mist = construct(T.Mesh, geometry, construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'vertexShader': """
                varying vec2 v;
                void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
              """, 'fragmentShader': """
                uniform float time;uniform vec3 color;varying vec2 v;
                void main(){
                  vec2 p=2.*v-1.;
                  float curl=sin(p.x*8.+time*18.+p.y*4.)*sin(p.y*10.-time*13.);
                  float mist=(1.-smoothstep(.18,.93,length(p)+curl*.19))*smoothstep(0.,.10,time)*(1.-smoothstep(.78,1.,time));
                  gl_FragColor=vec4(color*(.58+curl*.28),mist*.54);
                }
              """})))
        group.add(mist)
        mist.rotation.x = -PI / 2
        mist.position.y = 0.12
        mist.scale.set(r, r, 1)
        spores = swarm(group, 22, construct(T.IcosahedronGeometry, 0.065, 0), 0xb2ef5b, 'miasma', r)

        def animate_60(t):
            ability_frame('miasma', t, uniforms.time, mist)
            spores(t)
        return animate_60

    def animate_61(group, c, r):
        pool = luminous(group, construct(T.CircleGeometry, 1, 42), 0x60a638, Record({'opacity': 0.5}))
        pool.rotation.x = -PI / 2
        pool.position.y = 0.02
        drops = swarm(group, 22, construct(T.SphereGeometry, 0.093, 7, 5), 0xd5ff54, 'acid', r)

        def animate_62(t):
            ability_frame('acid', t, pool, r)
            drops(t)
        return animate_62

    def animate_63(group, c, r):
        shell = luminous(group, construct(T.IcosahedronGeometry, 1, 1), 0xd5f7ff, Record({'wireframe': True}))
        ticks = swarm(group, 12, construct(T.BoxGeometry, 0.053, 0.45, 0.065), 0xffdc8e, 'stasis', r)

        def animate_64(t):
            ability_frame('stasis', t, shell, r)
            ticks(t)
        return animate_64

    def animate_65(group, c, r):
        hoops = [ring(group, 0xffd285, 1, 0.018), ring(group, 0xd69aff, 1, 0.022), ring(group, 0xffe1ab, 1, 0.019)]
        return lambda t, *_unused: ability_frame('dilation', t, hoops, r)

    def animate_66(group, c, r):
        waves = [ring(group, 0xffeacb, 1, 0.054), ring(group, 0xeeb3ff, 1, 0.032), ring(group, 0xe6dcff, 1, 0.026)]
        return lambda t, *_unused: ability_frame('echo', t, waves, r)

    def animate_67(group, c, r):
        clock = ring(group, 0xffd574, 0.77, 0.039, 12)
        needle = luminous(group, construct(T.ConeGeometry, 0.11, 2.15, 4), 0xfff3cb)
        streaks = swarm(group, 16, construct(T.OctahedronGeometry, 0.13), 0xffe3aa, 'prophecy', r)

        def animate_68(t):
            ability_frame('prophecy', t, clock, needle)
            streaks(t)
        return animate_68

    def animate_69(group, c):
        slit = luminous(group, construct(T.PlaneGeometry, 1, 2.8), 0xe1bdff)
        strips = swarm(group, 12, construct(T.BoxGeometry, 0.028, 0.7, 0.032), 0xcb95ff, 'blink')

        def animate_70(t):
            ability_frame('blink', t, slit)
            strips(t)
        return animate_70

    def animate_71(group, c, r):
        core = luminous(group, construct(T.SphereGeometry, 0.6, 20, 14), 0x180d2d, Record({'blending': T.NormalBlending}))
        core.position.y = 1.15
        disk = ring(group, 0xdb9fff, 1, 0.048, 44)
        matter = swarm(group, 23, construct(T.DodecahedronGeometry, 0.16, 0), 0xc099ff, 'gravity', r)

        def animate_72(t):
            ability_frame('gravity', t, core, disk)
            matter(t)
        return animate_72

    def animate_73(group, c, r):
        front = luminous(group, construct(T.SphereGeometry, 1, 28, 12, 0, TAU, 0, PI / 2), 0xb690ff, Record({'wireframe': True}))
        spokes = swarm(group, 18, construct(T.ConeGeometry, 0.072, 0.72, 4), 0xdfc2ff, 'repulse', r)

        def animate_74(t):
            ability_frame('repulse', t, front, r)
            spokes(t)
        return animate_74

    def animate_75(group, c):
        arch = ring(group, 0xe1b7ff, 0.87, 0.078, 40)
        inside = luminous(group, construct(T.CircleGeometry, 0.8, 28), 0x6b3d9b, Record({'opacity': 0.35}))
        glyph = ring(group, 0xffe2ff, 1, 0.021, 7)

        def animate_76(part):
            part.position.y = 1.01
        sequence_forEach([arch, inside, glyph], animate_76)
        return lambda t, *_unused: ability_frame('gate', t, arch, inside, glyph)
    scenes = Record({
        'tidal': animate_39,
        'quake': animate_41,
        'aurora': lambda group,
        c,
        r,
        *_unused: swarm(group, 24, construct(T.ConeGeometry, 0.14, 1.21, 5), 0xaafcff, 'aurora', r),
        'wyrm': animate_42,
        'beetle': lambda group,
        c,
        *_unused: swarm(group, 14, construct(T.DodecahedronGeometry, 0.17, 0), 0xffc382, 'beetle'),
        'jelly': lambda group,
        c,
        *_unused: swarm(group, 12, construct(T.TorusGeometry, 0.29, 0.021, 6, 21, PI * 1.44), 0x91d5ff, 'jelly'),
        'knight': animate_43,
        'sporemine': animate_44,
        'siphon': lambda group,
        c,
        r,
        *_unused: swarm(group, 22, construct(T.OctahedronGeometry, 0.09), 0xe1ff98, 'siphon', r),
        'plague': lambda group,
        c,
        r,
        *_unused: swarm(group, 25, construct(T.TetrahedronGeometry, 0.115), 0xbad46a, 'plague', r),
        'venomrain': lambda group,
        c,
        r,
        *_unused: swarm(group, 29, construct(T.ConeGeometry, 0.097, 0.52, 5), 0xc6ff4e, 'venomrain', r),
        'sandfall': animate_46,
        'borrow': animate_48,
        'fasttick': lambda group,
        c,
        r,
        *_unused: swarm(group, 18, construct(T.BoxGeometry, 0.084, 0.55, 0.068), 0xc5ffad, 'fasttick', r),
        'afterimage': animate_49,
        'swap': animate_50,
        'mirror': animate_51,
        'tunnel': animate_52,
        'prison': animate_53,
        'turret': animate_55,
        'wolf': lambda group,
        c,
        *_unused: swarm(group, 12, construct(T.ConeGeometry, 0.095, 0.4, 3), 0x7ea6ff, 'wolf'),
        'familiar': lambda group,
        c,
        *_unused: swarm(group, 16, construct(T.OctahedronGeometry, 0.11), 0xa5e7ff, 'familiar'),
        'guardian': animate_57,
        'healer': lambda group,
        c,
        *_unused: swarm(group, 15, construct(T.TorusGeometry, 0.072, 0.014, 4, 10), 0xffdf86, 'healer'),
        'prism': animate_58,
        'venom': lambda group,
        c,
        *_unused: swarm(group, 10, construct(T.ConeGeometry, 0.074, 0.84, 5), 0xbafc56, 'venom'),
        'miasma': animate_59,
        'acid': animate_61,
        'paralytic': lambda group,
        c,
        r,
        *_unused: swarm(group, 15, construct(T.BoxGeometry, 0.048, 0.78, 0.048), 0xd8ff7d, 'paralytic', r),
        'rupture': lambda group,
        c,
        r,
        *_unused: swarm(group, 30, construct(T.TetrahedronGeometry, 0.16), 0xe7ff53, 'rupture', r),
        'stasis': animate_63,
        'rewind': lambda group,
        c,
        r,
        *_unused: swarm(group, 17, construct(T.TorusGeometry, 0.22, 0.024, 5, 18, PI * 1.45), 0xd7e7ff, 'rewind', r),
        'haste': lambda group,
        c,
        *_unused: swarm(group, 18, construct(T.ConeGeometry, 0.08, 0.44, 3), 0xffde83, 'haste'),
        'dilation': animate_65,
        'echo': animate_66,
        'prophecy': animate_67,
        'blink': animate_69,
        'gravity': animate_71,
        'repulse': animate_73,
        'gate': animate_75,
    })
