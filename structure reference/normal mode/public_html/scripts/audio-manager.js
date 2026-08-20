/**
 * Audio Manager - Handles Tambola style number calling
 * Uses File-based Audio for announcements (replacing TTS)
 * Enhanced with Preloader & Autoplay Unlocker
 */

const AudioManager = (() => {
    // Keep internal mapping for possible future text display use
    const tambolaCalls = {
        1: "Kelly's Eye", 2: "Kaala Dhan", 3: "Cup of Tea", 4: "Knock at the Door", 5: "Punjab Youth",
        6: "Bottoms Up", 7: "Lucky Seven", 8: "Garden Gate", 9: "Doctor's Time", 10: "Detailed Score",
        11: "Beautiful Legs", 12: "One Dozen", 13: "Unlucky for Some", 14: "Valentine's Day", 15: "Young and Keen",
        16: "Sweet Sixteen", 17: "Dancing Queen", 18: "Voting Age", 19: "Last of the Teens", 20: "Blind 20",
        21: "Royal Salute", 22: "Two Little Ducks", 23: "You and Me", 24: "Two Dozen", 25: "Silver Jubilee",
        26: "Republic Day", 27: "Gateway to Heaven", 28: "Duck and Fat Lady", 29: "Rise and Shine", 30: "Women Get Flirty",
        31: "Flavors of Baskin Robbins", 32: "Mouth Full", 33: "All the 3s", 34: "Dil Mange More", 35: "Flirty Wife",
        36: "Popular Size", 37: "Mixed Luck", 38: "Oversized", 39: "Watch Your Waistline", 40: "Naughty 40",
        41: "Life's Begun", 42: "Quit India", 43: "Down on Your Knees", 44: "All the 4s", 45: "Halfway There",
        46: "Up to Tricks", 47: "Year of Independence", 48: "Four Dozen", 49: "Rise and Shine", 50: "Half a Century",
        51: "Charity Begins at 51", 52: "Pack of Cards", 53: "Pack with a Joker", 54: "Clean the Floor", 55: "All the 5s",
        56: "Pick up Sticks", 57: "Mutiny", 58: "Time to Retire", 59: "Just Retired", 60: "Five Dozen",
        61: "Bakers Bun", 62: "Click the Two", 63: "Click the Three", 64: "Catch the Chor", 65: "Old Age Pension",
        66: "Click Click", 67: "Made in Heaven", 68: "Saving Grace", 69: "Ulta Pulta", 70: "Lucky Blind",
        71: "Bang on the Drum", 72: "Lucky Two", 73: "Under the Tree", 74: "Lucky Four", 75: "Diamond Jubilee",
        76: "Lucky Six", 77: "Two Hockey Sticks", 78: "Don't Be Late", 79: "One More Time", 80: "Gandhi's Breakfast",
        81: "Corner Shot", 82: "Last of the Two", 83: "India Wins Cricket World Cup", 84: "Last of the Four", 85: "Grandma's Alive",
        86: "Last of the Six", 87: "Grandpa's Heaven", 88: "Two Fat Ladies", 89: "Nearly There", 90: "Top of the House"
    };

    let enabled = true; // Enabled by default
    let currentAudio = null; // Track current voice/effect audio
    let popAudio = null; // Dedicated element for pop sounds (tracked separately)
    let voiceAudio = null; // Dedicated reusable element for number voice files
    let wheelAudio = null;
    let audioUnlocked = false; // Track if browser audio has been unlocked
    let unlockInteractionSeen = false; // Track if user has seen prompt

    // Cache for preloaded audio objects
    const audioCache = {};

    // Helper to resolve paths based on current location
    function resolvePath(subPath) {
        // subPath should be relative from public_html root, e.g., 'assets/audio/...'

        // Determine depth
        // Game 2.0: /pages/game2.0/file.html -> Needs ../../
        // Game 1.0: /pages/file.html -> Needs ../
        // Root: /index.html -> Needs ./ or nothing

        const path = window.location.pathname;
        let prefix = '';

        if (path.includes('/pages/game2.0/')) {
            prefix = '../../';
        } else if (path.includes('/pages/')) {
            prefix = '../';
        } else {
            prefix = '';
        }

        return prefix + subPath;
    }

    function enableAudio() {
        enabled = true;
        return true;
    }

    function toggleAudio() {
        enabled = true;
        return true;
    }

    // Stop all tracked audio elements cleanly
    function stopAllTrackedAudio() {
        [currentAudio, popAudio, voiceAudio].forEach(a => {
            if (a && !a.paused) {
                a.pause();
                a.currentTime = 0;
            }
        });
    }

    function isEnabled() {
        return true;
    }

    // Preload critical sounds + create reusable audio elements
    function startPreloader() {
        // Preload common UI sounds
        ['winners-audio.wav', 'congratulation.mp3', 'pop sound.wav', 'spinning wheel audio.wav'].forEach(file => {
            const path = resolvePath(`assets/audio/${file}`);
            const a = new Audio();
            a.src = path;
            a.preload = 'auto';
            audioCache[file] = a;
        });

        // Create dedicated reusable Audio elements (prevents browser media slot exhaustion)
        popAudio = audioCache['pop sound.wav']; // Reuse the preloaded pop
        voiceAudio = new Audio(); // Single reusable element for all voice files
        voiceAudio.preload = 'auto';

        console.log('✅ Critical Audio Assets Preloaded');
    }

    function playAudioFile(relativePath) {
        if (!enabled) return;

        // Stop previous audio, UNLESS it's a priority audio (Winner/Congratulation) 
        // and the new one is just a number/pop.
        if (currentAudio && !currentAudio.paused) {
            const currentSrc = currentAudio.src;
            const isPriority = currentSrc.includes('winners-audio') || currentSrc.includes('congratulation');

            // If priority audio is playing, and new audio is just a voice number or pop, SKIP the new audio
            if (isPriority && (relativePath.includes('/voice/') || relativePath.includes('pop'))) {
                console.log('Skipping audio to let winner sound finish:', relativePath);
                return;
            }

            currentAudio.pause();
            currentAudio.currentTime = 0;
        }

        // Also stop pop sound before voice plays (prevent orphan accumulation)
        if (relativePath.includes('/voice/') && popAudio && !popAudio.paused) {
            popAudio.pause();
            popAudio.currentTime = 0;
        }

        const fullPath = resolvePath(relativePath);
        const filename = relativePath.split('/').pop();
        const numMatch = filename.match(/^(\d+)\.mp3$/);

        let audioToPlay = null;

        if (numMatch) {
            // Voice number file — reuse the dedicated voiceAudio element
            // This prevents creating new Audio() objects that exhaust browser slots
            if (voiceAudio) {
                voiceAudio.src = fullPath;
                voiceAudio.currentTime = 0;
                voiceAudio.volume = 1.0;
                audioToPlay = voiceAudio;
            } else {
                audioToPlay = new Audio(fullPath);
            }
        } else if (audioCache[filename]) {
            // Use cached Effect audio
            audioToPlay = audioCache[filename];
            audioToPlay.currentTime = 0;
            audioToPlay.volume = 1.0;
        } else {
            // Fallback to new fetch if not in cache
            audioToPlay = new Audio(fullPath);
        }

        currentAudio = audioToPlay;

        const playPromise = currentAudio.play();
        if (playPromise !== undefined) {
            playPromise.catch(e => {
                if (e.name === 'NotAllowedError') {
                    showUnlockOverlay();
                } else {
                    console.warn(`Audio playback failed for ${fullPath}:`, e);
                }
            });
        }
    }

    function announceNumber(number) {
        if (!number) return;
        // console.log(`🔊 Announcing Number: ${number}`);
        playAudioFile(`assets/audio/voice/${number}.mp3`);
    }

    function playWinnerSound() {
        if (!enabled) return;

        // Stop all tracked audio before priority sound
        stopAllTrackedAudio();

        // Reuse cached element if available, otherwise create one
        const audio = audioCache['winners-audio.wav'] || new Audio(resolvePath('assets/audio/winners-audio.wav'));
        audio.currentTime = 0;
        audio.volume = 1.0;
        currentAudio = audio; // Track as priority so voice calls get skipped

        audio.play().catch(e => {
            if (e.name === 'NotAllowedError') {
                showUnlockOverlay();
            } else {
                console.warn("Error playing winner sound:", e);
            }
        });
    }

    function playCongratulationSound() {
        if (!enabled) return;
        console.log('🎉 Playing Congratulation Audio');

        // Reuse cached element instead of creating new Audio() each time
        const audio = audioCache['congratulation.mp3'] || new Audio(resolvePath('assets/audio/congratulation.mp3'));
        audio.currentTime = 0;
        audio.volume = 1.0;
        audio.play().catch(e => {
            if (e.name !== 'NotAllowedError') console.error("Error playing congratulation sound:", e);
        });
    }

    function playPopSound() {
        if (!enabled) return;

        // Use tracked popAudio element (set up in startPreloader)
        // This ensures we reuse one element and it can be properly stopped
        if (!popAudio) {
            const path = resolvePath('assets/audio/pop sound.wav');
            popAudio = new Audio(path);
        }

        // Reset and play
        popAudio.currentTime = 0;
        popAudio.volume = 1.0;
        popAudio.play().catch(e => { }); // Ignore pop errors
    }

    function playWheelSound() {
        if (!enabled) return;
        if (wheelAudio) return; // Already playing

        const path = resolvePath('assets/audio/spinning wheel audio.wav');
        wheelAudio = new Audio(path); // Don't use cache for loopable wheel to avoid state conflicts
        wheelAudio.loop = true;
        wheelAudio.volume = 0.5; // Lower volume for background effect
        wheelAudio.play().catch(e => { });
    }

    function stopWheelSound() {
        if (wheelAudio) {
            wheelAudio.pause();
            wheelAudio.currentTime = 0;
            wheelAudio = null;
        }
    }

    // Unlock audio on first user interaction (required by modern browsers)
    function unlockAudio() {
        if (audioUnlocked) return;

        console.log('🔓 Attempting to unlock audio...');

        // Create a silent audio element and play it
        const silentAudio = new Audio();
        silentAudio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

        const playPromise = silentAudio.play();
        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    audioUnlocked = true;
                    console.log('✅ Audio unlocked successfully!');
                    removeUnlockOverlay(); // Remove overlay if it exists

                    // Remove the event listeners once unlocked
                    document.removeEventListener('click', unlockAudio);
                    document.removeEventListener('touchstart', unlockAudio);
                    document.removeEventListener('keydown', unlockAudio);
                })
                .catch(e => {
                    console.warn('⚠️ Audio unlock failed:', e);
                });
        }
    }

    // === UI OVERLAY FOR UNLOCKING ===
    // This is injected automatically if autoplay is blocked
    function showUnlockOverlay() {
        if (unlockInteractionSeen) return; // Prevent recurring prompt
        if (document.getElementById('audio-unlock-overlay')) return; // Already shown

        const overlay = document.createElement('div');
        overlay.id = 'audio-unlock-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.85); z-index: 10000;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            backdrop-filter: blur(5px); animation: fadeIn 0.3s ease;
        `;

        overlay.innerHTML = `
            <div style="background: #1a1a2e; padding: 30px; border-radius: 15px; border: 2px solid #00ffc6; text-align: center; max-width: 90%;">
                <div style="font-size: 40px; margin-bottom: 20px;">🔊</div>
                <h3 style="color: white; font-family: sans-serif; margin-bottom: 15px; font-size: 20px;">Enable Audio</h3>
                <p style="color: #ccc; margin-bottom: 25px; font-family: sans-serif; line-height: 1.5;">
                    Tap below to enable sound effects and number calling.
                </p>
                <button id="audio-unlock-btn" style="
                    background: #00ffc6; color: #000; border: none; padding: 12px 30px;
                    border-radius: 25px; font-weight: bold; font-size: 16px; cursor: pointer;
                    box-shadow: 0 0 15px rgba(0, 255, 198, 0.4);
                    transition: transform 0.2s;
                ">ENABLE AUDIO</button>
            </div>
        `;

        document.body.appendChild(overlay);

        const btn = document.getElementById('audio-unlock-btn');
        btn.addEventListener('click', () => {
            unlockInteractionSeen = true;
            unlockAudio();
            // Just in case promise logic above lags, force remove
            setTimeout(removeUnlockOverlay, 200);
        });

        // Add minimal animation
        const style = document.createElement('style');
        style.textContent = `@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }`;
        document.head.appendChild(style);
    }

    function removeUnlockOverlay() {
        const overlay = document.getElementById('audio-unlock-overlay');
        if (overlay) {
            overlay.style.opacity = '0';
            overlay.style.transition = 'opacity 0.3s';
            setTimeout(() => overlay.remove(), 300);
        }
    }

    // Legacy init for compatibility
    function init() {
        console.log('🔊 Audio Manager Initialized (Preloader Mode)');

        // Set up listeners to unlock audio on first user interaction
        document.addEventListener('click', unlockAudio, { once: true });
        document.addEventListener('touchstart', unlockAudio, { once: true });
        document.addEventListener('keydown', unlockAudio, { once: true });

        // Also try to unlock immediately (might work in some contexts) - Disabled to prevent console errors
        // setTimeout(unlockAudio, 500);

        // Start preloading assets
        startPreloader();
    }

    return {
        announceNumber,
        playWinnerSound,
        playCongratulationSound,
        playPopSound,
        playWheelSound,
        stopWheelSound,
        enableAudio,
        toggleAudio,
        testAudio: () => { if (enabled) playPopSound(); },
        isEnabled,
        init
    };
})();

// Make it globally available
window.AudioManager = AudioManager;
