from unittest import TestCase
from game_state import GameState


class PrismTimeTests(TestCase):
    def test_enemy_clock_advances_while_player_timers_are_suspended(self):
        state = GameState()
        state.reset('battle')
        state.guard(3)
        self.assertTrue(state.queue_cast('spark', 10, .5))
        for _ in range(200):
            state.tick(.005, True)
        self.assertAlmostEqual(state.clock, 1)
        self.assertAlmostEqual(state.shield-state.clock, 3)
        self.assertAlmostEqual(state.cooldown('spark'), 10)
        self.assertFalse(state.pop_release())
        state.tick(.51)
        self.assertEqual(state.pop_release(), 'spark')
        self.assertAlmostEqual(state.cooldown('spark'), 9.49)
