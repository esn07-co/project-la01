import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import unittest
from game import Symbol, evaluate_round, PAYOUT_TABLE


class TestCrownAndAnchorMath(unittest.TestCase):
    
    def test_all_lose_outcome(self):
        # Bet on HEART and SPADE
        bets = {Symbol.HEART: 10.0, Symbol.SPADE: 5.0}
        # Roll results with no matches
        roll = [Symbol.CROWN, Symbol.FLAG, Symbol.FLAG, Symbol.DIAMOND, Symbol.CLUB, Symbol.CROWN]
        
        result = evaluate_round(bets, roll)
        
        self.assertEqual(result["total_bet"], 15.0)
        self.assertEqual(result["total_payout"], 0.0)
        self.assertEqual(result["net_profit"], -15.0)
        self.assertEqual(result["details"][Symbol.HEART]["matches"], 0)
        self.assertEqual(result["details"][Symbol.SPADE]["matches"], 0)
        
    def test_one_match_lose_outcome(self):
        # Bet on HEART
        bets = {Symbol.HEART: 10.0}
        # Roll results with 1 match (which is still a loss in the payout table)
        roll = [Symbol.HEART, Symbol.FLAG, Symbol.FLAG, Symbol.DIAMOND, Symbol.CLUB, Symbol.CROWN]
        
        result = evaluate_round(bets, roll)
        
        self.assertEqual(result["total_bet"], 10.0)
        self.assertEqual(result["total_payout"], 0.0)
        self.assertEqual(result["net_profit"], -10.0)
        self.assertEqual(result["details"][Symbol.HEART]["matches"], 1)

    def test_win_outcome_various_matches(self):
        # Bet on HEART (2 matches -> 1.85x), SPADE (3 matches -> 3x)
        bets = {Symbol.HEART: 10.0, Symbol.SPADE: 5.0}
        roll = [Symbol.HEART, Symbol.HEART, Symbol.SPADE, Symbol.SPADE, Symbol.SPADE, Symbol.CROWN]
        
        result = evaluate_round(bets, roll)
        
        # Total bet = 15.0
        # Heart matches: 2. Payout = 10.0 * 1.85 = 18.5
        # Spade matches: 3. Payout = 5.0 * 3.0 = 15.0
        # Total payout = 33.5
        # Net profit = 33.5 - 15.0 = 18.5
        
        self.assertEqual(result["total_bet"], 15.0)
        self.assertEqual(result["total_payout"], 33.5)
        self.assertEqual(result["net_profit"], 18.5)
        self.assertEqual(result["details"][Symbol.HEART]["matches"], 2)
        self.assertEqual(result["details"][Symbol.SPADE]["matches"], 3)
        self.assertEqual(result["details"][Symbol.HEART]["payout"], 18.5)
        self.assertEqual(result["details"][Symbol.SPADE]["payout"], 15.0)

    def test_max_win_outcome(self):
        # Bet on CLUB (6 matches -> 100x)
        bets = {Symbol.CLUB: 10.0}
        roll = [Symbol.CLUB] * 6
        
        result = evaluate_round(bets, roll)
        
        self.assertEqual(result["total_bet"], 10.0)
        self.assertEqual(result["total_payout"], 1000.0)
        self.assertEqual(result["net_profit"], 990.0)
        self.assertEqual(result["details"][Symbol.CLUB]["matches"], 6)

    def test_betting_limit_exceeded(self):
        # Max 3 bets
        bets = {
            Symbol.HEART: 1.0,
            Symbol.SPADE: 1.0,
            Symbol.DIAMOND: 1.0,
            Symbol.CLUB: 1.0
        }
        roll = [Symbol.HEART] * 6
        
        with self.assertRaises(ValueError):
            evaluate_round(bets, roll)

    def test_negative_bet_amount(self):
        bets = {Symbol.HEART: -10.0}
        roll = [Symbol.HEART] * 6
        
        with self.assertRaises(ValueError):
            evaluate_round(bets, roll)


if __name__ == "__main__":
    unittest.main()
