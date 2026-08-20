<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { subscribeTimerConfig, type TimerConfig } from "../lib/firebase";

  export let whatsappNumber: string = "";
  export let whatsappGroupLink: string = "";

  let timerConfig: TimerConfig | null = null;
  let countdownDisplay = "00:00:00";
  let dateDisplay = "--/--/----";
  let timeDisplay = "--:--:-- --";
  let intervalId: any = null;

  function sanitizePhoneNumber(phone: string): string {
    return phone.replace(/[^0-9]/g, "");
  }

  function handleDirectPhoneClick() {
    const cleanPhone = sanitizePhoneNumber(whatsappNumber);
    if (!cleanPhone) {
      alert("Host has not configured a WhatsApp phone number yet.");
      return;
    }
    const message = encodeURIComponent("Hello! I want to contact the Host for Crown & Anchor.");
    window.open(`https://wa.me/${cleanPhone}?text=${message}`, "_blank");
  }

  function handleGroupClick() {
    if (!whatsappGroupLink) {
      alert("Host has not configured a WhatsApp Group link yet.");
      return;
    }
    window.open(whatsappGroupLink, "_blank");
  }

  function updateDisplay() {
    if (!timerConfig) {
      countdownDisplay = "00:00:00";
      dateDisplay = "--/--/----";
      timeDisplay = "--:--:-- --";
      return;
    }

    dateDisplay = timerConfig.dateString || "--/--/----";
    timeDisplay = timerConfig.timeString || "--:--:-- --";

    if (timerConfig.isRunning && timerConfig.targetTimestamp > 0) {
      const now = Date.now();
      const diffMs = timerConfig.targetTimestamp - now;

      if (diffMs <= 0) {
        countdownDisplay = "00:00:00";
      } else {
        const totalSecs = Math.floor(diffMs / 1000);
        const hours = Math.floor(totalSecs / 3600);
        const mins = Math.floor((totalSecs % 3600) / 60);
        const secs = totalSecs % 60;
        
        countdownDisplay = [
          hours.toString().padStart(2, "0"),
          mins.toString().padStart(2, "0"),
          secs.toString().padStart(2, "0")
        ].join(":");
      }
    } else {
      // Paused or stopped state
      const totalSecs = timerConfig.remainingSeconds || 0;
      const hours = Math.floor(totalSecs / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      const secs = totalSecs % 60;

      countdownDisplay = [
        hours.toString().padStart(2, "0"),
        mins.toString().padStart(2, "0"),
        secs.toString().padStart(2, "0")
      ].join(":");
    }
  }

  onMount(() => {
    const unsub = subscribeTimerConfig((config) => {
      timerConfig = config;
      updateDisplay();
    });

    intervalId = setInterval(() => {
      updateDisplay();
    }, 1000);

    return () => {
      unsub();
      if (intervalId) clearInterval(intervalId);
    };
  });
</script>

<div class="hero-timer-header-bar">
  <!-- Timer Box matching Reference Image 1 -->
  <div class="timer-main-box">
    <div class="timer-card">
      <span class="card-label">Date</span>
      <span class="card-value">{dateDisplay}</span>
    </div>

    <div class="timer-card highlight-card">
      <span class="card-label">Timer</span>
      <span class="card-value countdown-val">{countdownDisplay}</span>
    </div>

    <div class="timer-card">
      <span class="card-label">Time</span>
      <span class="card-value">{timeDisplay}</span>
    </div>
  </div>

  <!-- Circular Action Buttons matching Reference Image 2 -->
  <div class="contact-circle-actions">
    <!-- Phone / Direct Chat button (Pink/Magenta Circle) -->
    <button 
      class="circle-action-btn btn-call" 
      on:click={handleDirectPhoneClick} 
      title="Contact Host via WhatsApp Direct"
    >
      <svg class="icon-svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.11-.27c1.12.44 2.33.68 3.58.68a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.24 2.46.68 3.58a1 1 0 01-.27 1.11l-2.29 2.3z"/>
      </svg>
    </button>

    <!-- WhatsApp Group button (Teal/Emerald Circle) -->
    <button 
      class="circle-action-btn btn-wa-group" 
      on:click={handleGroupClick} 
      title="Join Host WhatsApp Group"
    >
      <svg class="icon-svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.84 9.84 0 0012.04 2zm0 16.5c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.32a8.176 8.176 0 01-1.25-4.39c0-4.52 3.68-8.2 8.2-8.2 2.19 0 4.25.85 5.8 2.4 1.55 1.55 2.4 3.61 2.4 5.8 0 4.52-3.68 8.2-8.2 8.2zm4.5-6.15c-.25-.12-1.47-.72-1.7-.8-.23-.08-.39-.12-.56.12-.17.25-.66.8-.81.97-.15.17-.3.19-.55.07-.25-.12-1.05-.39-2.01-1.24-.74-.66-1.24-1.47-1.39-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.44.12-.15.17-.25.25-.42.08-.17.04-.32-.02-.44-.06-.12-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.89.87-.89 2.12s.91 2.46 1.04 2.63c.12.17 1.79 2.73 4.33 3.83.6.26 1.08.42 1.45.54.61.19 1.16.17 1.6.1.49-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.23-.18-.48-.3z"/>
      </svg>
    </button>
  </div>
</div>

<style>
  .hero-timer-header-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.25rem;
    width: 100%;
    margin-bottom: 1.25rem;
    flex-wrap: wrap;
  }

  /* Timer Main Box — exact match to Image 1 */
  .timer-main-box {
    flex: 1;
    min-width: 280px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
    background: #0a0e18;
    border: 2px solid #00e5ff;
    border-radius: 16px;
    padding: 0.6rem;
    box-shadow: 0 0 20px rgba(0, 229, 255, 0.25);
  }

  .timer-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: #060911;
    border: 1px solid #00e5ff;
    border-radius: 10px;
    padding: 0.5rem 0.75rem;
    text-align: center;
    gap: 2px;
  }

  .highlight-card {
    background: linear-gradient(180deg, #071220 0%, #060911 100%);
    border-color: #00e5ff;
    box-shadow: inset 0 0 10px rgba(0, 229, 255, 0.2);
  }

  .card-label {
    font-size: 0.85rem;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: 0.5px;
  }

  .card-value {
    font-size: 1.05rem;
    font-weight: 800;
    color: #ffffff;
    font-family: 'Courier New', Courier, monospace;
    letter-spacing: 1px;
  }

  .countdown-val {
    color: #ffffff;
    font-size: 1.2rem;
    text-shadow: 0 0 8px rgba(0, 229, 255, 0.6);
  }

  /* Action Buttons — exact match to Image 2 */
  .contact-circle-actions {
    display: flex;
    align-items: center;
    gap: 0.85rem;
  }

  .circle-action-btn {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    border: 2px solid rgba(255, 255, 255, 0.6);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }

  .circle-action-btn:hover {
    transform: scale(1.1) translateY(-2px);
  }

  .icon-svg {
    width: 24px;
    height: 24px;
    color: #ffffff;
  }

  .btn-call {
    background: linear-gradient(135deg, #d81b60 0%, #ad1457 100%);
    box-shadow: 0 0 16px rgba(216, 27, 96, 0.4);
  }

  .btn-call:hover {
    box-shadow: 0 0 24px rgba(216, 27, 96, 0.7);
  }

  .btn-wa-group {
    background: linear-gradient(135deg, #00897b 0%, #004d40 100%);
    box-shadow: 0 0 16px rgba(0, 137, 123, 0.4);
  }

  .btn-wa-group:hover {
    box-shadow: 0 0 24px rgba(0, 137, 123, 0.7);
  }

  @media (max-width: 650px) {
    .timer-main-box {
      grid-template-columns: 1fr;
      gap: 0.5rem;
    }

    .hero-timer-header-bar {
      flex-direction: column;
      align-items: center;
    }
  }
</style>
