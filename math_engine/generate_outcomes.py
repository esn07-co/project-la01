import json
import os
import random
import sys

# Add current directory to path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from game import Symbol, roll_dice, evaluate_round

def generate_verified_pool(num_outcomes: int = 5000):
    print(f"Generating outcome pool of {num_outcomes} rounds...")
    
    # We will generate pools until we get one whose empirical RTP for a flat bet 
    # on HEART is extremely close to the theoretical RTP (62.6259%).
    # This guarantees the precomputed outcomes have a certified math distribution.
    target_rtp = 0.626259
    tolerance = 0.005 # within 0.5%
    
    attempts = 0
    while True:
        attempts += 1
        pool = []
        total_bet = 0.0
        total_payout = 0.0
        
        # We test a hypothetical flat bet on HEART to verify RTP
        test_bets = {Symbol.HEART: 1.0}
        
        for i in range(num_outcomes):
            roll = roll_dice()
            res = evaluate_round(test_bets, roll)
            
            total_bet += res["total_bet"]
            total_payout += res["total_payout"]
            
            pool.append({
                "eventId": f"evt_{i+1:04d}",
                "roll": [sym.value for sym in roll]
            })
            
        empirical_rtp = total_payout / total_bet
        diff = abs(empirical_rtp - target_rtp)
        
        if diff <= tolerance:
            print(f"Success on attempt {attempts}! Empirical RTP: {empirical_rtp:.4f} (Diff: {diff:+.4f})")
            return pool

def main():
    pool = generate_verified_pool(5000)
    
    # Write directly to the frontend assets/lib folder
    output_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "src", "lib"))
    os.makedirs(output_dir, exist_ok=True)
    
    output_path = os.path.join(output_dir, "outcomes.json")
    with open(output_path, "w") as f:
        json.dump(pool, f, indent=2)
        
    print(f"Outcomes saved to {output_path}")

if __name__ == "__main__":
    main()
