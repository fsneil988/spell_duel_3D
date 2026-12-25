"""Game session, spell queue, equipment rules and training statistics."""

import json
from collections import deque

from encounters import stage_roster
from survival import Survival


class GameState:
    def __init__(self):
        self.mode = 'menu'
        self.stage = 0
        self.difficulty = 'normal'
        self.reset('menu')

    def reset(self, session):
        self.session = session
        self.max_health = self.health = 100
        self.clock = self.shield = 0
        self.cooldowns = {}
        self.releases = []
        self.survival = Survival()

    def tick(self, dt, freeze_player=False):
        if freeze_player:
            for key, end in self.cooldowns.items():
                if end > self.clock:
                    self.cooldowns[key] += dt
            if self.shield > self.clock:
                self.shield += dt
            self.releases = [(key, end+dt) for key, end in self.releases]
        self.clock += dt
        return self.clock

    def heal(self, amount):
        self.health = min(self.max_health, self.health + amount)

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

    def begin_cast(self, spell_id, cooldown):
        if self.session != 'training':
            if self.cooldown(spell_id):
                return False
            self.cooldowns[spell_id] = self.clock + cooldown
        return True

    def queue_cast(self, spell_id, cooldown, buildup):
        if not self.begin_cast(spell_id, cooldown):
            return False
        self.releases.append((spell_id, self.clock + buildup))
        return True

    @property
    def casting(self):
        return bool(self.releases)

    def pop_release(self):
        for index in range(len(self.releases) - 1, -1, -1):
            spell_id, ready = self.releases[index]
            if ready <= self.clock:
                self.releases.pop(index)
                return spell_id
        return ''

    def roster(self):
        if self.session != 'battle':
            return '[]'
        return json.dumps(stage_roster(self.stage, self.difficulty))

    def next_spawns(self, alive, x, z):
        roster = self.survival.spawn(self.clock, alive, x, z, self.difficulty)
        return json.dumps(roster) if roster else ''

    def gain_experience(self, amount):
        levels = self.survival.gain(amount)
        if levels:
            self.health = 100
        return levels

    def damage_multiplier(self):
        return self.survival.damage_multiplier if self.session == 'endless' else 1

    def survival_status(self):
        state = self.survival
        return state.level, state.xp, state.required, state.next_boss

    def outcome(self, foe_count):
        if self.health <= 0:
            return 'lose'
        if self.session == 'battle' and not foe_count:
            return 'win'
        return ''


class TrainingStats:
    def __init__(self):
        self.saved = {}
        self.reset()

    def reset(self):
        self.last_damage = self.total_damage = self.hits = 0
        self.first = self.last = None
        self.timeline = deque(maxlen=12)
        self.sources = {}
        self.kinds = {}
        self.equipment = {}

    def record(self, damage, clock=0, spell='unknown', kind='direct', equipment='[]'):
        if damage <= 0:
            return
        self.last_damage = damage
        self.total_damage += damage
        self.hits += 1
        if self.first is None:
            self.first = clock
        self.last = clock
        self.timeline.append((clock - self.first, spell, kind, damage))
        source = self.sources.setdefault(spell, [0, 0])
        source[0] += damage
        source[1] += 1
        self.kinds[kind] = self.kinds.get(kind, 0) + damage
        if equipment not in self.equipment:
            self.equipment[equipment] = json.loads(equipment)

    def _summary(self):
        duration = self.last - self.first if self.first is not None else 0
        return dict(damage=self.total_damage, hits=self.hits, duration=duration,
                    dps=self.total_damage / duration if duration else 0)

    def report(self):
        ranking = sorted(self.sources.items(), key=lambda item: -item[1][0])
        return json.dumps(dict(self._summary(), kinds=self.kinds,
                               sources=[(spell, *values) for spell, values in ranking],
                               timeline=list(reversed(self.timeline))))

    def save(self, slot):
        if slot in ('A', 'B') and self.hits:
            self.saved[slot] = dict(self._summary(), configurations=list(self.equipment.values()))

    def comparison(self):
        return json.dumps(self.saved)


def normalize_loadout(encoded, known, defaults, limit, ultimate_ids='[]'):
    ids = json.loads(encoded)
    if not isinstance(ids, list):
        return defaults
    available = set(json.loads(known))
    unique = dict.fromkeys(spell for spell in ids if isinstance(spell, str) and spell in available)
    ultimates = json.loads(ultimate_ids)
    slots = [s for s in unique if s not in ultimates][:limit]
    if ultimates:
        slots.append(next((s for s in unique if s in ultimates), ultimates[0]))
    return json.dumps(slots)


class Equipment:
    def __init__(self, encoded, limit, ultimate_ids='[]'):
        self.ultimates = set(json.loads(ultimate_ids))
        self.ids = json.loads(encoded)
        self.limit = limit
        self.saved_loadout = None

    @property
    def training(self):
        return self.saved_loadout is not None

    def choices(self):
        return json.dumps(self.ids)

    def toggle(self, spell):
        if spell in self.ultimates:
            self.ids[-1] = spell
        elif spell in self.ids:
            self.ids.remove(spell)
        elif len(self.ids) - bool(self.ultimates) < self.limit:
            self.ids.insert(len(self.ids) - bool(self.ultimates), spell)
        else:
            return False
        return True

    def start_training(self, practice_ids=None):
        self.saved_loadout = self.ids.copy()
        if practice_ids:
            self.ids = json.loads(practice_ids)

    def end_training(self):
        if not self.training:
            return False
        self.ids = self.saved_loadout
        self.saved_loadout = None
        return True
