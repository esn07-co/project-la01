<script lang="ts">
  import { SYMBOLS, SYMBOL_KEYS, type SymbolKey } from "../lib/symbols";
  import type { SymbolPlacement } from "../lib/firebase";

  export let symbolPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>> = {};
  export let currency: string = "INR";
  export let history: SymbolKey[][] = [];

  const CURRENCY_SYMBOLS: Record<string, string> = {
    INR: "₹",
    BTC: "₿",
    LTC: "Ł",
    ETH: "Ξ"
  };

  $: currSymbol = CURRENCY_SYMBOLS[currency] || "₹";

  // Calculate overall metrics
  $: totalBookedSum = Object.values(symbolPlacements).reduce((sum, list) => {
    if (!list) return sum;
    return sum + list.reduce((s, p) => s + (p.amount || 0), 0);
  }, 0);

  $: totalPlacementsCount = Object.values(symbolPlacements).reduce((sum, list) => {
    return sum + (list ? list.length : 0);
  }, 0);

  // Compute dice frequencies from round history for subtle trend indicator
  $: symbolFrequencies = calculateFrequencies(history);

  function calculateFrequencies(hist: SymbolKey[][]): Record<SymbolKey, number> {
    const counts: Record<SymbolKey, number> = {
      crown: 0, flag: 0, heart: 0, spade: 0, diamond: 0, club: 0
    };
    const recentRounds = hist.slice(-20);
    let totalDice = 0;
    recentRounds.forEach((round) => {
      round.forEach((sym) => {
        if (sym in counts) {
          counts[sym]++;
          totalDice++;
        }
      });
    });
    const freqs = { ...counts };
    if (totalDice > 0) {
      Object.keys(freqs).forEach((key) => {
        const k = key as SymbolKey;
        freqs[k] = Math.round((counts[k] / totalDice) * 100);
      });
    }
    return freqs;
  }
</script>

