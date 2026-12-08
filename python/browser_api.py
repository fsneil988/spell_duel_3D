"""Small bridge surface loaded by the browser and by the Node integration tests."""

import json

from enemies import attack_heights, damage_enemy, attack_hits, finish_attack, projectile_velocity, spawn_stats, step_enemy, step_projectile
from encounters import enemyAttacks, enemyTypes, stages
from game_state import Equipment, GameState, TrainingStats, normalize_loadout
from physics import DODGE_COOLDOWN, PlayerMovement, Terrain, flat_limit, select_target_index, step_player_projectile


def encounter_catalog():
    return json.dumps((stages, enemyTypes, enemyAttacks), ensure_ascii=False)
