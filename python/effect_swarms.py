"""Per-particle poses of built-in ability effects."""

from math import atan2, cos, floor, pi as PI, sin, tau as TAU


def clamp(value):
    return max(0, min(1, value))


def fade(time):
    return sin(PI * clamp(time))


def ease(time):
    return 1 - (1 - clamp(time)) ** 3


def tidal_pose(f, s, t, i, r):
    a = f * TAU
    sweep = ease(t)
    d = 0.45 + r * sweep
    position = (cos(a) * d, 0.19 + fade(t) * (0.53 + s * 0.39), sin(a) * d)
    rotation = (-0.12, a + PI / 2, -0.34)
    scale = (1.15, 0.12 + fade(t) * 1.11, 1)
    return (position, rotation, scale)


def quake_pose(f, s, t, i, r):
    wave = floor(i / 9)
    burst = clamp(t * 3.8 - wave * 0.92)
    a = f * TAU
    dist = r * (0.22 + wave * 0.32) * (0.75 + s * 0.26)
    position = (cos(a) * dist, 0.035 + fade(burst) * (0.5 + s * 1.25), sin(a) * dist)
    rotation = (burst * 3, a, burst * 2)
    scale = (1.1 * (0.02 + fade(burst)), (0.55 + fade(burst) * 0.86) * (0.02 + fade(burst)), 1.3 * (0.02 + fade(burst)))
    return (position, rotation, scale)


def aurora_pose(f, s, t, i, r):
    batch = floor(i / 8)
    phase = clamp(t * 3.6 - batch * 0.91)
    a = f * TAU
    dist = r * (0.25 + s * 0.58)
    position = (cos(a) * dist, 0.34 + (1 - phase) * 4.6, sin(a) * dist)
    rotation = (0.45, s * TAU, PI - 0.24)
    scale = (0.73 * (0.006 + fade(phase) * (0.56 + s * 0.52)), 1.5 * (0.006 + fade(phase) * (0.56 + s * 0.52)), 0.73 * (0.006 + fade(phase) * (0.56 + s * 0.52)))
    return (position, rotation, scale)


def beetle_pose(f, s, t, i, r):
    d = (f + t * 5) % 1
    position = ((0.61 if f > 0.5 else -0.61) * (0.5 + s * 0.65), 0.05 + fade(d) * 0.33, d * 1.42)
    rotation = (d * 9, s * TAU, 0)
    scale = (0.02 + fade(d) * 0.86, 0.02 + fade(d) * 0.86, 0.02 + fade(d) * 0.86)
    return (position, rotation, scale)


def jelly_pose(f, s, t, i, r):
    a = f * TAU + t * 6
    r = 0.38 + s * 0.5
    position = (cos(a) * r, 0.53 + (f + t * 3) % 1 * 1.26, sin(a) * r)
    rotation = (1.38, a, t * 3)
    scale = (0.5 + s * 0.7, 0.5 + s * 0.7, 0.5 + s * 0.7)
    return (position, rotation, scale)


def sporemine_pose(f, s, t, i, r):
    a = f * TAU
    pulse = 0.56 + 0.44 * sin(t * TAU * 3 + s)
    position = (cos(a) * r * 0.44 * pulse, 0.13 + (s + 0.22) * pulse, sin(a) * r * 0.44 * pulse)
    rotation = (0, a, 0)
    scale = (0.26 + pulse * 0.8, 0.26 + pulse * 0.8, 0.26 + pulse * 0.8)
    return (position, rotation, scale)


def siphon_pose(f, s, t, i, r):
    a = f * TAU + t * 6
    dist = r * (1 - ease(t)) * (0.45 + s * 0.54)
    position = (cos(a) * dist, 0.17 + t * 1.69, sin(a) * dist)
    rotation = (a, t * 12, f * 8)
    scale = (0.59 * (0.24 + fade(t) * 1.1), 1.7 * (0.24 + fade(t) * 1.1), 0.59 * (0.24 + fade(t) * 1.1))
    return (position, rotation, scale)


