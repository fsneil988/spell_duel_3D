"""Choreography of the layered Small Magic effects."""

from math import atan2, cos, exp, floor, pi, sin, tau as TAU

from presentation import ease, envelope
from spell_timing import beats


def opacity(item, power):
    item.material.uniforms.strength.value = power
    item.visible = power > .003


def around(time, hit, fall=.18):
    return 0 if time < hit else exp(-(time - hit) / fall)


def pulse(time, cues, fall):
    return max((around(time, hit, fall) for hit in cues), default=0)


def scatter(particles, time, amplitude, speed, lift, radius):
    for particle in particles:
        item, angle, seed = particle.item, particle.a + time * speed, particle.seed
        distance = radius * (.11 + seed * .67) * min(1.42, time * 2.6)
        height = .15 + lift * max(0, (1.3 + seed) * time - time * time * 1.8)
        item.position.set(cos(angle) * distance, height, sin(angle) * distance)
        item.scale.setScalar(radius * (.13 + seed * .13))
        item.material.rotation = angle
        item.material.opacity = amplitude * (.44 + seed * .53)


def ember(t, flame, core, origin, burn, radius, after, sparks):
    flight = ease(t, 0, 0.3)
    flame.position.copy(origin).multiplyScalar(1 - flight)
    flame.position.y += sin(flight * pi) * 0.52
    flame.scale.set(1 + flight * 0.7, 1.5 + flight, 1)
    flame.material.rotation = -0.65
    flame.material.opacity = envelope(t, 0, 0.07, 0.25, 0.38)
    core.position.copy(flame.position)
    core.scale.setScalar(0.78 + flight * 0.57)
    hit = pulse(t, beats['ember'], 0.12)
    core.material.opacity = flame.material.opacity * 0.85 + hit * 0.35
    burn.scale.setScalar(radius * (0.48 + 0.24 * ease(t, 0.3, 0.75)))
    opacity(burn, envelope(t, 0.28, 0.38, 1.2, 1.72) * (0.41 + hit * 0.64))
    after.position.y = 0.54 + t * 0.39
    after.scale.setScalar(radius * 1.45)
    after.material.opacity = envelope(t, 0.31, 0.45, 0.93, 1.67) * 0.52
    scatter(sparks, max(0, t - 0.3), envelope(t, 0.29, 0.34, 0.56, 1.12), 1.9, 2.0, radius)


def bloom(t, seal, radius, flora):
    life = envelope(t, 0.03, 0.44, 2.72, 3.17)
    healing = pulse(t, beats['bloom'], 0.25)
    seal.scale.setScalar(radius * 1.18)
    opacity(seal, life * (0.56 + healing * 0.4))
    seal.rotation.z = t * 0.29
    for entry in flora:
        base, stem, petal, i = (entry.base, entry.stem, entry.petal, entry.i)
        grow = ease(t, i * 0.036, 0.36 + i * 0.036)
        base.scale.setScalar(0.16 + grow * 0.91)
        base.rotation.z = 0.17 * sin(t * 2.3 + i)
        opacity(stem, life * grow * 0.84)
        petal.scale.setScalar(0.4 + healing * 0.4)
        petal.material.opacity = life * grow * (0.54 + healing * 0.42)


def well(t, halo, origin, radius, hollow, basin, flecks, rupture):
    swell = envelope(t, 0.04, 0.34, 1.43, 1.76)
    last = around(t, 1.58, 0.18)
    halo.position.y = radius * 0.37
    halo.rotation.y = atan2(origin.x, origin.z)
    halo.rotation.z = t * 1.7
    halo.scale.setScalar(radius * (0.49 + swell * 0.27))
    opacity(halo, swell * 0.93)
    hollow.position.copy(halo.position)
    hollow.scale.setScalar(0.02 + swell * radius * 0.23)
    hollow.visible = swell > 0.015
    basin.scale.setScalar(radius * (0.89 + last * 0.44))
    opacity(basin, swell * 0.65 + last * 0.65)
    for entry in flecks:
        item, a, seed = (entry.item, entry.a, entry.seed)
        phase = (t * 1.55 + seed) % 1
        r = radius * phase * (1 - last * 0.2)
        item.position.set(cos(a + t * 5) * r, 0.19 + (1 - phase) * radius * 0.47, sin(a + t * 5) * r)
        item.scale.set(0.41, 0.93, 1)
        item.material.rotation = a + t * 5
        item.material.opacity = swell * (1 - phase) * 0.86
    rupture.position.y = 0.46
    rupture.scale.setScalar(radius * (0.62 + last * 0.63))
    rupture.material.opacity = last * 0.87


