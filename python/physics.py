"""Arena collision and player movement. Positions at the bridge expose x, y and z."""

from collections import deque
from math import floor, ceil, cos, hypot, inf, isfinite, sin, sqrt, tau

PLAYER_RADIUS = .44
PLAYER_HEIGHT = 1.82


def xyz(point):
    return point.x, point.y, point.z


def flat_limit(point, radius):
    edge = hypot(point.x, point.z)
    if edge > radius:
        factor = radius / edge
        point.x *= factor
        point.z *= factor


class Terrain:
    def __init__(self):
        self.obstacles = []
        self.routes = {}

    def stair_route(self, x, z, feet, radius, target, level):
        # Half-metre cells match the stair treads. Share the reverse
        # search between units of equal footprint chasing the same target.
        if radius not in self.routes:
            heights = {}
            for lo, hi, walkable in self.obstacles:
                for i in range(floor(2*(lo[0]-radius))+1, ceil(2*(hi[0]+radius))):
                    for j in range(floor(2*(lo[2]-radius))+1, ceil(2*(hi[2]+radius))):
                        heights[i,j] = max(heights.get((i,j),0), hi[1] if walkable else inf)
            self.routes[radius] = heights, None, {}, deque()
        heights, goal, steps, queue = self.routes[radius]

        def nearest(a, b, h):
            i, j = round(2*a), round(2*b)
            if abs(heights.get((i,j),0)-h) <= .22:
                return i,j
            return min(((u,v) for u in range(i-2,i+3) for v in range(j-2,j+3)
                        if abs(heights.get((u,v),0)-h) <= .22),
                       key=lambda p: (p[0]-2*a)**2+(p[1]-2*b)**2, default=None)

        end = nearest(target.x, target.z, level)
        start = nearest(x,z,feet)
        if not end or not start:
            return None
        if goal != end:
            steps, queue = {end:end}, deque([end])
            self.routes[radius] = heights, end, steps, queue
        while start not in steps and queue:
            i,j = cell = queue.popleft()
            y = heights.get(cell,0)
            for u,v in ((i+1,j),(i-1,j),(i,j+1),(i,j-1)):
                if (u,v) in steps or u*u+v*v > 58**2:
                    continue
                if abs(heights.get((u,v),0)-y) <= .22:
                    steps[u,v] = cell
                    queue.append((u,v))
        if start not in steps:
            return None
        # Center on the approach before turning a tight corner.
        a,b = start
        if (a,b) == (round(2*x),round(2*z)):
            a,b = steps[start]
        return a/2-x,b/2-z

    def clear(self):
        self.routes.clear()
        self.obstacles.clear()

    def add(self, box, walkable):
        self.routes.clear()
        self.obstacles.append((xyz(box.min), xyz(box.max), walkable))

    def remove(self, box, walkable):
        self.routes.clear()
        self.obstacles.remove((xyz(box.min), xyz(box.max), walkable))

    def height_at(self, x, z, ceiling=inf):
        return max(
            (hi[1] for lo, hi, walkable in self.obstacles
             if walkable and hi[1] <= ceiling and lo[0] <= x <= hi[0] and lo[2] <= z <= hi[2]),
            default=0,
        )

    def supports_at(self, x, z, feet, radius, include_cover=False):
        return max(
            (hi[1] for lo, hi, walkable in self.obstacles
             if (walkable or include_cover) and hi[1] <= feet and
             lo[0] - radius < x < hi[0] + radius and lo[2] - radius < z < hi[2] + radius),
            default=0,
        )

    def supports(self, point, feet, radius):
        return self.supports_at(point.x, point.z, feet, radius)

    def free_at(self, x, z, feet, radius, step):
        for lo, hi, walkable in self.obstacles:
            if feet >= hi[1] - (step if walkable else 0) - .015:
                continue
            if lo[0] - radius < x < hi[0] + radius and lo[2] - radius < z < hi[2] + radius:
                return False
        return True

    def can_occupy(self, point, feet, radius, step):
        return self.free_at(point.x, point.z, feet, radius, step)

    def spawn_position(self, x, z, radius, arena_radius=inf, fixed_feet=None, occupied=()):
        def check(px, pz):
            if hypot(px, pz) > arena_radius - radius:
                return None
            if any((px - cx) ** 2 + (pz - cz) ** 2 < (radius + width) ** 2
                   for cx, cz, width in occupied):
                return None
            floor = self.height_at(px, pz) if fixed_feet is None else fixed_feet
            if self.free_at(px, pz, floor, radius, 0):
                return px, floor, pz
            return None

        origin = check(x, z)
        if origin is not None:
            return origin
        clearance = radius + .025
        edges = []
        for lo, hi, _ in self.obstacles:
            if lo[0] - radius < x < hi[0] + radius and lo[2] - radius < z < hi[2] + radius:
                edges.extend(((lo[0] - clearance, z), (hi[0] + clearance, z),
                              (x, lo[2] - clearance), (x, hi[2] + clearance)))
        for px, pz in sorted(edges, key=lambda point: hypot(point[0] - x, point[1] - z)):
            safe = check(px, pz)
            if safe is not None:
                return safe
        for distance in (.75, 1.5, 3, 5, 8, 12, 18, 27, 40):
            for step in range(16):
                angle = step * tau / 16
                safe = check(x + cos(angle) * distance, z + sin(angle) * distance)
                if safe is not None:
                    return safe
        return None

    def move_xz(self, point, dx, dz, feet, radius, step=.24, can_move=None):
        count = max(1, ceil(hypot(dx, dz) / .25))
        dx, dz = dx / count, dz / count
        x, z = point.x, point.z
        for _ in range(count):
            if self.free_at(x + dx, z, feet, radius, step) and (
                can_move is None or can_move(x, z, x + dx, z, feet)
            ):
                x += dx
                feet = max(feet, self.supports_at(x, z, feet + step, radius))
            if self.free_at(x, z + dz, feet, radius, step) and (
                can_move is None or can_move(x, z, x, z + dz, feet)
            ):
                z += dz
            feet = max(feet, self.supports_at(x, z, feet + step, radius))
        point.x, point.z = x, z
        return feet

    def move(self, point, offset, feet, radius, step=.24):
        self.move_xz(point, offset.x, offset.z, feet, radius, step)

    def steer_xz(self, point, dx, dz, distance, feet, radius, side, can_move=None):
        distance_ahead = min(1.15, abs(distance) + .66) * (1 if distance >= 0 else -1)
        if distance and not self.free_at(
            point.x + dx * distance_ahead, point.z + dz * distance_ahead, feet, radius, .48
        ):
            dx, dz = dz * side, -dx * side
            if not self.free_at(point.x + dx * .78, point.z + dz * .78, feet, radius, .48):
                dx, dz = -dx, -dz
            distance = abs(distance)
        self.move_xz(point, dx * distance, dz * distance, feet, radius, .48, can_move)

    def steer(self, point, direction, distance, feet, radius, side):
        self.steer_xz(point, direction.x, direction.z, distance, feet, radius, side)

    def ray_distance(self, origin, heading, limit):
        nearest = limit
        for lo, hi, _ in self.obstacles:
            entry, exit_ = -inf, inf
            for start, direction, low, high in zip(origin, heading, lo, hi):
                if direction == 0:
                    if not low <= start <= high:
                        break
                    continue
                first, last = sorted(((low - start) / direction, (high - start) / direction))
                entry, exit_ = max(entry, first), min(exit_, last)
                if entry > exit_:
                    break
            else:
                if exit_ >= 0:
                    nearest = min(nearest, entry if entry >= 0 else exit_)
        return nearest

    def distance_to_cover(self, origin, heading, limit):
        return self.ray_distance(xyz(origin), xyz(heading), limit)

    def blocks_xyz(self, origin, target):
        delta = tuple(b - a for a, b in zip(origin, target))
        length = sqrt(sum(component ** 2 for component in delta))
        if length < .0001:
            return False
        return self.ray_distance(origin, (tuple(d / length for d in delta)), length) < length - .025

    def blocks(self, origin, target):
        return self.blocks_xyz(xyz(origin), xyz(target))

    def ground_hit_distance(self, origin, heading, limit):
        ox, oy, oz = xyz(origin)
        dx, dy, dz = xyz(heading)
        if dy >= -.002:
            return -1
        distance = (.07 - oy) / dy
        if not 0 <= distance <= limit:
            distance = inf
        for lo, hi, walkable in self.obstacles:
            if not walkable:
                continue
            hit = (hi[1] + .07 - oy) / dy
            if 0 <= hit <= limit and hit < distance and lo[0] <= ox + dx * hit <= hi[0] and lo[2] <= oz + dz * hit <= hi[2]:
                distance = hit
        if not isfinite(distance):
            return -1
        cover = self.ray_distance((ox, oy, oz), (dx, dy, dz), distance)
        return max(0, cover - .14) if cover < distance else distance


