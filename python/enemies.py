"""Enemy AI, windup schedules, projectile ballistics and hit tests."""

from math import radians, atan2, cos, floor, hypot, sin, sqrt

from encounters import DIFFICULTIES, enemyAttacks, enemyTypes
from physics import projectile_segment, PLAYER_HEIGHT, PLAYER_RADIUS, cylinder_blocks, segment_gap_squared, xyz

FIRST_BOSS_SLASH_DELAY = .28
FIRST_BOSS_SLASH_RANGE = 4.2
FIRST_BOSS_SLASH_DOT = .05


def enemy_footprint(kind):
    scale = enemyTypes[kind]['scale']
    radius, height = {
        'blade': (.65, 1.93), 'shooter': (.63, 2.04), 'brute': (.87, 2.03),
        'oracle': (.63, 2.40), 'warden': (.83, 2.29),
    }[kind]
    return radius * scale, height * scale


def enemy_spawn_position(terrain, kind, x, z, arena_radius, foes, player):
    radius, _ = enemy_footprint(kind)
    occupied = [(player.x, player.z, PLAYER_RADIUS)]
    for foe in foes:
        pos = foe.body.position
        occupied.append((pos.x, pos.z, getattr(foe, 'collisionRadius', .45)))
    return terrain.spawn_position(x, z, radius, arena_radius, occupied=occupied)


NORMAL_BOSS_HP = (580, 750, 900, 1050, 1200, 800, 1450)


def spawn_stats(enemy_id, stage, index, difficulty='normal', strength=1, campaign_boss=False):
    kind = enemyTypes[enemy_id]
    multiplier = DIFFICULTIES[difficulty]['hp'] * strength
    hp = floor(kind['hp'] * (1 + stage * .073) * multiplier + .5)
    if campaign_boss and enemy_id == 'warden' and difficulty == 'normal' and 0 <= stage < len(NORMAL_BOSS_HP):
        hp = NORMAL_BOSS_HP[stage]
    return hp, .18 + index * .24, 1 if index % 2 else -1


def enemy_phase(enemy_id, hp, max_hp):
    return 2 if enemy_id == 'warden' and hp <= max_hp / 2 else 1


def attack_profile(kind, phase, difficulty='normal', strength=1, first_boss=False):
    attack = enemyAttacks[kind]
    profile = DIFFICULTIES[difficulty]
    base_delay = FIRST_BOSS_SLASH_DELAY if first_boss and kind == 'slash' else attack['delay']
    delay = base_delay * (.83 if phase == 2 else 1) * profile['tempo']
    damage = floor(attack['damage'] * (1.18 if phase == 2 else 1) * profile['damage'] * strength + .5)
    spreads = ((-.34, -.17, 0, .17, .34) if phase == 2 else (-.21, 0, .21)) if kind == 'barrage' else (0,)
    if kind == 'roninFan':
        spreads = tuple(radians(a) for a in (-30, -15, 0, 15, 30))
    return delay, damage, spreads


def tactical_motion(enemy_id, dx, dz, distance, clear, near, side):
    if enemy_id in ('shooter', 'oracle'):
        if distance < near - .85:
            return dx, dz, -.76
        if clear and distance <= near + 1.2:
            return dz * side, -dx * side, .38
    if enemy_id == 'blade' and 2.8 < distance < 8:
        strength = .48 * side
        return dx + strength * dz, dz - strength * dx, .91
    if not clear and enemy_id != 'oracle':
        return dx + .75 * dz * side, dz - .75 * dx * side, .82
    return dx, dz, float(distance > near or not clear)


def screen_direction(position, player, allies, distance):
    """Intercept players who close in on a nearby ranged ally."""
    nearest, direction = 5.5, None
    for ally in allies:
        if getattr(ally, 'id', '') not in ('shooter', 'oracle'):
            continue
        target = ally.body.position
        gap = hypot(target.x - position.x, target.z - position.z)
        px, pz = player.x - target.x, player.z - target.z
        threat = hypot(px, pz)
        if gap >= nearest or not 1.5 < threat < min(4.8, distance - .5):
            continue
        nearest = gap
        direction = target.x + px * .6 - position.x, target.z + pz * .6 - position.z
    return direction