def plague_pose(f, s, t, i, r):
    a = f * TAU
    o = (s + t * 3.2) % 1
    d = r * o * (0.6 + s * 0.37)
    position = (cos(a) * d, 0.24 + fade(o) * (1.05 + s * 0.93), sin(a) * d)
    rotation = (o * PI, a, t * 6)
    scale = (0.1 + fade(o) * 0.95, 0.1 + fade(o) * 0.95, 0.1 + fade(o) * 0.95)
    return (position, rotation, scale)


def venomrain_pose(f, s, t, i, r):
    a = f * TAU
    k = (t * 4 + s) % 1
    d = r * (0.22 + s * 0.71)
    position = (cos(a) * d, 0.16 + 4.35 * (1 - k), sin(a) * d)
    rotation = (0.18, 0, PI)
    scale = (0.65 * (0.14 + fade(k)), (0.91 + k * 0.9) * (0.14 + fade(k)), 0.65 * (0.14 + fade(k)))
    return (position, rotation, scale)


def sandfall_pose(f, s, t, i, r):
    a = f * TAU
    drop = (s + t * 4) % 1
    d = r * (0.56 + 0.31 * drop) * (1 - 0.66 * sin(drop * PI))
    position = (cos(a) * d, 0.12 + (1 - drop) * 3.65, sin(a) * d)
    rotation = (t * 9, a, t * 12)
    scale = (0.85 * fade(drop), (1.1 + drop) * fade(drop), 0.85 * fade(drop))
    return (position, rotation, scale)


def fasttick_pose(f, s, t, i, r):
    w = (t * t * 8 + s) % 1
    a = f * TAU + w * 3.4
    position = (cos(a) * r * (0.21 + s * 0.59), 0.2 + w * 1.34, sin(a) * r * (0.21 + s * 0.59))
    rotation = (0.38, atan2(cos(a), -sin(a)), s * 1.9)
    scale = (0.65, 0.6 + w * 1.45, 0.65)
    return (position, rotation, scale)


def prison_pose(f, s, t, i, r):
    a = f * TAU
    position = (cos(a) * r, 1.18, sin(a) * r)
    rotation = (0, a, 0)
    scale = (0.65, 5.3 + fade(t) * 1.2, 0.65)
    return (position, rotation, scale)


def turret_pose(f, s, t, i, r):
    a = f * TAU
    k = ease(t * 5)
    position = (cos(a) * (0.2 + 0.62 * k), 0.11 + 0.21 * k, sin(a) * (0.2 + 0.62 * k))
    rotation = (0, a, k * 0.7)
    scale = (0.1 + k, 0.1 + k, 0.1 + k)
    return (position, rotation, scale)


def wolf_pose(f, s, t, i, r):
    wave = (t * 5 + f) % 1
    position = ((1 if f > 0.5 else -1) * (0.18 + s * 0.68), 0.08 + wave * 0.2, 0.2 + wave * 1.44)
    rotation = (0.68, 0, (1 if f > 0.5 else -1) * 0.24)
    scale = (0.02 + (1 - wave) * 0.9, 0.02 + (1 - wave) * 0.9, 0.02 + (1 - wave) * 0.9)
    return (position, rotation, scale)


def familiar_pose(f, s, t, i, r):
    a = f * TAU + t * 7
    position = (cos(a) * (0.42 + s * 0.72), 0.9 + s * 0.58, sin(a) * (0.42 + s * 0.72))
    rotation = (a, t * 9 + a, s * TAU)
    scale = (0.37 * (0.35 + s * 0.69), 1.45 * (0.35 + s * 0.69), 0.47 * (0.35 + s * 0.69))
    return (position, rotation, scale)


def guardian_pose(f, s, t, i, r):
    a = f * TAU
    expand = 0.74 + 0.21 * sin(t * TAU * 4)
    position = (cos(a) * expand, 0.65 + s * 0.62, sin(a) * expand)
    rotation = (0, PI / 2 - a, 0)
    scale = (0.6 + 0.35 * sin(t * TAU * 4), 0.6 + 0.35 * sin(t * TAU * 4), 0.6 + 0.35 * sin(t * TAU * 4))
    return (position, rotation, scale)


