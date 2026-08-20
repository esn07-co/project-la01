<script lang="ts">
  import { onMount } from "svelte";
  import { updateTimerConfig, subscribeTimerConfig, type TimerConfig } from "../lib/firebase";

  let durationMinutes = 5;
  let customDate = "";
  let customTime = "";
  let isRunning = false;
  let remainingSeconds = 300;
  let targetTimestamp = 0;
  let dateString = "--/--/----";
  let timeString = "--:--:-- --";
  let toastMsg = "";
  let toastTimer: any = null;

  onMount(() => {
    // Default date and time setup
    const now = new Date();
    customDate = now.toISOString().split("T")[0];
    customTime = now.toTimeString().substring(0, 5);

    const unsub = subscribeTimerConfig((config) => {
      if (config) {
        isRunning = config.isRunning;
        remainingSeconds = config.remainingSeconds;
        targetTimestamp = config.targetTimestamp;
        dateString = config.dateString;
        timeString = config.timeString;
      }
    });

    return () => unsub();
  });

  function showToast(msg: string) {
    toastMsg = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastMsg = ""), 2500);
  }

  function setPreset(mins: number) {
    durationMinutes = mins;
    remainingSeconds = mins * 60;
  }

  function formatDate(d: Date): string {
    const day = d.getDate().toString().padStart(2, "0");
    const month = (d.getMonth() + 1).toString().padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function formatTime(d: Date): string {
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, "0");
    const seconds = d.getSeconds().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${hours.toString().padStart(2, "0")}:${minutes}:${seconds} ${ampm}`;
  }

  async function handleStart() {
    let targetTimeMs: number;

    if (customDate && customTime) {
      const [year, month, day] = customDate.split("-").map(Number);
      const [hrs, mins] = customTime.split(":").map(Number);
      const targetDateObj = new Date(year, month - 1, day, hrs, mins, 0);
      targetTimeMs = targetDateObj.getTime();

      if (targetTimeMs <= Date.now() && remainingSeconds > 0) {
        targetTimeMs = Date.now() + remainingSeconds * 1000;
      }
    } else {
      targetTimeMs = Date.now() + (remainingSeconds || durationMinutes * 60) * 1000;
    }

    const targetDateObj = new Date(targetTimeMs);
    const dateStr = formatDate(targetDateObj);
    const timeStr = formatTime(targetDateObj);

    const config: TimerConfig = {
      targetTimestamp: targetTimeMs,
      remainingSeconds: Math.floor((targetTimeMs - Date.now()) / 1000),
      dateString: dateStr,
      timeString: timeStr,
      isRunning: true
    };

    await updateTimerConfig(config);
    showToast("Timer Started Live!");
  }

  async function handlePause() {
    let remSecs = remainingSeconds;
    if (targetTimestamp > 0 && isRunning) {
      remSecs = Math.max(0, Math.floor((targetTimestamp - Date.now()) / 1000));
    }

    const config: TimerConfig = {
      targetTimestamp: 0,
      remainingSeconds: remSecs,
      dateString,
      timeString,
      isRunning: false
    };

    await updateTimerConfig(config);
    showToast("Timer Paused.");
  }

  async function handleReset() {
    const config: TimerConfig = {
      targetTimestamp: 0,
      remainingSeconds: durationMinutes * 60,
      dateString: "--/--/----",
      timeString: "--:--:-- --",
      isRunning: false
    };

    await updateTimerConfig(config);
    showToast("Timer Reset to Default.");
  }
</script>

<div class="admin-timer-panel">
  <div class="panel-header">
    <span class="header-icon">⏱️</span>
    <h3>TIMER CONTROL SETTINGS</h3>
    <div class="status-badge {isRunning ? 'active' : 'paused'}">
      <span class="dot"></span>
      {isRunning ? 'RUNNING' : 'PAUSED/STOPPED'}
    </div>
  </div>

  <p class="panel-sub">
    Set target countdown date, timer, and time displayed on the Player Page in real-time.
  </p>

  {#if toastMsg}
    <div class="toast-banner">
      <span>✨ {toastMsg}</span>
    </div>
  {/if}

  <div class="timer-controls-grid">
    <!-- Presets Section -->
    <div class="control-box">
      <span class="control-label">Quick Duration Presets:</span>
      <div class="preset-buttons">
        <button class="preset-btn {durationMinutes === 1 ? 'selected' : ''}" on:click={() => setPreset(1)}>1 Min</button>
        <button class="preset-btn {durationMinutes === 3 ? 'selected' : ''}" on:click={() => setPreset(3)}>3 Mins</button>
        <button class="preset-btn {durationMinutes === 5 ? 'selected' : ''}" on:click={() => setPreset(5)}>5 Mins</button>
        <button class="preset-btn {durationMinutes === 10 ? 'selected' : ''}" on:click={() => setPreset(10)}>10 Mins</button>
        <button class="preset-btn {durationMinutes === 15 ? 'selected' : ''}" on:click={() => setPreset(15)}>15 Mins</button>
        <button class="preset-btn {durationMinutes === 30 ? 'selected' : ''}" on:click={() => setPreset(30)}>30 Mins</button>
      </div>
    </div>

    <!-- Target Date & Time Picker Section -->
    <div class="control-box date-time-inputs">
      <div class="input-group">
        <label for="target-date">Target Date:</label>
        <input id="target-date" type="date" bind:value={customDate} />
      </div>

      <div class="input-group">
        <label for="target-time">Target Time:</label>
        <input id="target-time" type="time" bind:value={customTime} />
      </div>
    </div>
  </div>

  <!-- Action Controls -->
  <div class="action-buttons-row">
    <button class="btn-action btn-start" on:click={handleStart}>
      ▶️ START TIMER
    </button>

    <button class="btn-action btn-pause" on:click={handlePause} disabled={!isRunning}>
      ⏸️ PAUSE TIMER
    </button>

    <button class="btn-action btn-reset" on:click={handleReset}>
      🔄 RESET TIMER
    </button>
  </div>
</div>

<style>
  .admin-timer-panel {
    background-color: #131927;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    margin-top: 1.5rem;
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.3rem;
  }

  .header-icon {
    font-size: 1.2rem;
  }

  .panel-header h3 {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #ffc107;
    margin: 0;
    flex: 1;
    text-transform: uppercase;
  }

  .status-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.25rem 0.65rem;
    border-radius: 20px;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 1px;
    border: 1px solid;
  }

  .status-badge.active {
    background: rgba(0, 231, 1, 0.12);
    border-color: rgba(0, 231, 1, 0.4);
    color: #00e701;
  }

  .status-badge.paused {
    background: rgba(255, 193, 7, 0.12);
    border-color: rgba(255, 193, 7, 0.4);
    color: #ffc107;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    box-shadow: 0 0 6px currentColor;
  }

  .panel-sub {
    color: #a0aec0;
    font-size: 0.85rem;
    margin-bottom: 1.25rem;
  }

  .toast-banner {
    background: rgba(0, 229, 255, 0.15);
    border: 1px solid #00e5ff;
    color: #00e5ff;
    padding: 0.4rem 1rem;
    border-radius: 8px;
    font-weight: 700;
    font-size: 0.8rem;
    margin-bottom: 1rem;
  }

  .timer-controls-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .control-box {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .control-label {
    font-size: 0.78rem;
    font-weight: 800;
    color: #00e5ff;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .preset-buttons {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .preset-btn {
    background: #080b12;
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #ffffff;
    padding: 0.4rem 0.85rem;
    border-radius: 8px;
    font-weight: 700;
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .preset-btn:hover, .preset-btn.selected {
    background: #00e5ff;
    color: #000000;
    border-color: #00e5ff;
    font-weight: 800;
    box-shadow: 0 0 10px rgba(0, 229, 255, 0.4);
  }

  .date-time-inputs {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
  }

  .input-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .input-group label {
    font-size: 0.75rem;
    font-weight: 700;
    color: #b0c4de;
  }

  .input-group input {
    background: #070912;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 0.6rem 0.85rem;
    color: #ffffff;
    font-size: 0.85rem;
    outline: none;
  }

  .action-buttons-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
  }

  .btn-action {
    padding: 0.75rem 1rem;
    border: none;
    border-radius: 10px;
    font-weight: 800;
    font-size: 0.8rem;
    letter-spacing: 1px;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
  }

  .btn-action:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .btn-start {
    background: linear-gradient(135deg, #00e701 0%, #00b301 100%);
    color: #000000;
    box-shadow: 0 4px 15px rgba(0, 231, 1, 0.3);
  }

  .btn-start:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(0, 231, 1, 0.5);
  }

  .btn-pause {
    background: linear-gradient(135deg, #ffc107 0%, #ff9100 100%);
    color: #000000;
    box-shadow: 0 4px 15px rgba(255, 193, 7, 0.3);
  }

  .btn-pause:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(255, 193, 7, 0.5);
  }

  .btn-reset {
    background: rgba(255, 62, 62, 0.15);
    border: 1px solid #ff3e3e;
    color: #ff3e3e;
  }

  .btn-reset:hover {
    background: rgba(255, 62, 62, 0.25);
    transform: translateY(-1px);
  }

  @media (max-width: 600px) {
    .date-time-inputs {
      grid-template-columns: 1fr;
    }
    .action-buttons-row {
      grid-template-columns: 1fr;
    }
  }
</style>
