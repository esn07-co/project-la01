<script lang="ts">
  import { onMount } from "svelte";
  import Header from "./components/Header.svelte";
  import PlayerBettingGrid from "./components/PlayerBettingGrid.svelte";
  import DiceCanvas from "./components/DiceCanvas.svelte";
  import WinnerSection from "./components/WinnerSection.svelte";
  import StatsPanel from "./components/StatsPanel.svelte";
  import RulesModal from "./components/RulesModal.svelte";
  import { SYMBOLS, type SymbolKey } from "./lib/symbols";
  import {
    subscribeGameState,
    subscribeCurrentRound,
    subscribeSymbolPlacements,
    subscribeWhatsAppNumber,
    subscribeWhatsAppGroupLink,
    subscribeGameLive,
    subscribeHistory,
    type GameState,
    type CurrentRoundData,
    type SymbolPlacement
  } from "./lib/firebase";

  let showRulesModal = false;

  // Active game settings & WhatsApp config
  let balance = 100000.00;
  let currency = "INR";
  let whatsappNumber = "";
  let whatsappGroupLink = "";
  let symbolPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>> = {};
  let bets: Partial<Record<SymbolKey, number>> = {};
  let history: SymbolKey[][] = [];
  
  // Real-time synchronization states from Firebase
  let gameState: GameState = "IDLE";
  let gameLive = false;
  let isRolling = false;
  let rollOutcome: SymbolKey[] = ["crown", "flag", "heart", "spade", "diamond", "club"];
  let roundResults: {
    totalPayout: number;
    netProfit: number;
    details: Record<string, { matches: number; payout: number }>;
  } | null = null;

  // Helper to extract winning symbols and match counts for player display
  function getWinningSymbolsList(outcome: SymbolKey[]) {
    const counts: Record<string, number> = {};
    outcome.forEach((key) => {
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([_, count]) => count >= 2)
      .map(([key, count]) => ({
        key: key as SymbolKey,
        name: SYMBOLS[key as SymbolKey]?.name || key,
        count
      }))
      .sort((a, b) => b.count - a.count);
  }

  // Audio Switch & Synthesizer
  let audioMuted = false;
  let audioCtx: AudioContext | null = null;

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
    const savedAudio = localStorage.getItem("ca_audio_muted");
    audioMuted = savedAudio === "true";

    // 1. Real-time Game State subscription
    subscribeGameState((state) => {
      gameState = state;
      if (state === "ROLLING") {
        isRolling = true;
        roundResults = null;
        playSynthSound("roll");
      }
    });

    // 2. Real-time WhatsApp Number & Group Link subscription
    subscribeWhatsAppNumber((phone) => {
      whatsappNumber = phone;
    });

    subscribeWhatsAppGroupLink((link) => {
      whatsappGroupLink = link;
    });

    subscribeGameLive((live) => {
      gameLive = live;
    });

    // 3. Real-time Symbol Placements subscription
    subscribeSymbolPlacements((remotePlacements) => {
      if (remotePlacements) {
        symbolPlacements = remotePlacements;
      }
    });

    // 4. Real-time Current Round subscription
    subscribeCurrentRound((data: CurrentRoundData | null) => {
      if (data) {
        bets = data.bets || {};
        if (data.symbolPlacements) {
          symbolPlacements = data.symbolPlacements;
        }
        currency = data.currency || "INR";
        if (data.rollOutcome && data.rollOutcome.length > 0) {
          rollOutcome = data.rollOutcome;
        }

        if (gameState === "RESULT" && data.totalPayout !== undefined) {
          roundResults = {
            totalPayout: data.totalPayout,
            netProfit: data.netProfit,
            details: data.details
          };
          isRolling = false;

          if (data.totalPayout > 0) {
            playSynthSound("win");
          } else {
            playSynthSound("lose");
          }
        }
      }
    });

    // 5. Real-time History subscription
    subscribeHistory((remoteHistory) => {
      if (remoteHistory && remoteHistory.length > 0) {
        history = remoteHistory.map((item) => item.rollOutcome);
      }
    });
  });

  $: totalBet = Object.values(bets).reduce((sum, val) => sum + (val || 0), 0);
  $: winningSymbolsList = getWinningSymbolsList(rollOutcome);

  function handleAudioToggle() {
    audioMuted = !audioMuted;
    localStorage.setItem("ca_audio_muted", audioMuted.toString());
  }

  function handleRollComplete() {
    isRolling = false;
  }
</script>

