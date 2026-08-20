<script lang="ts">
  import { onMount } from "svelte";
  import Header from "./components/Header.svelte";
  import BettingGrid from "./components/BettingGrid.svelte";
  import DiceCanvas from "./components/DiceCanvas.svelte";
  import StatsPanel from "./components/StatsPanel.svelte";
  import LinkManager from "./components/LinkManager.svelte";
  import AdminContact from "./components/AdminContact.svelte";
  import AdminTimerControl from "./components/AdminTimerControl.svelte";
  import RulesModal from "./components/RulesModal.svelte";
  import AutoplayModal from "./components/AutoplayModal.svelte";
  import { SYMBOLS, type SymbolKey } from "./lib/symbols";
  import { RgsClient, PAYOUT_TABLE, type WagerResult } from "./lib/rgs";
  import {
    updateGameState,
    updateSymbolPlacements,
    updateWhatsAppNumber,
    updateCurrentRound,
    pushRoundHistory,
    subscribeGameState,
    subscribeSymbolPlacements,
    subscribeWhatsAppNumber,
    subscribeHistory,
    updateGameLive,
    subscribeGameLive,
    resetGameData,
    type GameState,
    type CurrentRoundData,
    type SymbolPlacement
  } from "./lib/firebase";

  const rgs = new RgsClient();

  // Admin Auth state
  let isAuthenticated = false;
  let passcode = "";
  let authError = "";
  const ADMIN_PASSCODE = "123456"; // Default passcode for admin access

  let showRulesModal = false;
  let showAutoplayModal = false;

  // Active game settings & WhatsApp Config
  let balance = 100000.00;
  let currency = "INR";
  let whatsappNumber = "";
  let symbolPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>> = {};
  let bets: Partial<Record<SymbolKey, number>> = {};
  let lastBets: Partial<Record<SymbolKey, number>> | null = null;
  let history: SymbolKey[][] = [];

  function calculateBetsFromPlacements(placements: Partial<Record<SymbolKey, SymbolPlacement[]>>): Partial<Record<SymbolKey, number>> {
    const b: Partial<Record<SymbolKey, number>> = {};
    if (!placements) return b;
    Object.entries(placements).forEach(([key, list]) => {
      if (list && list.length > 0) {
        const sum = list.reduce((s, p) => s + (p.amount || 0), 0);
        if (sum > 0) {
          b[key as SymbolKey] = Number(sum.toFixed(currency === "INR" ? 2 : 8));
        }
      }
    });
    return b;
  }

  // App rendering states
  let isRolling = false;
  let currentGameState: GameState = "IDLE";
  let gameLive = false;
  let rollOutcome: SymbolKey[] = ["crown", "flag", "heart", "spade", "diamond", "club"];
  let rgsResult: WagerResult | null = null;
  let roundResults: {
    totalPayout: number;
    netProfit: number;
    details: Record<string, { matches: number; payout: number }>;
  } | null = null;

  // Auto Bet State
  let betMode: "manual" | "auto" = "manual";
  let autoBetsCount = 0;
  let autoBetsRemaining: number | null = null;
  let autoActive = false;
  let advancedEnabled = false;

  let onWinAction: "reset" | "increase" = "reset";
  let onWinIncreasePercent = 100;
  let onLossAction: "reset" | "increase" = "reset";
  let onLossIncreasePercent = 100;

  let stopOnProfit: number | null = null;
  let stopOnLoss: number | null = null;

  let initialBets: Partial<Record<SymbolKey, number>> = {};
  let accumulatedProfit = 0;

  // Audio Switch & Synthesizer
  let audioMuted = false;
  let audioCtx: AudioContext | null = null;

  function handleLogin() {
    if (passcode === ADMIN_PASSCODE) {
      isAuthenticated = true;
      localStorage.setItem("lagao_admin_authed", "true");
      authError = "";
    } else {
      authError = "Invalid Admin Passcode!";
    }
  }

  function handleLogout() {
    isAuthenticated = false;
    localStorage.removeItem("lagao_admin_authed");
  }

  async function handleWhatsAppChange() {
    await updateWhatsAppNumber(whatsappNumber);
  }

  function initAudio() {
    if (audioMuted) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  function playSynthSound(type: "click" | "roll" | "win" | "lose") {
    if (audioMuted) return;
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      const now = audioCtx.currentTime;

      if (type === "click") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === "roll") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.linearRampToValueAtTime(60, now + 0.3);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === "win") {
        osc.type = "sine";
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        });
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.setValueAtTime(0.1, now + 0.24);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
      } else if (type === "lose") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.linearRampToValueAtTime(110, now + 0.4);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      }
    } catch (e) {
      console.warn("Audio Context error: ", e);
    }
  }

  onMount(() => {
    // Check saved session
    if (localStorage.getItem("lagao_admin_authed") === "true") {
      isAuthenticated = true;
    }

    const savedAudio = localStorage.getItem("ca_audio_muted");
    audioMuted = savedAudio === "true";

    const savedCurrency = localStorage.getItem("ca_currency") || "INR";
    currency = savedCurrency;
    balance = rgs.getBalance(currency);

    // Sync remote game state, whatsapp number, placements, and history
    subscribeGameState((state) => {
      currentGameState = state;
    });

    subscribeGameLive((live) => {
      gameLive = live;
    });

    subscribeWhatsAppNumber((remotePhone) => {
      whatsappNumber = remotePhone;
    });

    subscribeSymbolPlacements((remotePlacements) => {
      if (remotePlacements) {
        symbolPlacements = remotePlacements;
        bets = calculateBetsFromPlacements(symbolPlacements);
      }
    });

    subscribeHistory((remoteHistory) => {
      if (remoteHistory && remoteHistory.length > 0) {
        history = remoteHistory.map((item) => item.rollOutcome);
      }
    });
  });

  $: totalBet = Object.values(bets).reduce((sum, val) => sum + (val || 0), 0);
  $: hasActiveBets = Object.keys(bets).length > 0;
  $: hasLastBet = lastBets !== null;

  async function handlePlacementsChange(newPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>>) {
    playSynthSound("click");
    symbolPlacements = newPlacements;
    bets = calculateBetsFromPlacements(symbolPlacements);
    await updateSymbolPlacements(symbolPlacements);
    await updateGameState("BETTING");
  }

  function handleCurrencyChange(newCurrency: string) {
    currency = newCurrency;
    balance = rgs.getBalance(currency);
    symbolPlacements = {};
    bets = {};
    updateSymbolPlacements({});
    localStorage.setItem("ca_currency", currency);
  }

  function handleAudioToggle() {
    audioMuted = !audioMuted;
    localStorage.setItem("ca_audio_muted", audioMuted.toString());
  }

  // Admin initiates dice roll
  async function roll() {
    if (isRolling || !hasActiveBets) return;

    if (totalBet > balance) {
      alert("Insufficient wallet balance for this bet!");
      if (autoActive) stopAutoBet();
      return;
    }

    initAudio();
    playSynthSound("roll");

    isRolling = true;
    roundResults = null;

    // Publish ROLLING state to Firebase for real-time player visualization
    await updateGameState("ROLLING");

    try {
      const result = await rgs.placeWager(bets, currency);
      rollOutcome = result.rollOutcome;
      rgsResult = result;

      // Broadcast current round outcome data to Firebase
      const roundData: CurrentRoundData = {
        roundId: "rnd_" + Date.now(),
        bets,
        symbolPlacements,
        currency,
        rollOutcome: result.rollOutcome,
        totalBet: result.totalBet,
        totalPayout: result.totalPayout,
        netProfit: result.netProfit,
        details: result.details,
        timestamp: Date.now()
      };

      await updateCurrentRound(roundData);
    } catch (err: any) {
      alert(err.message || "Failed to execute wager.");
      isRolling = false;
      await updateGameState("IDLE");
      if (autoActive) stopAutoBet();
    }
  }

  function handleRollComplete() {
    if (!rgsResult) return;

    balance = rgsResult.newBalance;
    roundResults = {
      totalPayout: rgsResult.totalPayout,
      netProfit: rgsResult.netProfit,
      details: rgsResult.details
    };

    lastBets = { ...bets };
    history = [...history, [...rollOutcome]];
    isRolling = false;

    // Publish RESULT state & record history in Firebase
    updateGameState("RESULT");

    const roundData: CurrentRoundData = {
      roundId: "rnd_" + Date.now(),
      bets,
      symbolPlacements,
      currency,
      rollOutcome: rgsResult.rollOutcome,
      totalBet: rgsResult.totalBet,
      totalPayout: rgsResult.totalPayout,
      netProfit: rgsResult.netProfit,
      details: rgsResult.details,
      timestamp: Date.now()
    };
    pushRoundHistory(roundData);

    if (rgsResult.totalPayout > 0) {
      playSynthSound("win");
    } else {
      playSynthSound("lose");
    }

    // Auto Bet handling
    if (autoActive) {
      accumulatedProfit += rgsResult.netProfit;

      if (advancedEnabled && stopOnProfit !== null && accumulatedProfit >= stopOnProfit) {
        stopAutoBet();
      } else if (advancedEnabled && stopOnLoss !== null && accumulatedProfit <= -stopOnLoss) {
        stopAutoBet();
      } else if (balance < totalBet) {
        stopAutoBet();
      } else if (autoBetsRemaining !== null) {
        autoBetsRemaining--;
        if (autoBetsRemaining <= 0) autoActive = false;
      }
    }

    setTimeout(() => {
      roundResults = null;
      if (autoActive) {
        roll();
      }
    }, 1500);
  }

  function startAutoBet() {
    if (!hasActiveBets) {
      alert("Please place at least one bet placement first!");
      return;
    }
    showAutoplayModal = true;
  }

  function confirmAutoplay() {
    showAutoplayModal = false;
    initialBets = JSON.parse(JSON.stringify(bets));
    accumulatedProfit = 0;
    autoBetsRemaining = autoBetsCount === 0 ? null : autoBetsCount;
    autoActive = true;
    roll();
  }

  function cancelAutoplay() {
    showAutoplayModal = false;
  }

  function stopAutoBet() {
    autoActive = false;
    bets = { ...initialBets };
  }

  function getPlayerLink() {
    return window.location.origin + "/index.html";
  }

  function copyPlayerLink() {
    navigator.clipboard.writeText(getPlayerLink());
    alert("Player Link Copied to Clipboard!\nShare: " + getPlayerLink());
  }

  // Game Control handlers
  async function handleResetGame() {
    if (!confirm("⚠️ RESET GAME?\n\nThis will clear ALL bookings, bets, round history, and game data for both Admin and Player pages.\n\nAre you sure?")) return;
    if (autoActive) stopAutoBet();
    isRolling = false;
    roundResults = null;
    rgsResult = null;
    symbolPlacements = {};
    bets = {};
    lastBets = null;
    history = [];
    rollOutcome = ["crown", "flag", "heart", "spade", "diamond", "club"];
    await resetGameData();
  }

  async function handleToggleLive() {
    const newLive = !gameLive;
    await updateGameLive(newLive);
  }
