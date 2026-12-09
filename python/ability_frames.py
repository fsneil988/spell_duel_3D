"""Mesh and material animation for built-in abilities and hit trails."""

from math import cos, pi, sin, tau

from effect_swarms import clamp, ease, fade


def tidal(t, foam, reach):
    foam.scale.setScalar(.2 + reach * ease(t))
    foam.material.opacity = fade(t)


def wyrm(t, wake):
    wake.position.set(0, 1.48 + .4 * fade(t), .05)
    wake.rotation.set(.91 + t * .4, t * 4, -t * 6)
    wake.scale.setScalar(.61 + fade(t) * .72)
    wake.material.opacity = fade(t) * .8


def knight(t, banner, spark):
    banner.position.set(.28, 1.02, .48)
    banner.rotation.set(.09, sin(t * 19) * .68, .20)
    banner.scale.set(.4 + fade(t) * .64, 1, 1)
    banner.material.opacity = fade(t) * .39
    spark.position.y = .26
    spark.rotation.set(pi / 2, t * .23, -t * 7)
    spark.material.opacity = fade(t) * .73


def sporemine(t, bulb):
    bulb.position.y = .38
    bulb.scale.setScalar(.18 + .79 * fade(t) + .15 * sin(t * tau * 4))
    bulb.material.opacity = .79 * fade(t)


def sandfall(t, top, reach):
    top.position.y = 3.8 - t * .6
    top.scale.setScalar(.07 + reach * .68 * ease(t * 4))
    top.material.opacity = fade(t) * .7


def borrow(t, dial, hand, hub):
    for node in (dial, hand, hub):
        node.position.y = 1.34 + t * .9
        node.material.opacity = fade(t)
    dial.rotation.z = -ease(t) * tau * 1.4
    hand.rotation.z = dial.rotation.z * .53 + tau * t
    dial.scale.setScalar(.19 + ease(t) * 1.15)
    hub.scale.setScalar(.22 + fade(t) * 1.68)


def afterimage(t, figure, body, head, echo):
    figure.rotation.y = -t * 1.4
    strength = fade(t) * (.75 + .25 * cos(t * 37))
    body.material.opacity = head.material.opacity = strength * .80
    echo.position.y = .18 + t * .52
    echo.scale.setScalar(.5 + t * .8)
    echo.material.opacity = strength


def swap(t, petals):
    for i, petal in enumerate(petals):
        petal.position.y = .83 + i * .20
        petal.rotation.set(1.15 + sin(t * pi) * .36, t * 3 + i * pi * .5, (1 if i == 0 else -1) * t * 6)
        petal.scale.setScalar(.35 + fade(t) * 1.08)
        petal.material.opacity = fade(t)


def mirror(t, frame, glass):
    opening = .005 + fade(t) ** .6
    for panel in (frame, glass):
        panel.position.y = 1.23
        panel.rotation.set(0, t * 1.4, pi / 4)
        panel.scale.set(opening * .80, opening * 1.61, 1)
    frame.material.opacity = fade(t) * .94
    glass.material.opacity = fade(t) * .31


def tunnel(t, mouths):
    for i, mouth in enumerate(mouths):
        mouth.position.set(0, .94 + i * .10, -i * .38)
        mouth.rotation.set(0, fade(t) * .46, -t * (2 + i))
        mouth.scale.setScalar(.01 + ease(t) * (.68 + i * .16))
        mouth.material.opacity = fade(t) * (1 - i * .12)


def prison(t, walls, facets, top):
    walls.scale.y = max(.01, ease(t * 5))
    facets.position.y = 1.05
    top.position.y = 2.13
    facets.material.opacity = fade(t) * .32
    top.material.opacity = fade(t)


def turret(t, grate):
    grate.scale.setScalar(.4 + ease(t * 6) * .76)
    grate.material.opacity = fade(t) * .68


def prism(t, left, right):
    left.rotation.set(.7, t * 8, .7)
    right.rotation.set(-.7, -t * 8, -.7)
    left.material.opacity = right.material.opacity = .7 * fade(t)


