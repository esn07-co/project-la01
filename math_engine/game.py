import random
from enum import Enum
from typing import Dict, List, Tuple


class Symbol(str, Enum):
    CROWN = "crown"
    FLAG = "flag"
    HEART = "heart"
    SPADE = "spade"
    DIAMOND = "diamond"
    CLUB = "club"


# Payout Multipliers (Gross payout multipliers, where 0 and 1 are losses i.e. 0x payout)
PAYOUT_TABLE: Dict[int, float] = {
    0: 0.0,
    1: 0.0,
    2: 1.85,
    3: 3.00,
    4: 9.00,
    5: 30.00,
    6: 100.00,
}


def roll_dice() -> List[Symbol]:
    """
    Simulates rolling 6 fair independent dice.
    Each die has 6 faces corresponding to the 6 Symbol enum values.
    """
    symbols_list = list(Symbol)
    return [random.choice(symbols_list) for _ in range(6)]


def evaluate_round(bets: Dict[Symbol, float], roll_outcome: List[Symbol]) -> Dict:
    """
    Evaluates a round of betting.
    
    Arguments:
    - bets: A dictionary mapping Symbol to bet amount (e.g. {Symbol.HEART: 10.0, Symbol.SPADE: 5.0})
    - roll_outcome: A list of 6 Symbol representing the dice roll results.
    
    Returns a dictionary with:
    - total_bet: Sum of all bets placed.
    - total_payout: Sum of payouts across all bet symbols.
    - net_profit: total_payout - total_bet.
    - details: A dictionary mapping each bet symbol to its match count, multiplier, and payout.
    """
    # Validate betting constraints (max 3 bets)
    if len(bets) > 3:
        raise ValueError("Cannot place bets on more than 3 symbols per round.")
    
    # Count occurrences of each symbol in the roll outcome
    counts = {sym: roll_outcome.count(sym) for sym in Symbol}
    
    total_bet = sum(bets.values())
    total_payout = 0.0
    details = {}
    
    for symbol, bet_amount in bets.items():
        if bet_amount < 0:
            raise ValueError("Bet amount cannot be negative.")
        
        matches = counts[symbol]
        multiplier = PAYOUT_TABLE[matches]
        payout = bet_amount * multiplier
        
        total_payout += payout
        details[symbol] = {
            "bet": bet_amount,
            "matches": matches,
            "multiplier": multiplier,
            "payout": payout,
        }
        
    net_profit = total_payout - total_bet
    
    return {
        "roll_outcome": roll_outcome,
        "counts": counts,
        "total_bet": total_bet,
        "total_payout": total_payout,
        "net_profit": net_profit,
        "details": details,
    }
