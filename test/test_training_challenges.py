import json
import unittest
from types import SimpleNamespace

from enemies import enemy_phase, attack_profile, screen_direction, spawn_stats, tactical_motion
from game_state import GameState, TrainingStats
from survival import Survival, endless_landforms, experience_motion, experience_reward


class TrainingTests(unittest.TestCase):
    def test_damage_window_comparison_and_reset(self):
        stats = TrainingStats()
        stats.record(20, 2, 'fire', 'direct', '["fire"]')
        stats.record(10, 4, 'fire', 'periodic')
        stats.record(30, 6, 'familiar', 'summon')
        snapshot = json.loads(stats.report())
        self.assertEqual(snapshot['dps'], 15)
        self.assertEqual(snapshot['sources'], [['fire', 30, 2], ['familiar', 30, 1]])
        self.assertEqual(snapshot['kinds']['periodic'], 10)
        stats.save('A')
        stats.reset()
        self.assertEqual(json.loads(stats.report())['dps'], 0)
        self.assertEqual(json.loads(stats.comparison())['A']['damage'], 60)
        self.assertIn(['fire'], json.loads(stats.comparison())['A']['configurations'])


class ChallengeTests(unittest.TestCase):
    def test_ten_stages_with_three_ordered_difficulties(self):
        game = GameState()
        for stage in range(10):
            game.stage = stage
            game.reset('battle')
            counts = []
            for difficulty in ('easy', 'normal', 'hard'):
                game.difficulty = difficulty
                counts.append(len(json.loads(game.roster())))
            self.assertLess(counts[0], counts[1])
            self.assertLess(counts[1], counts[2])
        self.assertEqual(game.outcome(0), 'win')

    def test_warden_and_challenge_attack_profile(self):
        self.assertEqual(enemy_phase('warden', 50, 100), 2)
        self.assertEqual(enemy_phase('warden', 51, 100), 1)
        self.assertEqual(enemy_phase('blade', 1, 100), 1)
        delay, damage, spread = attack_profile('barrage', 2, 'hard')
        self.assertLess(delay, .74)
        self.assertGreater(damage, 15)
        self.assertEqual(len(spread), 5)
        difficulties = ('easy', 'normal', 'hard')
        health = [spawn_stats('brute', 7, 0, difficulty)[0] for difficulty in difficulties]
        hits = [attack_profile('slam', 1, difficulty)[1] for difficulty in difficulties]
        self.assertTrue(health[0] < health[1] < health[2])
        self.assertTrue(hits[0] < hits[1] < hits[2])

    def test_ranged_repositioning_and_melee_cover(self):
        def point(x, z):
            return SimpleNamespace(x=x, z=z)

        dx, dz, movement = tactical_motion('shooter', 1, 0, 2, True, 5.3, 1)
        self.assertEqual((dx, dz), (1, 0))
        self.assertLess(movement, 0)
        ally = SimpleNamespace(id='shooter', body=SimpleNamespace(position=point(3, 0)))
        self.assertEqual(screen_direction(point(0, 1), point(6, 0), [ally], 6), (4.8, -1))
        self.assertIsNone(screen_direction(point(0, 1), point(12, 0), [ally], 12))


class SurvivalTests(unittest.TestCase):
    def test_boss_deadlines_and_level_overflow(self):
        state = Survival()
        self.assertFalse(any(row[-1] for row in state.spawn(299.9, 100, 0, 0, 'normal')))
        self.assertEqual(sum(bool(row[-1]) for row in state.spawn(300, 100, 0, 0, 'normal')), 1)
        self.assertEqual(sum(bool(row[-1]) for row in state.spawn(900, 100, 0, 0, 'normal')), 2)
        self.assertEqual(state.gain(129), 2)
        self.assertEqual((state.level, state.xp, state.required), (3, 9, 90))
        self.assertEqual(state.damage_multiplier, 1.2)

    def test_endless_game_heals_and_never_wins_with_no_enemies(self):
        game = GameState()
        game.reset('endless')
        game.damage(76)
        self.assertEqual(game.outcome(0), '')
        self.assertEqual(game.gain_experience(50), 1)
        self.assertEqual((game.health, game.damage_multiplier()), (100, 1.1))
        game.reset('battle')
        self.assertEqual(game.damage_multiplier(), 1)

    def test_gems_home_only_after_entering_magnet_radius(self):
        gem = SimpleNamespace(x=26.1, y=.3, z=0)
        player = SimpleNamespace(x=0, y=1.65, z=0)
        self.assertEqual(experience_motion(gem, player, 0, .1), (0, False))
        gem.x = 25.9
        speed, collected = experience_motion(gem, player, 0, .1)
        self.assertGreater(speed, 0)
        self.assertFalse(collected)
        player.x = -20
        self.assertGreater(experience_motion(gem, player, speed, .1)[0], speed)
        self.assertGreater(experience_reward('brute', 2), experience_reward('blade', 2))

    def test_endless_terrain_is_repeatable_and_has_climbable_height(self):
        forms = json.loads(endless_landforms(2026, -11, 8))
        self.assertEqual(forms, json.loads(endless_landforms(2026, -11, 8)))
        self.assertNotEqual(forms, json.loads(endless_landforms(2027, -11, 8)))
        self.assertTrue(any(row[0] != 'terrace' for row in forms))
        terraces = [row for row in forms if row[0] == 'terrace']
        self.assertGreater(terraces[-1][-1], 0.5)
        self.assertTrue(all(-352 <= x < -320 and 256 <= z < 288 for _, x, z, *_ in forms))
