"""Spawn scheduling and experience progression for the endless arena."""

from json import dumps
from math import cos, hypot, sin, tau
from random import Random

from encounters import DIFFICULTIES

PICKUP_RADIUS = 26
CHUNK_SIZE = 32
BOSS_INTERVAL = 300
REWARDS = {'blade': 9, 'shooter': 13, 'brute': 21, 'oracle': 25, 'warden': 90}


def endless_landforms(seed, column, row):
    rng = Random(f'{seed}:{column}:{row}')
    sites = [(column * CHUNK_SIZE + x, row * CHUNK_SIZE + z)
             for x in (8, 24) for z in (8, 24)]
    rng.shuffle(sites)
    forms = []
    x, z = sites.pop()
    x += rng.uniform(-2, 2)
    z += rng.uniform(-2, 2)
    axis_x, axis_z = rng.choice(((1, 0), (-1, 0), (0, 1), (0, -1)))
    width, depth = rng.uniform(7, 10), rng.uniform(7, 10)
    riser = rng.uniform(.15, .20)
    for step in range(1, rng.randrange(5, 8)):
        # Each inset exposes a ledge on every side with a broader approach on one edge.
        forms.append(('terrace', x + axis_x * step * .16, z + axis_z * step * .16,
                      width - step * .86, depth - step * .86, step * riser))
    for x, z in sites[:rng.randrange(1, 3)]:
        kind = rng.choice(('ruin', 'outcrop'))
        forms.append((kind, x + rng.uniform(-2.5, 2.5), z + rng.uniform(-2.5, 2.5),
                      rng.uniform(1.6, 4), rng.uniform(1.5, 3.4), rng.uniform(1.4, 3.6)))
    return dumps(forms)


class Survival:
    def __init__(self):
        self.level = 1
        self.xp = 0
        self.next_wave = 0
        self.next_boss = BOSS_INTERVAL
        self.sequence = 0

    @property
    def required(self):
        return 50 + 20 * (self.level - 1)

    @property
    def damage_multiplier(self):
        return 1 + .10 * (self.level - 1)

    def gain(self, experience):
        previous = self.level
        self.xp += experience
        while self.xp >= self.required:
            self.xp -= self.required
            self.level += 1
        return self.level - previous

    def _spawn_row(self, kind, x, z, power, boss=False):
        self.sequence += 1
        angle = self.sequence * tau * .381966
        radius = 14 if boss else 10 + self.sequence % 6
        return kind, x + cos(angle) * radius, z + sin(angle) * radius, power, boss

    def spawn(self, now, alive, x, z, difficulty):
        roster = []
        while now >= self.next_boss:
            power = 1.7 + self.next_boss / BOSS_INTERVAL * .45
            roster.append(self._spawn_row('warden', x, z, power, True))
            self.next_boss += BOSS_INTERVAL
        if now < self.next_wave:
            return roster
        minutes = now / 60
        self.next_wave = now + max(1.15, 4.5 - minutes * .38)
        count_offset = DIFFICULTIES[difficulty]['endless']
        limit = min(100, 18 + int(minutes * 5) + count_offset * 5)
        count = max(0, min(limit - alive - len(roster), min(14, 2 + int(minutes) + count_offset)))
        pool = ['blade', 'blade', 'shooter']
        if minutes >= 1:
            pool += ['brute', 'shooter']
        if minutes >= 2.5:
            pool += ['oracle', 'brute']
        power = 1 + minutes * .19
        for _ in range(count):
            roster.append(self._spawn_row(pool[self.sequence % len(pool)], x, z, power))
        return roster


def experience_reward(kind, strength, difficulty='normal'):
    return round(REWARDS[kind] * strength * DIFFICULTIES[difficulty]['hp'])


def survival_spawn_point(x, z, terrain):
    if terrain.free_at(x, z, terrain.height_at(x, z), .75, 0):
        return x, z
    for distance in (2, 4, 6):
        for step in range(8):
            angle = step * tau / 8
            px, pz = x + cos(angle) * distance, z + sin(angle) * distance
            if terrain.free_at(px, pz, terrain.height_at(px, pz), .75, 0):
                return px, pz
    return x, z


def experience_motion(point, player, speed, dt):
    dx, dy, dz = player.x - point.x, player.y - .75 - point.y, player.z - point.z
    distance = hypot(dx, dy, dz)
    if speed <= 0 and distance > PICKUP_RADIUS:
        return 0, False
    speed = min(24, max(4, speed) + 28 * dt)
    if distance <= .38 + speed * dt:
        return speed, True
    factor = speed * dt / distance
    point.x += dx * factor
    point.y += dy * factor
    point.z += dz * factor
    return speed, False