<div class="app-layout">
  <Header replayMode={false} />

  <!-- Live Spectator Status Bar -->
  <div class="live-status-bar">
    <div class="live-badge">
      <span class="pulse-dot"></span>
      <span>LIVE SPECTATOR VIEW</span>
    </div>

    <div class="game-state-tag">
      {#if gameState === "IDLE"}
        <span class="tag-idle">⏳ WAITING FOR HOST TO START ROUND...</span>
      {:else if gameState === "BETTING"}
        <span class="tag-betting">🎲 HOST IS PLACING BETS</span>
      {:else if gameState === "ROLLING"}
        <span class="tag-rolling">⚡ DICE ARE ROLLING!</span>
      {:else if gameState === "RESULT"}
        <span class="tag-result">🏆 ROUND COMPLETED</span>
      {/if}
    </div>
  </div>

  <main class="main-content">
    <div class="game-board">
      
      <!-- Dedicated Player Symbol Selection Grid with WhatsApp Direct Link -->
      {#if !gameLive}
        <section class="section-betting">
          <PlayerBettingGrid {whatsappNumber} {whatsappGroupLink} />
        </section>
      {:else}
        <div class="live-betting-closed">
          <div class="closed-badge">
            <span class="closed-icon">🔒</span>
            <span class="closed-text">BETTING IS CLOSED</span>
          </div>
          <p class="closed-sub">The game session is currently <strong>LIVE</strong>. The betting window has been closed by the host.</p>
        </div>
      {/if}

      <!-- Dice Roll Canvas Tray -->
      <section class="section-canvas">
        <DiceCanvas 
          {rollOutcome} 
          {isRolling} 
          {bets}
          onRollComplete={handleRollComplete} 
        />
      </section>

      <!-- Dedicated Winner Section (Symbols & Multipliers Only) -->
      <section class="section-winner">
        <WinnerSection {rollOutcome} {gameState} />
      </section>

      <!-- Booked Symbols Panel -->
      <section class="section-stats">
        <StatsPanel {symbolPlacements} {currency} {history} />
      </section>

    </div>
  </main>

  <!-- Floating Rules/Info button -->
  <button class="rules-trigger" on:click={() => showRulesModal = true}>
    <span class="trigger-icon">📖</span>
    <span class="trigger-label">RULES / INFO</span>
  </button>

  <RulesModal open={showRulesModal} onClose={() => showRulesModal = false} />

  <!-- Footer info -->
  <footer class="game-footer">
    <div class="footer-links">
      <span>RTP: <strong>62.63%</strong></span>
      <span class="divider">|</span>
      <span>Max Win: <strong>100x</strong></span>
      <span class="divider">|</span>
      <span>Platform: <strong>Laponlo Realtime Engine</strong></span>
    </div>
  </footer>
</div>

<style>
  .app-layout {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background-color: var(--bg-primary);
  }

  /* Live status bar */
  .live-status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(13, 24, 34, 0.9);
    border-bottom: 1px solid rgba(0, 229, 255, 0.2);
    padding: 0.65rem 2.25rem;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .live-badge {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    color: #00e5ff;
    font-weight: 800;
    font-size: 0.78rem;
    letter-spacing: 1.5px;
  }

  .pulse-dot {
    width: 8px;
    height: 8px;
    background: #00e701;
    border-radius: 50%;
    box-shadow: 0 0 10px #00e701;
    animation: pulse 1.5s infinite;
  }

  @keyframes pulse {
    0% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.4; transform: scale(0.85); }
    100% { opacity: 1; transform: scale(1); }
  }

  .game-state-tag {
    font-weight: 800;
    font-size: 0.82rem;
    letter-spacing: 1px;
  }

  .tag-idle { color: #b0c4de; }
  .tag-betting { color: #ffc107; }
  .tag-rolling { color: #00e5ff; }
  .tag-result { color: #00e701; }

  .main-content {
    display: flex;
    justify-content: center;
    flex: 1;
    max-width: 980px;
    width: 100%;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  .game-board {
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: 1.75rem;
    min-width: 0;
  }

  .rules-trigger {
    position: fixed;
    bottom: 1.75rem;
    right: 1.75rem;
    z-index: 900;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.85rem 1.35rem;
    background: rgba(19, 34, 46, 0.85);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 193, 7, 0.4);
    border-radius: 25px;
    color: #ffc107;
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5), 0 0 15px rgba(255, 193, 7, 0.15);
    transition: all 0.25s ease;
  }

  .rules-trigger:hover {
    transform: translateY(-2px) scale(1.03);
    border-color: #ffc107;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6), 0 0 25px rgba(255, 193, 7, 0.35);
  }

  .game-footer {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.5rem;
    padding: 1.5rem 2rem;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
    background-color: #0b1219;
    margin-top: 2rem;
  }

  .footer-links {
    display: flex;
    gap: 0.6rem;
    font-size: 0.72rem;
    color: var(--text-muted);
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
  }

  .divider {
    color: rgba(255, 255, 255, 0.15);
  }

  /* Betting Closed State */
  .live-betting-closed {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
    padding: 2.75rem 2rem;
    background: linear-gradient(135deg, rgba(255, 62, 62, 0.08), rgba(255, 193, 7, 0.04));
    border: 2px dashed rgba(255, 62, 62, 0.35);
    border-radius: 20px;
    text-align: center;
    animation: fadeInClosed 0.4s ease-out;
  }

  @keyframes fadeInClosed {
    from { opacity: 0; transform: scale(0.96); }
    to { opacity: 1; transform: scale(1); }
  }

  .closed-badge {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    background: rgba(255, 62, 62, 0.18);
    border: 1px solid rgba(255, 62, 62, 0.45);
    padding: 0.6rem 1.4rem;
    border-radius: 30px;
    box-shadow: 0 0 16px rgba(255, 62, 62, 0.2);
  }

  .closed-icon {
    font-size: 1.25rem;
  }

  .closed-text {
    font-size: 0.95rem;
    font-weight: 900;
    letter-spacing: 2px;
    color: #ff6b6b;
  }

  .closed-sub {
    font-size: 0.82rem;
    color: var(--text-secondary);
    font-weight: 500;
    max-width: 440px;
  }

  @media (max-width: 650px) {
    .live-status-bar {
      padding: 0.6rem 1rem;
    }

    .main-content {
      padding: 1.25rem 0.85rem;
    }
  }
</style>