def choose_attack(enemy_id, sequence, distance):
    kind = enemyTypes[enemy_id]
    action = kind['attacks'][sequence % len(kind['attacks'])]
    if action in ('slam', 'slash') and distance > enemyAttacks[action]['range']:
        return 'barrage' if enemy_id == 'warden' else ''
    return action if distance <= kind['far'] else ''


def boss_action(model, enemy_id, sequence, distance, phase):
    if model == 'ronin':
        return 'crescent' if sequence % 2 else 'roninFan'
    if model == 'milkFrog':
        return 'orb'
    if model == 'lionGuard':
        if distance > enemyAttacks['lionSlash']['range'] or sequence % 2:
            return 'storm'
        return 'lionSlash'
    if model == 'blackDragon':
        return 'slam' if sequence % 2 else 'storm'
    if model == 'raider':
        return 'storm' if sequence % 2 else 'orb'
    if model == 'martial':
        return 'slash' if sequence % 2 else 'orb'
    if model == 'mahoraga':
        attack = 'slam' if sequence % 2 else 'slash'
        return attack if distance <= enemyAttacks[attack]['range'] else ''
    if model == 'sukuna':
        if distance <= enemyAttacks['slash']['range']:
            return 'slash'
        if distance <= enemyTypes[enemy_id]['far']:
            return 'storm' if sequence % 2 else 'barrage'
        return ''
    if phase == 2 and 3.4 < distance <= enemyTypes[enemy_id]['far']:
        return 'barrage' if sequence % 2 == 0 else 'storm'
    return choose_attack(enemy_id, sequence, distance)


