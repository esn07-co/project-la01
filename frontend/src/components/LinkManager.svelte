<script lang="ts">
  import { onMount } from "svelte";

  interface LinkItem {
    id: string;
    label: string;
    name: string;
    url: string;
  }

  let origin = "";
  let feedbackMessage = "";
  let feedbackTimer: any = null;
  let copiedId: string | null = null;

  onMount(() => {
    origin = window.location.origin;
  });

  $: links = [
    {
      id: "game",
      label: "GAME",
      name: "Player Game Link",
      url: origin ? `${origin}/index.html` : "/index.html"
    },
    {
      id: "admin",
      label: "ADMIN",
      name: "Admin Control Link",
      url: origin ? `${origin}/admin.html` : "/admin.html"
    }
  ];

  function showNotification(msg: string, id: string) {
    feedbackMessage = msg;
    copiedId = id;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      feedbackMessage = "";
      copiedId = null;
    }, 2500);
  }

  async function copyLink(item: LinkItem) {
    try {
      await navigator.clipboard.writeText(item.url);
      showNotification(`Copied ${item.name} to clipboard!`, item.id);
    } catch (err) {
      // Fallback copy method
      const input = document.createElement("input");
      input.value = item.url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      showNotification(`Copied ${item.name} to clipboard!`, item.id);
    }
  }

  async function shareLink(item: LinkItem) {
    if (navigator.share) {
      try {
        await navigator.share({
          title: item.name,
          text: `Open Crown & Anchor ${item.name}:`,
          url: item.url
        });
        showNotification(`Shared ${item.name}!`, item.id);
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      await copyLink(item);
    }
  }
</script>

<div class="link-manager-panel">
  <div class="panel-header">
    <span class="header-icon">🔗</span>
    <h3>LINK MANAGER</h3>
  </div>

  {#if feedbackMessage}
    <div class="toast-notification">
      <span>✨ {feedbackMessage}</span>
    </div>
  {/if}

  <div class="links-list">
    {#each links as item (item.id)}
      <div class="link-card">
        <span class="link-label">{item.label}</span>
        
        <div class="url-box">
          <input 
            type="text" 
            readonly 
            value={item.url} 
            on:click={(e) => e.currentTarget.select()} 
          />
        </div>

        <div class="link-actions">
          <button 
            class="btn-copy {copiedId === item.id ? 'btn-active' : ''}" 
            on:click={() => copyLink(item)}
          >
            {copiedId === item.id ? "COPIED!" : "COPY LINK"}
          </button>

          <button 
            class="btn-share" 
            on:click={() => shareLink(item)}
          >
            SHARE LINK
          </button>
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .link-manager-panel {
    background-color: #131927;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 1.25rem 1.5rem;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    margin-top: 1.5rem;
    position: relative;
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1.25rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    padding-bottom: 0.85rem;
  }

  .header-icon {
    font-size: 1.1rem;
  }

  .panel-header h3 {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #ffc107;
    margin: 0;
    text-transform: uppercase;
  }

  .toast-notification {
    background: rgba(0, 229, 255, 0.15);
    border: 1px solid #00e5ff;
    color: #00e5ff;
    padding: 0.4rem 1rem;
    border-radius: 8px;
    font-weight: 700;
    font-size: 0.8rem;
    margin-bottom: 1rem;
    animation: fadeIn 0.2s ease-out;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .links-list {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .link-card {
    display: flex;
    align-items: center;
    background: #0b0f19;
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    padding: 0.85rem 1.25rem;
    gap: 1rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  .link-card:hover {
    border-color: rgba(255, 193, 7, 0.3);
  }

  .link-label {
    font-size: 0.85rem;
    font-weight: 800;
    color: #ffc107;
    letter-spacing: 1px;
    min-width: 65px;
    text-transform: uppercase;
  }

  .url-box {
    flex: 1;
    background: #05070c;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    align-items: center;
  }

  .url-box input {
    width: 100%;
    background: transparent;
    border: none;
    padding: 0.65rem 0.85rem;
    color: #e2e8f0;
    font-size: 0.85rem;
    font-family: 'Courier New', Courier, monospace;
    font-weight: 600;
    outline: none;
    cursor: text;
  }

  .link-actions {
    display: flex;
    gap: 0.65rem;
  }

  .btn-copy {
    background: linear-gradient(135deg, #00e5ff 0%, #00b2ff 100%);
    color: #000000;
    font-weight: 800;
    font-size: 0.75rem;
    padding: 0.6rem 1.1rem;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    box-shadow: 0 0 12px rgba(0, 229, 255, 0.3);
    transition: all 0.2s ease;
    white-space: nowrap;
  }

  .btn-copy:hover {
    transform: translateY(-1px);
    box-shadow: 0 0 16px rgba(0, 229, 255, 0.6);
  }

  .btn-copy.btn-active {
    background: #00e701;
    box-shadow: 0 0 12px rgba(0, 231, 1, 0.5);
  }

  .btn-share {
    background: linear-gradient(135deg, #ffc107 0%, #ff9100 100%);
    color: #000000;
    font-weight: 800;
    font-size: 0.75rem;
    padding: 0.6rem 1.1rem;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    box-shadow: 0 0 12px rgba(255, 193, 7, 0.3);
    transition: all 0.2s ease;
    white-space: nowrap;
  }

  .btn-share:hover {
    transform: translateY(-1px);
    box-shadow: 0 0 16px rgba(255, 193, 7, 0.6);
  }

  @media (max-width: 768px) {
    .link-card {
      flex-direction: column;
      align-items: stretch;
      gap: 0.65rem;
    }

    .link-label {
      min-width: auto;
    }

    .link-actions {
      justify-content: flex-end;
    }
  }
</style>
