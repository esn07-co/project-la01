<script lang="ts">
  import { SYMBOLS, SYMBOL_KEYS, type SymbolKey } from "../lib/symbols";
  import HeroTimerSection from "./HeroTimerSection.svelte";

  export let whatsappNumber: string = "";
  export let whatsappGroupLink: string = "";

  function sanitizePhoneNumber(phone: string): string {
    return phone.replace(/[^0-9]/g, "");
  }

  function handleBookNow(symbolKey: SymbolKey) {
    const symbol = SYMBOLS[symbolKey];
    const cleanPhone = sanitizePhoneNumber(whatsappNumber);

    if (!cleanPhone) {
      alert("Host has not configured a WhatsApp booking number yet. Please contact host directly.");
      return;
    }

    const message = `Hello! I want to Book ${symbol.name}`;
    const encodedMessage = encodeURIComponent(message);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;

    window.open(waUrl, "_blank");
  }
</script>

<div class="player-betting-grid-container">
  <!-- Hero Section Timer & Quick Contact Bar (just above SELECT SYMBOLS TO BET) -->
  <HeroTimerSection {whatsappNumber} {whatsappGroupLink} />

  <div class="grid-header">
    <div class="header-title">
      <div class="title-with-icon">
        <span class="grid-icon">🎲</span>
        <h2>SELECT SYMBOLS TO BET</h2>
      </div>
      <span class="sub-tag">Click "Book Now" to send booking directly via WhatsApp to Host</span>
    </div>

      {#if whatsappGroupLink}
        <div class="header-right-badges">
          <a href={whatsappGroupLink} target="_blank" rel="noopener noreferrer" class="whatsapp-group-badge">
            <span class="wa-icon">👥</span> Join WhatsApp Group
          </a>
        </div>
      {/if}
  </div>

  <div class="player-grid-2x3">
    {#each SYMBOL_KEYS as key}
      {@const symbol = SYMBOLS[key]}

      <div 
        class="player-symbol-card"
        style="--accent-color: {symbol.color}; --accent-glow: {symbol.color}55; --accent-gradient: linear-gradient(145deg, {symbol.gradientStart}35, {symbol.gradientEnd}10)"
      >
        <div class="card-bg-gradient"></div>
        <div class="card-glass-shine"></div>

        <!-- Symbol Icon Showcase -->
        <div class="player-icon-wrapper">
          <div class="icon-glow-ring" style="background: radial-gradient(circle, {symbol.color}44 0%, transparent 70%)"></div>
          <img src="/images/{key}.png" alt={symbol.name} class="player-symbol-img" />
        </div>

        <!-- Symbol Meta -->
        <div class="player-symbol-meta">
          <span class="player-symbol-name">{symbol.name}</span>
          <span class="payout-badge">PAYS 1:1 TO 3:1</span>
        </div>

        <!-- Action Button: Book Now -->
        <button 
          class="book-now-btn" 
          on:click={() => handleBookNow(key)}
        >
          <span class="btn-wa-icon">💬</span>
          <span class="btn-text">BOOK NOW</span>
        </button>
      </div>
    {/each}
  </div>
</div>

<style>
  .player-betting-grid-container {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    width: 100%;
  }

  .grid-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    padding-bottom: 0.85rem;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .header-title {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .title-with-icon {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .grid-icon {
    font-size: 1.1rem;
  }

  .header-title h2 {
    font-size: 1.05rem;
    font-weight: 900;
    letter-spacing: 2px;
    color: #ffc107;
    margin: 0;
    text-transform: uppercase;
  }

  .sub-tag {
    font-size: 0.73rem;
    color: var(--text-secondary);
    font-weight: 500;
  }

  .header-right-badges {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  .whatsapp-group-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 0.85rem;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 800;
    background: rgba(0, 229, 255, 0.12);
    border: 1px solid rgba(0, 229, 255, 0.4);
    color: #00e5ff;
    text-decoration: none;
    transition: all 0.25s ease;
    box-shadow: 0 0 12px rgba(0, 229, 255, 0.15);
  }

  .whatsapp-group-badge:hover {
    background: rgba(0, 229, 255, 0.25);
    transform: translateY(-1px);
    box-shadow: 0 0 18px rgba(0, 229, 255, 0.35);
  }

  .player-grid-2x3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.35rem;
  }

  /* Avant-Garde Symbol Card Layout */
  .player-symbol-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 1.75rem 1.25rem 1.35rem;
    min-height: 275px;
    background: #121c26;
    border: 1.5px solid rgba(255, 255, 255, 0.08);
    border-radius: 20px;
    overflow: hidden;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  }

  .card-bg-gradient {
    position: absolute;
    inset: 0;
    background: var(--accent-gradient);
    pointer-events: none;
    z-index: 0;
  }

  .card-glass-shine {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 45%;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.06) 0%, transparent 100%);
    pointer-events: none;
  }

  .player-symbol-card:hover {
    transform: translateY(-8px) scale(1.02);
    border-color: var(--accent-color);
    box-shadow: 0 16px 40px var(--accent-glow);
  }

  /* Icon Showcase */
  .player-icon-wrapper {
    position: relative;
    z-index: 1;
    width: 96px;
    height: 96px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 0.85rem;
    transition: transform 0.3s ease;
  }

  .player-symbol-card:hover .player-icon-wrapper {
    transform: scale(1.12) rotate(2deg);
  }

  .icon-glow-ring {
    position: absolute;
    inset: -15px;
    border-radius: 50%;
    pointer-events: none;
  }

  .player-symbol-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 18px;
    filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.5));
  }

  .player-symbol-meta {
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    margin-bottom: 1.1rem;
  }

  .player-symbol-name {
    font-size: 1.15rem;
    font-weight: 900;
    color: #ffffff;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .payout-badge {
    font-size: 0.65rem;
    font-weight: 800;
    color: #ffc107;
    letter-spacing: 1px;
    background: rgba(255, 193, 7, 0.12);
    border: 1px solid rgba(255, 193, 7, 0.3);
    padding: 0.15rem 0.5rem;
    border-radius: 10px;
  }

  /* Tactile Book Now Action Button */
  .book-now-btn {
    z-index: 1;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    padding: 0.85rem 1rem;
    background: linear-gradient(135deg, #25d366 0%, #05b050 100%);
    color: #ffffff;
    border: none;
    border-radius: 12px;
    font-size: 0.9rem;
    font-weight: 900;
    letter-spacing: 1.5px;
    cursor: pointer;
    box-shadow: 0 4px 18px rgba(37, 211, 102, 0.4);
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .book-now-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(37, 211, 102, 0.6);
    filter: brightness(1.1);
  }

  .book-now-btn:hover .btn-wa-icon {
    transform: scale(1.2) rotate(-8deg);
  }

  .book-now-btn:active {
    transform: translateY(0);
  }

  .btn-wa-icon {
    font-size: 1.15rem;
    transition: transform 0.2s ease;
  }

  /* Responsive Design */
  @media (max-width: 850px) {
    .player-grid-2x3 {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 550px) {
    .player-grid-2x3 {
      grid-template-columns: 1fr;
    }
  }
</style>
