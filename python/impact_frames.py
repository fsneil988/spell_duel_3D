"""Impact, projectile, and flash choreography for the built-in effects."""

from math import cos, floor, pi, sin, tau


def clamp(value):
    return max(0, min(1, value))


def scatter_frame(pieces, gravity, time, visible):
    for entry in pieces:
        piece = entry.piece
        piece.visible = visible
        piece.position.set(entry.x * time, max(-.08, entry.y * time - gravity * time ** 2), entry.z * time)
        piece.rotation.set(time * 5, time * 7, 0)
        piece.scale.setScalar(1 - .65 * time)


def shield(t, shell, bands, group):
    shell.rotation.y = t * 1.2
    for i, band in enumerate(bands):
        band.rotation.set(.65 + i * 1.25, t * 2 + i, 0)
    group.scale.setScalar(.7 + .3 * min(1, t * 12))


def fire(t, flash, size):
    flash.position.y = t * .6
    flash.scale.setScalar(size * (.6 + 3 * t))
    flash.material.rotation = t * .65


def ice(t, spikes, reach, size):
    for entry in spikes:
        crystal, distance, angle = entry.crystal, entry.dist, entry.angle
        rise = clamp((t - distance / reach * .45) * 8) if reach else 0
        crystal.position.set(cos(angle) * distance, rise * .55, sin(angle) * distance)
        crystal.scale.set(.24 * rise, size * rise, .26 * rise)
        crystal.rotation.z = sin(angle) * .3


def gust(t, blades, size):
    for i, blade in enumerate(blades):
        blade.rotation.set(t * .7, .35 * i, t * 3 + i * pi)
        blade.position.z = -t * 2.4
        blade.scale.setScalar(size * (.55 + t))


def spark(t, flash, group, reach):
    flash.scale.setScalar(.3 + reach * t)
    group.rotation.y = floor(t * 6) * .3


def nova(t, age):
    age.value = clamp((t - .21) * 1.7)


def snare(t, vines):
    for i, vine in enumerate(vines):
        rise = clamp(t * 5 - i * .1)
        vine.visible = rise > .02
        vine.scale.y = max(.02, rise)
        vine.rotation.z = sin(t * 9 + i) * .12


def meteor(t, incoming, rock, shock, reach):
    flight = min(1, t / .27)
    incoming.visible = flight < 1
    incoming.position.set((1 - flight) * 3, (1 - flight) * 9, flight - 1)
    rock.rotation.set(t * 6, t * 9, 0)
    shock.visible = flight == 1
    blast = max(0, (t - .27) / .73)
    shock.scale.setScalar(.01 + reach * blast)
    return flight == 1, blast


def storm(t, core, stones, particle, arms, reach):
    core.rotation.set(t * 4, t * 7, 0)
    for i in range(stones.count):
        sweep = clamp((t - i * .008) * 1.16)
        theta = i * 2.399 + sweep * (3.6 + i % 3 * .2)
        radial = reach * (.89 - sweep * .55) * (1 - i % 4 * .047)
        altitude = sin(sweep * pi * .84) * (2.8 + i % 5 * .89)
        particle.position.set(cos(theta) * radial, altitude, sin(theta) * radial)
        particle.rotation.set(i + sweep * 8, sweep * 6 + i * .2, i * .6 - sweep * 5)
        particle.scale.setScalar(.001 + min(1, sweep * 12) * (.19 + i % 4 * .095))
        particle.updateMatrix()
        stones.setMatrixAt(i, particle.matrix)
    stones.instanceMatrix.needsUpdate = True
    for i, arm in enumerate(arms):
        arm.rotation.y = i * tau / len(arms) + t * 6
        arm.scale.setScalar(.15 + .85 * min(1, t * 2.1))


def fire_projectile(t, tail):
    tail.material.rotation = t * 10
    tail.scale.x = .9 + sin(t * 35) * .22


def gust_projectile(t, blade, wake):
    blade.rotation.z = wake.rotation.z = t * 2