def funnel(t, spirals, foot, radius, mist):
    life = envelope(t, 0.03, 0.29, 2.13, 2.43)
    strike = pulse(t, beats['funnel'], 0.13)
    for i, spiral in enumerate(spirals):
        spiral.rotation.y = t * (4.5 + i * 0.29)
        spiral.scale.set(0.7 + life * 0.26, 0.44 + life * 0.6, 0.7 + life * 0.26)
        opacity(spiral, life * (0.48 + strike * 0.28))
    foot.scale.setScalar(radius * 1.24)
    foot.rotation.z = -t * 2.8
    opacity(foot, life * 0.76)
    mist.position.y = radius * 0.77
    mist.scale.set(radius * 2.3, radius * 3.9, 1)
    mist.material.rotation = t * 0.29
    mist.material.opacity = life * 0.49


def clock(t, dial, radius, hand, ticks, ghosts):
    life = envelope(t, 0, 0.2, 1.72, 2.03)
    rewind = ease(t, 1.14, 1.57)
    dial.scale.setScalar(radius * 1.14)
    dial.rotation.z = 0.44 * t - TAU * rewind
    opacity(dial, life * 0.85)
    hand.rotation.y = 0.4 - 4.7 * rewind
    opacity(hand, life)
    for i, tick in enumerate(ticks):
        opacity(tick, life * (0.42 + 0.53 * ease(t, i * 0.027, i * 0.027 + 0.13)))
    for i, part in enumerate(ghosts):
        a = i * 2.1 + hand.rotation.y
        part.position.set(radius * 0.51 * sin(a), 0.46 + i * 0.26, radius * 0.51 * cos(a))
        part.scale.set(0.48, 1.05, 1)
        part.material.rotation = -a
        part.material.opacity = life * rewind * 0.68


def blade(t, cut, edge, halo, trace, radius):
    strike = envelope(t, 0.12, 0.25, 0.33, 0.68)
    cut.rotation.z = 0.25 - t * 0.51
    opacity(edge, strike * 0.94)
    opacity(halo, strike * 0.52)
    trace.scale.set(radius * 2.8, radius * 1.9, 1)
    trace.material.opacity = strike * 0.5
    trace.material.rotation = 0.42 - t * 0.67


def dome(t, roof, radius, boundary, cuts):
    life = envelope(t, 0.09, 0.38, 2.55, 2.79)
    stroke = pulse(t, beats['dome'], 0.12)
    roof.scale.set(radius * (0.21 + 0.76 * life), radius * (0.36 + 0.43 * life), radius * (0.21 + 0.76 * life))
    roof.rotation.y = t * 0.45
    opacity(roof, life * (0.38 + stroke * 0.38))
    boundary.scale.setScalar(radius * 1.2)
    opacity(boundary, life * 0.85)
    for i, cut in enumerate(cuts):
        cut.position.y = 1.08 + i * 0.43
        cut.rotation.set(0.2 + i * 0.28, t * 1.5 + i * 1.13, -0.45 + i * 0.44)
        cut.scale.set(radius, 1.08 + i * 0.26, 1)
        opacity(cut, stroke * life * (0.72 - i * 0.13))


def weight(t, rings, radius, beam, flash):
    strike = pulse(t, beats['weight'], 0.14)
    for i, ring in enumerate(rings):
        hit = beats['weight'][i]
        down = ease(t, hit - 0.28, hit)
        ring.position.y = 0.08 + (1 - down) * (2.5 + i * 0.73)
        ring.scale.setScalar(radius * (0.61 + down * 0.36))
        opacity(ring, envelope(t, hit - 0.34, hit - 0.19, hit, hit + 0.26))
    beam.rotation.y = t * 0.43
    opacity(beam, strike * 0.73)
    flash.position.y = 0.31
    flash.scale.setScalar(radius * 1.55)
    flash.material.opacity = strike * 0.59


