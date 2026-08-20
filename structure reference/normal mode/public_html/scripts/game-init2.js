// Initialize game page
// This script is deferred, so it runs after GameController is loaded
if (window.GameController) {
    GameController.initGamePage();
} else {
    console.error('GameController not loaded!');
}

// Initialize AudioManager to unlock audio on first user interaction
if (window.AudioManager) {
    window.AudioManager.init();
}

function toggleAudio() {
    // Ensure AudioManager is available
    if (!window.AudioManager) return;

    const enabled = window.AudioManager.toggleAudio();
    const btn = document.getElementById('audioToggle');
    const icon = document.getElementById('audioIcon');
    const text = document.getElementById('audioText');

    if (enabled) {
        icon.textContent = "🔊";
        text.textContent = "Audio ON";
        btn.style.background = "var(--theme-accent)";
        btn.style.borderColor = "var(--theme-accent-secondary)";
        btn.style.boxShadow = "0 0 15px var(--theme-accent-glow)";
        btn.style.color = "var(--theme-button-text)"; // Ensure text contrast
        window.AudioManager.testAudio();
    } else {
        icon.textContent = "🔇";
        text.textContent = "Enable Audio";
        btn.style.background = "rgba(255, 255, 255, 0.1)"; // Neutral glass
        btn.style.borderColor = "var(--glass-border)";
        btn.style.boxShadow = "none";
        btn.style.color = "var(--theme-text-primary)";
    }
}

function closeWinnerModal() {
    if (window.GameController) {
        window.GameController.closeWinnerModal();
    }
}

// Attach gloabl functions if needed by HTML onclick handlers
window.toggleAudio = toggleAudio;
window.closeWinnerModal = closeWinnerModal;
