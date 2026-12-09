"""Layered spatial, storm, and strike animations."""

from math import cos, pi, sin, tau as TAU

from presentation import ease, envelope
from smallmagic_frames import around as hit, opacity, pulse, scatter
from spell_timing import beats


fade = envelope


def impacts(time, form, decay):
    return pulse(time, beats[form], decay)


peak = impacts


def sweep(arc, time, alpha):
    arc.material.uniforms.clock.value = time
    arc.material.uniforms.alpha.value = alpha
    arc.visible = alpha > .008


def base_parallax(t, pair, start, contact, fibers, lens, radius, mark):
    fusion = ease(t, 0.18, 0.78)
    blast = hit(t, 0.83, 0.25)
    for i, sprite in enumerate(pair):
        angle = t * 8 + i * pi
        sprite.position.copy(start).lerp(contact, fusion * 0.66)
        sprite.position.x += cos(angle) * (1 - fusion) * 1.34
        sprite.position.y += sin(angle) * (1 - fusion) * 1.23
        sprite.scale.setScalar(1.2 + fusion * 0.59)
        sprite.material.rotation = angle
        sprite.material.opacity = fade(t, 0.02, 0.18, 0.77, 0.91)
    for i, fiber in enumerate(fibers):
        opacity(fiber, blast * (1 - i * 0.17))
    lens.position.copy(contact)
    lens.scale.setScalar(1.2 + radius * blast)
    lens.material.opacity = blast * 0.93
    mark.scale.setScalar(radius * (0.62 + ease(t, 0.83, 1.18) * 0.85))
    opacity(mark, blast * 0.83)


def base_fractured(t, breaks, radius, snap, crack):
    immediate = hit(t, 0.24, 0.12)
    echo = hit(t, 0.54, 0.24)
    for i, part in enumerate(breaks):
        part.position.set(0, 1.1 + i * 0.14, 0)
        part.rotation.set(0.25 + i * 0.23, t * 0.45 + i * 1.13, t * 2 + i * 0.54)
        part.scale.setScalar(radius * (0.29 + echo * 0.75 + i * 0.12))
        opacity(part, max(immediate * 0.63, echo) * (1 if i == 0 else 0.62))
    snap.position.y = 1.14
    snap.scale.setScalar(0.8 + radius * echo)
    snap.material.opacity = immediate * 0.43 + echo * 0.85
    crack.scale.setScalar(radius * (0.69 + ease(t, 0.54, 0.86) * 0.71))
    opacity(crack, echo * 0.92)


def base_silent(t, shell, radius, seal, stars):
    boundary = fade(t, 0.06, 0.43, 1.94, 2.29)
    snap = hit(t, 2.05, 0.21)
    shell.scale.set(radius * boundary, radius * boundary * 0.62, radius * boundary)
    shell.rotation.y = t * 0.46
    opacity(shell, boundary * 0.63)
    seal.scale.setScalar(radius * (0.68 + 0.46 * boundary))
    opacity(seal, boundary * 0.7 + snap * 0.6)
    for i, star in enumerate(stars):
        a = i * 2.399963 + t * 0.41
        r = radius * (0.27 + i % 5 * 0.12) * boundary
        star.position.set(cos(a) * r, 0.38 + i % 7 * 0.48, sin(a) * r)
        star.scale.setScalar(0.22 + i % 3 * 0.13 + snap * 0.29)
        star.material.rotation = -a
        star.material.opacity = boundary * (0.54 + 0.24 * sin(i + t * 7))


def base_crosscut(t, axes, seal, radius, shards):
    stroke = impacts(t, 'crosscut', 0.13)
    life = fade(t, 0, 0.21, 1.25, 1.77)
    seal.scale.setScalar(radius * 1.2)
    opacity(seal, life * 0.5 + stroke * 0.42)
    for i, blade in enumerate(axes):
        blade.position.y = 0.6 + i * 0.51
        blade.rotation.set(i * 0.18, i * pi / 3 + (0.51 if i % 2 else 0), -0.61 if i % 2 else 0.49)
        blade.scale.set(radius * 1.13, 1.0 + i * 0.22, 1)
        opacity(blade, hit(t, beats['crosscut'][i], 0.19) * 0.95)
    scatter(shards, max(0, t - beats['crosscut'][0]) % 0.32, stroke * 0.75, 4.5, 2.5, radius)


def base_spring(t, threads, line, start, end, knuckles, radius):
    for i, at in enumerate(beats['spring']):
        wind = fade(t, at - 0.12, at - 0.032, at + 0.014, at + 0.14)
        fraction = ease(t, at - 0.14, at)
        opacity(threads[i], wind * 0.73)
        line.copy(start).lerp(end, fraction)
        line.x += sin(fraction * pi) * (i - 2) * 0.48
        knuckles[i].position.copy(line)
        knuckles[i].scale.setScalar(0.57 + i * 0.13 + hit(t, at, 0.13) * radius * 0.28)
        knuckles[i].material.opacity = wind * 0.7 + hit(t, at, 0.1) * 0.28


