import json
import unittest
from types import SimpleNamespace as Point

from enemies import attack_hits, choose_attack, spawn_stats, step_enemy, step_projectile
from game_state import Equipment, GameState, TrainingStats, normalize_loadout
from physics import PlayerMovement, Terrain


def vector(x=0, y=0, z=0):
    return Point(x=x, y=y, z=z)


class GameStateTests(unittest.TestCase):
    def test_execution_has_one_cooldown_and_no_queued_release(self):
        game = GameState()
        game.reset('battle')
        self.assertTrue(game.begin_cast('death_note', 60))
        self.assertFalse(game.begin_cast('death_note', 60))
        self.assertEqual(game.cooldown('death_note'), 60)
        self.assertFalse(game.casting)
        game.reset('training')
        self.assertTrue(game.begin_cast('death_note', 60))
        self.assertTrue(game.begin_cast('death_note', 60))
        self.assertEqual(game.cooldown('death_note'), 0)


    def test_battle_roster_cooldown_and_outcome(self):
        game = GameState()
        game.stage = 4
        game.reset('battle')
        wave = json.loads(game.roster())
        self.assertTrue(wave)
        self.assertNotIn('warden', [enemy[0] for enemy in wave])  # Spawned separately after the wave.
        self.assertTrue(game.queue_cast('fire', 1.5, .25))
        self.assertFalse(game.queue_cast('fire', 1.5, .25))
        self.assertEqual(game.pop_release(), '')
        game.tick(.25)
        self.assertEqual(game.pop_release(), 'fire')
        game.shorten('borrow', 2)
        self.assertEqual(game.cooldown('fire'), 0)
        self.assertEqual(game.outcome(0), 'win')
        game.damage(100)
        self.assertEqual(game.outcome(0), 'lose')

    def test_training_tutorial_uses_temporary_slots(self):
        equipment = Equipment('["ice","doom"]', 6, '["doom","slashes"]')
        equipment.start_training('["shield","fire","doom"]')
        self.assertEqual(json.loads(equipment.choices()), ['shield', 'fire', 'doom'])
        equipment.toggle('slashes')
        self.assertTrue(equipment.end_training())
        self.assertEqual(json.loads(equipment.choices()), ['ice', 'doom'])

    def test_training_stats_and_loadout_restore(self):
        game = GameState()
        game.reset('training')
        self.assertTrue(game.queue_cast('fire', 1.5, 0))
        self.assertTrue(game.queue_cast('fire', 1.5, 0))
        self.assertEqual(game.outcome(0), '')
        stats = TrainingStats()
        stats.record(14)
        stats.record(9.5)
        self.assertEqual((stats.last_damage, stats.total_damage, stats.hits), (9.5, 23.5, 2))
        stats.reset()
        self.assertEqual(stats.hits, 0)
        ids = normalize_loadout('["removed","ice","fire","ice"]', '["fire","ice"]', '["fire"]', 6)
        equipment = Equipment(ids, 2)
        equipment.start_training()
        self.assertTrue(equipment.toggle('fire'))
        self.assertTrue(equipment.toggle('spark'))
        self.assertFalse(equipment.toggle('storm'))
        self.assertTrue(equipment.end_training())
        self.assertEqual(json.loads(equipment.choices()), ['ice', 'fire'])


    def test_ultimate_slot_is_independent_and_restored_after_training(self):
        regular = ['shield', 'fire', 'ice', 'gust', 'spark', 'meteor']
        ultimates = json.dumps(['doom', 'lances'])
        equipment = Equipment(json.dumps(regular + ['doom']), 6, ultimates)
        equipment.start_training()
        self.assertTrue(equipment.toggle('lances'))
        self.assertFalse(equipment.toggle('quake'))
        self.assertTrue(equipment.toggle('meteor'))
        self.assertTrue(equipment.toggle('quake'))
        self.assertEqual(equipment.ids, regular[:-1] + ['quake', 'lances'])
        equipment.end_training()
        self.assertEqual(equipment.ids, regular + ['doom'])


