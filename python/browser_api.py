"""Small bridge surface loaded by the browser and by the Node integration tests."""

import json

import spell_timing
from ability_casts import cast_choreography
from ability_frames import ability_frame
from encounters import enemyAttacks, enemyTypes, stages
from effect_swarms import swarm_frame
from enemies import (attack_heights, attack_hits, attack_profile, damage_enemy, enemy_footprint,
                     enemy_phase, enemy_spawn_position, finish_attack, flurry_step,
                     projectile_velocity, spawn_stats, step_enemy, step_projectile)
from game_state import Equipment, GameState, TrainingStats, normalize_loadout
from impact_frames import chaos_frame, impact_frame, impact_lighting, scatter_frame
from enemy_models import enemy_model, enemy_pose
from model_config import mesh_config, stage_scenery
from stage_models import stage_models
from otherworld_frames import otherworld_frame
from physics import (PLAYER_RADIUS, DODGE_COOLDOWN, PlayerMovement, Terrain, flat_limit,
                     select_target_index, step_player_projectile)
from presentation import (AvatarMotion, bolt_pose, cast_pose, cast_windup,
                          ceremony_cue, ceremony_impact, rain_frame,
                          rift_pose, rock_frame, rock_paths, seal_pose, summon_pose,
                          sun_pose)
from smallmagic_frames import smallmagic_cue, smallmagic_frame
from spell_data import spell_catalog, spell_power
from standard_combat import AbilitiesState, cast_standard, damage_area, poison_record, update_poison
from summon_combat import constrain_to_circle, push_from, summon_catalog, summon_motion, summon_pulse
from survival import CHUNK_SIZE, endless_landforms, experience_motion, experience_reward


def encounter_catalog():
    return json.dumps((stages, enemyTypes, enemyAttacks), ensure_ascii=False)


def spell_clocks():
    return json.dumps({name: value for name, value in vars(spell_timing).items()
                       if not name.startswith('_')})


def open_vfx(name, dependencies):
    from vfx_bridge import open_vfx as configure
    return configure(name, dependencies)


def vfx_export(module, name, args):
    from vfx_bridge import vfx_export as call
    return call(module, name, args)
