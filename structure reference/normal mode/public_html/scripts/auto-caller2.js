/**
 * AutoCaller 2.0 with Leader Election
 * 
 * Uses Firebase transactions to ensure only ONE device/tab acts as the caller (Leader).
 * All other open tabs become "Followers" and just listen for updates.
 * This prevents double-calling on mobile devices where Web Locks are unreliable.
 */
const AutoCaller2 = (() => {
    // --- Configuration ---
    let timeInterval = 5; // Default 5s (will sync from DB)
    let isRunning = false; // Internal flag for the loop
    let currentGameId = null;
    let autoCallTimer = null; // Reference to the setTimeout
    let interruptSleep = null; // Function to cancel the current sleep
    let lastCallTime = 0;

    // --- Leader Election State ---
    const sessionId = 'SESSION_V2_' + Math.random().toString(36).substr(2, 9);
    let isLeader = false;
    let heartbeatTimer = null;
    const HEARTBEAT_INTERVAL = 2000; // 2 seconds
    const LOCK_TIMEOUT = 5000;       // 5 seconds (Time to live for the lock)

    // --- Firebase Listeners ---
    function setupGameListeners(gid) {
        if (!gid) return;

        // Listen for Interval Changes (V2 Path)
        database.ref(`games2/${gid}/settings/timeInterval`).off(); // Remove old listener
        database.ref(`games2/${gid}/settings/timeInterval`).on('value', (snapshot) => {
            const val = snapshot.val();
            if (val) {
                const oldInterval = timeInterval;
                timeInterval = parseInt(val);
                console.log(`🤖 AutoCaller2: Syncing interval -> ${timeInterval}s`);

                // If interval is shortened significantly, interrupt current wait
                // making the UI feel responsive immediately
                if (interruptSleep && timeInterval < oldInterval) {
                    console.log('⚡ AutoCaller2: Interval shortened! Interrupting wait...');
                    interruptSleep();
                }
            }
        });

        // Listen for Game Active Status (Pause/Resume from other devices)
        database.ref(`games2/${gid}/autoCallEnabled`).off();
        database.ref(`games2/${gid}/autoCallEnabled`).on('value', (snapshot) => {
            const shouldBeRunning = snapshot.val();

            if (shouldBeRunning) {
                if (!isRunning) {
                    console.log('🤖 AutoCaller2: Resuming locally...');
                    start();
                }
            } else {
                if (isRunning) {
                    console.log('🤖 AutoCaller2: Pausing locally...');
                    stop();
                }
            }
        });
    }

    // --- LEADER ELECTION SYSTEM ---
    // Ensures only ONE device calls numbers, even if 10 tabs are open

    async function runHeartbeat() {
        if (!currentGameId || !isRunning) {
            isLeader = false;
            return;
        }

        const callerRef = database.ref(`games2/${currentGameId}/caller`);

        try {
            // Transaction to acquire or renew lock
            await callerRef.transaction((currentData) => {
                const now = Date.now();

                if (currentData === null) {
                    // Claim empty lock
                    return { id: sessionId, timestamp: now };
                }

                if (currentData.id === sessionId) {
                    // Renew my lock
                    return { id: sessionId, timestamp: now };
                }

                if (now - currentData.timestamp > LOCK_TIMEOUT) {
                    // Steal stale lock
                    return { id: sessionId, timestamp: now };
                }

                // Someone else has a valid lock
                return; // Abort transaction
            }, (error, committed, snapshot) => {
                if (error) {
                    console.log('Heartbeat2 transaction warning:', error.message);
                    isLeader = false;
                } else if (committed) {
                    const data = snapshot.val();
                    if (data && data.id === sessionId) {
                        if (!isLeader) console.log('👑 AutoCaller2: I am the LEADER now.');
                        isLeader = true;
                    } else {
                        isLeader = false;
                    }
                } else {
                    isLeader = false;
                }
            });
        } catch (e) {
            console.error("Heartbeat2 error:", e);
        }

        // Schedule next heartbeat if still running
        if (isRunning) {
            heartbeatTimer = setTimeout(runHeartbeat, HEARTBEAT_INTERVAL);
        }
    }

    // --- Core Loops ---

    async function start() {
        if (isRunning) return;

        // Use currentGameId set by metadata listener (single source of truth)
        if (!currentGameId) {
            return;
        }

        console.log(`🤖 AutoCaller2: Starting engine for ${currentGameId}...`);
        isRunning = true;

        // Start Heartbeat immediately to race for leadership
        runHeartbeat();

        // Start the calling loop
        runCallingLoop();
    }

    function stop() {
        console.log("🤖 AutoCaller2: Stopping engine.");
        isRunning = false;
        isLeader = false;

        if (autoCallTimer) clearTimeout(autoCallTimer);
        if (heartbeatTimer) clearTimeout(heartbeatTimer);
        if (interruptSleep) interruptSleep(); // Modify wait to exit immediately

        // Optionally release lock instantly so others can take over fast
        if (currentGameId) {
            database.ref(`games2/${currentGameId}/caller`).transaction(current => {
                if (current && current.id === sessionId) return null; // Release
                return;
            }).catch(() => { });
        }
    }

    async function runCallingLoop() {
        console.log("🤖 AutoCaller2: Loop started.");

        while (isRunning) {
            try {
                // 1. Check State
                const state = await TambolaGame2.getGameState(false); // fast fetch

                if (!state.gameActive || !state.autoCallEnabled) {
                    await sleep(2000);
                    continue;
                }

                // 2. LEADERSHIP CHECK
                // Only the leader calls numbers. Everyone else loops idly.
                if (!isLeader) {
                    // console.log("🤖 AutoCaller2: Follower mode. Waiting for leader...");
                    await sleep(2000);
                    continue;
                }

                // --- 🛑 AUTO-STOP ON ALL PRIZES WON (OFFLINE SUPPORT) ---
                // Check if all selected prizes have been won. If so, stop the game from here.
                // This ensures the game stops even if the Agent is offline.
                if (state.gameActive && state.selectedPrizes && state.selectedPrizes.length > 0) {
                    const totalPrizes = state.selectedPrizes.length;
                    // Count unique prizes won
                    const uniqueWonPrizesCount = new Set(state.winners ? state.winners.map(w => w.prize) : []).size;

                    if (uniqueWonPrizesCount >= totalPrizes) {
                        console.log(`🏁 AutoCaller2: All ${totalPrizes} prizes won! Auto-stopping game.`);
                        stop();
                        // Update global state to stop everyone and mark game as finished
                        await database.ref(`games2/${currentGameId}`).update({
                            autoCallEnabled: false,
                            gameActive: false,
                            updatedAt: Date.now()
                        });
                        break;
                    }
                }
                // ---------------------------------------------------------

                // 3. Throttle Check
                // Sync lastCallTime with global state to prevent quick double calls when leadership changes
                if (state.updatedAt && state.updatedAt > lastCallTime) {
                    lastCallTime = state.updatedAt;
                }
                const now = Date.now();
                if (now - lastCallTime < (timeInterval * 1000 - 500)) {
                    const remaining = (timeInterval * 1000) - (now - lastCallTime);
                    if (remaining > 0) await sleep(remaining);
                }

                // 4. CALL NUMBER
                console.log("🤖 AutoCaller2: 📞 LEADER calling next number...");
                const number = await TambolaGame2.callNextRandomNumber();

                if (number) {
                    lastCallTime = Date.now();

                    // 5. WAIT INTERVAL
                    await sleep(timeInterval * 1000);
                } else {
                    console.log("🤖 AutoCaller2: No numbers left or error. Stopping.");
                    stop();
                    // Update global state to stop everyone
                    await database.ref(`games2/${currentGameId}`).update({
                        autoCallEnabled: false,
                        updatedAt: Date.now()
                    });
                    break;
                }

            } catch (e) {
                console.error("AutoCaller2 Loop Error:", e);
                await sleep(3000); // Backoff on error
            }
        }

        console.log("🤖 AutoCaller2: Loop exited.");
    }

    // Interruptible Sleep Utility
    function sleep(ms) {
        return new Promise(resolve => {
            let timer = null;

            interruptSleep = () => {
                interruptSleep = null;
                if (timer) clearTimeout(timer);
                resolve();
            };

            timer = setTimeout(() => {
                interruptSleep = null;
                resolve();
            }, ms);
        });
    }

    // --- Public API ---
    return {
        init: () => {
            console.log('🤖 AutoCaller2 V2 (Leader Election) initialized');

            if (typeof database !== 'undefined') {

                // SINGLE SOURCE OF TRUTH: metadata2/activeGameId drives the entire lifecycle.
                // This listener fires immediately with the current value on attach,
                // and again whenever the game changes. No sessionStorage dependency.
                database.ref('metadata2/activeGameId').on('value', (snapshot) => {
                    const gid = snapshot.val();

                    if (gid && gid !== currentGameId) {
                        console.log(`🤖 AutoCaller2: Game changed → ${gid}`);

                        // Stop existing loop if running on a different (old) game
                        if (isRunning) {
                            stop();
                        }

                        // Update to the correct game ID BEFORE setting up listeners
                        currentGameId = gid;

                        // Setup listeners — the autoCallEnabled listener
                        // will call start() if the game is already active
                        setupGameListeners(gid);

                    } else if (!gid) {
                        // Game removed/reset — clean shutdown
                        console.log('🤖 AutoCaller2: No active game. Stopping.');
                        if (isRunning) {
                            stop();
                        }
                        currentGameId = null;
                    }
                });
            } else {
                console.error("Firebase not loaded for AutoCaller2");
            }
        },
        start,
        stop,
        setTimeInterval: (sec) => {
            timeInterval = sec;
            if (interruptSleep) interruptSleep();
        },
        isRunning: () => isRunning
    };

})();

// Auto-start if dependencies exist
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', AutoCaller2.init);
} else {
    setTimeout(AutoCaller2.init, 500);
}