def base_triplet(t, mist, radius, blade):
    stroke = impacts(t, 'triplet', 0.15)
    opacity(mist, stroke * 0.72)
    mist.scale.setScalar(radius * (1.5 + stroke))
    for i, at in enumerate(beats['triplet']):
        fly = ease(t, at - 0.12, at + 0.35)
        blade[i].position.set((i - 1) * fly * 2.7, 0.8 + i * 0.3, 1.25 + fly * (9.8 if i == 1 else 7.2))
        blade[i].scale.set(1.4 + fly * 2.6, 1.0 + fly * 0.67, 1)
        blade[i].rotation.set(0.26, (i - 1) * 0.22, (i - 1) * 0.65 + 0.47 - fly * 0.51)
        opacity(blade[i], fade(t, at - 0.1, at, at + 0.1, at + 0.33) * 0.99)


def base_cloud(t, banks, radius, bolts, strike):
    life = fade(t, 0.03, 0.38, 1.21, 1.65)
    flashes = impacts(t, 'cloud', 0.17)
    for i, cloud in enumerate(banks):
        a = i * 2.4 + t * 0.38
        cloud.position.set(cos(a) * radius * 0.42, 4.9 + i % 3 * 0.24, sin(a) * radius * 0.42)
        cloud.scale.set(radius * 1.19, radius * 0.53, 1)
        cloud.material.rotation = a
        cloud.material.opacity = life * (0.37 + flashes * 0.34)
    for i, bolt in enumerate(bolts):
        opacity(bolt, hit(t, beats['cloud'][i], 0.13))
    strike.scale.setScalar(radius * (0.61 + flashes * 0.42))
    opacity(strike, flashes * 0.91)


def base_heel(t, splash, heels, radius, turn, flare, embers):
    first = hit(t, 0.27, 0.16)
    last = hit(t, 0.6, 0.24)
    spin = ease(t, 0.15, 0.55)
    splash.scale.setScalar(radius * (0.69 + spin * 0.57))
    splash.rotation.z = t * 3.7
    opacity(splash, first * 0.89 + last * 0.66)
    for i, heel in enumerate(heels):
        heel.position.y = 0.67 + i * 0.46
        heel.scale.set(radius * (0.7 + i * 0.25), 1.0, 1)
        heel.rotation.set(-0.3 + i * 0.31, turn + spin * 4.12 + i * 0.45, 0.58 - i * 1.05)
        opacity(heel, (last if i else first) * 0.99)
    flare.position.y = 0.72 + last * 0.61
    flare.scale.set(radius * 1.13, 2.1 + last, 1)
    flare.material.opacity = last * 0.71
    scatter(embers, max(0, t - 0.27), max(first, last), 3.8, 3.0, radius)


def accent_parallax(t, aim, start, end, line, spun, radius):
    lift = ease(t, 0.03, 0.42)
    meet = ease(t, 0.41, 0.83)
    strike = hit(t, 0.83, 0.2)
    along = lift * 0.53 + meet * 0.38
    a = t * 6
    aim.copy(start).lerp(end, along)
    line.position.copy(aim)
    line.scale.setScalar(0.39 + meet * 2.2 + strike * 0.91)
    line.material.opacity = envelope(t, 0.14, 0.32, 0.88, 1.29) * 0.81
    for i, part in enumerate(spun):
        phase = i / 12
        radiusNow = radius * (0.11 + 0.62 * (1 - meet)) * (0.41 + phase * 0.61)
        part.position.copy(aim)
        part.position.x += sin(a + i * 2.4) * radiusNow
        part.position.y += cos(a + i * 2.4) * radiusNow
        part.position.z += (phase - 0.5) * radiusNow
        part.scale.set(0.32, 0.74, 1)
        part.material.rotation = a + i * 0.39
        part.material.opacity = envelope(t, 0.05, 0.29, 0.88, 1.37) * (0.35 + strike * 0.45)


def accent_fractured(t, back, hot, radius, bloom):
    after = hit(t, 0.54, 0.16)
    first = hit(t, 0.24, 0.08)
    force = max(first * 0.34, after)
    for layer_index, arcs in enumerate([back, hot]):
        for i, arc in enumerate(arcs):
            a = i * TAU / len(arcs) + t * 0.52
            arc.position.set(sin(a) * 0.22, 1.08, cos(a) * 0.21)
            arc.rotation.set(a * 0.66, a, 0.66 + i * 0.35)
            arc.scale.set(1.4, radius * (0.46 + i % 3 * 0.35) * (1 + force * 0.32), 1.4)
            arc.material.opacity = force * (0.81 if layer_index else 0.94)
    bloom.position.y = 1.06
    bloom.scale.setScalar(1.18 + after * 2.5)
    bloom.material.opacity = 0.74 * after


