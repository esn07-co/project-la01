<script lang="ts">
  import { SYMBOLS, type SymbolKey } from "../lib/symbols";

  export let open: boolean = false;
  export let totalBet: number = 0;
  export let bets: Partial<Record<SymbolKey, number>> = {};
  export let currency: string = "INR";
  export let rounds: number = 0; // 0 means infinity
  export let advancedEnabled: boolean = false;
  export let stopOnProfit: number | null = null;
  export let stopOnLoss: number | null = null;
  export let onConfirm: () => void = () => {};
  export let onCancel: () => void = () => {};

  function formatCurrency(val: number) {
    if (currency === "INR") return `₹${val.toFixed(2)}`;
    return `${val.toFixed(8)} ${currency}`;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") onCancel();
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if open}
  <div class="backdrop">
    <div class="modal">
      <div class="modal-header">
        <h3>CONFIRM AUTOPLAY</h3>
      </div>

      <div class="modal-body">
        <p class="warning-text">
          ⚠️ You are about to initiate automated wagers. Bets will be placed automatically and deducted from your balance.
        </p>

        <div class="info-card">
          <div class="info-row">
            <span class="label">Bet Amount Per Roll:</span>
            <span class="value text-green">{formatCurrency(totalBet)}</span>
          </div>

          <div class="info-row">
            <span class="label">Number of Rounds:</span>
            <span class="value text-blue">{rounds === 0 ? "Infinite (∞)" : `${rounds} wagers`}</span>
          </div>

          <div class="active-bets-summary">
            <span class="summary-title">Active Bets:</span>
            <div class="chips-container">
              {#each Object.entries(bets) as [key, val]}
                {#if val && val > 0}
                  <div class="bet-chip" style="--accent-color: {SYMBOLS[key].color}">
                    <span class="symbol-name">{SYMBOLS[key].name}</span>
                    <span class="chip-val">{formatCurrency(val)}</span>
                  </div>
                {/if}
              {/each}
            </div>
          </div>
        </div>

        {#if advancedEnabled && (stopOnProfit !== null || stopOnLoss !== null)}
          <div class="limits-card">
            <span class="card-title">🛡️ Safety Limits Active</span>
            {#if stopOnProfit !== null}
              <div class="limit-row">
                <span>Stop at Profit:</span>
                <span class="limit-val text-green">+{formatCurrency(stopOnProfit)}</span>
              </div>
            {/if}
            {#if stopOnLoss !== null}
              <div class="limit-row">
                <span>Stop at Loss:</span>
                <span class="limit-val text-red">-{formatCurrency(stopOnLoss)}</span>
              </div>
            {/if}
          </div>
        {/if}
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" on:click={onCancel}>
          CANCEL
        </button>
        <button class="btn btn-primary" on:click={onConfirm}>
          CONFIRM & START
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 1010;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.75);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    animation: fade-in 0.2s ease;
  }

  .modal {
    width: 90%;
    max-width: 400px;
    background: var(--bg-secondary);
    border: 1px solid var(--bg-accent);
    border-radius: var(--border-radius-xl);
    padding: 2rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
    animation: scale-in 0.25s cubic-bezier(0.18, 0.89, 0.32, 1.15);
  }

  .modal-header h3 {
    font-size: 1.1rem;
    font-weight: 800;
    letter-spacing: 2px;
    color: var(--text-primary);
    text-align: center;
  }

  .modal-body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .warning-text {
    font-size: 0.75rem;
    color: var(--color-gold);
    line-height: 1.4;
    background: rgba(255, 193, 7, 0.08);
    border: 1px solid rgba(255, 193, 7, 0.2);
    padding: 0.75rem;
    border-radius: var(--border-radius-md);
  }

  .info-card {
    background: var(--bg-primary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-lg);
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .info-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
    font-weight: 700;
  }

  .info-row .label {
    color: var(--text-secondary);
  }

  .info-row .value {
    font-weight: 800;
  }

  .text-green {
    color: var(--color-green);
  }

  .text-blue {
    color: var(--color-blue);
  }

  .active-bets-summary {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    border-top: 1px solid var(--bg-tertiary);
    padding-top: 0.6rem;
  }

  .summary-title {
    font-size: 0.7rem;
    font-weight: 700;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .chips-container {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .bet-chip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background-color: var(--bg-secondary);
    border-left: 3px solid var(--accent-color);
    padding: 0.35rem 0.6rem;
    border-radius: var(--border-radius-sm);
    font-size: 0.75rem;
    font-weight: 700;
  }

  .bet-chip .symbol-name {
    color: var(--text-secondary);
  }

  .bet-chip .chip-val {
    color: var(--text-primary);
  }

  .limits-card {
    background: rgba(0, 178, 255, 0.04);
    border: 1px dashed rgba(0, 178, 255, 0.2);
    border-radius: var(--border-radius-md);
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .limits-card .card-title {
    font-size: 0.75rem;
    font-weight: 800;
    color: var(--color-blue);
    margin-bottom: 0.2rem;
  }

  .limit-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .limit-val {
    font-weight: 700;
  }

  .text-red {
    color: var(--color-red);
  }

  .modal-footer {
    display: flex;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }

  .btn {
    flex: 1;
    padding: 0.75rem;
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    border-radius: var(--border-radius-md);
    transition: all var(--transition-fast);
  }

  .btn-secondary {
    background-color: var(--bg-tertiary);
    border: 1px solid var(--bg-accent);
    color: var(--text-secondary);
  }

  .btn-secondary:hover {
    background-color: var(--bg-accent);
    color: var(--text-primary);
  }

  .btn-primary {
    background: linear-gradient(135deg, #00ff01, #00b300);
    border: 1px solid #00ff01;
    color: #000000;
    box-shadow: 0 4px 12px rgba(0, 231, 1, 0.2);
  }

  .btn-primary:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(0, 231, 1, 0.35);
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes scale-in {
    from {
      opacity: 0;
      transform: scale(0.92) translateY(10px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }
</style>
