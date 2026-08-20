// Initialize game page
// This script is deferred, so it runs after GameController is loaded
if (window.GameController) {
    GameController.initGamePage();
} else {
    // Retry once in case of race condition (unlikely with defer)
    setTimeout(() => {
        if (window.GameController) GameController.initGamePage();
    }, 100);
}

// Initialize AudioManager to unlock audio on first user interaction
if (window.AudioManager) {
    window.AudioManager.init();
}

function toggleAudio() {
    if (!window.AudioManager) return;

    const enabled = window.AudioManager.toggleAudio();
    const btn = document.getElementById('audioToggle');
    const icon = document.getElementById('audioIcon');
    const text = document.getElementById('audioText');

    if (enabled) {
        icon.textContent = "🔊";
        text.textContent = "Audio ON";
        btn.style.backgroundColor = "rgba(0, 255, 198, 0.2)";
        window.AudioManager.testAudio();
    } else {
        icon.textContent = "🔇";
        text.textContent = "Enable Audio";
        btn.style.backgroundColor = "transparent";
    }
}

function closeWinnerModal() {
    if (window.GameController) {
        window.GameController.closeWinnerModal();
    }
}

// Global scope attachment
window.toggleAudio = toggleAudio;
window.closeWinnerModal = closeWinnerModal;