DODGE_COOLDOWN = .88


def cylinder_blocks(x, z, next_x, next_z, feet, height, center_x, center_z, base, top, radius):
    if feet >= top or feet + height <= base:
        return False
    next_gap = (next_x - center_x) ** 2 + (next_z - center_z) ** 2
    old_gap = (x - center_x) ** 2 + (z - center_z) ** 2
    return next_gap < radius ** 2 and next_gap < old_gap


class PlayerMovement:
    body_radius = PLAYER_RADIUS
    dodge_duration = .22
    dodge_speed = 19

    def __init__(self, eye_height, radius):
        self.eye_height = eye_height
        self.radius = radius
        self.reset()

    def reset(self):
        self.vertical_speed = self.jumps = self.dodge_until = self.dodge_ready = 0
        self.dash_x = self.dash_z = 0
        self.airborne = False

    def on_teleport(self, player, terrain):
        self.vertical_speed = 0
        feet = player.y - self.eye_height
        floor = terrain.supports_at(player.x, player.z, feet + .05, self.body_radius, True)
        if feet <= floor + .05:
            self.jumps = 0

    def teleport(self, player, destination, terrain):
        x, y, z = xyz(destination)
        feet = max(0, y - self.eye_height)
        if not terrain.free_at(x, z, feet, self.body_radius, .24):
            return False
        floor = terrain.supports_at(x, z, feet + .24, self.body_radius)
        player.x, player.y, player.z = x, max(self.eye_height + floor, y), z
        self.on_teleport(player, terrain)
        return True

    def jump(self):
        if self.jumps == 2:
            return False
        self.vertical_speed = 7.3 if self.jumps == 0 else 6.8
        self.jumps += 1
        return True

    def dodge(self, time, movement, yaw):
        if time < self.dodge_ready:
            return False
        length = hypot(movement.x, movement.z)
        if length:
            self.dash_x, self.dash_z = movement.x / length, movement.z / length
        else:
            self.dash_x, self.dash_z = -sin(yaw), -cos(yaw)
        self.dodge_until = time + self.dodge_duration
        self.dodge_ready = time + DODGE_COOLDOWN
        return True

    def dodging(self, time):
        return time < self.dodge_until

    def dodge_remaining(self, time):
        return max(0, self.dodge_ready - time)

    def update(self, player, terrain, time, dt, movement, speed, foes=()):
        dash_time = min(dt, max(0, self.dodge_until - time + dt))
        walk = speed * (dt - dash_time)
        dash = self.dodge_speed * dash_time
        feet = player.y - self.eye_height
        bodies = []
        reach = dash + walk + 3
        for foe in foes:
            position = foe.body.position
            if abs(position.x - player.x) > reach or abs(position.z - player.z) > reach:
                continue
            body_radius = getattr(foe, 'collisionRadius', .45)
            base = getattr(foe, 'collisionBase', 0)
            top = base + getattr(foe, 'collisionHeight', 1.65)
            bodies.append((position.x, position.z, base, top, body_radius + self.body_radius))

        def clears_foes(x, z, nx, nz, height):
            return not any(cylinder_blocks(x, z, nx, nz, height, PLAYER_HEIGHT, *body) for body in bodies)

        if not terrain.free_at(player.x, player.z, feet, self.body_radius, .24):
            safe = terrain.spawn_position(player.x, player.z, self.body_radius, self.radius, feet)
            if safe is not None:
                player.x, _, player.z = safe
        stepped_feet = terrain.move_xz(player, self.dash_x * dash + movement.x * walk,
                                       self.dash_z * dash + movement.z * walk, feet, self.body_radius,
                                       can_move=clears_foes if bodies else None)
        x, z = player.x, player.z
        floor = max(terrain.supports_at(x, z, stepped_feet, self.body_radius),
                    terrain.supports_at(x, z, feet + .015, self.body_radius, True))
        for cx, cz, _, top, extent in bodies:
            if feet >= top - .015 and (x - cx) ** 2 + (z - cz) ** 2 < extent ** 2:
                floor = max(floor, top)
        grounded = floor + self.eye_height
        height = player.y
        if self.vertical_speed or height > grounded + .001:
            self.vertical_speed -= 19 * dt
            height += self.vertical_speed * dt
        if height <= grounded and self.vertical_speed <= 0:
            height = grounded
            self.jumps = self.vertical_speed = 0
        player.y = height
        self.airborne = height > grounded + .015
        flat_limit(player, self.radius)
        return self.dodge_speed if dash_time else hypot(movement.x, movement.z) * speed