def giant(t, sentinel, head, helm, chest, hammer, joints, head_flare, impact, radius):
    assemble = envelope(t, 0.03, 0.67, 1.43, 2.21)
    stroke = ease(t, 0.98, 1.32)
    blast = around(t, 1.32, 0.3)
    sentinel.scale.set(0.6 + assemble * 0.41, 0.4 + assemble * 0.56, 0.71 + assemble * 0.26)
    sentinel.rotation.x = stroke * 0.29
    for component in (head, helm, chest, hammer):
        opacity(component, assemble * 0.86)
    for entry in joints:
        arm, sleeve, greave = (entry.arm, entry.sleeve, entry.greave)
        arm.rotation.x = -ease(t, 0.4, 0.98) * 1.42 + stroke * 2.38
        opacity(sleeve, assemble * 0.79)
        opacity(greave, assemble * 0.54)
    head_flare.position.set(0, 4.1 * assemble, 0)
    head_flare.scale.setScalar(1.45 + blast * 2.9)
    head_flare.material.opacity = assemble * 0.53 + blast * 0.38
    impact.scale.setScalar(radius * (0.78 + ease(t, 1.32, 1.72) * 0.68))
    opacity(impact, blast * 0.92)


def ward(t, shield, radius, circuit, sparks):
    life = envelope(t, 0.02, 0.3, 1.79, 2.01)
    shield.position.y = 1.37
    shield.rotation.y = t * 0.58
    shield.scale.set(radius * 0.63 * life, 1.49 * life, radius * 0.63 * life)
    opacity(shield, life * (0.55 + 0.18 * sin(t * 8)))
    circuit.scale.setScalar(radius * 0.89)
    opacity(circuit, life * 0.69)
    for i, s in enumerate(sparks):
        a = i * TAU / 8 + t * 1.9
        s.position.set(cos(a) * radius * 0.58, 1.25 + 0.72 * sin(a * 2), sin(a) * radius * 0.58)
        s.scale.setScalar(0.37 + 0.09 * sin(a))
        s.material.opacity = life * 0.66


def dive(t, bird, origin, radius, streak, shock):
    flight = ease(t, 0.35, 0.94)
    bird.position.copy(origin).multiplyScalar(1 - flight)
    bird.position.y += (1 - flight) * 6.3
    bird.scale.set(radius * 0.59, 1.36, 1)
    bird.rotation.z = -0.42 + flight * 0.49
    opacity(bird, envelope(t, 0.25, 0.4, 0.93, 1.08))
    streak.position.copy(bird.position)
    streak.position.y += 1.45
    streak.scale.set(1.18, 5.4, 1)
    streak.material.rotation = -0.42 + flight * 0.29
    streak.material.opacity = envelope(t, 0.39, 0.54, 0.93, 1.13) * 0.89
    hit = around(t, 0.94, 0.33)
    shock.scale.setScalar(radius * (0.43 + ease(t, 0.94, 1.33) * 0.99))
    opacity(shock, hit * 0.93)


def cone(t, key, cold, sheets, radius, flecks):
    travel = ease(t, 0.04, 0.63)
    force = pulse(t, beats[key], 0.22 if cold else 0.25)
    life = envelope(t, 0.03, 0.2, 0.94 if cold else 0.53, 1.25 if cold else 0.85)
    for i, sheet in enumerate(sheets):
        sheet.position.set((i - 1) * 0.31, 0.53 + i * 0.15, radius * (0.25 + travel * 0.25))
        sheet.rotation.set(-1.12 + i * 0.24, 0, i * 0.16 - 0.18)
        sheet.scale.set(radius * (0.37 + travel * 0.31), radius * 0.52, 1)
        opacity(sheet, life * (0.47 + force * 0.52))
    for i, item in enumerate(flecks):
        f = (t * (2.6 if cold else 2.2) + i / len(flecks)) % 1
        item.position.set((i % 7 - 3) * f * radius * 0.15, 0.37 + f * 0.91 + sin(i) * 0.13, f * radius)
        item.scale.set(0.38 + f * 0.27, 0.48 + f * 0.56, 1)
        item.material.rotation = -f if i % 2 else f
        item.material.opacity = life * (1 - f) * (0.52 + force * 0.45)


def strata(t, length, earth, chips, radius, cluster, cracks, dust, beam):
    fall = 0 if earth else 1.7
    growth = envelope(t, 0.01, 0.16, 0.36, length) if earth else envelope(t, 0.13, 0.66, 1.69, 2.25)
    hit = envelope(t, 0, 0.07, 0.12, length) if earth else around(t, fall, 0.24)
    for entry in chips:
        item, angle, seed = (entry.item, entry.angle, entry.seed)
        r = radius * (0.14 + seed * 0.52) if earth else radius * (0.24 + seed * 0.68) * (1 - 0.77 * ease(t, 0.1, 1.38))
        lift = growth * (0.3 + seed * 1.8) if earth else growth * (1.4 + seed * 3.7) * (1 - ease(t, 1.54, fall))
        item.position.set(cos(angle + t * 0.73) * r, 0.07 + lift, sin(angle + t * 0.73) * r)
        item.rotation.set(angle * 0.17 + t, angle + t * 0.43, seed * t * 2.7)
        item.scale.set(0.13 + seed * 0.67, growth * (0.34 + seed * 2.6) if earth else 0.29 + seed * 0.75, 0.22 + seed * 0.6)
    cluster.visible = growth > 0.025
    cracks.scale.setScalar(radius * (0.89 + hit * 0.28))
    opacity(cracks, hit * 0.96 + growth * 0.46)
    dust.position.y = 0.35 + hit * 0.39
    dust.scale.setScalar(radius * (1.3 + growth * 0.47))
    dust.material.opacity = hit * 0.66
    beam.position.y = radius * 0.72
    beam.scale.set(radius * 0.51, radius * 1.09, 1)
    opacity(beam, hit * 0.68)