def step_enemy(foe, player, foes, terrain, now, dt, planned, delay, difficulty='normal'):
    pos = foe.body.position
    x, _, z = xyz(pos)
    kind = enemyTypes[foe.id]
    radius, height = enemy_footprint(foe.id)
    # A foot can already be on a step while the center is still over lower ground.
    # Keep that support until the entire footprint clears the edge.
    previous = getattr(foe, 'collisionBase', 0)
    base = terrain.supports_at(x, z, max(previous, terrain.height_at(x, z)), radius)
    if not terrain.free_at(x, z, base, radius, 0):
        safe = terrain.spawn_position(x, z, radius)
        if safe is not None:
            x, base, z = safe
            pos.x, pos.z = x, z
    dx, dz = player.x - x, player.z - z
    distance = hypot(dx, dz)
    if distance:
        dx, dz = dx / distance, dz / distance

    phase = enemy_phase(foe.id, foe.hp, getattr(foe, 'maxHp', foe.hp)) if foe.id == 'warden' else 1
    pos.y = base + kind['height']
    yaw = atan2(dx, dz)
    frozen = (getattr(foe, 'frozenUntil', 0) or 0) > now
    first_boss = getattr(foe, 'firstBoss', False)
    if first_boss and getattr(foe, 'lastSlashAt', None) is None:
        foe.lastSlashAt = now
    action, movement, charge = '', 0, 0
    cancelled = planned and not foe.windup and not frozen
    if cancelled:
        planned = False
    if frozen:
        if foe.windup:
            foe.windup += dt
        foe.attack += dt
        if first_boss:
            foe.lastSlashAt += dt
    elif planned:
        charge = max(0, min(1, 1 - (foe.windup - now) / delay))
        if now >= foe.windup:
            action = 'fire'
    else:
        clear = not terrain.blocks(pos, player)
        model = getattr(foe, 'modelId', '')
        route = None
        if not getattr(foe, 'boss', False):
            level = terrain.height_at(player.x, player.z)
            if abs(level-base) > .015 or (not clear and (level or base)):
                route = terrain.stair_route(x, z, base, radius, player, level)
            distance = hypot(distance, level-base)
        attack = boss_action(model, foe.id, foe.sequence, distance, phase) if now >= foe.attack else ''
        forced_flurry = False
        if first_boss:
            attack = ''
            if now - foe.lastSlashAt >= 10:
                attack = 'flurry'
                forced_flurry = True
            elif now >= foe.attack and clear:
                if foe.sequence % 2 and distance <= enemyAttacks['flurry']['range']:
                    attack = 'flurry'
                elif distance <= FIRST_BOSS_SLASH_RANGE:
                    attack = 'slash'
        if attack == 'lionSlash' and not clear:
            attack = 'storm'
        if route is None and attack and (clear or attack == 'storm' or forced_flurry or model == 'blackDragon' or (model == 'martial' and attack == 'slash')):
            foe.sequence += 1
            if first_boss and (attack == 'slash' or forced_flurry):
                foe.lastSlashAt = now
            boss_windup = .78 if getattr(foe, 'boss', False) and attack != 'flurry' and not (first_boss and attack == 'slash') else 1
            foe.windup = now + attack_profile(attack, phase, difficulty, first_boss=first_boss)[0] * boss_windup
            action = attack
        else:
            mx, mz, movement = tactical_motion(foe.id, dx, dz, distance, clear, kind['near'], foe.side)
            if model == 'sukuna':
                mx, mz, movement = tactical_motion('shooter', dx, dz, distance, clear, 6, foe.side)
            if foe.id == 'blade' and distance > 3:
                intercept = screen_direction(pos, player, foes, distance)
                if intercept:
                    mx, mz = intercept
                    movement = 1
            if route:
                mx, mz = route
                yaw = atan2(mx, mz)
                movement = 1
            length = hypot(mx, mz) or 1
            slow_factor = .5 if (getattr(foe,'quakeUntil',0) or 0)>now else 1
            boss_speed = 1.4 if first_boss else 1.35 if getattr(foe, 'boss', False) else 1
            speed = kind['speed'] * boss_speed * (min(.675 if getattr(foe,'boss',False) else .35, slow_factor) if foe.slow > now else slow_factor) * DIFFICULTIES[difficulty]['speed']
            speed *= getattr(foe, 'elementSpeed', 1)
            if (getattr(foe, 'earthSlow', 0) or 0) > now:
                speed = min(speed, kind['speed'] * .35 * DIFFICULTIES[difficulty]['speed'])
            if model == 'mahoraga':
                speed *= 1.48
            player_base = player.y - 1.65
            def clears_player(x, z, nx, nz, feet):
                return not cylinder_blocks(x, z, nx, nz, feet, height,
                                           player.x, player.z, player_base,
                                           player_base + PLAYER_HEIGHT, radius + PLAYER_RADIUS)
            if route:
                scale = min(1, dt * speed / length)
                terrain.move_xz(pos, mx * scale, mz * scale, base, radius, .48, clears_player)
            else:
                terrain.steer_xz(pos, mx / length, mz / length, dt * movement * speed, base, radius, foe.side, clears_player)
            for other in foes:
                if other == foe:
                    continue
                other_pos = other.body.position
                ox, oz = pos.x - other_pos.x, pos.z - other_pos.z
                gap = hypot(ox, oz)
                minimum_gap = radius + getattr(other, 'collisionRadius', .45)
                if .001 < gap < minimum_gap:
                    push = dt * (minimum_gap - gap) * 3 / gap
                    terrain.move_xz(pos, ox * push, oz * push, base, radius, .48, clears_player)

    # Match free_at's step clearance, including its contact tolerance.
    base = terrain.supports_at(pos.x, pos.z, base + .48 + .015, radius)
    pos.y = base + kind['height']
    if foe.id == 'oracle':
        pos.y += sin(now * 4 + pos.x) * .055
    foe.collisionBase = base
    return action, cancelled, yaw, dx, dz, abs(movement), charge, frozen, not planned


