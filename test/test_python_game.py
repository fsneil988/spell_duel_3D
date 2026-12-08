import json
import unittest
from types import SimpleNamespace as Point

from enemies import attack_hits, choose_attack, spawn_stats, step_enemy, step_projectile
from game_state import Equipment, GameState, TrainingStats, normalize_loadout
from physics import PlayerMovement, Terrain


def vector(x=0, y=0, z=0):
    return Point(x=x, y=y, z=z)


class GameStateTests(unittest.TestCase):
    def test_battle_roster_cooldown_and_outcome(self):
        game = GameState()
        game.stage = 4
        game.reset('battle')
        self.assertEqual(json.loads(game.roster())[0][0], 'warden')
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


class PhysicsAndEnemyTests(unittest.TestCase):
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