class PhysicsAndEnemyTests(unittest.TestCase):
    def test_normal_campaign_boss_health(self):
        for stage, expected in enumerate([580,750,900,1050,1200,800,1450,1230,1343,1461]):
            strength = (1.9 + stage*.11) * (.7 if stage == 5 else 1)
            self.assertEqual(spawn_stats('warden',stage,0,'normal',strength,True)[0],expected)
            for diff in ('easy','hard'):
                self.assertEqual(spawn_stats('warden',stage,0,diff,strength,True),
                                 spawn_stats('warden',stage,0,diff,strength))

    def test_ronin_volley_and_vertical_blade(self):
        from enemies import boss_action, attack_profile
        from math import degrees
        for phase in (1, 2):
            self.assertEqual(boss_action('ronin','warden',0,20,phase),'roninFan')
            self.assertEqual(boss_action('ronin','warden',1,2,phase),'crescent')
            angles=attack_profile('roninFan',phase)[2]
            self.assertEqual([round(degrees(a)) for a in angles],[-30,-15,0,15,30])
        for x,y,result in [(1,4,2),(1.1,1.65,0),(0,6,0)]:
            blade=Point(group=Point(position=vector(0,1.1,-1)),velocity=vector(0,0,23),
                        life=3,crescentWidth=2.1)
            self.assertEqual(step_projectile(blade,vector(x,y,0),Terrain(),.1,29),result)

    def test_lion_sweep_and_ranged_fallback(self):
        from enemies import boss_action
        for phase in (1, 2):
            for sequence in range(4):
                self.assertEqual(boss_action('lionGuard', 'warden', sequence, 5, phase),
                                 'storm' if sequence % 2 else 'lionSlash')
                self.assertEqual(boss_action('lionGuard', 'warden', sequence, 5.01, phase), 'storm')
        terrain = Terrain()
        def hits(x, z):
            return attack_hits('lionSlash', vector(), vector(), vector(0, 0, 1),
                               vector(x, 1.65, z), terrain)
        self.assertTrue(hits(0, 5))
        self.assertFalse(hits(0, 5.01))
        self.assertTrue(hits(4, 1))
        self.assertFalse(hits(4, .5))
        self.assertFalse(hits(0, -2))

    def test_twin_boss_roles_and_clear_condition(self):
        from enemies import boss_action
        for phase in (1, 2):
            for sequence in range(4):
                self.assertEqual(boss_action('blackDragon', 'warden', sequence, 55, phase),
                                 'slam' if sequence % 2 else 'storm')
                self.assertEqual(boss_action('raider', 'warden', sequence, 55, phase),
                                 'storm' if sequence % 2 else 'orb')
                self.assertEqual(boss_action('martial', 'warden', sequence, 55, phase),
                                 'slash' if sequence % 2 else 'orb')
            self.assertEqual(boss_action('mahoraga', 'warden', 0, 7, phase), '')
            self.assertEqual(boss_action('mahoraga', 'warden', 0, 2, phase), 'slash')
            self.assertEqual(boss_action('mahoraga', 'warden', 1, 2, phase), 'slam')
            self.assertEqual(boss_action('sukuna', 'warden', 0, 7, phase), 'barrage')
            self.assertEqual(boss_action('sukuna', 'warden', 1, 7, phase), 'storm')
        game = GameState()
        game.stage = 5
        game.reset('battle')
        self.assertEqual([game.outcome(n) for n in (2, 1, 0)], ['', '', 'win'])


    def test_stage_architecture_matches_cover_and_spawn_clearance(self):
        from stage_models import stage_models
        from model_config import LAYOUTS
        from encounters import stage_roster
        from enemies import enemy_footprint
        for index, layout in enumerate(LAYOUTS[:4]):
            boxes = json.loads(stage_models(index, 30))['box']
            terrain = Terrain()
            for group in ('cover', 'steps'):
                for x, z, w, d, h in layout[group]:
                    terrain.add(Point(min=vector(x-w/2, 0, z-d/2),
                                      max=vector(x+w/2, h, z+d/2)), group == 'steps')
                    if group == 'cover':
                        # A full-width top slab must line up with its collision box.
                        self.assertIn([x, round(h-.09, 4), z, w, .18, d, 0],
                                      [row[1:8] for row in boxes])
                    else:
                        self.assertEqual(terrain.height_at(x, z), h)
            self.assertTrue(terrain.free_at(0, 14, 0, .44, 0))
            for difficulty in ('easy', 'normal', 'hard'):
                occupied = [(0, 14, .44)]
                for kind, x, z in stage_roster(index, difficulty):
                    radius, _ = enemy_footprint(kind)
                    spawn = terrain.spawn_position(x, z, radius, 28, occupied=occupied)
                    self.assertIsNotNone(spawn)
                    sx, sy, sz = spawn
                    self.assertTrue(terrain.free_at(sx, sz, sy, radius, 0))
                    occupied.append((sx, sz, radius))

    def test_projectiles_stop_at_wall_even_on_exact_frame_boundary(self):
        from physics import step_player_projectile
        terrain = Terrain()
        terrain.add(Point(min=vector(-1,0,2), max=vector(1,3,2.1)), False)
        for dt in (.2,.4):
            shot = Point(velocity=vector(0,0,10), life=1, group=Point(position=vector(0,1,0)))
            self.assertEqual(step_projectile(shot,vector(0,1.65,2.3),terrain,dt,20),1)
            self.assertEqual(shot.group.position.z,2)
            pos = vector(0,1,0)
            self.assertEqual(step_player_projectile(shot,pos,[],terrain,dt),-2)
            self.assertEqual(pos.z,2)


    def test_player_stops_at_enemy_body_but_can_pass_above_it(self):
        terrain = Terrain()
        movement = PlayerMovement(1.65, 29)
        player = vector(0, 1.65)
        enemy = Point(body=Point(position=vector(2, .75)), collisionBase=0,
                      collisionHeight=1.2, collisionRadius=.6)
        movement.update(player, terrain, .45, .45, vector(1), 5.8, [enemy])
        self.assertLessEqual(player.x, .97)
        player.y = 3.45
        movement.update(player, terrain, .60, .15, vector(1), 5.8, [enemy])
        self.assertGreater(player.x, 1.60)
        movement.update(player, terrain, .80, .20, vector(), 0, [enemy])
        self.assertAlmostEqual(player.y, 2.85)

    def test_player_lands_on_solid_cover_after_jump(self):
        terrain = Terrain()
        terrain.add(Point(min=vector(-1, 0, -1), max=vector(1, 2, 1)), False)
        player = vector(0, 3.95)
        movement = PlayerMovement(1.65, 29)
        movement.vertical_speed = -8
        movement.update(player, terrain, .08, .08, vector(), 0)
        self.assertAlmostEqual(player.y, 3.65)
        self.assertEqual(movement.vertical_speed, 0)
        movement.update(player, terrain, .13, .05, vector(1), 5.8)
        self.assertGreater(player.x, 0)
        player.x, player.y = 0, 1.9
        movement.update(player, terrain, .15, .02, vector(), 0)
        self.assertTrue(terrain.free_at(player.x, player.z, player.y - 1.65, .30, 0))

    def test_spawn_redirects_out_of_cover_and_rejects_sealed_arena(self):
        terrain = Terrain()
        terrain.add(Point(min=vector(-9, 0, -9), max=vector(9, 4, 9)), False)
        x, y, z = terrain.spawn_position(0, 0, .8, 29)
        self.assertTrue(terrain.free_at(x, z, y, .8, 0))
        self.assertIsNone(terrain.spawn_position(0, 0, .8, 5))

    def test_player_jumps_dodges_and_cannot_teleport_inside_cover(self):
        terrain = Terrain()
        terrain.add(Point(min=vector(2, 0, -1), max=vector(3, 4, 1)), False)
        player = vector(0, 1.65)
        movement = PlayerMovement(1.65, 21)
        self.assertTrue(movement.jump())
        movement.update(player, terrain, .04, .04, vector(), 0)
        self.assertGreater(player.y, 1.65)
        self.assertTrue(movement.jump())
        self.assertFalse(movement.jump())
        self.assertTrue(movement.dodge(.1, vector(1), 0))
        self.assertFalse(movement.dodge(.2, vector(1), 0))
        self.assertFalse(movement.teleport(player, vector(2.5, 1.65), terrain))
        self.assertTrue(movement.teleport(player, vector(-1, 1.65), terrain))

    def test_enemy_crosses_raised_edges_without_repeated_relocation(self):
        terrain = Terrain()
        terrain.add(Point(min=vector(0, 0, -2), max=vector(2, .4, 2)), True)
        foe = Point(id='blade', body=Point(position=vector(-1, 1)), hp=76,
                    side=1, sequence=0, slow=0, windup=0, attack=100, collisionBase=0)
        floors = []
        for i in range(100):
            before = foe.body.position.x
            step_enemy(foe, vector(12, 1.65), [foe], terrain, i*.02, .02, False, 0)
            self.assertGreater(foe.body.position.x, before)
            if not floors or floors[-1] != foe.collisionBase:
                floors.append(foe.collisionBase)
        self.assertEqual(floors, [0, .4, 0])

    def test_enemy_windup_freeze_and_projectile(self):
        terrain = Terrain()
        player = vector(0, 1.65, .9)
        hp, ready, side = spawn_stats('blade', 0, 0)
        foe = Point(id='blade', body=Point(position=vector(0, 1)), hp=hp, side=side,
                    sequence=0, slow=0, windup=0, attack=ready, frozenUntil=0)
        self.assertEqual(choose_attack('warden', 3, 8), 'barrage')
        action = step_enemy(foe, player, [foe], terrain, .3, .02, False, 0)[0]
        self.assertEqual(action, 'slash')
        expected = foe.windup
        foe.frozenUntil = 1.2
        self.assertEqual(step_enemy(foe, player, [foe], terrain, .45, .1, True, .52)[0], '')
        self.assertGreater(foe.windup, expected)
        self.assertTrue(attack_hits('slash', vector(), vector(), vector(0, 0, 1), player, terrain))
        shot = Point(group=Point(position=vector(0, 1, -1)), velocity=vector(0, 0, 10), life=1)
        self.assertEqual(step_projectile(shot, player, terrain, .2, 21), 2)


