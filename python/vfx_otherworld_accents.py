"""Otherworld accents spell geometry and animation."""
from vfx_bridge import (
    Record, array_from, atan2, call_optional, construct, cos, get, integer, invoke,
    loop_range, pi, random, remainder, sequence_map, sin,
)
from otherworld_frames import otherworld_frame

def bolts(group, color, arms, count):
    seed = 113

    def random():
        nonlocal seed
        seed = seed * 1664525 + 1013904223 & 0xffffffff
        return seed / 4294967296

    def animate_21(_, i):

        def animate_22(_, n):
            f = n / 12
            side = (random() - 0.5) * sin(f * pi)
            return construct(T.Vector3, side * (1 + arms * 0.11), f, side * 0.7)
        points = array_from(Record({'length': 13}), animate_22)
        material = construct(T.MeshBasicMaterial, Record({'color': color, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'toneMapped': False, 'blending': T.NormalBlending if remainder(i, 4) == 0 else T.AdditiveBlending}))
        tube = construct(T.Mesh, construct(T.TubeGeometry, construct(T.CatmullRomCurve3, points), 26, 0.009 + remainder(i, 3) * 0.009, 5, False), material)
        group.add(tube)
        return tube
    return array_from(Record({'length': count}), animate_21)

def cut(group, color, start, end, roll):
    path = []
    for i in loop_range(0, integer(32) + 1):
        f = i / 32
        a = start + (end - start) * f
        path.extend((Record({'a': a, 'w': sin(pi * f) ** 0.71 * (0.095 + 0.28 * f)}),))
    positions = []
    uvs = []
    indices = []
    for _entry in enumerate(path):
        _value_23 = _entry
        i = get(_value_23, 0)
        _value_24 = get(_value_23, 1)
        a = get(_value_24, 'a')
        w = get(_value_24, 'w')
        for side in [-1, 1]:
            r = 1 + side * w
            positions.extend((sin(a) * r, 0, cos(a) * r))
            uvs.extend((i / 32, 1 if side == 1 else 0))
        if i > 0:
            n = i * 2
            indices.extend((n - 2, n - 1, n, n - 1, n + 1, n))
    geometry = construct(T.BufferGeometry)
    geometry.setAttribute('position', construct(T.Float32BufferAttribute, positions, 3))
    geometry.setAttribute('uv', construct(T.Float32BufferAttribute, uvs, 2))
    invoke(geometry.setIndex, indices)
    material = construct(T.ShaderMaterial, Record({'uniforms': Record({'color': Record({'value': construct(T.Color, color)}), 'clock': Record({'value': 0}), 'alpha': Record({'value': 0})}), 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'toneMapped': False, 'blending': T.AdditiveBlending, 'vertexShader': 'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'fragmentShader': """
          varying vec2 tex;
          uniform vec3 color;uniform float clock,alpha;
          void main(){
            float oblique=tex.y+.10*sin(tex.x*58.-clock*28.);
            float edge=exp(-abs(oblique-.86)*39.);
            float bright=exp(-abs(oblique-.71)*16.);
            float filaments=pow(.5+.5*sin(tex.x*88.+tex.y*25.-clock*20.),7.);
            float puff=exp(-abs(tex.y-.57)*6.);
            vec3 tint=mix(color,vec3(1.,.96,.87),clamp(edge*.96+bright*.45,0.,1.));
            float cut=clamp((edge+bright*.64+puff*.27+filaments*puff*.39)*alpha,0.,.98);
            gl_FragColor=vec4(tint,cut);
            #include <colorspace_fragment>
          }"""}))
    object = construct(T.Mesh, geometry, material)
    object.rotation.z = roll
    group.add(object)
    return object

def otherworldAccent(fx, form):
    return call_optional(accents.get(form), fx)

def configure(dependencies):
    global T, beats, TAU, accents
    T = dependencies.T
    beats = dependencies.beats
    TAU = pi * 2

    def animate_11(fx):
        _value_12 = fx
        origin = get(_value_12, 'origin')
        radius = get(_value_12, 'radius')
        group = get(_value_12, 'group')
        glow = get(_value_12, 'glow')
        start = origin.clone().setY(max(1.3, origin.y))
        end = construct(T.Vector3, 0, 1, 0)
        line = glow('flash', 0xcbb5ff)
        spun = array_from(Record({'length': 12}), lambda _, i, *_unused: glow('magic' if remainder(i, 2) else 'trace', 0x9e8cff if remainder(i, 3) else 0xfa7fa8))
        aim = construct(T.Vector3)
        return lambda t, *_unused: otherworld_frame('accent_parallax', t, aim, start, end, line, spun, fx.radius)

    def animate_13(fx):
        back = bolts(fx.group, 0x180b1b, 8, 6)
        hot = bolts(fx.group, 0xff426f, 8, 8)
        bloom = fx.glow('flash', 0xffb4c1)
        return lambda t, *_unused: otherworld_frame('accent_fractured', t, back, hot, fx.radius, bloom)

    def animate_14(fx):
        knots = fx.embers(29, 'magic')
        layers = array_from(Record({'length': 3}), lambda _, i, *_unused: cut(fx.group, 0x96bcfa if remainder(i, 2) else 0xa4f4f7, -2.8, 2.8, i * 0.29))
        return lambda t, *_unused: otherworld_frame('accent_silent', t, knots, layers, fx.radius)

    def animate_15(fx):
        traces = sequence_map(beats.crosscut, lambda _, i, *_unused: cut(fx.group, 0xe998b6 if remainder(i, 2) else 0xff446e, -1.1, 1.65, -0.95 + i * 0.62))
        return lambda t, *_unused: otherworld_frame('accent_crosscut', t, traces, fx.radius)

    def animate_16(fx):
        hand = construct(T.Group)
        fx.group.add(hand)
        stone = construct(T.IcosahedronGeometry, 1, 1)

        def animate_17(_, i):
            item = fx.paint(hand, stone, 3, 0xffbc83 if i else 0xff8359)
            item.position.set((i - 2.5) * 0.25 if i else 0, 0.1 if i else -0.2, 0.15 if i else 0)
            item.scale.set(0.2 if i else 0.63, 0.23 if i else 0.34, 0.32 if i else 0.42)
            return item
        plates = array_from(Record({'length': 5}), animate_17)
        smoke = fx.embers(12, 'trace')
        target = construct(T.Vector3, 0, 1.04, 0)
        aim = construct(T.Vector3)
        return lambda t, *_unused: otherworld_frame('accent_spring', t, aim, fx.origin, target, hand, plates, smoke, fx.radius)

    def animate_18(fx):
        pivot = construct(T.Group)
        fx.group.add(pivot)
        pivot.position.copy(fx.origin).setY(0)
        pivot.rotation.y = atan2(-fx.origin.x, -fx.origin.z)
        ribbons = sequence_map(beats.triplet, lambda _, i, *_unused: cut(pivot, 0xadf9b8 if i == 1 else 0x54dda6, -1.25, 1.25, (i - 1) * 0.96))
        return lambda t, *_unused: otherworld_frame('accent_triplet', t, ribbons)

    def animate_19(fx):
        branching = bolts(fx.group, 0xc6edff, 7, 9)
        roll = fx.floor(2, 0x7a8bff)
        fog = fx.embers(14, 'smoke')
        return lambda t, *_unused: otherworld_frame('accent_cloud', t, branching, fx.radius, roll, fog)

    def animate_20(fx):
        side = atan2(fx.origin.x, fx.origin.z)
        start = fx.origin.clone().setY(0.09)
        trail = [cut(fx.group, 0xff7130, -2.24, 2.1, -0.15), cut(fx.group, 0xffa343, -1.23, 1.45, 0.64)]
        embers = fx.embers(18, 'flame')
        return lambda t, *_unused: otherworld_frame('accent_heel', t, trail, start, side, fx.radius, embers)
    accents = Record({
        'parallax': animate_11,
        'fractured': animate_13,
        'silent': animate_14,
        'crosscut': animate_15,
        'spring': animate_16,
        'triplet': animate_18,
        'cloud': animate_19,
        'heel': animate_20,
    })