def stone_projectile(t, boulder, grain):
    boulder.rotation.set(t * 6, t * 10, 0)
    grain.rotation.copy(boulder.rotation)


IMPACT_FRAMES = {
    'shield': shield, 'fire': fire, 'ice': ice, 'gust': gust, 'spark': spark,
    'nova': nova, 'snare': snare, 'meteor': meteor, 'storm': storm,
    'fire_projectile': fire_projectile, 'gust_projectile': gust_projectile,
    'stone_projectile': stone_projectile,
}


def impact_frame(form, *args):
    return IMPACT_FRAMES[form](*args)


def impact_lighting(kind, time, layers):
    start = .27 if kind == 'meteor' else 0
    phase = max(0, (time - start) / (1 - start))
    glow = min(1, phase * 22) * (1 - phase) ** 2 * layers
    pulse = max(0, 1 - abs(phase - .18) * 7) * 1.45 if layers >= 4 else 0
    fade = .55 + sin(time * 55) * .39 if kind == 'spark' else 1
    intensity = sin(time * pi) ** .7 if kind == 'storm' else 0
    return glow + pulse, fade * min(1, (1 - time) * 2.4), intensity


def chaos_frame(t, style, reach, width, height, ground, sheets, flash, fog, flecks, dark_core):
    rise = 1 - (1 - t) ** 3
    fade = 1 - t
    pulse = sin(pi * t)
    ground.material.uniforms.time.value = t
    for index, sheet in enumerate(sheets):
        sheet.material.uniforms.time.value = max(0, t - index * (.045 if style == 3 else .023))
        sheet.position.y = reach * (.59 if style == 6 else .34)
        size = reach * (.75 + rise * .25)
        sheet.scale.set(size * width, size * height, 1)
        spin = 1.32 if style == 1 else .68 if style == 9 else .12
        sheet.rotation.y = index * pi / 3 + t * spin
        sheet.rotation.z = (-.58 if index % 2 else .46) if style == 3 else 0
        if style == 7:
            angle = index * pi / 3
            sheet.position.set(cos(angle) * reach * .58 * rise, .75, sin(angle) * reach * .58 * rise)
            sheet.scale.set(reach * .36, reach * .65, 1)
            sheet.rotation.z = (-.23 if index % 2 else .23) * rise
    flash.position.y = reach * .31
    flash.scale.setScalar(reach * (.58 + rise * 1.1))
    flash.material.opacity = min(1, t * 17) * fade ** 9 * 1.45
    for index, cloud in enumerate(fog):
        angle = index * pi / 2 + t * .55
        radius = reach * (.16 + rise * .38)
        cloud.position.set(cos(angle) * radius, .33 + reach * .13 * t, sin(angle) * radius)
        cloud.scale.setScalar(reach * (.65 + t * .52))
        cloud.material.rotation = angle
        cloud.material.opacity = sin(pi * t ** .85) * .26
    inward = style == 5
    spin_rate = {1: 5.2, 5: 3.8, 9: 2}.get(style, .43)
    for particle in flecks:
        item, angle, seed = particle.item, particle.angle, particle.seed
        age = max(0, (t - seed * .22) / (1 - seed * .22))
        spin = angle + age * spin_rate
        distance = reach * (.34 + seed * .70) * (1 - age if inward else age ** .5)
        if style == 6:
            lift = age * reach * 1.8
        elif style in (4, 8):
            lift = .17
        else:
            lift = sin(pi * age * .9) * reach * (.10 + seed * .42)
        item.position.set(cos(spin) * distance, .12 + lift, sin(spin) * distance)
        size = reach * (.086 + seed * .10) * (1 - age * .68)
        item.scale.set(size * (3.6 if style == 3 else 1), size * {6: 4.8, 2: 1.4}.get(style, 2), 1)
        item.material.rotation = 0 if style == 6 else -spin + age * .4
        item.material.opacity = min(1, age * 16) * (1 - age) ** 1.5
    if inward:
        dark_core.position.y = reach * .38
        dark_core.scale.setScalar(reach * (.28 + .63 * pulse))
        dark_core.material.opacity = pulse * .94