def miasma(t, age, mist):
    age.value = t
    mist.rotation.z = t * .45


def acid(t, pool, reach):
    pool.scale.setScalar(max(.01, reach * ease(t * 2.2)))
    pool.material.opacity = .41 * fade(t)


def stasis(t, shell, reach):
    scale = max(.03, ease(t * 6))
    shell.position.y = .5
    shell.scale.set(reach * scale, .9 * scale, reach * scale)
    shell.material.opacity = .51 * fade(t)


def dilation(t, hoops, reach):
    for i, shape in enumerate(hoops):
        shape.rotation.set(pi / 2 + i * .11, t * .12, (1 if i % 2 else -1) * t * 2)
        shape.position.y = .18 + i * .46
        shape.scale.setScalar(max(.02, reach * (.70 + i * .11) * ease(t * 5)))
        shape.material.opacity = (.42 + i * .12) * fade(t)


def echo(t, waves, reach):
    for i, wave in enumerate(waves):
        beat = clamp(t * 1.29 - i * .17)
        wave.rotation.x = pi / 2
        wave.position.y = .16 + i * .18 + beat * .28
        wave.scale.setScalar(.06 + ease(beat) * reach)
        wave.material.opacity = fade(beat) * .93


def prophecy(t, clock, needle):
    clock.position.y = 2
    clock.rotation.set(.2, t * .65, -t * tau)
    clock.material.opacity = fade(t) * .9
    needle.position.y = .66 + ease(t) * 1.35
    needle.rotation.z = pi
    needle.scale.set(.6 + fade(t) * .7, .4 + ease(t) * 1.1, .6 + fade(t) * .7)
    needle.material.opacity = fade(t)


def blink(t, slit):
    slit.position.y = 1.18
    slit.rotation.y = t * 1.45
    slit.scale.set(.56 * fade(t) ** 2 + .015, .71 + .42 * t, 1)
    slit.material.opacity = fade(t) * .77


def gravity(t, core, disk):
    core.scale.setScalar(.02 + fade(t) * 1.35)
    core.material.opacity = .96
    disk.position.y = 1.15
    disk.rotation.set(1.1, t * 2.4, t)
    disk.scale.setScalar(.2 + fade(t) * 1.47)
    disk.material.opacity = .79 * fade(t)


def repulse(t, front, reach):
    size = .04 + ease(t) * reach
    front.scale.set(size, size * .53, size)
    front.material.opacity = fade(t) * .61


def gate(t, arch, inside, glyph):
    opening = max(.01, min(1, t * 10, (1 - t) * 12))
    for part in (arch, inside, glyph):
        part.rotation.y = t * .58
        part.scale.set(opening * .81, opening * 1.22, 1)
    glyph.rotation.z = t * tau
    arch.material.opacity = opening
    inside.material.opacity = opening * (.22 + .16 * sin(t * 20))
    glyph.material.opacity = opening * .74


def trail_arc(t, arc):
    arc.rotation.set(.5 + t, .6, t * 3)
    arc.scale.setScalar(.45 + t * .95)
    arc.material.opacity = fade(t)


def trail_shot(t, kind, projectile, start, end):
    projectile.position.copy(start).lerp(end, ease(t))
    projectile.material.opacity = 1 - t * .7
    if kind == 'familiar':
        projectile.rotateZ(.14)


def trail_tube(t, tube, second=None):
    tube.material.opacity = fade(t)
    if second is not None:
        second.material.opacity = fade(t) * .80


FRAMES = {frame.__name__: frame for frame in (
    tidal, wyrm, knight, sporemine, sandfall, borrow, afterimage, swap, mirror, tunnel,
    prison, turret, prism, miasma, acid, stasis, dilation, echo, prophecy, blink,
    gravity, repulse, gate, trail_arc, trail_shot, trail_tube,
)}


def ability_frame(kind, *args):
    FRAMES[kind](*args)