class PythonSpellAndPresentationTests(unittest.TestCase):
    def test_spell_catalog_and_shared_clocks(self):
        from ability_casts import shrine_hits
        from spell_data import SPELLS, spell_power
        from spell_timing import eclipseTiming, shrineWaves

        self.assertEqual(len([spell for spell in SPELLS.values() if spell['category'] == 'ultimate']), 6)
        self.assertNotIn('vfx_86', SPELLS)
        self.assertEqual(spell_power(2, 0), (26, 2, 1.25))
        self.assertEqual(len(eclipseTiming['beats']), 27)
        self.assertTrue(shrine_hits(0, 0, 6, shrineWaves[0]))
        self.assertFalse(shrine_hits(7, 0, 6, shrineWaves[0]))

    def test_model_recipes_and_cast_animation(self):
        from model_config import CRESTS, backdrop_relief, stage_relief
        from presentation import AvatarMotion, bolt_pose, sun_pose

        for theme in CRESTS:
            parts = backdrop_relief(theme)
            towers = {part[7] for part in parts if part[0] == 'group'}
            self.assertEqual(towers, {'tower0', 'tower1'})
            self.assertEqual({part[1] for part in parts if part[0] == 'relief'}, towers)
        self.assertEqual(sum(part[0] == 'cylinder' for part in stage_relief(2, 3, 4, 'forge')), 2)
        position, _ = bolt_pose(1, 4, 2, -4)
        self.assertEqual(position, (4, 2, -4))
        self.assertEqual(sun_pose(1.45, 5, 0, 1, 8)[0][2], 0)
        motion = AvatarMotion()
        motion.release('ow_excalibur', 'ability')
        _, _, arms, raised, *_ = motion.update(0, 0, .7, False, 1)
        self.assertGreater(raised, .95)
        self.assertGreater(arms[0], 2.8)