def finish_attack(foe, kind, now, phase=1, difficulty='normal'):
    foe.windup = 0
    boss_tempo = .68 if getattr(foe, 'boss', False) else 1
    cooldown = enemyAttacks[kind]['cooldown']
    if getattr(foe, 'laugher', False):
        cooldown = 2.4 if foe.boss else 3.6
    foe.attack = now + cooldown * (.78 if phase == 2 else 1) * DIFFICULTIES[difficulty]['tempo'] * boss_tempo


def flurry_step(foe, direction, player, terrain, dt):
    pos = foe.body.position
    radius, _ = enemy_footprint(foe.id)
    start = xyz(pos)
    base = getattr(foe, 'collisionBase', 0)
    terrain.move_xz(pos, direction.x * 11 * dt, direction.z * 11 * dt, base, radius, .48)
    base = terrain.supports_at(pos.x, pos.z, base + .495, radius)
    pos.y = base + enemyTypes[foe.id]['height']
    foe.collisionBase = base
    return segment_gap_squared(start, xyz(pos), xyz(player)) < (radius + PLAYER_RADIUS + .45) ** 2


def attack_hits(kind, origin, center, direction, player, terrain, reach=None, slash_dot=None):
    px, py, pz = xyz(player)
    cx, cy, cz = xyz(center)
    dist = hypot(px - cx, pz - cz)
    if dist > (enemyAttacks[kind]['range'] if reach is None else reach):
        return False
    height = 4.8 if kind == 'storm' else .69 if kind == 'slam' else .92
    if py - 1.65 - cy > height:
        return False
    if kind in ('slash', 'lionSlash') and dist >= .35:
        limit = (cos(radians(enemyAttacks[kind]['arcDegrees'] / 2)) if kind == 'lionSlash'
                 else .52 if slash_dot is None else slash_dot)
        dx, dz = px - origin.x, pz - origin.z
        length = hypot(dx, dz)
        if not length or (dx * direction.x + dz * direction.z) / length <= limit:
            return False
    return kind == 'storm' or not terrain.blocks_xyz((cx, cy + .75, cz), (px, py, pz))


def projectile_velocity(origin, target, kind, spread):
    ox, oy, oz = xyz(origin)
    tx, ty, tz = xyz(target)
    x, y, z = tx - ox, ty - oy + .06, tz - oz
    length = sqrt(x*x + y*y + z*z)
    scale = (13.4 if kind == 'barrage' else 10.9) / length if length else 0
    return (x*cos(spread) + z*sin(spread))*scale, y*scale, (z*cos(spread) - x*sin(spread))*scale


def step_projectile(shot, player, terrain, dt, arena_radius):
    point = shot.group.position
    start = xyz(point)
    end, blocked = projectile_segment(terrain, start, xyz(shot.velocity), dt)
    point.x, point.y, point.z = end
    shot.life -= dt
    near = (player.x, player.y - .63, player.z)
    width = getattr(shot, 'crescentWidth', 0)
    if width:
        # The upright blade reaches from the floor to 4.24 units above it.
        feet = player.y - 1.65
        gap = segment_gap_squared(start, end, (player.x, start[1], player.z))
        impact = feet <= start[1]+3.14 and player.y >= start[1]-1.1 and gap <= (width/2)**2
    else:
        impact = segment_gap_squared(start, end, near) < .59
    expired = blocked or impact or shot.life <= 0 or end[1] < .09 or hypot(end[0],end[2]) > arena_radius + 2
    return 2 if impact and not blocked else 1 if expired else 0


def attack_heights(kind, position, player, terrain):
    origin_y = terrain.height_at(position.x, position.z) + .105
    target_y = terrain.height_at(player.x, player.z) + .105 if kind == 'storm' else player.y - .63
    return origin_y, target_y


def damage_enemy(foe, amount, time, dummy):
    if (getattr(foe, 'vulnerableUntil', 0) or 0) > time:
        amount *= 1.4
    if not dummy:
        foe.hp -= amount
    return amount
