<script lang="ts">
  import { SYMBOLS, SYMBOL_KEYS, type SymbolKey } from "../lib/symbols";
  import type { GameState } from "../lib/firebase";

  export let rollOutcome: SymbolKey[] = [];
  export let gameState: GameState = "IDLE";

  // Calculate dice occurrence frequency per symbol for current roll
  $: matchCounts = calculateMatchCounts(rollOutcome);
  $: winners = getWinners(matchCounts);
  $: hasWinners = winners.length > 0;

  function calculateMatchCounts(outcome: SymbolKey[]): Record<SymbolKey, number> {
    const counts: Record<SymbolKey, number> = {
      crown: 0, flag: 0, heart: 0, spade: 0, diamond: 0, club: 0
    };
    if (!outcome || outcome.length === 0) return counts;
    outcome.forEach((key) => {
      if (key in counts) counts[key]++;
    });
    return counts;
  }

  function getWinners(counts: Record<SymbolKey, number>): Array<{ key: SymbolKey; count: number }> {
    return Object.entries(counts)
      .filter(([_, count]) => count >= 2)
      .map(([key, count]) => ({ key: key as SymbolKey, count }))
      .sort((a, b) => b.count - a.count);
  }
</script>

<div class="winner-section-panel">
  <div class="panel-header">
    <div class="header-title-group">
      <span class="trophy-icon">🏆</span>
      <h3>ROUND WINNER SYMBOLS</h3>
    </div>
    
    <div class="status-pill {gameState}">
      {#if gameState === "ROLLING"}
        <span class="spinner"></span>
        <span>DICE ROLLING...</span>
      {:else if gameState === "RESULT" && hasWinners}
        <span class="win-count-badge">✨ {winners.length} WINNER SYMBOL{winners.length > 1 ? 'S' : ''} (2x+)</span>
      {:else if gameState === "RESULT"}
        <span class="no-win-badge">NO MATCHES (2x+ Needed)</span>
      {:else}
        <span>WAITING FOR NEXT ROLL</span>
      {/if}
    </div>
  </div>

  <div class="winner-grid">
    {#each SYMBOL_KEYS as key}
      {@const symbol = SYMBOLS[key]}
      {@const count = matchCounts[key] || 0}
      {@const isWinner = count >= 2}

      <div 
        class="winner-symbol-card {isWinner ? 'is-winner multi-match' : 'no-match'}"
        style="--accent-color: {symbol.color}; --accent-glow: {symbol.color}44"
      >
        {#if isWinner}
          <div class="card-bg-glow" style="background: linear-gradient(135deg, {symbol.gradientStart}35, {symbol.gradientEnd}10)"></div>
          
          <!-- Winner Ribbon Badge for 2x, 3x, 4x, 5x, 6x -->
          <div class="match-badge gold-badge">
            <span>{count}x MATCH</span>
          </div>
        {/if}

        <div class="icon-frame">
          <img src="/images/{key}.png" alt={symbol.name} class="symbol-img" />
        </div>

        <div class="symbol-info">
          <span class="symbol-name">{symbol.name}</span>
          <div class="match-status-tag">
            {#if count >= 2}
              <span class="status-text match">{count}x Winner</span>
            {:else if count === 1}
              <span class="status-text single">1 Match</span>
            {:else}
              <span class="status-text zero">No Match</span>
            {/if}
          </div>
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .winner-section-panel {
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
    gap: 0.5rem;
  }

  .header-title-group {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .trophy-icon {
    font-size: 1.2rem;
  }

  .panel-header h3 {
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 1.5px;
    color: #ffc107;
    margin: 0;
    text-transform: uppercase;
  }

  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 0.85rem;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 800;
    background: #080b12;
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: var(--text-secondary);
  }

  .win-count-badge {
    color: #ffc107;
    font-weight: 800;
    letter-spacing: 0.5px;
  }

  .no-win-badge {
    color: #ff6b6b;
  }

  .spinner {
    width: 12px;
    height: 12px;
    border: 2px solid #00e5ff;
    border-top-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .winner-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.85rem;
  }

  .winner-symbol-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.25rem 0.5rem 0.95rem;
    background-color: #0b0f19;
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 14px;
    overflow: hidden;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    text-align: center;
  }

  .card-bg-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .winner-symbol-card.is-winner {
    border-color: var(--accent-color);
    box-shadow: 0 6px 20px var(--accent-glow);
    transform: translateY(-3px);
  }

  .winner-symbol-card.multi-match {
    border-color: #ffc107;
    box-shadow: 0 0 24px rgba(255, 193, 7, 0.35);
    animation: pulseWinner 1.8s infinite alternate;
  }

  @keyframes pulseWinner {
    from { box-shadow: 0 0 8px rgba(255, 193, 7, 0.2); }
    to { box-shadow: 0 0 26px rgba(255, 193, 7, 0.55); }
  }

  .winner-symbol-card.no-match {
    opacity: 0.55;
  }

  .match-badge {
    position: absolute;
    top: 6px;
    right: 6px;
    font-size: 0.62rem;
    font-weight: 900;
    padding: 2px 7px;
    border-radius: 12px;
    letter-spacing: 0.5px;
    z-index: 2;
  }

  .gold-badge {
    background: linear-gradient(135deg, #ffc107, #ff9100);
    color: #000000;
    box-shadow: 0 2px 8px rgba(255, 193, 7, 0.5);
  }

  .icon-frame {
    width: 46px;
    height: 46px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 0.55rem;
    z-index: 1;
  }

  .symbol-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 10px;
    filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.5));
  }

  .symbol-info {
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .symbol-name {
    font-size: 0.82rem;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: 0.5px;
  }

  .match-status-tag .status-text {
    font-size: 0.68rem;
    font-weight: 700;
  }

  .match-status-tag .status-text.match {
    color: #ffc107;
    font-weight: 800;
  }

  .match-status-tag .status-text.single {
    color: #00e5ff;
  }

  .match-status-tag .status-text.zero {
    color: var(--text-muted);
  }

  /* Responsive Grid */
  @media (max-width: 850px) {
    .winner-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }

  @media (max-width: 550px) {
    .winner-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