def segment_gap_squared(start, end, point):
    delta = tuple(b - a for a, b in zip(start, end))
    length_sq = sum(d*d for d in delta)
    projection = sum((p-a)*d for p, a, d in zip(point, start, delta))
    fraction = max(0, min(1, projection / length_sq)) if length_sq else 0
    return sum((a + d*fraction - p)**2 for a, d, p in zip(start, delta, point))


def select_target_index(foes, player, camera, heading, reach, terrain):
    avatar = xyz(player)
    view = xyz(camera)
    look = xyz(heading)
    best, selected = .982, -1
    for index, foe in enumerate(foes):
        target = xyz(foe.body.position)
        relative = tuple(b - a for a, b in zip(avatar, target))
        if sum(d*d for d in relative) > reach**2 or sum(a*b for a, b in zip(relative, look)) < .22:
            continue
        relative = tuple(b - a for a, b in zip(view, target))
        length = sqrt(sum(d*d for d in relative))
        angle = sum(a*b for a, b in zip(relative, look)) / length if length else 0
        if angle > best and not terrain.blocks_xyz(view, target):
            best, selected = angle, index
    return selected


def projectile_segment(terrain, origin, velocity, dt):
    speed = sqrt(sum(v*v for v in velocity))
    if not speed or dt <= 0:
        return origin, False
    heading = tuple(v/speed for v in velocity)
    travel = speed*dt
    distance = terrain.ray_distance(origin, heading, travel + 1e-6)
    return tuple(a+b*min(distance, travel) for a,b in zip(origin, heading)), distance <= travel


def step_player_projectile(shot, position, foes, terrain, dt):
    """Return a hit index, -2 for cover or -1 if there was no contact."""
    shot.life -= dt
    origin = xyz(position)
    end, blocked = projectile_segment(terrain, origin, xyz(shot.velocity), dt)
    position.x, position.y, position.z = end
    if blocked:
        return -2
    for index, foe in enumerate(foes):
        if segment_gap_squared(origin, end, xyz(foe.body.position)) < .95:
            return index
    return -1
