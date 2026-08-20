<script lang="ts">
  export let open: boolean = false;
  export let onClose: () => void = () => {};

  let activeTab: "paytable" | "rules" | "compliance" = "paytable";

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
        <h3>CROWN & ANCHOR INFO</h3>
        <button class="close-btn" on:click={onClose}>✕</button>
      </div>

      <!-- Navigation Tabs -->
      <div class="modal-tabs">
        <button 
          class="tab-btn {activeTab === 'paytable' ? 'active' : ''}" 
          on:click={() => activeTab = 'paytable'}
        >
          Paytable
        </button>
        <button 
          class="tab-btn {activeTab === 'rules' ? 'active' : ''}" 
          on:click={() => activeTab = 'rules'}
        >
          Rules
        </button>
        <button 
          class="tab-btn {activeTab === 'compliance' ? 'active' : ''}" 
          on:click={() => activeTab = 'compliance'}
        >
          Fair Play
        </button>
      </div>

      <div class="modal-content">
        {#if activeTab === "paytable"}
          <p class="section-desc">Payout multipliers based on symbol matches out of the 6 dice rolled:</p>
          <ul class="payout-list">
            <li class="jackpot-row">
              <span class="matches">👑 6 Matches</span>
              <span class="payout gold">100.00x Payout</span>
            </li>
            <li>
              <span class="matches">✨ 5 Matches</span>
              <span class="payout">30.00x Payout</span>
            </li>
            <li>
              <span class="matches">⚡ 4 Matches</span>
              <span class="payout">9.00x Payout</span>
            </li>
            <li>
              <span class="matches">🌟 3 Matches</span>
              <span class="payout">3.00x Payout</span>
            </li>
            <li>
              <span class="matches">💫 2 Matches</span>
              <span class="payout">1.85x Payout</span>
            </li>
            <li class="lose-row">
              <span class="matches">❌ 0–1 Matches</span>
              <span class="payout mute">Lose (0.00x)</span>
            </li>
          </ul>

          <div class="stats-box">
            <div class="stat-item">
              <span class="stat-label">THEORETICAL RTP</span>
              <span class="stat-value text-blue">62.63%</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">MAXIMUM WIN</span>
              <span class="stat-value text-gold">100x</span>
            </div>
          </div>
        {:else if activeTab === "rules"}
          <div class="rules-view">
            <h4>How to Play:</h4>
            <ol class="ordered-list">
              <li>Place wagers on 1, 2, or up to 3 symbols (Crown, Flag, Heart, Spade, Diamond, Club).</li>
              <li>Specify a wager amount on each selected symbol.</li>
              <li>Click <strong>ROLL DICE</strong> to release the 6 independent dice.</li>
              <li>If the rolled dice contain matching symbols of your chosen bet, you win a payout matching the paytable multiplier!</li>
            </ol>
            
            <h4>Wager Calculation:</h4>
            <p class="rules-p">
              Payouts are gross payouts paid per bet symbol. For example, if you place a bet of $10 on <strong>Heart</strong>, and 3 dice show Hearts, you receive $10 × 3 = $30.
            </p>
          </div>
        {:else if activeTab === "compliance"}
          <div class="compliance-view">
            <h4>Stateless Gaming Compliance:</h4>
            <p class="rules-p">
              Crown & Anchor complies fully with the <strong>Stateless Gaming Requirement</strong>.
            </p>
            <ul class="bullet-list">
              <li>Every wager is completely independent.</li>
              <li>No progressive multipliers, jackpots, gamble features, or continuation mechanisms.</li>
              <li>No persistent progression is saved. Each round stands alone.</li>
            </ul>

            <h4>Outcome Generation:</h4>
            <p class="rules-p">
              Outcomes are pre-generated using an audited Math SDK to ensure strict mathematical RTP alignment (62.63%) and regulatory transparency. The frontend only displays visual animations.
            </p>
          </div>
        {/if}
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
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    animation: fade-in 0.2s ease;
  }

  .modal {
    position: relative;
    width: 92%;
    max-width: 460px;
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
    font-size: 1.1rem;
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

  .modal-tabs {
    display: flex;
    background-color: var(--bg-primary);
    padding: 4px;
    border-radius: var(--border-radius-md);
    border: 1px solid var(--bg-tertiary);
  }

  .tab-btn {
    flex: 1;
    padding: 0.5rem;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--text-secondary);
    border-radius: var(--border-radius-sm);
    transition: all var(--transition-fast);
  }

  .tab-btn.active {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
  }

  .modal-content {
    min-height: 240px;
    display: flex;
    flex-direction: column;
  }

  .section-desc {
    font-size: 0.75rem;
    color: var(--text-muted);
    margin-bottom: 0.75rem;
  }

  .payout-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .payout-list li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.6rem 0.85rem;
    background-color: var(--bg-primary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-md);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .jackpot-row {
    border-color: rgba(255, 193, 7, 0.25) !important;
    background: linear-gradient(135deg, rgba(255, 193, 7, 0.08), transparent) !important;
  }

  .lose-row {
    opacity: 0.65;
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
  }

  .payout-list .payout.mute {
    color: var(--text-muted);
  }

  .stats-box {
    display: flex;
    gap: 1rem;
    margin-top: 1rem;
  }

  .stat-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.6rem;
    background-color: var(--bg-primary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-md);
  }

  .stat-label {
    font-size: 0.6rem;
    font-weight: 700;
    color: var(--text-muted);
    letter-spacing: 1px;
    margin-bottom: 0.2rem;
  }

  .stat-value {
    font-size: 1.1rem;
    font-weight: 800;
  }

  .text-blue {
    color: var(--color-blue);
    text-shadow: 0 0 10px var(--color-blue-glow);
  }

  .text-gold {
    color: var(--color-gold);
    text-shadow: 0 0 10px rgba(255, 193, 7, 0.3);
  }

  /* Rules & Compliance styles */
  .rules-view, .compliance-view {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .rules-view h4, .compliance-view h4 {
    font-size: 0.8rem;
    font-weight: 800;
    color: var(--color-blue);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-top: 0.25rem;
  }

  .rules-p {
    font-size: 0.75rem;
    line-height: 1.4;
    color: var(--text-secondary);
  }

  .ordered-list, .bullet-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding-left: 1rem;
  }

  .ordered-list li, .bullet-list li {
    font-size: 0.75rem;
    line-height: 1.4;
    color: var(--text-secondary);
  }

  .bullet-list {
    list-style-type: square;
  }

  .bullet-list li::marker {
    color: var(--color-blue);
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
