import type { SymbolKey } from "./symbols";
import outcomesRaw from "./outcomes.json";

export interface Outcome {
  eventId: string;
  roll: SymbolKey[];
}

export interface BetDetails {
  matches: number;
  multiplier: number;
  payout: number;
}

export interface WagerResult {
  eventId: string;
  rollOutcome: SymbolKey[];
  totalBet: number;
  totalPayout: number;
  netProfit: number;
  newBalance: number;
  details: Record<SymbolKey, BetDetails>;
  currency: string;
}

export interface ReplayData {
  eventId: string;
  rollOutcome: SymbolKey[];
  bets: Partial<Record<SymbolKey, number>>;
  currency: string;
  totalBet: number;
  totalPayout: number;
}

const OUTCOMES: Outcome[] = outcomesRaw as Outcome[];

// Payout multipliers for 0 to 6 matches
export const PAYOUT_TABLE: Record<number, number> = {
  0: 0.0,
  1: 0.0,
  2: 1.85,
  3: 3.00,
  4: 9.00,
  5: 30.00,
  6: 100.00,
};

// Initial wallet balances per currency
const DEFAULT_BALANCES: Record<string, number> = {
  INR: 100000.00,
  BTC: 1.00000000,
  LTC: 100.000000,
  ETH: 10.000000,
};

export class RgsClient {
  private balances: Record<string, number> = { ...DEFAULT_BALANCES };
  private poolIndex: number = 0;

  constructor() {
    this.loadState();
  }

  private loadState() {
    // Load wallet balances
    Object.keys(DEFAULT_BALANCES).forEach((curr) => {
      const saved = localStorage.getItem(`rgs_balance_${curr}`);
      if (saved) {
        this.balances[curr] = parseFloat(saved);
      } else {
        this.balances[curr] = DEFAULT_BALANCES[curr];
      }
    });

    // Load sequential pool pointer index
    const savedIndex = localStorage.getItem("rgs_pool_index");
    if (savedIndex) {
      this.poolIndex = parseInt(savedIndex, 10) % OUTCOMES.length;
    }
  }

  private saveState() {
    Object.keys(this.balances).forEach((curr) => {
      localStorage.setItem(`rgs_balance_${curr}`, this.balances[curr].toString());
    });
    localStorage.setItem("rgs_pool_index", this.poolIndex.toString());
  }

  public getBalance(currency: string): number {
    return this.balances[currency] || 0;
  }

  public resetBalance(currency: string) {
    this.balances[currency] = DEFAULT_BALANCES[currency] || 100.0;
    this.saveState();
  }

  /**
   * Places a wager on the Remote Gaming Server
   */
  public async placeWager(
    bets: Partial<Record<SymbolKey, number>>,
    currency: string
  ): Promise<WagerResult> {
    // Simulate minor network latency (50-150ms)
    await new Promise((resolve) => setTimeout(resolve, 80 + Math.random() * 70));

    const balance = this.getBalance(currency);
    const activeBets = Object.entries(bets).filter(([_, amt]) => (amt || 0) > 0) as [SymbolKey, number][];

    // Bet validation rules
    if (activeBets.length === 0) {
      throw new Error("No bets placed.");
    }
    if (activeBets.length > 3) {
      throw new Error("Maximum of 3 symbol bets allowed per wager.");
    }

    let totalBet = 0;
    for (const [_, amount] of activeBets) {
      if (amount <= 0) {
        throw new Error("Bet amount must be greater than zero.");
      }
      totalBet += amount;
    }

    if (totalBet > balance) {
      throw new Error("Insufficient wallet balance.");
    }

    // 1. Consume outcome from the pre-generated pool
    const outcome = OUTCOMES[this.poolIndex];
    this.poolIndex = (this.poolIndex + 1) % OUTCOMES.length;

    // 2. Count face symbol occurrences
    const counts: Record<SymbolKey, number> = {
      crown: 0,
      flag: 0,
      heart: 0,
      spade: 0,
      diamond: 0,
      club: 0,
    };
    outcome.roll.forEach((sym) => counts[sym]++);

    // 3. Compute payouts
    let totalPayout = 0;
    const details = {} as Record<SymbolKey, BetDetails>;

    activeBets.forEach(([key, amount]) => {
      const matches = counts[key];
      const multiplier = PAYOUT_TABLE[matches] || 0.0;
      const payout = amount * multiplier;
      totalPayout += payout;

      details[key] = {
        matches,
        multiplier,
        payout,
      };
    });

    // 4. Update wallet balances
    this.balances[currency] = Number((balance - totalBet + totalPayout).toFixed(8));
    this.saveState();

    return {
      eventId: outcome.eventId,
      rollOutcome: outcome.roll,
      totalBet,
      totalPayout,
      netProfit: totalPayout - totalBet,
      newBalance: this.balances[currency],
      details,
      currency,
    };
  }

  /**
   * Fetches specific historical wager for Replay reproduction
   */
  public async getReplay(
    eventId: string,
    fallbackBets?: Partial<Record<SymbolKey, number>>,
    fallbackCurrency?: string
  ): Promise<ReplayData> {
    // Look up the precomputed roll result from the pool
    const outcome = OUTCOMES.find((o) => o.eventId === eventId) || OUTCOMES[0];
    const bets = fallbackBets || { heart: 10.0 };
    const currency = fallbackCurrency || "INR";

    // Count occurrences
    const counts: Record<SymbolKey, number> = {
      crown: 0,
      flag: 0,
      heart: 0,
      spade: 0,
      diamond: 0,
      club: 0,
    };
    outcome.roll.forEach((sym) => counts[sym]++);

    // Calculate details
    let totalBet = 0;
    let totalPayout = 0;

    Object.entries(bets).forEach(([key, amt]) => {
      const amount = amt || 0;
      totalBet += amount;
      const matches = counts[key as SymbolKey];
      const multiplier = PAYOUT_TABLE[matches] || 0;
      totalPayout += amount * multiplier;
    });

    return {
      eventId: outcome.eventId,
      rollOutcome: outcome.roll,
      bets,
      currency,
      totalBet,
      totalPayout,
    };
  }
}
