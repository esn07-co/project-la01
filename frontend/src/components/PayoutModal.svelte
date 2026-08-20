<script lang="ts">
  export let open: boolean = false;
  export let onClose: () => void = () => {};

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") onClose();
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if open}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="backdrop" on:click={handleBackdropClick}>
    <div class="modal">
      <div class="modal-header">
        <h3>PAYOUT TABLE</h3>
        <button class="close-btn" on:click={onClose}>✕</button>
      </div>

      <p class="description">Matches per symbol out of 6 dice rolled</p>

      <ul class="payout-list">
        <li class="jackpot-row">
          <span class="matches">6 Matches</span>
          <span class="payout gold">100x</span>
        </li>
        <li>
          <span class="matches">5 Matches</span>
          <span class="payout">30x</span>
        </li>
        <li>
          <span class="matches">4 Matches</span>
          <span class="payout">9x</span>
        </li>
        <li>
          <span class="matches">3 Matches</span>
          <span class="payout">3x</span>
        </li>
        <li>
          <span class="matches">2 Matches</span>
          <span class="payout">1.85x</span>
        </li>
        <li class="lose-row">
          <span class="matches">0–1 Matches</span>
          <span class="payout mute">Lose</span>
        </li>
      </ul>

      <div class="tips-box">
        <h4>💡 PRO TIPS</h4>
        <ul>
          <li>Bet on up to 3 symbols to spread risk.</li>
          <li>Each roll generates 6 independent symbols.</li>
          <li>Theoretical RTP is 62.63%.</li>
        </ul>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    animation: fade-in 0.2s ease;
  }

  .modal {
    position: relative;
    width: 90%;
    max-width: 420px;
    background: var(--bg-secondary);
    border: 1px solid var(--bg-accent);
    border-radius: var(--border-radius-xl);
    padding: 2rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
    animation: scale-in 0.25s cubic-bezier(0.18, 0.89, 0.32, 1.15);
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .modal-header h3 {
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 2px;
    color: var(--text-primary);
  }

  .close-btn {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-tertiary);
    border: 1px solid var(--bg-accent);
    border-radius: var(--border-radius-sm);
    color: var(--text-secondary);
    font-size: 0.85rem;
    transition: all var(--transition-fast);
  }

  .close-btn:hover {
    background: var(--bg-accent);
    color: var(--text-primary);
  }

  .description {
    font-size: 0.75rem;
    color: var(--text-muted);
    margin-top: -0.5rem;
  }

  .payout-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .payout-list li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.7rem 1rem;
    background-color: var(--bg-primary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-md);
    font-size: 0.9rem;
    font-weight: 600;
    transition: border-color var(--transition-fast);
  }

  .payout-list li:hover {
    border-color: var(--bg-accent);
  }

  .jackpot-row {
    border-color: rgba(255, 193, 7, 0.25) !important;
    background: linear-gradient(135deg, rgba(255, 193, 7, 0.06), transparent) !important;
  }

  .lose-row {
    opacity: 0.6;
  }

  .payout-list .matches {
    color: var(--text-secondary);
  }

  .payout-list .payout {
    color: var(--color-green);
    font-weight: 800;
  }

  .payout-list .payout.gold {
    color: var(--color-gold);
    font-size: 1rem;
  }

  .payout-list .payout.mute {
    color: var(--text-muted);
  }

  .tips-box {
    background-color: var(--bg-primary);
    border: 1px dashed var(--bg-accent);
    border-radius: var(--border-radius-md);
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .tips-box h4 {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--color-blue);
  }

  .tips-box ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .tips-box li {
    font-size: 0.7rem;
    font-weight: 500;
    color: var(--text-secondary);
    line-height: 1.4;
    padding-left: 12px;
    position: relative;
  }

  .tips-box li::before {
    content: "•";
    color: var(--color-blue);
    position: absolute;
    left: 0;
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