def healer_pose(f, s, t, i, r):
    y = (f + t * 6) % 1
    a = f * TAU + t * 4
    position = (cos(a) * (0.38 + y * 0.55), y * 1.62, sin(a) * (0.38 + y * 0.55))
    rotation = (a, t * 4, f * TAU)
    scale = (0.2 + fade(y) * 0.72, 0.2 + fade(y) * 0.72, 0.2 + fade(y) * 0.72)
    return (position, rotation, scale)


def venom_pose(f, s, t, i, r):
    a = f * TAU
    fall = clamp(t * 2.75 - s * 0.63)
    position = (cos(a) * (1.2 - fall * 0.68), 0.13 + 2.35 * (1 - fall), sin(a) * (1.2 - fall * 0.68))
    rotation = (0.39, 0, PI + (f - 0.5) * 0.56)
    scale = (0.04 + fade(t) * (0.8 + s * 0.46), 0.04 + fade(t) * (0.8 + s * 0.46), 0.04 + fade(t) * (0.8 + s * 0.46))
    return (position, rotation, scale)


def miasma_pose(f, s, t, i, r):
    a = f * TAU + t * 5
    y = (s + t * 3) % 1
    position = (cos(a) * r * (0.18 + s * 0.64), 0.14 + y * 1.46, sin(a) * r * (0.18 + s * 0.64))
    rotation = (t * 4, a, 0)
    scale = (0.15 + fade(y) * 1.2, 0.15 + fade(y) * 1.2, 0.15 + fade(y) * 1.2)
    return (position, rotation, scale)


def acid_pose(f, s, t, i, r):
    y = clamp(t * 1.7 - s * 0.35)
    a = f * TAU
    position = (cos(a) * r * y, 0.02 + sin(y * PI) * (0.22 + s * 0.98), sin(a) * r * y)
    rotation = (0, a, 0)
    scale = (0.74, 1.1 + s * 1.8, 0.74)
    return (position, rotation, scale)


def paralytic_pose(f, s, t, i, r):
    a = f * TAU
    step = floor(t * 15 + floor(f * 7)) / 15
    radius = r * (0.2 + s * 0.63) * (1 - step * 0.3)
    position = (cos(a) * radius, 0.38 + s * 0.82, sin(a) * radius)
    rotation = (PI / 3 + sin(step * 22 + f * 9), a, t * 1.3)
    scale = (0.8, 0.65 + step, 1)
    return (position, rotation, scale)


def rupture_pose(f, s, t, i, r):
    burst = clamp((t - 0.15) * 1.23)
    a = f * TAU + burst * 0.47
    spread = r * (0.11 + ease(burst) * (0.37 + s * 0.5))
    position = (cos(a) * spread, sin(burst * PI) * (0.8 + s * 1.56), sin(a) * spread)
    rotation = (t * 8, s * TAU, burst * 3)
    scale = (0.1 + fade(t) * (0.7 + s), 0.1 + fade(t) * (0.7 + s), 0.1 + fade(t) * (0.7 + s))
    return (position, rotation, scale)


def stasis_pose(f, s, t, i, r):
    a = f * TAU
    position = (cos(a) * r * 0.86, 0.43 + s * 0.25, sin(a) * r * 0.86)
    rotation = (0, -a, 0)
    scale = (0.1 + ease(t * 6), 0.1 + ease(t * 6), 0.1 + ease(t * 6))
    return (position, rotation, scale)


def rewind_pose(f, s, t, i, r):
    a = f * TAU - t * 8
    k = 1 - ease(t)
    position = (cos(a) * r * k, 0.18 + s * (0.2 + k * 2.35), sin(a) * r * k)
    rotation = (a, 1.1 - t * 2, -t * 4)
    scale = (0.26 + s * 0.8, 0.26 + s * 0.8, 0.26 + s * 0.8)
    return (position, rotation, scale)


