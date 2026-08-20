/**
 * LaponloLock — Shared Lock Manager Module
 * Manages agent page lock state via Firebase Realtime Database.
 * Path: /system/lockState
 * 
 * Used by: control-room.html, agent.html, agent2.html, link-renewal.html
 */

const LaponloLock = (() => {
    const LOCK_PATH = '/system/lockState';
    const TIMER_PATH = '/system/lockTimer';
    let lockRef = null;
    let timerRef = null;
    let _initialized = false;

    function _ensureFirebase() {
        if (!window.firebase || !window.firebase.database) {
            console.error('[LaponloLock] Firebase not initialized.');
            return false;
        }
        if (!lockRef) {
            lockRef = firebase.database().ref(LOCK_PATH);
            timerRef = firebase.database().ref(TIMER_PATH);
        }
        _initialized = true;
        return true;
    }

    /**
     * One-time read of lock state
     * @returns {Promise<boolean>}
     */
    async function isLocked() {
        if (!_ensureFirebase()) return false;
        try {
            const snap = await lockRef.once('value');
            const data = snap.val();
            return data ? data.locked === true : false;
        } catch (err) {
            console.error('[LaponloLock] isLocked error:', err);
            return false;
        }
    }

    /**
     * Get full lock info
     * @returns {Promise<Object|null>}
     */
    async function getLockInfo() {
        if (!_ensureFirebase()) return null;
        try {
            const snap = await lockRef.once('value');
            return snap.val();
        } catch (err) {
            console.error('[LaponloLock] getLockInfo error:', err);
            return null;
        }
    }

    /**
     * Real-time listener for lock changes
     * @param {Function} callback - receives { locked, lockedAt, reason, lockedBy }
     * @returns {Function} unsubscribe function
     */
    function onLockChange(callback) {
        if (!_ensureFirebase()) return () => { };
        const handler = lockRef.on('value', (snap) => {
            const data = snap.val() || { locked: false };
            callback(data);
        });
        return () => lockRef.off('value', handler);
    }

    /**
     * Set lock state (used by Control Room)
     * @param {boolean} locked
     * @param {string} reason
     */
    async function setLock(locked, reason = '') {
        if (!_ensureFirebase()) return;
        try {
            await lockRef.set({
                locked: locked,
                lockedAt: locked ? Date.now() : null,
                lockedBy: 'control-room',
                reason: reason || (locked ? 'manual-lock' : ''),
                unlockedAt: locked ? null : Date.now()
            });
            console.log(`[LaponloLock] ${locked ? 'LOCKED' : 'UNLOCKED'} — ${reason}`);
        } catch (err) {
            console.error('[LaponloLock] setLock error:', err);
        }
    }

    /**
     * Set a countdown timer. When it reaches zero, agents auto-lock.
     * Stores the target timestamp in Firebase so all clients can read it.
     * @param {number} durationMs - duration in milliseconds
     */
    async function setTimer(durationMs) {
        if (!_ensureFirebase()) return;

        if (typeof durationMs !== 'number' || durationMs <= 0 || isNaN(durationMs)) {
            console.error('[LaponloLock] Invalid timer duration:', durationMs);
            return;
        }

        const targetTime = Date.now() + durationMs;
        try {
            await timerRef.set({
                active: true,
                targetTime: targetTime,
                setAt: Date.now(),
                durationMs: durationMs
            });
            console.log(`[LaponloLock] Timer set: ${durationMs}ms → target: ${new Date(targetTime).toISOString()}`);
        } catch (err) {
            console.error('[LaponloLock] setTimer error:', err);
        }
    }

    /**
     * Cancel the active timer
     */
    async function cancelTimer() {
        if (!_ensureFirebase()) return;
        try {
            await timerRef.set({ active: false });
            console.log('[LaponloLock] Timer cancelled.');
        } catch (err) {
            console.error('[LaponloLock] cancelTimer error:', err);
        }
    }

    /**
     * Get timer info
     * @returns {Promise<Object|null>}
     */
    async function getTimerInfo() {
        if (!_ensureFirebase()) return null;
        try {
            const snap = await timerRef.once('value');
            return snap.val();
        } catch (err) {
            console.error('[LaponloLock] getTimerInfo error:', err);
            return null;
        }
    }

    /**
     * Real-time listener for timer changes
     * @param {Function} callback
     * @returns {Function} unsubscribe
     */
    function onTimerChange(callback) {
        if (!_ensureFirebase()) return () => { };
        const handler = timerRef.on('value', (snap) => {
            const data = snap.val() || { active: false };
            callback(data);
        });
        return () => timerRef.off('value', handler);
    }

    /**
     * RENEWAL LOGIC
     * Path: /system/renewalConfig
     */
    const RENEWAL_PATH = '/system/renewalConfig';
    let renewalRef = null;

    function _ensureRenewalRef() {
        if (!_ensureFirebase()) return false;
        if (!renewalRef) {
            renewalRef = firebase.database().ref(RENEWAL_PATH);
        }
        return true;
    }

    /**
     * Set the renewal configuration
     * @param {Object} config - { lastRenewed: number, nextRenew: number }
     */
    async function setRenewalConfig(config) {
        if (!_ensureRenewalRef()) return;
        try {
            await renewalRef.set({
                ...config,
                updatedAt: Date.now()
            });
            console.log(`[LaponloLock] Renewal config set:`, config);
        } catch (err) {
            console.error('[LaponloLock] setRenewalConfig error:', err);
        }
    }

    /**
     * Get renewal info once
     */
    async function getRenewalInfo() {
        if (!_ensureRenewalRef()) return null;
        try {
            const snap = await renewalRef.once('value');
            return snap.val();
        } catch (err) {
            console.error('[LaponloLock] getRenewalInfo error:', err);
            return null;
        }
    }

    /**
     * Listen for renewal changes
     */
    function onRenewalChange(callback) {
        if (!_ensureRenewalRef()) return () => { };
        const handler = renewalRef.on('value', (snap) => {
            const data = snap.val() || null;
            callback(data);
        });
        return () => renewalRef.off('value', handler);
    }

    return {
        isLocked,
        getLockInfo,
        onLockChange,
        setLock,
        setTimer,
        cancelTimer,
        getTimerInfo,
        onTimerChange,
        // Renewal exports
        setRenewalConfig,
        getRenewalInfo,
        onRenewalChange
    };
})();

// Expose globally
window.LaponloLock = LaponloLock;
