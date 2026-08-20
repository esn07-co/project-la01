<script lang="ts">
  export let replayMode: boolean = false;
</script>

<header class="header">
  <div class="brand">
    <div class="logo-orb">
      <span class="logo-icon">⚓</span>
      <div class="orb-glow"></div>
    </div>

    <div class="brand-text">
      <h1>CROWN & ANCHOR</h1>
      <span class="subtitle">PREMIUM FAIR PLAY DICE ENGINE</span>
    </div>
  </div>

  <div class="header-right">
    {#if replayMode}
      <div class="replay-badge">
        <span class="pulse-dot red"></span>
        REPLAY VIEW
      </div>
    {:else}
      <div class="live-engine-badge">
        <span class="pulse-dot green"></span>
        <span>REALTIME SYNC ACTIVE</span>
      </div>
    {/if}
  </div>
</header>

<style>
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1.1rem 2.25rem;
    background: rgba(19, 34, 46, 0.75);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 4px 30px rgba(0, 0, 0, 0.4);
    position: sticky;
    top: 0;
    z-index: 800;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 1.1rem;
  }

  .logo-orb {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    background: linear-gradient(135deg, #1b2f3e 0%, #0d1a24 100%);
    border: 1.5px solid rgba(255, 193, 7, 0.4);
    border-radius: 14px;
    box-shadow: 0 0 20px rgba(255, 193, 7, 0.25), inset 0 0 10px rgba(255, 193, 7, 0.1);
  }

  .logo-icon {
    font-size: 1.5rem;
    z-index: 1;
  }

  .orb-glow {
    position: absolute;
    inset: -2px;
    border-radius: 16px;
    background: radial-gradient(circle, rgba(255, 193, 7, 0.3) 0%, transparent 70%);
    pointer-events: none;
  }

  .brand-text h1 {
    font-size: 1.25rem;
    font-weight: 900;
    letter-spacing: 2.5px;
    background: linear-gradient(135deg, #ffffff 0%, #ffc107 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    margin-bottom: 2px;
  }

  .brand-text .subtitle {
    font-size: 0.62rem;
    font-weight: 800;
    letter-spacing: 3px;
    color: #00e5ff;
    text-transform: uppercase;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .live-engine-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    background: rgba(0, 231, 1, 0.08);
    border: 1px solid rgba(0, 231, 1, 0.3);
    color: #00e701;
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    padding: 0.35rem 0.85rem;
    border-radius: 20px;
    box-shadow: 0 0 12px rgba(0, 231, 1, 0.15);
  }

  .replay-badge {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(255, 62, 62, 0.1);
    border: 1px solid rgba(255, 62, 62, 0.3);
    color: #ff3e3e;
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    padding: 0.35rem 0.85rem;
    border-radius: 20px;
  }

  .pulse-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    animation: pulse 1.2s infinite alternate;
  }

  .pulse-dot.green {
    background-color: #00e701;
    box-shadow: 0 0 8px #00e701;
  }

  .pulse-dot.red {
    background-color: #ff3e3e;
    box-shadow: 0 0 8px #ff3e3e;
  }

  @keyframes pulse {
    0% { transform: scale(0.8); opacity: 0.5; }
    100% { transform: scale(1.3); opacity: 1; }
  }

  @media (max-width: 820px) {
    .header {
      padding: 0.85rem 1.25rem;
    }

    .brand-text h1 {
      font-size: 1.05rem;
    }

    .live-engine-badge span:last-child {
      display: none;
    }
  }
</style>