def accent_silent(t, knots, layers, radius):
    night = envelope(t, 0.14, 0.45, 1.92, 2.35)
    for entry in knots:
        item, a, seed = (entry.item, entry.a, entry.seed)
        distance = radius * (0.36 + seed * 0.57)
        item.position.set(sin(a + t * 0.48) * distance, 0.5 + seed * 3.75, cos(a + t * 0.48) * distance)
        item.scale.setScalar(0.11 + seed * 0.52)
        item.material.opacity = night * (0.32 + 0.65 * seed)
    for i, layer in enumerate(layers):
        layer.position.y = 0.23 + i * 0.83
        layer.scale.setScalar(radius * (0.6 + i * 0.12))
        layer.rotation.y = t * (-0.81 if i % 2 else 0.35) + i * 1.8
        sweep(layer, t, night * (0.36 + i * 0.17))


def accent_crosscut(t, traces, radius):
    for i, arc in enumerate(traces):
        at = beats['crosscut'][i]
        spread = ease(t, at - 0.07, at + 0.26)
        arc.position.set(0, 0.85 + i * 0.38, 0)
        arc.rotation.x = -0.62 + i * 0.37
        arc.rotation.y = i * 1.37 + t * 0.25
        arc.scale.setScalar(radius * (0.49 + spread * 0.66))
        sweep(arc, t, envelope(t, at - 0.055, at, at + 0.044, at + 0.31) * 0.86)


def accent_spring(t, aim, origin, target, hand, plates, smoke, radius):
    punches = beats['spring']
    next_index = next((index for index, at in enumerate(punches) if t < at + 0.09), -1)
    i = 4 if next_index == -1 else next_index
    at = punches[i]
    stretch = ease(t, at - 0.11, at)
    force = envelope(t, at - 0.13, at - 0.066, at + 0.035, at + 0.12)
    aim.copy(origin).lerp(target, stretch)
    aim.x += sin(stretch * pi) * (i - 2) * 0.78
    hand.position.copy(aim)
    hand.rotation.set(0.15 + stretch * 0.24, -0.7 + i * 0.31, 0.2 + i * 0.16)
    hand.scale.setScalar((1.66 if i == 4 else 0.79 + i * 0.11) * (0.72 + stretch * 0.43))
    for part in plates:
        opacity(part, force * 0.79)
    scatter(smoke, max(0, t - at), peak(t, 'spring', 0.13) * 0.74, 2.2, 1.7, radius)


def accent_triplet(t, ribbons):
    for i, arc in enumerate(ribbons):
        at = beats['triplet'][i]
        reach = ease(t, at - 0.09, at + 0.27)
        arc.position.set((i - 1) * reach * 1.84, 1.0 + i * 0.42, reach * (8.25 if i == 1 else 6.15))
        arc.scale.setScalar(0.71 + reach * 2.68)
        arc.rotation.x = 0.27 + i * 0.19
        arc.rotation.y = (i - 1) * 0.21
        sweep(arc, t, envelope(t, at - 0.09, at + 0.02, at + 0.11, at + 0.39))


def accent_cloud(t, branching, radius, roll, fog):
    build = envelope(t, 0.12, 0.56, 1.27, 1.69)
    charge = peak(t, 'cloud', 0.13)
    for i, bolt in enumerate(branching):
        a = i * 2.4
        bolt.position.set(sin(a) * radius * 0.24, 0.07, cos(a) * radius * 0.26)
        bolt.rotation.set(sin(a) * 0.17, a, cos(a) * 0.21)
        bolt.scale.set(1.43, 4.4 + i % 3 * 0.42, 1.31)
        bolt.material.opacity = charge * (0.32 + 0.65 * sin(t * 71 + i) ** 2)
    roll.scale.setScalar(radius * 1.2)
    opacity(roll, build * 0.36 + charge * 0.68)
    scatter(fog, max(0, t - 0.64), charge * 0.59, 3.2, 2.2, radius)


def accent_heel(t, trail, start, side, radius, embers):
    steps = [0.27, 0.6]
    for i, arc in enumerate(trail):
        at = steps[i]
        step = ease(t, at - 0.076, at + 0.25)
        arc.position.copy(start).multiplyScalar(1 - step if i else 1)
        arc.position.y = 0.7 + i * 0.52
        arc.rotation.y = side + step * 3.4 + i * 0.22
        arc.rotation.x = 0.3 + i * 0.44
        arc.scale.setScalar(radius * (0.79 + step * 0.43))
        sweep(arc, t, envelope(t, at - 0.082, at + 0.018, at + 0.077, at + 0.32))
    scatter(embers, max(0, t - 0.27), peak(t, 'heel', 0.2) * 0.68, 4.25, 2.3, radius)


FRAMES = {
    'base_parallax': base_parallax,
    'base_fractured': base_fractured,
    'base_silent': base_silent,
    'base_crosscut': base_crosscut,
    'base_spring': base_spring,
    'base_triplet': base_triplet,
    'base_cloud': base_cloud,
    'base_heel': base_heel,
    'accent_parallax': accent_parallax,
    'accent_fractured': accent_fractured,
    'accent_silent': accent_silent,
    'accent_crosscut': accent_crosscut,
    'accent_spring': accent_spring,
    'accent_triplet': accent_triplet,
    'accent_cloud': accent_cloud,
    'accent_heel': accent_heel,
}


def otherworld_frame(kind, *args):
    FRAMES[kind](*args)