</script>

{#if !isAuthenticated}
  <!-- Admin Passcode Gate -->
  <div class="login-overlay">
    <div class="login-card">
      <h2>🔐 Admin Control Panel</h2>
      <p class="login-sub">Crown & Anchor Game Host Login</p>

      <form on:submit|preventDefault={handleLogin}>
        <div class="form-group">
          <label for="passcode">Admin Passcode</label>
          <input
            id="passcode"
            type="password"
            placeholder="Enter Admin Passcode (Default: 123456)"
            bind:value={passcode}
          />
        </div>

        {#if authError}
          <div class="auth-error">{authError}</div>
        {/if}

        <button type="submit" class="login-btn">ACCESS CONTROL PANEL</button>
      </form>
    </div>
  </div>
{:else}
  <div class="app-layout">
    <Header replayMode={false} />

    <!-- Admin Status Banner -->
    <div class="admin-banner">
      <div class="admin-badge">
        <span class="status-dot"></span>
        HOST / ADMIN CONTROL PANEL
      </div>

      <div class="admin-actions">
        <button class="logout-btn" on:click={handleLogout}>
          🚪 LOGOUT
        </button>
      </div>
    </div>

    <main class="main-content">
      <div class="game-board">
        <!-- Game Control Panel -->
        <section class="section-game-control">
          <div class="game-control-panel">
            <div class="gcp-header">
              <span class="gcp-icon">🎮</span>
              <h3>GAME CONTROL</h3>
              <div class="gcp-live-indicator {gameLive ? 'is-live' : ''}">
                <span class="gcp-live-dot"></span>
                {gameLive ? 'LIVE' : 'OFFLINE'}
              </div>
            </div>

            <div class="gcp-actions">
              <button class="gcp-btn gcp-reset" on:click={handleResetGame} disabled={isRolling}>
                <span class="gcp-btn-icon">🔄</span>
                <span class="gcp-btn-label">RESET GAME</span>
                <span class="gcp-btn-sub">Clear all data</span>
              </button>

              <button class="gcp-btn gcp-live {gameLive ? 'gcp-live-active' : ''}" on:click={handleToggleLive} disabled={isRolling}>
                <span class="gcp-btn-icon">{gameLive ? '🔴' : '🟢'}</span>
                <span class="gcp-btn-label">{gameLive ? 'STOP GAME' : 'GO LIVE'}</span>
                <span class="gcp-btn-sub">{gameLive ? 'End live session' : 'Start live session'}</span>
              </button>

              <button
                class="gcp-btn gcp-roll {hasActiveBets ? 'gcp-roll-ready' : ''}"
                disabled={isRolling || !hasActiveBets}
                on:click={roll}
              >
                {#if isRolling}
                  <div class="roll-spinner"></div>
                  <span class="gcp-btn-label">ROLLING...</span>
                  <span class="gcp-btn-sub">Dice in motion</span>
                {:else}
                  <span class="gcp-btn-icon">🎲</span>
                  <span class="gcp-btn-label">ROLL DICE</span>
                  <span class="gcp-btn-sub">{hasActiveBets ? 'Ready to roll' : 'Place bets first'}</span>
                {/if}
              </button>
            </div>
          </div>
        </section>

        <!-- Admin Timer Control Panel -->
        <section class="section-admin-timer">
          <AdminTimerControl />
        </section>

        <!-- Betting interactive layout -->
        <section class="section-betting">
          <BettingGrid
            {symbolPlacements}
            {bets}
            {currency}
            disabled={isRolling}
            onPlacementsChange={handlePlacementsChange}
            lastWinDetails={roundResults ? roundResults.details : null}
          />
        </section>

        <!-- Dice roll tray container -->
        <section class="section-canvas">
          <DiceCanvas
            {rollOutcome}
            {isRolling}
            {bets}
            onRollComplete={handleRollComplete}
          />
        </section>

        <!-- Result Display Board -->
        {#if roundResults}
          <!-- svelte-ignore a11y-click-events-have-key-events -->
          <!-- svelte-ignore a11y-no-static-element-interactions -->
          <div class="result-overlay" on:click={() => { if (!autoActive) roundResults = null; }}>
            <div class="result-popup {roundResults.totalPayout > 0 ? 'win-popup' : 'lose-popup'}">
              {#if roundResults.totalPayout > 0}
                <h3>ROUND PAYOUT</h3>
                <span class="popup-amount win-amount">
                  {currency === "INR" ? "₹" : ""}{roundResults.totalPayout.toLocaleString("en-IN", {
                    minimumFractionDigits: currency === "INR" ? 2 : 8,
                    maximumFractionDigits: currency === "INR" ? 2 : 8
                  })} {currency}
                </span>
                <p class="popup-sub">
                  Net profit: {roundResults.netProfit >= 0 ? '+' : ''}
                  {currency === "INR" ? "₹" : ""}{roundResults.netProfit.toLocaleString("en-IN", {
                    minimumFractionDigits: currency === "INR" ? 2 : 8,
                    maximumFractionDigits: currency === "INR" ? 2 : 8
                  })} {currency}
                </p>
              {:else}
                <h3>NO MATCHING SYMBOLS</h3>
                <p class="popup-sub">Better luck next roll!</p>
              {/if}
            </div>
          </div>
        {/if}

        <!-- Booked Symbols Stats Panel -->
        <section class="section-stats">
          <StatsPanel {symbolPlacements} {currency} {history} />
        </section>

        <!-- Link Manager Panel -->
        <section class="section-link-manager">
          <LinkManager />
        </section>

        <!-- Admin Contact Settings Panel -->
        <section class="section-admin-contact">
          <AdminContact />
        </section>
      </div>
    </main>

    <button class="rules-trigger" on:click={() => showRulesModal = true}>
      <span class="trigger-icon">📖</span>
      <span class="trigger-label">RULES / INFO</span>
    </button>

    <RulesModal open={showRulesModal} onClose={() => showRulesModal = false} />

    <AutoplayModal
      open={showAutoplayModal}
      {totalBet}
      {bets}
      {currency}
      rounds={autoBetsCount}
      {advancedEnabled}
      {stopOnProfit}
      {stopOnLoss}
      onConfirm={confirmAutoplay}
      onCancel={cancelAutoplay}
    />
  </div>
{/if}

<style>
  /* Login Gate Styling */
  .login-overlay {
    position: fixed;
    inset: 0;
    background: radial-gradient(circle at center, #1a2c38 0%, #0f212e 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    padding: 1.5rem;
  }

  .login-card {
    background: #1a2c38;
    border: 2px solid #ffc107;
    border-radius: 20px;
    padding: 2.5rem;
    max-width: 420px;
    width: 100%;
    box-shadow: 0 0 40px rgba(255, 193, 7, 0.2);
    text-align: center;
  }

  .login-card h2 {
    color: #ffc107;
    font-size: 1.5rem;
    margin-bottom: 0.5rem;
  }

  .login-sub {
    color: #b1b6c6;
    font-size: 0.85rem;
    margin-bottom: 1.5rem;
  }

  .form-group {
    text-align: left;
    margin-bottom: 1.25rem;
  }

  .form-group label {
    display: block;
    font-size: 0.75rem;
    color: #b1b6c6;
    text-transform: uppercase;
    font-weight: 700;
    margin-bottom: 0.5rem;
  }

  .form-group input {
    width: 100%;
    padding: 0.85rem 1rem;
    background: #0f212e;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    color: #ffffff;
    font-size: 1rem;
    box-sizing: border-box;
  }

  .auth-error {
    color: #ff3e3e;
    font-size: 0.85rem;
    margin-bottom: 1rem;
    font-weight: 600;
  }

  .login-btn {
    width: 100%;
    padding: 0.9rem;
    background: linear-gradient(135deg, #ffc107 0%, #ff9100 100%);
    color: #000000;
    font-weight: 800;
    font-size: 0.95rem;
    border-radius: 10px;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 1px;
  }

  /* Admin Header Banner */
  .admin-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #142430;
    border-bottom: 1px solid #ffc107;
    padding: 0.6rem 2rem;
    gap: 1rem;
    flex-wrap: wrap;
  }


  .admin-badge {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: #ffc107;
    font-weight: 800;
    font-size: 0.8rem;
    letter-spacing: 1px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    background: #00e701;
    border-radius: 50%;
    box-shadow: 0 0 8px #00e701;
  }

  .admin-actions {
    display: flex;
    gap: 0.75rem;
  }

  .logout-btn {
    background: rgba(255, 62, 62, 0.2);
    border: 1px solid #ff3e3e;
    color: #ff3e3e;
    font-weight: 700;
    font-size: 0.75rem;
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    cursor: pointer;
  }

  /* App layout */
  .app-layout {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background-color: var(--bg-primary);
  }

  .main-content {
    display: flex;
    justify-content: center;
    flex: 1;
    max-width: 960px;
    width: 100%;
    margin: 0 auto;
    padding: 2rem;
  }

  .game-board {
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: 1.5rem;
    min-width: 0;
  }

  .rules-trigger {
    position: fixed;
    bottom: 1.5rem;
    right: 1.5rem;
    z-index: 900;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1.25rem;
    background: var(--bg-secondary);
    border: 1px solid var(--bg-accent);
    border-radius: var(--border-radius-xl);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 1.5px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  }

  .result-overlay {
    position: fixed;
    inset: 0;
    z-index: 950;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0,0,0,0.4);
    backdrop-filter: blur(2px);
  }

  .result-popup {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.5rem;
    padding: 2.5rem 3rem;
    border-radius: var(--border-radius-xl);
    border: 2px solid;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  }

  .win-popup {
    background: linear-gradient(160deg, #132e1a, var(--bg-secondary));
    border-color: var(--color-green);
  }

  .lose-popup {
    background: linear-gradient(160deg, #2e1313, var(--bg-secondary));
    border-color: var(--color-red);
  }

  .popup-amount {
    font-size: 2.2rem;
    font-weight: 800;
  }

  .win-amount {
    color: var(--color-green);
  }

  .popup-sub {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  /* Game Control Panel */
  .section-game-control {
    width: 100%;
    margin-bottom: 0.5rem;
  }

  .game-control-panel {
    background: #131927;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
  }

  .gcp-header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1.25rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    padding-bottom: 0.85rem;
  }

  .gcp-icon {
    font-size: 1.1rem;
  }

  .gcp-header h3 {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #ffc107;
    margin: 0;
    flex: 1;
  }

  .gcp-live-indicator {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.25rem 0.75rem;
    border-radius: 20px;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 1px;
    background: rgba(255, 62, 62, 0.12);
    border: 1px solid rgba(255, 62, 62, 0.3);
    color: #ff3e3e;
  }

  .gcp-live-indicator.is-live {
    background: rgba(0, 231, 1, 0.12);
    border-color: rgba(0, 231, 1, 0.4);
    color: #00e701;
  }

  .gcp-live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    box-shadow: 0 0 6px currentColor;
  }

  .gcp-live-indicator.is-live .gcp-live-dot {
    animation: livePulse 1.5s infinite alternate;
  }

  @keyframes livePulse {
    from { opacity: 0.4; transform: scale(0.9); }
    to { opacity: 1; transform: scale(1.2); }
  }

  .gcp-actions {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.85rem;
  }

  .gcp-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    padding: 1.1rem 0.75rem;
    border-radius: 14px;
    border: 2px solid;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    text-align: center;
  }

  .gcp-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .gcp-btn-icon {
    font-size: 1.5rem;
  }

  .gcp-btn-label {
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .gcp-btn-sub {
    font-size: 0.65rem;
    font-weight: 600;
    opacity: 0.6;
  }

  /* Reset Button */
  .gcp-reset {
    background: rgba(255, 62, 62, 0.08);
    border-color: rgba(255, 62, 62, 0.3);
    color: #ff6b6b;
  }

  .gcp-reset:hover:not(:disabled) {
    background: rgba(255, 62, 62, 0.18);
    border-color: #ff3e3e;
    transform: translateY(-2px);
    box-shadow: 0 4px 20px rgba(255, 62, 62, 0.25);
  }

  /* Live Button */
  .gcp-live {
    background: rgba(0, 231, 1, 0.08);
    border-color: rgba(0, 231, 1, 0.3);
    color: #00e701;
  }

  .gcp-live:hover:not(:disabled) {
    background: rgba(0, 231, 1, 0.18);
    border-color: #00e701;
    transform: translateY(-2px);
    box-shadow: 0 4px 20px rgba(0, 231, 1, 0.25);
  }

  .gcp-live.gcp-live-active {
    background: rgba(255, 62, 62, 0.12);
    border-color: rgba(255, 62, 62, 0.4);
    color: #ff6b6b;
    box-shadow: 0 0 16px rgba(255, 62, 62, 0.2);
  }

  .gcp-live.gcp-live-active:hover:not(:disabled) {
    background: rgba(255, 62, 62, 0.22);
    border-color: #ff3e3e;
    box-shadow: 0 4px 20px rgba(255, 62, 62, 0.35);
  }

  /* Roll Dice Button */
  .gcp-roll {
    background: rgba(255, 255, 255, 0.04);
    border-color: rgba(255, 255, 255, 0.12);
    color: var(--text-muted);
  }

  .gcp-roll.gcp-roll-ready {
    background: linear-gradient(135deg, rgba(0, 231, 1, 0.15), rgba(0, 179, 1, 0.08));
    border-color: var(--color-green);
    color: #00e701;
    box-shadow: 0 0 16px rgba(0, 231, 1, 0.15);
  }

  .gcp-roll.gcp-roll-ready:hover:not(:disabled) {
    background: linear-gradient(135deg, rgba(0, 231, 1, 0.25), rgba(0, 179, 1, 0.15));
    transform: translateY(-2px);
    box-shadow: 0 4px 24px rgba(0, 231, 1, 0.35);
  }

  .roll-spinner {
    width: 22px;
    height: 22px;
    border: 3px solid rgba(255, 255, 255, 0.3);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 550px) {
    .gcp-actions {
      grid-template-columns: 1fr;
    }
  }
</style>