def haste_pose(f, s, t, i, r):
    up = (f + t * 8) % 1
    a = f * TAU
    position = (cos(a) * (0.34 + s * 0.84), up * 2.1, sin(a) * (0.34 + s * 0.84))
    rotation = (0, a, 0)
    scale = (0.8, 1.8 * (1 - up) + 0.1, 0.8)
    return (position, rotation, scale)


def prophecy_pose(f, s, t, i, r):
    a = f * TAU
    rise = clamp(t * 1.55 - s * 0.3)
    position = (cos(a) * r * (1 - rise * 0.88), 0.1 + rise * 2.62, sin(a) * r * (1 - rise * 0.88))
    rotation = (t * 8, 0, a)
    scale = (0.5, 1 + s, 0.5)
    return (position, rotation, scale)


def blink_pose(f, s, t, i, r):
    a = f * TAU
    position = (cos(a) * t * 1.1, 0.14 + s * 1.45, sin(a) * t * 1.1)
    rotation = (0, a, s * 0.82)
    scale = (0.63, fade(t) * 1.5 + 0.035, 0.63)
    return (position, rotation, scale)


def gravity_pose(f, s, t, i, r):
    drift = (s + t * 3) % 1
    a = f * TAU + drift * 5.8
    rad = 0.3 + r * (1 - drift) * (0.61 + s * 0.35)
    position = (cos(a) * rad, 0.1 + drift * 1.07, sin(a) * rad)
    rotation = (t * 13, f * TAU, drift * 3)
    scale = (0.2 + fade(drift) * 1.29, 0.2 + fade(drift) * 1.29, 0.2 + fade(drift) * 1.29)
    return (position, rotation, scale)


def repulse_pose(f, s, t, i, r):
    a = f * TAU
    d = ease(t) * r
    position = (cos(a) * d, 0.26 + s * 0.66, sin(a) * d)
    rotation = (0, -a, PI / 2)
    scale = (0.15 + fade(t) * 1.43, 0.15 + fade(t) * 1.43, 0.15 + fade(t) * 1.43)
    return (position, rotation, scale)


POSES = {
    'tidal': tidal_pose,
    'quake': quake_pose,
    'aurora': aurora_pose,
    'beetle': beetle_pose,
    'jelly': jelly_pose,
    'sporemine': sporemine_pose,
    'siphon': siphon_pose,
    'plague': plague_pose,
    'venomrain': venomrain_pose,
    'sandfall': sandfall_pose,
    'fasttick': fasttick_pose,
    'prison': prison_pose,
    'turret': turret_pose,
    'wolf': wolf_pose,
    'familiar': familiar_pose,
    'guardian': guardian_pose,
    'healer': healer_pose,
    'venom': venom_pose,
    'miasma': miasma_pose,
    'acid': acid_pose,
    'paralytic': paralytic_pose,
    'rupture': rupture_pose,
    'stasis': stasis_pose,
    'rewind': rewind_pose,
    'haste': haste_pose,
    'prophecy': prophecy_pose,
    'blink': blink_pose,
    'gravity': gravity_pose,
    'repulse': repulse_pose,
}


def trail_pose(kind, f, seed, time, start, end):
    k = clamp(ease(time) * 1.26 - f * .35)
    dx = sin(f * TAU + seed) * (.76 if kind == 'beetle' else .37) * fade(time)
    dy = fade(time) * (.15 + seed * .42)
    position = (start.x + (end.x - start.x) * k + dx,
                start.y + (end.y - start.y) * k + dy,
                start.z + (end.z - start.z) * k)
    rotation = (k * 6, seed * TAU, time * 3)
    scale = .04 + fade(time) * (1 + seed * .9)
    return position, rotation, (scale, scale, scale)


def swarm_frame(kind, count, time, radius=0, start=None, end=None):
    pose = POSES.get(kind) if start is None else None
    particles = []
    for index in range(count):
        fraction = index / count
        seed = ((index * 19 + 7) % count) / count
        particles.append(pose(fraction, seed, time, index, radius) if pose else
                         trail_pose(kind, fraction, seed, time, start, end))
    return min(1, fade(time) * 2.1), particles
