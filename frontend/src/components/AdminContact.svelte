<script lang="ts">
  import { onMount } from "svelte";
  import { 
    updateWhatsAppNumber, 
    updateWhatsAppGroupLink, 
    subscribeWhatsAppNumber, 
    subscribeWhatsAppGroupLink 
  } from "../lib/firebase";

  let whatsappNumber = "";
  let whatsappGroupLink = "";

  let numberNotification = "";
  let linkNotification = "";

  let numberTimer: any = null;
  let linkTimer: any = null;

  onMount(() => {
    const unsubPhone = subscribeWhatsAppNumber((phone) => {
      whatsappNumber = phone;
    });

    const unsubLink = subscribeWhatsAppGroupLink((link) => {
      whatsappGroupLink = link;
    });

    return () => {
      unsubPhone();
      unsubLink();
    };
  });

  async function handleSaveNumber() {
    await updateWhatsAppNumber(whatsappNumber);
    numberNotification = "WhatsApp Number Saved Successfully!";
    if (numberTimer) clearTimeout(numberTimer);
    numberTimer = setTimeout(() => {
      numberNotification = "";
    }, 3000);
  }

  async function handleSaveGroupLink() {
    await updateWhatsAppGroupLink(whatsappGroupLink);
    linkNotification = "WhatsApp Group Link Saved Successfully!";
    if (linkTimer) clearTimeout(linkTimer);
    linkTimer = setTimeout(() => {
      linkNotification = "";
    }, 3000);
  }
</script>

<div class="admin-contact-panel">
  <div class="panel-header">
    <span class="header-icon">📞</span>
    <h3>ADMIN CONTACT SETTINGS</h3>
  </div>

  <p class="panel-subtitle">
    Set the WhatsApp number for ticket booking confirmations.
  </p>

  <!-- WhatsApp Number Section -->
  <div class="contact-section">
    <label for="wa-num-input" class="field-label">
      WHATSAPP NUMBER (WITH COUNTRY CODE, NO +):
    </label>
    <div class="input-wrapper">
      <input
        id="wa-num-input"
        type="text"
        placeholder="Enter WhatsApp Number"
        bind:value={whatsappNumber}
      />
    </div>

    {#if numberNotification}
      <div class="toast-message toast-purple">
        <span>✅ {numberNotification}</span>
      </div>
    {/if}

    <button class="btn-save-number" on:click={handleSaveNumber}>
      <span class="btn-icon">💾</span>
      SAVE NUMBER
    </button>
  </div>

  <hr class="section-divider" />

  <!-- WhatsApp Group Link Section -->
  <div class="contact-section">
    <label for="wa-group-input" class="field-label">
      WHATSAPP GROUP INVITE LINK:
    </label>
    <div class="input-wrapper">
      <input
        id="wa-group-input"
        type="text"
        placeholder="Paste WhatsApp Group Invite Link"
        bind:value={whatsappGroupLink}
      />
    </div>

    {#if linkNotification}
      <div class="toast-message toast-green">
        <span>✅ {linkNotification}</span>
      </div>
    {/if}

    <button class="btn-save-group" on:click={handleSaveGroupLink}>
      <span class="btn-icon">💬</span>
      SAVE GROUP LINK
    </button>
  </div>
</div>

<style>
  .admin-contact-panel {
    background-color: #131927;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    margin-top: 1.5rem;
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.4rem;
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
    text-transform: uppercase;
  }

  .panel-subtitle {
    color: #a0aec0;
    font-size: 0.85rem;
    margin-bottom: 1.5rem;
    font-weight: 500;
  }

  .contact-section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .field-label {
    font-size: 0.78rem;
    font-weight: 800;
    color: #e056fd;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }

  .input-wrapper input {
    width: 100%;
    background: #070912;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    padding: 0.85rem 1rem;
    color: #ffffff;
    font-size: 0.9rem;
    font-family: inherit;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  .input-wrapper input:focus {
    border-color: #e056fd;
    box-shadow: 0 0 10px rgba(224, 86, 253, 0.3);
  }

  .input-wrapper input::placeholder {
    color: #4a5568;
  }

  .toast-message {
    padding: 0.4rem 0.8rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 700;
    animation: fadeIn 0.2s ease-out;
  }

  .toast-purple {
    background: rgba(160, 32, 240, 0.2);
    border: 1px solid #a020f0;
    color: #d8b4fe;
  }

  .toast-green {
    background: rgba(37, 211, 102, 0.2);
    border: 1px solid #25d366;
    color: #86efac;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .btn-save-number {
    width: 100%;
    padding: 0.85rem 1rem;
    background: linear-gradient(135deg, #a020f0 0%, #800080 100%);
    color: #ffffff;
    font-weight: 800;
    font-size: 0.85rem;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    border: none;
    border-radius: 25px;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(160, 32, 240, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    transition: all 0.2s ease;
  }

  .btn-save-number:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 24px rgba(160, 32, 240, 0.6);
  }

  .btn-save-group {
    width: 100%;
    padding: 0.85rem 1rem;
    background: linear-gradient(135deg, #00b894 0%, #00cec9 100%);
    color: #ffffff;
    font-weight: 800;
    font-size: 0.85rem;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    border: none;
    border-radius: 25px;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(0, 184, 148, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    transition: all 0.2s ease;
  }

  .btn-save-group:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 24px rgba(0, 184, 148, 0.6);
  }

  .btn-icon {
    font-size: 1rem;
  }

  .section-divider {
    border: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    margin: 1.5rem 0;
  }
</style>
