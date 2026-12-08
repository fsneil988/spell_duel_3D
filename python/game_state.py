"""Game session, spell queue, equipment rules and training statistics."""

import json

from encounters import stages


class GameState:
    def __init__(self):
        self.mode = 'menu'
        self.stage = 0
        self.reset('menu')

    def reset(self, session):
        self.session = session
        self.health = 100
        self.clock = self.shield = 0
        self.cooldowns = {}
        self.releases = []

    def tick(self, dt):
        self.clock += dt
        return self.clock

    def heal(self, amount):
        self.health = min(100, self.health + amount)

    def damage(self, amount):
        self.health = max(0, self.health - amount)

    def guard(self, until):
        self.shield = max(self.shield, until)

    def shorten(self, source, amount):
        for spell_id, until in self.cooldowns.items():
            if spell_id != source and until > self.clock:
                self.cooldowns[spell_id] = max(self.clock, until - amount)

    def cooldown(self, spell_id):
        return max(0, self.cooldowns.get(spell_id, 0) - self.clock)

    def queue_cast(self, spell_id, cooldown, buildup):
        if self.session != 'training':
            if self.cooldown(spell_id):
                return False
            self.cooldowns[spell_id] = self.clock + cooldown
        self.releases.append((spell_id, self.clock + buildup))
        return True

    def pop_release(self):
        for index in range(len(self.releases) - 1, -1, -1):
            spell_id, ready = self.releases[index]
            if ready <= self.clock:
                self.releases.pop(index)
                return spell_id
        return ''

    def roster(self):
        return json.dumps(stages[self.stage]['enemies'] if self.session == 'battle' else [])

    def outcome(self, foe_count):
        if self.health <= 0:
            return 'lose'
        if self.session == 'battle' and not foe_count:
            return 'win'
        return ''


class TrainingStats:
    def __init__(self):
        self.reset()

    def reset(self):
        self.last_damage = self.total_damage = self.hits = 0

    def record(self, damage):
        self.last_damage = damage
        self.total_damage += damage
        self.hits += 1


def normalize_loadout(encoded, known, defaults, limit):
    ids = json.loads(encoded)
    if not isinstance(ids, list):
        return defaults
    available = set(json.loads(known))
    unique = dict.fromkeys(spell for spell in ids if isinstance(spell, str) and spell in available)
    return json.dumps(list(unique)[:limit])


class Equipment:
    def __init__(self, encoded, limit):
        self.ids = json.loads(encoded)
        self.limit = limit
        self.saved_loadout = None

    @property
    def training(self):
        return self.saved_loadout is not None

    def choices(self):
        return json.dumps(self.ids)

    def toggle(self, spell):
        if spell in self.ids:
            self.ids.remove(spell)
        elif len(self.ids) < self.limit:
            self.ids.append(spell)
        else:
            return False
        return True

    def start_training(self):
        self.saved_loadout = self.ids.copy()

    def end_training(self):
        if not self.training:
            return False
        self.ids = self.saved_loadout
        self.saved_loadout = None
        return True
