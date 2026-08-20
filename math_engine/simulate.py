import json
import os
import sys
import time
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from concurrent.futures import ProcessPoolExecutor
from typing import Dict, List
import math

# Import from game.py
from game import Symbol, roll_dice, evaluate_round, PAYOUT_TABLE


def simulate_chunk(num_rounds: int) -> Dict[str, any]:
    """
    Simulates a chunk of rounds where a player places a flat 1.0 unit bet on a single symbol (e.g. HEART).
    Returns intermediate counts and payouts to merge later.
    """
    total_bet = 0.0
    total_payout = 0.0
    match_counts = {i: 0 for i in range(7)}
    
    # We choose a constant bet of 1.0 on Symbol.HEART for testing individual RTP
    bets = {Symbol.HEART: 1.0}
    
    for _ in range(num_rounds):
        roll = roll_dice()
        res = evaluate_round(bets, roll)
        
        total_bet += res["total_bet"]
        total_payout += res["total_payout"]
        
        matches = res["details"][Symbol.HEART]["matches"]
        match_counts[matches] += 1
        
    return {
        "total_bet": total_bet,
        "total_payout": total_payout,
        "match_counts": match_counts,
    }


def run_simulation(total_rounds: int = 1_000_000, num_workers: int = 4):
    print(f"Starting Monte Carlo simulation of {total_rounds:,} rounds...")
    start_time = time.time()
    
    chunk_size = total_rounds // num_workers
    futures = []
    
    with ProcessPoolExecutor(max_workers=num_workers) as executor:
        for _ in range(num_workers):
            futures.append(executor.submit(simulate_chunk, chunk_size))
            
    # Accumulate results
    combined_bet = 0.0
    combined_payout = 0.0
    combined_matches = {i: 0 for i in range(7)}
    
    for future in futures:
        res = future.result()
        combined_bet += res["total_bet"]
        combined_payout += res["total_payout"]
        for k, count in res["match_counts"].items():
            combined_matches[k] += count
            
    duration = time.time() - start_time
    empirical_rtp = combined_payout / combined_bet if combined_bet > 0 else 0.0
    
    # Calculate Theoretical Probabilities for Binomial(6, 1/6)
    theoretical_probs = {}
    total_outcomes = 6**6  # 46,656
    binomial_coeffs = [1, 6, 15, 20, 15, 6, 1]
    
    for k in range(7):
        # P(k) = (n choose k) * (1/6)^k * (5/6)^(6-k)
        theoretical_probs[k] = (binomial_coeffs[k] * (5 ** (6 - k))) / total_outcomes
        
    theoretical_rtp = sum(theoretical_probs[k] * PAYOUT_TABLE[k] for k in range(7))
    
    # Calculate standard deviation and variance for a single bet of 1.0 unit
    # Variance = E[X^2] - (E[X])^2
    expected_x2 = sum(theoretical_probs[k] * (PAYOUT_TABLE[k] ** 2) for k in range(7))
    variance = expected_x2 - (theoretical_rtp ** 2)
    std_dev = math.sqrt(variance)
    
    # Hit Frequency (chance of getting 2 or more matches i.e. payout > 0)
    empirical_hits = sum(combined_matches[k] for k in range(2, 7))
    empirical_hit_frequency = empirical_hits / total_rounds
    
    theoretical_hit_frequency = sum(theoretical_probs[k] for k in range(2, 7))
    
    report = {
        "simulation_parameters": {
            "total_rounds": total_rounds,
            "duration_seconds": round(duration, 3),
        },
        "rtp": {
            "theoretical": round(theoretical_rtp, 6),
            "empirical": round(empirical_rtp, 6),
            "difference": round(empirical_rtp - theoretical_rtp, 6),
        },
        "hit_frequency": {
            "theoretical": round(theoretical_hit_frequency, 6),
            "empirical": round(empirical_hit_frequency, 6),
        },
        "volatility": {
            "variance": round(variance, 6),
            "standard_deviation": round(std_dev, 6),
        },
        "distributions": {
            k: {
                "theoretical_count": int(theoretical_probs[k] * total_rounds),
                "empirical_count": combined_matches[k],
                "theoretical_percent": round(theoretical_probs[k] * 100, 4),
                "empirical_percent": round((combined_matches[k] / total_rounds) * 100, 4),
            } for k in range(7)
        }
    }
    
    print("\n--- Simulation Report ---")
    print(f"Rounds Run: {total_rounds:,} in {duration:.2f} seconds")
    print(f"Theoretical RTP: {theoretical_rtp * 100:.4f}%")
    print(f"Empirical RTP:   {empirical_rtp * 100:.4f}% (diff: {(empirical_rtp - theoretical_rtp) * 100:+.4f}%)")
    print(f"Theoretical Hit Frequency: {theoretical_hit_frequency * 100:.4f}%")
    print(f"Empirical Hit Frequency:   {empirical_hit_frequency * 100:.4f}%")
    print(f"Volatility (Standard Dev): {std_dev:.4f}")
    print("\nSymbol Match Distributions:")
    for k in range(7):
        dist = report["distributions"][k]
        print(f"  {k} matches: Sim={dist['empirical_percent']:.4f}% vs Theo={dist['theoretical_percent']:.4f}%")
        
    # Write report to file
    report_path = os.path.join(os.path.dirname(__file__), "math_report.json")
    with open(report_path, "w") as f:
        json.dump(report, f, indent=4)
    print(f"\nSaved report to {report_path}")


if __name__ == "__main__":
    run_simulation(total_rounds=1_000_000)
