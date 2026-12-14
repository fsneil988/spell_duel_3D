"""Otherworld scenes spell geometry and animation."""
from vfx_bridge import (
    Record, array_from, atan2, construct, floor, get, invoke, loop_range, pi, remainder,
    sequence_map, sin,
)
from otherworld_frames import otherworld_frame

def trajectory(fx, from_, to, color, width, bend=0):
    offset = to.clone().sub(from_).setY(0).normalize()
    side = construct(T.Vector3, offset.z, 0, -offset.x)

    def animate_35(_, i):
        p = i / 11
        return from_.clone().lerp(to, p).addScaledVector(side, sin(p * pi) * bend)
    points = array_from(Record({'length': 12}), animate_35)
    return invoke(fx.link, points, width, color)

def otherworld_scene(form, stage):
    return otherworldScenes[form](stage)

def configure(dependencies):
    global T, beats, otherworldScenes
    T = dependencies.T
    beats = dependencies.beats

    def animate_18(fx):
        _value_19 = fx
        origin = get(_value_19, 'origin')
        glow = get(_value_19, 'glow')
        floor = get(_value_19, 'floor')
        radius = get(_value_19, 'radius')
        pair = [glow('twirl', 0x67bfff), glow('twirl', 0xff5e8c)]
        contact = construct(T.Vector3, 0, 0.8, 0)
        start = origin.clone().setY(max(1.3, origin.y))
        fibers = [trajectory(fx, start, contact, 0xac87ff, 0.25, 0.36), trajectory(fx, start, contact, 0xffddff, 0.105, -0.19), trajectory(fx, start, contact, 0x84aaff, 0.077, -0.55)]
        lens = glow('flash', 0xe9b2ff)
        mark = floor(4)
        return lambda t, *_unused: otherworld_frame('base_parallax', t, pair, start, contact, fibers, lens, fx.radius, mark)

    def animate_20(fx):
        _value_21 = fx
        plane = get(_value_21, 'plane')
        glow = get(_value_21, 'glow')
        floor = get(_value_21, 'floor')
        radius = get(_value_21, 'radius')
        breaks = array_from(Record({'length': 3}), lambda _, i, *_unused: plane(4, 0xff4977 if i else 0xffe0e9))
        snap = glow('spark', 0xff5985)
        crack = floor(4, 0xff4269)
        return lambda t, *_unused: otherworld_frame('base_fractured', t, breaks, fx.radius, snap, crack)

    def animate_22(fx):
        _value_23 = fx
        group = get(_value_23, 'group')
        paint = get(_value_23, 'paint')
        floor = get(_value_23, 'floor')
        glow = get(_value_23, 'glow')
        radius = get(_value_23, 'radius')
        shell = paint(group, construct(T.SphereGeometry, 1, 45, 22, 0, pi * 2, 0, pi / 2), 3, 0x96a9ff)
        seal = floor(0, 0xb594ff)
        stars = array_from(Record({'length': 18}), lambda _, i, *_unused: glow('magic' if remainder(i, 3) else 'flash', 0xbbaaff if remainder(i, 2) else 0xb7ecff))
        return lambda t, *_unused: otherworld_frame('base_silent', t, shell, fx.radius, seal, stars)

    def animate_24(fx):
        _value_25 = fx
        plane = get(_value_25, 'plane')
        floor = get(_value_25, 'floor')
        radius = get(_value_25, 'radius')
        glow = get(_value_25, 'glow')
        axes = array_from(Record({'length': 4}), lambda _, i, *_unused: plane(1, 0xff5a83 if remainder(i, 2) else 0xff99b3))
        seal = floor(4, 0xfc497a)
        shards = fx.embers(13, 'spark')
        return lambda t, *_unused: otherworld_frame('base_crosscut', t, axes, seal, fx.radius, shards)

    def animate_26(fx):
        _value_27 = fx
        origin = get(_value_27, 'origin')
        glow = get(_value_27, 'glow')
        radius = get(_value_27, 'radius')
        start = origin.clone().setY(max(0.9, origin.y))
        end = construct(T.Vector3, 0, 1.1, 0)
        threads = sequence_map(beats.spring, lambda _, i, *_unused: trajectory(fx, start, end, 0xffb285, 0.08 + i * 0.025, (i - 2) * 0.53))
        knuckles = sequence_map(beats.spring, lambda _, i, *_unused: glow('flash' if i == 4 else 'spark', 0xff9365 if remainder(i, 2) else 0xffd298))
        line = construct(T.Vector3)
        return lambda t, *_unused: otherworld_frame('base_spring', t, threads, line, start, end, knuckles, fx.radius)

    def animate_28(fx):
        _value_29 = fx
        plane = get(_value_29, 'plane')
        floor = get(_value_29, 'floor')
        origin = get(_value_29, 'origin')
        radius = get(_value_29, 'radius')
        group = get(_value_29, 'group')
        root = construct(T.Group)
        group.add(root)
        root.position.copy(origin)
        root.position.y = 0
        root.rotation.y = atan2(-origin.x, -origin.z)
        blade = sequence_map(beats.triplet, lambda _, i, *_unused: plane(1, 0xb2ffe0 if i == 1 else 0x52e6a6, root))
        mist = floor(0, 0x74ead3)
        return lambda t, *_unused: otherworld_frame('base_triplet', t, mist, fx.radius, blade)

    def animate_30(fx):
        _value_31 = fx
        glow = get(_value_31, 'glow')
        floor = get(_value_31, 'floor')
        link = get(_value_31, 'link')
        radius = get(_value_31, 'radius')
        banks = array_from(Record({'length': 6}), lambda _, i, *_unused: glow('smoke' if remainder(i, 2) else 'twirl', 0x5152a6 if remainder(i, 2) else 0x7aa8ec))

        def bolt(index):
            points = [construct(T.Vector3, (index - 1) * 1.04 + sin(index + row * 2.52) * 0.35, (1 - row / 10) * 5, sin(row * 2.13) * 0.35) for row in loop_range(11)]
            return invoke(link, points, 0.081 + index * 0.018, 0x93a9ff if index else 0xd1f2ff)
        bolts = [bolt(index) for index in loop_range(len(beats.cloud))]
        strike = floor(4, 0x98c6ff)
        return lambda t, *_unused: otherworld_frame('base_cloud', t, banks, fx.radius, bolts, strike)

    def animate_33(fx):
        _value_34 = fx
        origin = get(_value_34, 'origin')
        glow = get(_value_34, 'glow')
        floor = get(_value_34, 'floor')
        plane = get(_value_34, 'plane')
        radius = get(_value_34, 'radius')
        splash = floor(0, 0xff963e)
        heels = [plane(1, 0xff773b), plane(1, 0xffbf67)]
        flare = glow('flame', 0xff8143)
        embers = fx.embers(14, 'spark')
        turn = atan2(origin.x, origin.z)
        return lambda t, *_unused: otherworld_frame('base_heel', t, splash, heels, fx.radius, turn, flare, embers)
    otherworldScenes = Record({
        'parallax': animate_18,
        'fractured': animate_20,
        'silent': animate_22,
        'crosscut': animate_24,
        'spring': animate_26,
        'triplet': animate_28,
        'cloud': animate_30,
        'heel': animate_33,
    })
