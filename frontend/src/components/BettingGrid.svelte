<script lang="ts">
  import { SYMBOLS, SYMBOL_KEYS, type SymbolKey } from "../lib/symbols";
  import type { SymbolPlacement } from "../lib/firebase";

  export let symbolPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>> = {};
  export let bets: Partial<Record<SymbolKey, number>> = {};
  export let disabled: boolean = false;
  export let currency: string = "INR";
  export let onPlacementsChange: (newPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>>) => void;
  export let lastWinDetails: Record<string, { matches: number; payout: number }> | null = null;

  // Local draft inputs for adding placements (one pair per symbol key)
  let inputNames: Record<string, string> = {};
  let inputAmounts: Record<string, string> = {};

  const CURRENCY_SYMBOLS: Record<string, string> = {
    INR: "₹",
    BTC: "₿",
    LTC: "Ł",
    ETH: "Ξ"
  };

  $: currSymbol = CURRENCY_SYMBOLS[currency] || "$";

  // Total booked calculation across all symbols
  $: totalBookedAmount = Object.values(symbolPlacements).reduce((sum, list) => {
    if (!list) return sum;
    return sum + list.reduce((s, p) => s + (p.amount || 0), 0);
  }, 0);

  $: totalPlacementsCount = Object.values(symbolPlacements).reduce((sum, list) => {
    return sum + (list ? list.length : 0);
  }, 0);

  function addPlacement(key: SymbolKey) {
    if (disabled) return;

    const name = (inputNames[key] || "").trim();
    const amountVal = parseFloat(inputAmounts[key] || "");

    if (!name) {
      alert("Please enter a name for the placement.");
      return;
    }

    if (isNaN(amountVal) || amountVal <= 0) {
      alert("Please enter a valid amount greater than 0.");
      return;
    }

    const currentList = symbolPlacements[key] || [];
    const newPlacement: SymbolPlacement = {
      id: "p_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
      name,
      amount: Number(amountVal.toFixed(currency === "INR" ? 2 : 8))
    };

    const updatedList = [...currentList, newPlacement];
    const newPlacements = {
      ...symbolPlacements,
      [key]: updatedList
    };

    // Reset local inputs for this symbol
    inputNames[key] = "";
    inputAmounts[key] = "";

    onPlacementsChange(newPlacements);
  }

  function removePlacement(key: SymbolKey, placementId: string) {
    if (disabled) return;

    const currentList = symbolPlacements[key] || [];
    const updatedList = currentList.filter(p => p.id !== placementId);

    const newPlacements = { ...symbolPlacements };
    if (updatedList.length > 0) {
      newPlacements[key] = updatedList;
    } else {
      delete newPlacements[key];
    }

    onPlacementsChange(newPlacements);
  }

  function clearSymbolPlacements(key: SymbolKey) {
    if (disabled) return;
    const newPlacements = { ...symbolPlacements };
    delete newPlacements[key];
    onPlacementsChange(newPlacements);
  }

  function handleKeyDown(event: KeyboardEvent, key: SymbolKey) {
    if (event.key === "Enter") {
      event.preventDefault();
      addPlacement(key);
    }
  }
</script>