def thunder(t, chain, paths, javelin, origin, edge, floor_glow, radius, flash):
    hit = around(t, 0.22 if chain else 0.88, 0.17)
    for i, path in enumerate(paths):
        path.rotation.y = (0.025 if chain else 1) * sin(t * 20 + i)
        opacity(path, hit * (0.51 + 0.44 * sin(t * 34 + i) ** 2))
    fly = ease(t, 0, 0.43)
    javelin.position.copy(origin).multiplyScalar(1 - fly)
    javelin.position.y += 0.39 + sin(pi * fly) * 1.4
    javelin.rotation.x = 0.75 * (1 - fly)
    opacity(edge, 0 if chain else envelope(t, 0.04, 0.18, 0.91, 1.26))
    floor_glow.scale.setScalar(radius * (0.64 + ease(t, 0.88, 1.3) * 0.48))
    opacity(floor_glow, hit * 0.85 + (envelope(t, 0.41, 0.52, 0.83, 0.92) * 0.58 if not chain else 0))
    flash.position.y = 0.59
    flash.scale.setScalar(radius * 1.25)
    flash.material.opacity = hit * 0.78


def salvo(t, red, reticle, radius, bolts, origin):
    times = beats['dart'] if red else beats['stars']
    opacity(reticle, envelope(t, 0.02, 0.19, 1.15, 1.66) * (0.46 + pulse(t, times, 0.13) * 0.48))
    reticle.scale.setScalar(radius * 0.61)
    reticle.rotation.z = t * (-2.4 if red else 1.54)
    for i, bolt in enumerate(bolts):
        hit = times[i % 3]
        f = ease(t, hit - 0.22, hit + 0.09)
        side = floor(i / 3) - 1
        bolt.position.copy(origin).multiplyScalar(1 - f)
        bolt.position.x += sin(f * pi) * side * 1.42
        bolt.position.y += 0.59 + sin(f * pi) * (0.61 + abs(side) * 0.38)
        bolt.scale.set(0.62 if red else 0.73, 1.12 if red else 1.32, 1)
        bolt.material.rotation = f * (side + 0.45)
        bolt.material.opacity = envelope(t, hit - 0.22, hit - 0.12, hit + 0.02, hit + 0.25) * 0.93


FRAMES = {
    'ember': ember,
    'bloom': bloom,
    'well': well,
    'funnel': funnel,
    'clock': clock,
    'blade': blade,
    'dome': dome,
    'weight': weight,
    'giant': giant,
    'ward': ward,
    'dive': dive,
    'cone': cone,
    'strata': strata,
    'thunder': thunder,
    'salvo': salvo,
}


def smallmagic_frame(form, *args):
    FRAMES[form](*args)


CUE_STRENGTH = {
    'ember':.16,'frost':.12,'wind':.24,'bloom':.10,'well':.35,'funnel':.20,'clock':.24,'blade':.30,'rock':.55,
    'dome':.29,'weight':.37,'spear':.47,'giant':.61,'ward':.16,'stars':.16,'earth':.25,'dart':.17,'dive':.45,'bolt':.34,'parallax':.72,'fractured':.47,'silent':.58,'crosscut':.39,'spring':.32,'triplet':.41,'cloud':.52,'heel':.42
}


def smallmagic_cue(form, time):
    strength = CUE_STRENGTH.get(form)
    if strength is None:
        return None
    times = [0] if form == 'earth' else beats[form]
    peak = pulse(time, times, .18)
    first = times[0]
    build = envelope(time, 0, min(.31, first * .45 + .13),
                     max(.56, first), max(1.17, first + .38))
    return strength * build * .40, strength * peak * .57, peak * strength * .71, strength * peak * 2.1