<div class="booked-symbols-panel">
  <div class="panel-header">
    <div class="header-left">
      <div class="pulse-live-indicator">
        <span class="pulse-dot"></span>
        <span class="live-label">LIVE SYNC</span>
      </div>
      <h3>BOOKED SYMBOLS</h3>
    </div>

    <div class="header-right">
      <span class="summary-badge count-badge">{totalPlacementsCount} Bookings</span>
      <span class="summary-badge sum-badge">Total: {currSymbol}{totalBookedSum.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })}</span>
    </div>
  </div>

  <div class="symbols-grid">
    {#each SYMBOL_KEYS as key}
      {@const symbol = SYMBOLS[key]}
      {@const list = symbolPlacements[key] || []}
      {@const symbolTotal = list.reduce((s, p) => s + (p.amount || 0), 0)}
      {@const hasBookings = list.length > 0}
      {@const hitPercent = symbolFrequencies[key] || 0}

      <div 
        class="booked-symbol-card {hasBookings ? 'active-card' : ''}"
        style="--symbol-color: {symbol.color}; --symbol-glow: {symbol.color}33"
      >
        <div class="card-gradient" style="background: linear-gradient(135deg, {symbol.gradientStart}15, {symbol.gradientEnd}05)"></div>

        <!-- Symbol Info Header -->
        <div class="card-head">
          <div class="symbol-meta">
            <div class="icon-frame" style="border-color: {symbol.color}88">
              <img src="/images/{key}.png" alt={symbol.name} class="symbol-icon" />
            </div>
            <div class="name-box">
              <span class="symbol-title">{symbol.name}</span>
              <span class="trend-tag">Hit Rate: {hitPercent}%</span>
            </div>
          </div>

          <div class="total-tag {hasBookings ? 'has-val' : ''}">
            {currSymbol}{symbolTotal.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })}
          </div>
        </div>

        <!-- Booked Name & Amount Placements List -->
        <div class="card-body">
          {#if hasBookings}
            <div class="placements-list">
              {#each list as item (item.id)}
                <div class="placement-row">
                  <span class="bettor-name">👤 {item.name}</span>
                  <span class="dot-connector"></span>
                  <span class="bettor-amount">{currSymbol}{item.amount.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })}</span>
                </div>
              {/each}
            </div>
          {:else}
            <div class="no-bookings">
              <span>No bookings placed</span>
            </div>
          {/if}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .booked-symbols-panel {
    background-color: #131927;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    padding-bottom: 0.85rem;
    margin-bottom: 1.2rem;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .pulse-live-indicator {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: rgba(0, 231, 1, 0.12);
    border: 1px solid rgba(0, 231, 1, 0.35);
    padding: 0.25rem 0.65rem;
    border-radius: 20px;
  }

  .pulse-dot {
    width: 6px;
    height: 6px;
    background: #00e701;
    border-radius: 50%;
    box-shadow: 0 0 8px #00e701;
    animation: livePulse 1.5s infinite alternate;
  }

  @keyframes livePulse {
    from { opacity: 0.4; transform: scale(0.9); }
    to { opacity: 1; transform: scale(1.2); }
  }

  .live-label {
    font-size: 0.65rem;
    font-weight: 800;
    color: #00e701;
    letter-spacing: 1.5px;
  }

  .panel-header h3 {
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 1.5px;
    color: #ffc107;
    margin: 0;
    text-transform: uppercase;
  }

  .header-right {
    display: flex;
    gap: 0.6rem;
  }

  .summary-badge {
    font-size: 0.75rem;
    font-weight: 800;
    padding: 0.35rem 0.85rem;
    border-radius: 20px;
    border: 1px solid;
  }

  .count-badge {
    background-color: rgba(0, 229, 255, 0.1);
    border-color: rgba(0, 229, 255, 0.3);
    color: #00e5ff;
  }

  .sum-badge {
    background-color: rgba(0, 231, 1, 0.1);
    border-color: rgba(0, 231, 1, 0.35);
    color: #00e701;
  }

  .symbols-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1rem;
  }

  .booked-symbol-card {
    position: relative;
    display: flex;
    flex-direction: column;
    background-color: #0b0f19;
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 14px;
    padding: 0.95rem;
    overflow: hidden;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .card-gradient {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .booked-symbol-card.active-card {
    border-color: var(--symbol-color);
    box-shadow: 0 4px 20px var(--symbol-glow);
  }

  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 0.55rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    margin-bottom: 0.55rem;
  }

  .symbol-meta {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .icon-frame {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    border: 1px solid;
    overflow: hidden;
    background: #060910;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .symbol-icon {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .name-box {
    display: flex;
    flex-direction: column;
  }

  .symbol-title {
    font-size: 0.88rem;
    font-weight: 800;
    color: #ffffff;
  }

  .trend-tag {
    font-size: 0.62rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .total-tag {
    font-size: 0.82rem;
    font-weight: 900;
    color: var(--text-muted);
    background: #06080f;
    padding: 0.25rem 0.65rem;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }

  .total-tag.has-val {
    color: #00e701;
    border-color: rgba(0, 231, 1, 0.35);
    background: rgba(0, 231, 1, 0.1);
  }

  .card-body {
    min-height: 48px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .no-bookings {
    text-align: center;
    color: var(--text-muted);
    font-size: 0.75rem;
    font-style: italic;
    padding: 0.5rem 0;
  }

  .placements-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .placement-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #060910;
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 8px;
    padding: 0.3rem 0.6rem;
    font-size: 0.78rem;
    animation: slideIn 0.2s ease-out;
  }

  @keyframes slideIn {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .bettor-name {
    font-weight: 700;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 110px;
  }

  .dot-connector {
    flex: 1;
    border-bottom: 1px dashed rgba(255, 255, 255, 0.1);
    margin: 0 0.4rem;
  }

  .bettor-amount {
    font-weight: 900;
    color: #00e701;
    white-space: nowrap;
  }

  @media (max-width: 850px) {
    .symbols-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 550px) {
    .symbols-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