<div class="betting-grid-container">
  <div class="grid-header">
    <div class="header-title">
      <h2>SELECT SYMBOLS TO BET</h2>
      <span class="sub-tag">Enter Name & Amount side-by-side for each symbol placement</span>
    </div>
    
    <div class="header-badges">
      <span class="badge count-badge">{totalPlacementsCount} Total Bookings</span>
      <span class="badge total-badge">{currSymbol}{totalBookedAmount.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })} Total</span>
    </div>
  </div>

  <div class="grid-2x3">
    {#each SYMBOL_KEYS as key}
      {@const symbol = SYMBOLS[key]}
      {@const list = symbolPlacements[key] || []}
      {@const symbolTotal = list.reduce((s, p) => s + (p.amount || 0), 0)}
      {@const hasBookings = list.length > 0}
      {@const win = lastWinDetails ? lastWinDetails[key] : null}

      <div 
        class="symbol-card {hasBookings ? 'has-bookings' : ''} {disabled ? 'disabled' : ''} {win && win.matches >= 2 ? 'winning-card' : ''}" 
        style="--accent-color: {symbol.color}; --accent-glow: {symbol.color}33"
      >
        <div class="card-bg-gradient" style="background: linear-gradient(135deg, {symbol.gradientStart}15, {symbol.gradientEnd}05)"></div>

        {#if win && win.matches >= 2}
          <div class="win-ribbon">
            <span>+{win.matches}x MATCH ({win.payout.toFixed(2)}x)</span>
          </div>
        {/if}

        <!-- Symbol Header -->
        <div class="card-header">
          <div class="icon-title-group">
            <div class="icon-container">
              <img src="/images/{key}.png" alt={symbol.name} class="symbol-img" />
            </div>
            <div class="title-meta">
              <span class="symbol-name">{symbol.name}</span>
              {#if hasBookings}
                <span class="symbol-sum">{currSymbol}{symbolTotal.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })} ({list.length})</span>
              {:else}
                <span class="symbol-empty-tag">No Placements</span>
              {/if}
            </div>
          </div>

          {#if hasBookings && !disabled}
            <button class="clear-symbol-btn" title="Clear all placements for {symbol.name}" on:click={() => clearSymbolPlacements(key)}>
              ✕ Clear
            </button>
          {/if}
        </div>

        <!-- Booked Placements List (Name + Amount side by side) -->
        <div class="placements-scroll-area">
          {#if hasBookings}
            <div class="placements-chip-container">
              {#each list as p (p.id)}
                <div class="placement-chip" style="--accent-color: {symbol.color}">
                  <div class="chip-content">
                    <span class="chip-name">👤 {p.name}</span>
                    <span class="chip-divider">:</span>
                    <span class="chip-amount">{currSymbol}{p.amount.toLocaleString("en-IN", { minimumFractionDigits: currency === "INR" ? 2 : 4 })}</span>
                  </div>
                  {#if !disabled}
                    <button class="remove-chip-btn" on:click={() => removePlacement(key, p.id)} title="Remove placement">
                      ×
                    </button>
                  {/if}
                </div>
              {/each}
            </div>
          {:else}
            <div class="empty-placeholder">
              <span>Ready for placements</span>
            </div>
          {/if}
        </div>

        <!-- Inline Name & Amount Placement Inputs (Side-by-Side) -->
        <div class="placement-inputs-section">
          <div class="inputs-row">
            <div class="field-group name-group">
              <span class="field-label">1. Name</span>
              <input 
                type="text"
                placeholder="e.g. Rahul"
                bind:value={inputNames[key]}
                disabled={disabled}
                on:keydown={(e) => handleKeyDown(e, key)}
              />
            </div>

            <div class="field-group amount-group">
              <span class="field-label">2. Amount</span>
              <div class="amount-input-wrapper">
                <span class="curr-prefix">{currSymbol}</span>
                <input 
                  type="number"
                  step={currency === "INR" ? "1" : "0.001"}
                  placeholder="0.00"
                  bind:value={inputAmounts[key]}
                  disabled={disabled}
                  on:keydown={(e) => handleKeyDown(e, key)}
                />
              </div>
            </div>

            <button 
              class="add-placement-btn" 
              disabled={disabled}
              on:click={() => addPlacement(key)}
              title="Add Placement"
            >
              + ADD
            </button>
          </div>
        </div>

      </div>
    {/each}
  </div>
</div>

<style>
  .betting-grid-container {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    width: 100%;
  }

  .grid-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 1px solid var(--bg-tertiary);
    padding-bottom: 0.75rem;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .header-title h2 {
    font-size: 0.95rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: var(--text-primary);
    margin: 0;
  }

  .sub-tag {
    font-size: 0.7rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .header-badges {
    display: flex;
    gap: 0.5rem;
  }

  .badge {
    padding: 0.3rem 0.75rem;
    border-radius: var(--border-radius-sm);
    font-size: 0.75rem;
    font-weight: 700;
    border: 1px solid var(--bg-accent);
  }

  .count-badge {
    background-color: var(--bg-tertiary);
    color: var(--color-blue);
  }

  .total-badge {
    background-color: rgba(0, 231, 1, 0.1);
    border-color: rgba(0, 231, 1, 0.3);
    color: var(--color-green);
  }

  .grid-2x3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.25rem;
  }

  .symbol-card {
    position: relative;
    display: flex;
    flex-direction: column;
    background-color: var(--bg-secondary);
    border: 2px solid var(--bg-tertiary);
    border-radius: var(--border-radius-lg);
    padding: 1rem;
    overflow: hidden;
    transition: all var(--transition-fast);
  }

  .card-bg-gradient {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .symbol-card.has-bookings {
    border-color: var(--accent-color);
    box-shadow: 0 4px 20px var(--accent-glow);
  }

  .symbol-card.disabled {
    opacity: 0.75;
  }

  /* Card Header */
  .card-header {
    z-index: 1;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--bg-tertiary);
  }

  .icon-title-group {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .icon-container {
    width: 42px;
    height: 42px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    overflow: hidden;
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.3));
    background: #0d171e;
  }

  .symbol-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .title-meta {
    display: flex;
    flex-direction: column;
  }

  .symbol-name {
    font-size: 0.95rem;
    font-weight: 800;
    color: var(--text-primary);
    letter-spacing: 0.5px;
  }

  .symbol-sum {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--color-green);
  }

  .symbol-empty-tag {
    font-size: 0.65rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .clear-symbol-btn {
    background: rgba(255, 77, 77, 0.1);
    border: 1px solid rgba(255, 77, 77, 0.3);
    color: var(--color-red);
    font-size: 0.65rem;
    font-weight: 700;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.2s;
  }

  .clear-symbol-btn:hover {
    background: rgba(255, 77, 77, 0.25);
    color: #fff;
  }

  /* Placements scroll area */
  .placements-scroll-area {
    z-index: 1;
    min-height: 56px;
    max-height: 110px;
    overflow-y: auto;
    margin: 0.6rem 0;
    padding-right: 2px;
  }

  .empty-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 56px;
    color: var(--text-muted);
    font-size: 0.7rem;
    font-style: italic;
    border: 1px dashed var(--bg-accent);
    border-radius: 6px;
  }

  .placements-chip-container {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .placement-chip {
    display: inline-flex;
    align-items: center;
    background: var(--bg-primary);
    border: 1px solid var(--accent-color);
    border-radius: 16px;
    padding: 0.25rem 0.6rem;
    font-size: 0.72rem;
    box-shadow: 0 2px 6px rgba(0,0,0,0.2);
    animation: fadeIn 0.2s ease-out;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }

  .chip-content {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  .chip-name {
    font-weight: 700;
    color: var(--text-primary);
  }

  .chip-divider {
    color: var(--text-muted);
  }

  .chip-amount {
    font-weight: 800;
    color: var(--color-green);
  }

  .remove-chip-btn {
    background: transparent;
    border: none;
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1;
    margin-left: 0.35rem;
    cursor: pointer;
    padding: 0 2px;
    border-radius: 50%;
    transition: color 0.15s;
  }

  .remove-chip-btn:hover {
    color: var(--color-red);
  }

  /* Inline Placement Inputs (Side-by-side) */
  .placement-inputs-section {
    z-index: 1;
    margin-top: auto;
    background: var(--bg-primary);
    border: 1px solid var(--bg-accent);
    border-radius: var(--border-radius-md);
    padding: 0.5rem;
  }

  .inputs-row {
    display: grid;
    grid-template-columns: 1.2fr 1fr auto;
    gap: 0.4rem;
    align-items: flex-end;
  }

  .field-group {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .field-label {
    font-size: 0.6rem;
    font-weight: 700;
    color: var(--text-muted);
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .field-group input {
    width: 100%;
    background: var(--bg-secondary);
    border: 1px solid var(--bg-accent);
    border-radius: 4px;
    padding: 0.3rem 0.4rem;
    font-size: 0.75rem;
    color: var(--text-primary);
    font-weight: 600;
    outline: none;
    transition: border-color 0.2s;
  }

  .field-group input:focus {
    border-color: var(--color-blue);
  }

  .amount-input-wrapper {
    display: flex;
    align-items: center;
    background: var(--bg-secondary);
    border: 1px solid var(--bg-accent);
    border-radius: 4px;
    padding-left: 0.4rem;
  }

  .amount-input-wrapper input {
    border: none;
    background: transparent;
    padding-left: 0.2rem;
  }

  .curr-prefix {
    font-size: 0.75rem;
    font-weight: 800;
    color: var(--color-green);
  }

  .add-placement-btn {
    background: linear-gradient(135deg, #00b2ff, #0077ff);
    color: #fff;
    border: none;
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.45rem 0.6rem;
    border-radius: 4px;
    cursor: pointer;
    letter-spacing: 0.5px;
    transition: transform 0.15s, box-shadow 0.15s;
    height: 30px;
    white-space: nowrap;
  }

  .add-placement-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(0, 178, 255, 0.4);
  }

  .add-placement-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Winning Card Styling */
  .winning-card {
    border-color: var(--color-gold) !important;
    animation: win-glow-pulse 1.5s infinite alternate;
  }

  .win-ribbon {
    position: absolute;
    top: 10px;
    right: -24px;
    background: linear-gradient(90deg, #ff9800, #ffc107);
    color: #000;
    font-size: 0.55rem;
    font-weight: 800;
    letter-spacing: 0.5px;
    padding: 0.2rem 1.8rem;
    transform: rotate(45deg);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
    z-index: 2;
  }

  @keyframes win-glow-pulse {
    0% { box-shadow: 0 0 5px rgba(255, 193, 7, 0.2); }
    100% { box-shadow: 0 0 20px rgba(255, 193, 7, 0.6); }
  }

  /* Responsive Layout */
  @media (max-width: 900px) {
    .grid-2x3 {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 580px) {
    .grid-2x3 {
      grid-template-columns: 1fr;
    }
    .inputs-row {
      grid-template-columns: 1fr 1fr auto;
    }
  }
</style>
