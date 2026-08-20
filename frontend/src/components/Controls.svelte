<script lang="ts">
  export let totalBet: number;
  export let disabled: boolean = false;
  export let onRoll: () => void;
  export let onRepeatLastBet: () => void;
  export let hasLastBet: boolean = false;
  export let hasActiveBets: boolean = false;

  // Auto Bet Props
  export let betMode: "manual" | "auto" = "manual";
  export let autoBetsCount: number = 0;
  export let autoActive: boolean = false;
  export let advancedEnabled: boolean = false;
  
  export let onWinAction: "reset" | "increase" = "reset";
  export let onWinIncreasePercent: number = 100;
  export let onLossAction: "reset" | "increase" = "reset";
  export let onLossIncreasePercent: number = 100;
  
  export let stopOnProfit: number | null = null;
  export let stopOnLoss: number | null = null;
  
  export let onStartAuto: () => void;
  export let onStopAuto: () => void;

  // Replay Props
  export let replayMode: boolean = false;
  export let replayEventId: string = "";
  export let replayState: "idle" | "playing" | "finished" = "idle";
  export let onPlayReplay: () => void = () => {};
  export let onPlayAgainReplay: () => void = () => {};

  // Currency tags
  export let currency: string = "INR";

  const CURRENCY_DECIMALS: Record<string, number> = {
    INR: 2,
    BTC: 8,
    LTC: 6,
    ETH: 6
  };
  $: decimals = CURRENCY_DECIMALS[currency] ?? 2;
  $: currencySymbol = currency === "INR" ? "₹" : "";

  function formatVal(val: number) {
    return val.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
</script>

<div class="controls-panel {replayMode ? 'replay-panel-style' : ''}">
  {#if replayMode}
    <!-- Replay Mode HUD -->
    <div class="replay-layout">
      <div class="replay-header">
        <span class="replay-icon">🎬</span>
        <div class="replay-header-text">
          <h3>REPLAY CONTROLS</h3>
          <span class="event-id">ID: {replayEventId}</span>
        </div>
      </div>

      {#if replayState === "idle"}
        <button class="play-replay-btn active-glow" on:click={onPlayReplay}>
          PLAY REPLAY
        </button>
      {:else if replayState === "playing"}
        <button class="play-replay-btn rolling-anim" disabled>
          <div class="spinner font-spin"></div> REPRODUCING ROUND...
        </button>
      {:else if replayState === "finished"}
        <button class="play-again-btn" on:click={onPlayAgainReplay}>
          🔄 PLAY REPLAY AGAIN
        </button>
      {/if}

      <div class="summary-card">
        <span class="label">REPLAY BET VALUE</span>
        <span class="value">{currencySymbol}{formatVal(totalBet)} {currency}</span>
      </div>
    </div>
  {:else}
    <!-- Normal Manual Mode UI -->
    {#if betMode === 'manual'}
      <div class="manual-layout">
        <!-- Main Roll CTA -->
        <button 
          class="roll-btn {hasActiveBets ? 'active-glow' : ''}" 
          disabled={disabled || !hasActiveBets}
          on:click={onRoll}
        >
          {#if disabled}
            <div class="spinner"></div> ROLLING...
          {:else}
            ROLL DICE
          {/if}
        </button>

        {#if hasLastBet}
          <button 
            class="action-btn secondary-btn" 
            disabled={disabled} 
            on:click={onRepeatLastBet}
          >
            <span class="btn-icon">🔄</span> REPEAT LAST BET
          </button>
        {/if}

        <div class="summary-card">
          <span class="label">CURRENT BET VALUE</span>
          <span class="value">{currencySymbol}{formatVal(totalBet)} {currency}</span>
        </div>
      </div>
    {:else}
      <!-- Normal Auto Mode UI -->
      <div class="auto-layout">
        {#if autoActive}
          <button 
            class="stop-auto-btn" 
            on:click={onStopAuto}
          >
            STOP AUTO BET
          </button>
        {:else}
          <button 
            class="start-auto-btn {hasActiveBets ? 'active-glow' : ''}" 
            disabled={disabled || !hasActiveBets}
            on:click={onStartAuto}
          >
            START AUTO BET
          </button>
        {/if}

        <!-- Number of Bets -->
        <div class="input-group">
          <span class="input-label">Number of Bets</span>
          <div class="input-field-container">
            <input 
              type="number" 
              min="0" 
              bind:value={autoBetsCount} 
              disabled={autoActive} 
              placeholder="0"
            />
            <button 
              type="button" 
              class="infinity-btn" 
              disabled={autoActive}
              on:click={() => autoBetsCount = 0}
              title="Set to Infinite"
            >
              ∞
            </button>
          </div>
        </div>

        <!-- Advanced Toggle -->
        <div class="toggle-group">
          <span class="toggle-label">Advanced Settings</span>
          <!-- svelte-ignore a11y-click-events-have-key-events -->
          <!-- svelte-ignore a11y-no-static-element-interactions -->
          <div 
            class="toggle-switch {advancedEnabled ? 'on' : ''} {autoActive ? 'disabled' : ''}" 
            on:click={() => { if (!autoActive) advancedEnabled = !advancedEnabled; }}
          >
            <div class="toggle-handle"></div>
          </div>
        </div>

        <!-- Advanced Settings Panel -->
        {#if advancedEnabled}
          <div class="advanced-panel" class:disabled={autoActive}>
            <!-- On Win Setting -->
            <div class="setting-row">
              <span class="row-label">On Win</span>
              <div class="row-controls">
                <button 
                  class="radio-btn {onWinAction === 'reset' ? 'active' : ''}" 
                  disabled={autoActive}
                  on:click={() => onWinAction = 'reset'}
                >
                  Reset
                </button>
                <button 
                  class="radio-btn {onWinAction === 'increase' ? 'active' : ''}" 
                  disabled={autoActive}
                  on:click={() => onWinAction = 'increase'}
                >
                  Increase
                </button>
                {#if onWinAction === 'increase'}
                  <div class="percent-input-wrapper">
                    <input 
                      type="number" 
                      min="0" 
                      bind:value={onWinIncreasePercent} 
                      disabled={autoActive}
                    />
                    <span class="suffix">%</span>
                  </div>
                {/if}
              </div>
            </div>

            <!-- On Loss Setting -->
            <div class="setting-row">
              <span class="row-label">On Loss</span>
              <div class="row-controls">
                <button 
                  class="radio-btn {onLossAction === 'reset' ? 'active' : ''}" 
                  disabled={autoActive}
                  on:click={() => onLossAction = 'reset'}
                >
                  Reset
                </button>
                <button 
                  class="radio-btn {onLossAction === 'increase' ? 'active' : ''}" 
                  disabled={autoActive}
                  on:click={() => onLossAction = 'increase'}
                >
                  Increase
                </button>
                {#if onLossAction === 'increase'}
                  <div class="percent-input-wrapper">
                    <input 
                      type="number" 
                      min="0" 
                      bind:value={onLossIncreasePercent} 
                      disabled={autoActive}
                    />
                    <span class="suffix">%</span>
                  </div>
                {/if}
              </div>
            </div>

            <!-- Stop on Profit -->
            <div class="setting-row inline">
              <span class="row-label">Stop on Profit</span>
              <div class="currency-input-wrapper">
                <span class="prefix">{currencySymbol || currency}</span>
                <input 
                  type="number" 
                  min="0.0001" 
                  step="1" 
                  placeholder="None" 
                  bind:value={stopOnProfit} 
                  disabled={autoActive}
                />
              </div>
            </div>

            <!-- Stop on Loss -->
            <div class="setting-row inline">
              <span class="row-label">Stop on Loss</span>
              <div class="currency-input-wrapper">
                <span class="prefix">{currencySymbol || currency}</span>
                <input 
                  type="number" 
                  min="0.0001" 
                  step="1" 
                  placeholder="None" 
                  bind:value={stopOnLoss} 
                  disabled={autoActive}
                />
              </div>
            </div>
          </div>
        {/if}

        <div class="summary-card">
          <span class="label">CURRENT BET VALUE</span>
          <span class="value">{currencySymbol}{formatVal(totalBet)} {currency}</span>
        </div>
      </div>
    {/if}

    <!-- Tab Switcher (Manual / Auto) -->
    <div class="tab-switcher">
      <button 
        class="tab-btn {betMode === 'manual' ? 'active' : ''}" 
        disabled={autoActive}
        on:click={() => betMode = 'manual'}
      >
        Manual
      </button>
      <button 
        class="tab-btn {betMode === 'auto' ? 'active' : ''}" 
        disabled={autoActive}
        on:click={() => betMode = 'auto'}
      >
        Auto
      </button>
    </div>
  {/if}
</div>

<style>
  .controls-panel {
    display: flex;
    flex-direction: column;
    background-color: var(--bg-secondary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-lg);
    padding: 1.5rem;
    gap: 1.25rem;
    max-width: 460px;
    margin: 0 auto;
    width: 100%;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  }

  .replay-panel-style {
    border-color: rgba(255, 62, 62, 0.35);
    background: linear-gradient(180deg, rgba(255, 62, 62, 0.05), var(--bg-secondary));
    box-shadow: 0 8px 32px rgba(255, 62, 62, 0.05);
  }

  .manual-layout, .auto-layout, .replay-layout {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    width: 100%;
  }

  .replay-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    border-bottom: 1px solid rgba(255, 62, 62, 0.2);
    padding-bottom: 0.75rem;
  }

  .replay-icon {
    font-size: 1.5rem;
  }

  .replay-header-text h3 {
    font-size: 0.85rem;
    font-weight: 800;
    color: var(--text-primary);
    letter-spacing: 1.5px;
  }

  .replay-header-text .event-id {
    font-size: 0.65rem;
    font-weight: 600;
    color: #ff3e3e;
    letter-spacing: 0.5px;
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.75rem 1.25rem;
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 1px;
    border-radius: var(--border-radius-md);
    transition: all var(--transition-fast);
    width: 100%;
  }

  .secondary-btn {
    background-color: var(--bg-tertiary);
    border: 1px solid var(--bg-accent);
    color: var(--text-secondary);
  }

  .secondary-btn:hover:not(:disabled) {
    background-color: var(--bg-accent);
    color: var(--text-primary);
    border-color: var(--text-muted);
  }

  .secondary-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Roll and Auto CTA Buttons */
  .roll-btn, .start-auto-btn, .stop-auto-btn, .play-replay-btn, .play-again-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 2px;
    padding: 1rem 2rem;
    border-radius: var(--border-radius-lg);
    width: 100%;
    min-height: 52px;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
    transition: all var(--transition-fast);
  }

  .roll-btn, .start-auto-btn {
    background: linear-gradient(135deg, var(--bg-tertiary), var(--bg-accent));
    border: 2px solid var(--bg-accent);
    color: var(--text-muted);
  }

  .roll-btn:disabled, .start-auto-btn:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .roll-btn.active-glow, .start-auto-btn.active-glow, .play-replay-btn.active-glow {
    background: linear-gradient(135deg, #00ff01, #00b300);
    border-color: #00ff01;
    color: #000000;
    cursor: pointer;
    box-shadow: 0 4px 20px var(--color-green-glow);
  }

  .roll-btn.active-glow:hover:not(:disabled), .start-auto-btn.active-glow:hover:not(:disabled), .play-replay-btn.active-glow:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 25px rgba(0, 231, 1, 0.4);
  }

  .play-replay-btn.rolling-anim {
    background: var(--bg-tertiary);
    border: 2px solid var(--bg-accent);
    color: var(--text-muted);
    cursor: not-allowed;
  }

  .play-again-btn {
    background: linear-gradient(135deg, var(--bg-tertiary), var(--bg-accent));
    border: 2px solid var(--bg-accent);
    color: var(--text-primary);
    cursor: pointer;
  }

  .play-again-btn:hover {
    border-color: var(--color-blue);
    box-shadow: 0 4px 15px var(--color-blue-glow);
    transform: translateY(-2px);
  }

  .stop-auto-btn {
    background: linear-gradient(135deg, #ff3e3e, #b30000);
    border: 2px solid #ff3e3e;
    color: #ffffff;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(255, 62, 62, 0.2);
  }

  .stop-auto-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 25px rgba(255, 62, 62, 0.4);
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding-top: 0.25rem;
  }

  .summary-card .label {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 1.5px;
    color: var(--text-muted);
    margin-bottom: 0.25rem;
  }

  .summary-card .value {
    font-size: 1.2rem;
    font-weight: 800;
    color: var(--color-blue);
    text-shadow: 0 0 10px var(--color-blue-glow);
  }

  /* Spinner for loading state */
  .spinner {
    width: 20px;
    height: 20px;
    border: 3px solid rgba(255, 255, 255, 0.25);
    border-top-color: var(--text-primary);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  .spinner.font-spin {
    border-top-color: #00b2ff;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* Tab Switcher (Manual / Auto) */
  .tab-switcher {
    display: flex;
    background-color: var(--bg-primary);
    padding: 4px;
    border-radius: 30px;
    width: 100%;
    border: 1px solid var(--bg-tertiary);
  }

  .tab-btn {
    flex: 1;
    padding: 0.65rem 1rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text-secondary);
    border-radius: 26px;
    text-align: center;
    transition: all var(--transition-fast);
  }

  .tab-btn.active {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  }

  .tab-btn:hover:not(.active):not(:disabled) {
    color: var(--text-primary);
    background-color: rgba(255, 255, 255, 0.03);
  }

  .tab-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Auto mode inputs styling */
  .input-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
  }

  .input-label, .toggle-label, .row-label {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 1px;
    color: var(--text-secondary);
    text-transform: uppercase;
  }

  .input-field-container {
    display: flex;
    background-color: var(--bg-primary);
    border: 1.5px solid var(--bg-tertiary);
    border-radius: var(--border-radius-md);
    padding: 0.6rem 0.8rem;
    align-items: center;
    transition: border-color var(--transition-fast);
  }

  .input-field-container:focus-within {
    border-color: var(--color-blue);
  }

  .input-field-container input {
    flex: 1;
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--text-primary);
    background: none;
    border: none;
    outline: none;
    width: 100%;
  }

  .infinity-btn {
    font-size: 1.4rem;
    color: var(--text-muted);
    font-weight: 700;
    padding: 0 0.25rem;
    line-height: 1;
    transition: color var(--transition-fast);
  }

  .infinity-btn:hover:not(:disabled) {
    color: var(--color-blue);
  }

  .toggle-group {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    background-color: var(--bg-primary);
    padding: 0.75rem 1rem;
    border-radius: var(--border-radius-md);
    border: 1px solid var(--bg-tertiary);
  }

  /* Toggle Switch */
  .toggle-switch {
    width: 48px;
    height: 24px;
    background-color: var(--bg-tertiary);
    border-radius: 12px;
    position: relative;
    cursor: pointer;
    transition: background-color var(--transition-normal);
    border: 1px solid var(--bg-accent);
  }

  .toggle-switch.on {
    background-color: var(--color-blue);
    border-color: var(--color-blue);
  }

  .toggle-handle {
    width: 18px;
    height: 18px;
    background-color: #ffffff;
    border-radius: 50%;
    position: absolute;
    top: 2px;
    left: 2px;
    transition: transform var(--transition-normal);
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  }

  .toggle-switch.on .toggle-handle {
    transform: translateX(24px);
  }

  .toggle-switch.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Advanced Panel */
  .advanced-panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    background-color: var(--bg-primary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-md);
    padding: 1rem;
    width: 100%;
  }

  .advanced-panel.disabled {
    opacity: 0.7;
    pointer-events: none;
  }

  .setting-row {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
  }

  .setting-row.inline {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }

  .row-controls {
    display: flex;
    gap: 0.25rem;
    background-color: var(--bg-secondary);
    padding: 0.25rem;
    border-radius: var(--border-radius-md);
    border: 1px solid var(--bg-tertiary);
    align-items: center;
  }

  .radio-btn {
    padding: 0.4rem 0.65rem;
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--text-secondary);
    border-radius: var(--border-radius-sm);
    transition: all var(--transition-fast);
  }

  .radio-btn.active {
    background-color: var(--bg-tertiary);
    color: var(--text-primary);
    box-shadow: 0 1px 4px rgba(0,0,0,0.15);
  }

  .percent-input-wrapper {
    display: flex;
    align-items: center;
    background-color: var(--bg-primary);
    border-radius: var(--border-radius-sm);
    border: 1px solid var(--bg-accent);
    padding: 0.25rem 0.4rem;
    width: 75px;
    margin-left: 0.25rem;
  }

  .percent-input-wrapper input {
    width: 100%;
    background: none;
    border: none;
    outline: none;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--text-primary);
    text-align: right;
    padding-right: 0.15rem;
  }

  .suffix {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .currency-input-wrapper {
    display: flex;
    align-items: center;
    background-color: var(--bg-secondary);
    border: 1px solid var(--bg-tertiary);
    border-radius: var(--border-radius-sm);
    padding: 0.4rem 0.6rem;
    width: 120px;
  }

  .currency-input-wrapper .prefix {
    color: var(--color-green);
    font-weight: 700;
    font-size: 0.8rem;
    margin-right: 0.25rem;
  }

  .currency-input-wrapper input {
    width: 100%;
    background: none;
    border: none;
    outline: none;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text-primary);
  }
</style>
