/**
 * Game Controller - Handles all UI logic for the game page
 * Separates concerns: UI updates, event handling, and display logic
 */

const GameController = (() => {
    // Private variables
    const userName = sessionStorage.getItem('userName') || 'Guest';
    let cachedState = null;
    let isBookingCurrentlyClosed = false;
    let countdownInterval = null; // Countdown Timer Interval
    const seenWinnerIds = new Set();
    let isFirstLoad = true;
    let notificationTimeout = null;
    let isWinnerNotificationActive = false;
    let lastCelebratedGameId = null;
    let currentDisplayMode = 'panel'; // Enforce 'panel' mode

    // Sticky & Pre-Select State
    const PRESELECT_STORAGE_KEY = 'tambola_preselected_v2';
    const preSelectedTicketIds = new Set(JSON.parse(localStorage.getItem(PRESELECT_STORAGE_KEY) || '[]'));
    let preSelectAutoLoaded = false;
    const pinnedTicketIds = new Set();
    let pinDebounceTimer = null;

    // Collapsible Panel State
    let isNumberPanelLocked = false;

    window.toggleNumberPanel = function() {
        if (isNumberPanelLocked) return;

        const body = document.getElementById('numberPanelBody');
        const text = document.getElementById('numberPanelToggleText');
        
        if (!body || !text) return;

        const isCollapsed = body.classList.contains('collapsed');
        body.classList.toggle('collapsed');
        
        text.textContent = isCollapsed ? '▼ Close Number Panel' : '▶ Open Number Panel';
    };

    function updateNumberPanelCollapse(state, isGameOverVisual) {
        const numberPanel = document.getElementById('numberDisplayPanel');
        const body = document.getElementById('numberPanelBody');
        const toggle = document.getElementById('numberPanelToggle');

        if (!numberPanel) return;

        if (state.gameActive && !isGameOverVisual) {
            // STAGE 2: Game is LIVE
            // Number Panel opens up and is completely visible
            numberPanel.style.display = 'block';
            if (body) body.classList.remove('collapsed');
            if (toggle) toggle.style.display = 'none';
            isNumberPanelLocked = true;
        } else if (isGameOverVisual) {
            // STAGE 3: After the Game (Game Over)
            // Number Panel remains visible
            numberPanel.style.display = 'block';
            if (body) body.classList.remove('collapsed');
            if (toggle) toggle.style.display = 'none';
            isNumberPanelLocked = true;
        } else {
            // STAGE 1: Before the Game Starts (Before Game is Live)
            // Number Panel is completely invisible (no panel, no toggle)
            numberPanel.style.display = 'none';
            if (body) body.classList.add('collapsed');
            isNumberPanelLocked = false;
        }
    }
    let lastRenderedTicketIds = '';
    let lastSearchTerm = '';
    let isUpdatePending = false;
    let bookedTicketsVirtualizer = null;
    let lastScrollTime = 0;

    // Time Interval State (for wheel spin / panel gap duration)
    let currentTimeInterval = 7; // Default 7 seconds

    // Prize Display Mapping
    const PRIZE_DISPLAY_NAMES = {
        'Full House': 'First Full House'
    };

    // ========== THEME CONFIGURATION ==========
    // Default theme applied when no theme is set in Firebase or localStorage
    const DEFAULT_THEME_ID = 'luxury-silk';

    // Each theme has colors designed for CONTRAST with its background
    const THEME_CONFIG = {
        'luxury-silk': {
            file: 'theme-luxury-silk.jpeg',
            name: 'Luxury Silk',
            colors: {
                accent: '#8B5A2B',
                accentSecondary: '#D4AF37',
                accentGlow: 'rgba(20, 10, 5, 0.7)',
                panelBg: 'rgba(0, 0, 0, 0.6)',
                panelBorder: 'rgba(212, 175, 55, 0.5)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #8B5A2B, #6B4423)',
                buttonText: '#ffffff',
                markedBg: '#D4AF37',
                markedText: '#1a1a1a'
            }
        },
        'zen-serenity': {
            file: 'theme-zen-serenity.jpeg',
            name: 'Zen Serenity',
            colors: {
                accent: '#1B5E20',
                accentSecondary: '#FF6F00',
                accentGlow: 'rgba(200, 230, 201, 0.9)',
                panelBg: 'rgba(255, 255, 255, 0.4)',
                panelBorder: 'rgba(27, 94, 32, 0.5)',
                panelShadow: 'rgba(27, 94, 32, 0.4)',
                textPrimary: '#1a1a1a',
                textSecondary: 'rgba(0, 0, 0, 0.7)',
                buttonBg: 'linear-gradient(45deg, #2E7D32, #1B5E20)',
                buttonText: '#ffffff',
                markedBg: '#FF6F00',
                markedText: '#ffffff',
                centerNumber: '#ffffff'
            }
        },
        'deep-ocean': {
            file: 'theme-deep-ocean.jpeg',
            name: 'Deep Ocean',
            colors: {
                accent: '#FFD700',
                accentSecondary: '#FF6B6B',
                accentGlow: 'rgba(255, 215, 0, 0.4)',
                panelBg: 'rgba(0, 20, 40, 0.7)',
                panelBorder: 'rgba(255, 215, 0, 0.3)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #FFD700, #FFA000)',
                buttonText: '#0a1628',
                markedBg: '#FFD700',
                markedText: '#0a1628'
            }
        },
        'cotton-candy': {
            file: 'theme-cotton-candy.jpeg',
            name: 'Cotton Candy',
            colors: {
                accent: '#00897B',
                accentSecondary: '#7B1FA2',
                accentGlow: 'rgba(0, 137, 123, 0.5)',
                panelBg: 'rgba(255, 255, 255, 0.3)',
                panelBorder: 'rgba(0, 137, 123, 0.4)',
                panelShadow: 'rgba(0, 137, 123, 0.4)',
                textPrimary: '#1E1E1E',
                textSecondary: 'rgba(30, 30, 30, 0.7)',
                buttonBg: 'linear-gradient(45deg, #00897B, #00695C)',
                buttonText: '#ffffff',
                markedBg: '#FFD700',
                markedText: '#1E1E1E',
                lastCalled: '#4DB6AC',
                lastCalledActive: '#BA68C8'
            }
        },
        'tropical-sun': {
            file: 'theme-tropical-sun.jpeg',
            name: 'Tropical Sun',
            colors: {
                accent: '#FFD700',
                accentSecondary: '#FF4081',
                accentGlow: 'rgba(255, 64, 129, 0.6)',
                panelBg: 'rgba(0, 20, 60, 0.8)',
                panelBorder: 'rgba(255, 215, 0, 0.4)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.8)',
                buttonBg: 'linear-gradient(45deg, #1565C0, #0D47A1)',
                buttonText: '#ffffff',
                markedBg: '#FF4081',
                markedText: '#ffffff'
            }
        },
        'amber-bokeh': {
            file: 'theme-amber-bokeh.jpg',
            name: 'Amber Bokeh',
            colors: {
                accent: '#1A237E',
                accentSecondary: '#00BFA5',
                accentGlow: 'rgba(255, 213, 79, 0.6)',
                panelBg: 'rgba(255, 255, 255, 0.3)',
                panelBorder: 'rgba(26, 35, 126, 0.4)',
                panelShadow: 'rgba(26, 35, 126, 0.4)',
                textPrimary: '#1a1a1a',
                textSecondary: 'rgba(0, 0, 0, 0.8)',
                buttonBg: 'linear-gradient(45deg, #1A237E, #0D1642)',
                buttonText: '#ffffff',
                markedBg: '#00BFA5',
                markedText: '#1a1a1a',
                centerNumber: '#ffffff'
            }
        },
        'neon-cubes': {
            file: 'theme-neon-cubes.jpeg',
            name: 'Neon Cubes',
            colors: {
                accent: '#00E676',
                accentSecondary: '#651FFF',
                accentGlow: 'rgba(0, 230, 118, 0.5)',
                panelBg: 'rgba(30, 20, 10, 0.7)',
                panelBorder: 'rgba(0, 230, 118, 0.4)',
                panelShadow: 'rgba(0, 0, 0, 0.7)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #00E676, #00C853)',
                buttonText: '#1a1a1a',
                markedBg: '#651FFF',
                markedText: '#ffffff'
            }
        },
        'green-hills': {
            file: 'theme-green-hills.jpeg',
            name: 'Green Hills',
            colors: {
                accent: '#D81B60',
                accentSecondary: '#FF6F00',
                accentGlow: 'rgba(216, 27, 96, 0.4)',
                panelBg: 'rgba(255, 255, 255, 0.35)',
                panelBorder: 'rgba(216, 27, 96, 0.4)',
                panelShadow: 'rgba(0, 0, 0, 0.4)',
                textPrimary: '#1a1a1a',
                textSecondary: 'rgba(0, 0, 0, 0.7)',
                buttonBg: 'linear-gradient(45deg, #D81B60, #AD1457)',
                buttonText: '#ffffff',
                markedBg: '#FF6F00',
                markedText: '#1a1a1a'
            }
        },
        'emerald-mist': {
            file: 'theme-emerald-mist.jpeg',
            name: 'Emerald Mist',
            colors: {
                accent: '#FF6D00',
                accentSecondary: '#AA00FF',
                accentGlow: 'rgba(255, 109, 0, 0.4)',
                panelBg: 'rgba(0, 30, 20, 0.6)',
                panelBorder: 'rgba(255, 109, 0, 0.4)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #FF6D00, #E65100)',
                buttonText: '#ffffff',
                markedBg: '#AA00FF',
                markedText: '#ffffff'
            }
        },
        'urban-night': {
            file: 'theme-urban-night.jpeg',
            name: 'Urban Night',
            colors: {
                accent: '#FFD54F',
                accentSecondary: '#FF4081',
                accentGlow: 'rgba(255, 213, 79, 0.5)',
                panelBg: 'rgba(0, 10, 30, 0.7)',
                panelBorder: 'rgba(255, 213, 79, 0.3)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #FFD54F, #FFB300)',
                buttonText: '#1a1a1a',
                markedBg: '#FF4081',
                markedText: '#ffffff'
            }
        },
        'luxury-dark': {
            file: 'theme-luxury-dark.jpg',
            name: 'Luxury Dark',
            colors: {
                accent: '#00FFC6',
                accentSecondary: '#FFD700',
                accentGlow: 'rgba(0, 255, 198, 0.4)',
                panelBg: 'rgba(26, 0, 51, 0.85)',
                panelBorder: 'rgba(0, 255, 198, 0.4)',
                panelShadow: 'rgba(0, 0, 0, 0.6)',
                textPrimary: '#ffffff',
                textSecondary: 'rgba(255, 255, 255, 0.7)',
                buttonBg: 'linear-gradient(45deg, #00FFC6, #00B894)',
                buttonText: '#1a0033',
                markedBg: '#FFD700',
                markedText: '#1a0033'
            }
        },
        'sunrise-pastel': {
            file: 'theme-sunrise-pastel.jpeg',
            name: 'Sunrise Pastel',
            colors: {
                accent: '#8B4513',
                accentSecondary: '#DAA520',
                accentGlow: 'rgba(218, 165, 32, 0.5)',
                panelBg: 'rgba(255, 248, 240, 0.85)',
                panelBorder: 'rgba(139, 69, 19, 0.3)',
                panelShadow: 'rgba(139, 69, 19, 0.4)',
                textPrimary: '#3D2914',
                textSecondary: 'rgba(61, 41, 20, 0.7)',
                buttonBg: 'linear-gradient(45deg, #DAA520, #CD853F)',
                buttonText: '#ffffff',
                markedBg: '#DAA520',
                markedText: '#3D2914',
                centerNumber: '#8B4513'
            }
        }
    };
    // Default wheel palette (fallback)
    const DEFAULT_WHEEL_PALETTE = ['#2C3E50', '#8E44AD', '#16A085', '#C0392B', '#2980B9'];
    let currentWheelPalette = DEFAULT_WHEEL_PALETTE;

    // ========== SETTINGS SYNC REGISTRY ==========
    // Define all settings that need Firebase<->localStorage sync.
    // Adding a new setting here automatically handles:
    // - Firebase listener creation
    // - localStorage caching for anti-flicker
    // - Default value fallback when Firebase returns null
    //
    // FUTURE SETTINGS: Add new entries following this pattern
    const GAME_SETTINGS = {
        theme: {
            firebasePath: (gameId) => `games2/${gameId}/settings/theme`,
            localStorageKey: 'tambola_theme_v2',
            defaultValue: DEFAULT_THEME_ID,
            onUpdate: (value) => applyTheme(value)
        },

        timeInterval: {
            firebasePath: (gameId) => `games2/${gameId}/settings/timeInterval`,
            localStorageKey: 'tambola_time_interval_v2',
            defaultValue: 7,
            onUpdate: (value) => {
                currentTimeInterval = value;
                console.log('⏱️ Time interval synced:', value, 'seconds');
            }
        }
        // ==========================================
        // To add a new synced setting in the future:
        // ==========================================
        // newSetting: {
        //     firebasePath: (gameId) => `games2/${gameId}/newSetting`,
        //     localStorageKey: 'tambola_new_setting_v2',
        //     defaultValue: 'default',
        //     onUpdate: (value) => applyNewSetting(value)
        // }
    };

    /**
     * Sets up Firebase listeners for ALL registered game settings.
     * Each setting will auto-sync from Firebase -> localStorage -> UI
     */
    function setupSettingsListeners(gameId) {
        Object.entries(GAME_SETTINGS).forEach(([key, config]) => {
            database.ref(config.firebasePath(gameId)).on('value', (snapshot) => {
                const value = snapshot.val() ?? config.defaultValue;

                // Cache to localStorage for anti-flicker on next page load
                try {
                    const cacheValue = typeof value === 'object' ? JSON.stringify(value) : value;
                    localStorage.setItem(config.localStorageKey, cacheValue);
                } catch (e) {
                    console.warn(`Failed to cache ${key} to localStorage`, e);
                }

                // Apply the setting via its handler
                config.onUpdate(value);
            });
        });
        console.log('✅ Settings listeners initialized:', Object.keys(GAME_SETTINGS).join(', '));
    }



    function initNumberPanel() {
        // renderWheel(); // Removed for removal of wheel
        initNumberGrid();
    }

    // ========== NUMBER GRID PANEL FUNCTIONS ==========

    function initNumberGrid() {
        const gridContainer = document.getElementById('numberGridWrapper');
        if (!gridContainer) return;

        gridContainer.innerHTML = '';

        // Create 90 cells (1-90)
        for (let i = 1; i <= 90; i++) {
            const cell = document.createElement('div');
            cell.className = 'number-grid-cell';
            cell.dataset.number = i;
            cell.textContent = i;
            gridContainer.appendChild(cell);
        }
    }

    function updateNumberGrid(calledNumbers) {
        const cells = document.querySelectorAll('.number-grid-cell');
        const latestNumber = calledNumbers.length > 0 ? calledNumbers[calledNumbers.length - 1] : null;

        cells.forEach(cell => {
            const num = parseInt(cell.dataset.number);

            // Remove all state classes first
            cell.classList.remove('called', 'just-called');

            if (calledNumbers.includes(num)) {
                cell.classList.add('called');

                // Highlight the just-called number
                if (num === latestNumber) {
                    cell.classList.add('just-called');

                    // Remove 'just-called' after animation
                    setTimeout(() => {
                        cell.classList.remove('just-called');
                    }, 2000);
                }
            }
        });

        // Update panel current number
        const panelCurrentNumber = document.getElementById('panelCurrentNumber');
        if (panelCurrentNumber) {
            panelCurrentNumber.textContent = latestNumber || '-';
        }
    }

    function setDisplayMode(mode) {
        currentDisplayMode = 'panel';
        const panelWrapper = document.getElementById('panelModeWrapper');
        const titleEl = document.getElementById('displayModeTitle');

        if (panelWrapper) panelWrapper.classList.add('active');
        if (titleEl) titleEl.textContent = 'Number Panel';

        // Ensure styling hook
        document.documentElement.setAttribute('data-display-mode', 'panel');
    }



    let previousVisualStatus = 'IDLE';

    function updateNumberPanel(state) {
        // Handle called numbers
        const calledNumbers = state.calledNumbers || [];

        // Update the last 5 called numbers display
        updateLastCalledNumbers(calledNumbers);

        // Update grid panel
        updateNumberGrid(calledNumbers);

        // Update panel current number
        if (calledNumbers.length > 0) {
            const lastCalled = calledNumbers[calledNumbers.length - 1];
            const panelCurrentNumber = document.getElementById('panelCurrentNumber');
            if (panelCurrentNumber) {
                panelCurrentNumber.textContent = lastCalled;
            }

            // Play audio for new numbers (track last announced)
            if (lastCalled !== (window.lastAnnouncedNumber || null)) {
                if (window.AudioManager) {
                    window.AudioManager.playPopSound();
                    // Delay voice announcement to let pop finish and avoid media slot contention
                    setTimeout(() => {
                        window.AudioManager.announceNumber(lastCalled);
                    }, 500);
                }
                updateFloatingNumber(lastCalled);
                window.lastAnnouncedNumber = lastCalled;
            }
        }
    }

    function updateLastCalledNumbers(calledNumbers) {
        const container = document.getElementById('lastCalledNumbers');
        if (!container) return;

        // Show ALL called numbers instead of just last 5
        if (calledNumbers.length === 0) {
            container.innerHTML = '<div class="last-called-empty">No numbers called yet</div>';
            return;
        }

        const fragment = document.createDocumentFragment();
        calledNumbers.forEach((num, index) => {
            const numberCard = document.createElement('div');
            numberCard.className = 'last-called-number';
            // Mark the latest number
            if (index === calledNumbers.length - 1) {
                numberCard.classList.add('latest');
            }
            numberCard.textContent = num;
            numberCard.style.animationDelay = `${Math.min(index, 10) * 0.03}s`; // Cap animation delay
            fragment.appendChild(numberCard);
        });

        container.innerHTML = '';
        container.appendChild(fragment);
    }


    function updateFloatingNumber(number) {
        const popup = document.getElementById('floatingNumberPopup');
        const value = document.getElementById('floatingNumberValue');
        if (!popup || !value) return;

        value.textContent = number || '-';

        // Pop animation
        popup.classList.remove('pop');
        void popup.offsetHeight; // Force reflow
        popup.classList.add('pop');
    }

    function handleFloatingNumberVisibility() {
        const popup = document.getElementById('floatingNumberPopup');
        const wheelSection = document.querySelector('.number-panel');
        if (!popup || !wheelSection) return;

        const wheelBottom = wheelSection.getBoundingClientRect().bottom;

        // Show popup when wheel is scrolled out of view (e.g. 100px past bottom)
        // Adjust threshold as needed
        if (wheelBottom < 100) {
            popup.classList.remove('hidden');
        } else {
            popup.classList.add('hidden');
        }
    }

    // ========== INITIALIZATION ==========

    async function init() {
        initNumberPanel();
        setupSearchDetails();
        setupWinnerSearch();

        // Setup THROTTLED scroll listener for floating popup (mobile performance)
        const throttledScrollHandler = () => {
            const now = Date.now();
            if (now - lastScrollTime >= 100) { // Throttle to 100ms
                handleFloatingNumberVisibility();
                lastScrollTime = now;
            }
        };
        window.addEventListener('scroll', throttledScrollHandler, { passive: true });

        // Setup global listener for admin contact number
        database.ref('metadata2/adminContactNumber').on('value', (snapshot) => {
            if (snapshot.exists()) {
                window.adminContactNumber = snapshot.val();
            }
        });

        // --- GLOBAL LISTENER: Watch for Game ID changes from game-data2.js ---
        // This handles cases where Admin creates a new game while Bumper is open
        window.addEventListener('gameIdChanged', () => {
            const newSessionId = sessionStorage.getItem('currentGameId2');
            if (newSessionId && newSessionId !== gameId) {
                console.log('🔄 Game ID changed globally. Reloading to sync...');
                location.reload();
            } else {
                console.log('ℹ️ Global gameIdChanged ignored (IDs match)');
            }
        });

        // Initial check - OPTIMIZED: Try to get cached ID first for instant render
        let gameId = TambolaGame2.getCachedGameId();

        // Initial hydration (Zero Latency Phase)
        // If we have a cached ID, we render IMMEDIATELY without waiting for network
        if (gameId) {
            console.log('🚀 Fast Boot: Hydrating with cached Game ID', gameId);
            await refreshGame(true);
        }

        // Network Verification Phase
        // CRITICAL FIX: Use getRemoteGameId to bypass session cache and get TRUE state
        console.log('📡 Verifying Game ID with Firebase...');
        const verifiedGameId = await TambolaGame2.getRemoteGameId();

        // If the ID changed or we didn't have one, refresh again
        if (verifiedGameId && verifiedGameId !== gameId) {
            console.log('🔄 Game ID mismatch (Cache vs Remote). Updating to:', verifiedGameId);
            gameId = verifiedGameId;
            sessionStorage.setItem('currentGameId2', gameId);
            // Full refresh with new ID
            await refreshGame();
        } else if (!gameId && verifiedGameId) {
            // First time load case
            console.log('🆕 Found active game:', verifiedGameId);
            gameId = verifiedGameId;
            sessionStorage.setItem('currentGameId2', gameId);
            await refreshGame();
        } else if (gameId && !verifiedGameId) {
            // Case: We have a cached ID but Remote says NO active game (e.g. Reset)
            console.warn('⚠️ Cached Game ID exists but no Active Game found remotely. Clearing cache.');
            sessionStorage.removeItem('currentGameId2');
            gameId = null;
            location.reload(); // Reload to clear UI state
            return;
        } else {
            // ID verified and matches - just do a background update/check for new data
            // We already hydrated from cache, so this is just to get latest
            refreshGame();
        }

        // Setup real-time listeners - ALWAYS setup listener for global metadata changes
        // This ensures if gameId is null now, we catch it when it becomes active later.
        database.ref('metadata2/activeGameId').on('value', async (snapshot) => {
            const newId = snapshot.val();
            if (newId && newId !== gameId) {
                console.log('🔔 New Game ID detected via Listener:', newId);
                // Reloading page is the safest way to ensure clean state
                location.reload();
            } else if (!newId && gameId) {
                console.log('🚫 Game ended/reset via Listener.');
                location.reload();
            }
        });

        if (gameId) {
            setupFirebaseListeners(gameId);
        }
    }

    function setupFirebaseListeners(gameId) {
        // Performance Optimized Listeners
        let refreshTimeout = null;
        let pendingFetchTickets = false;

        const debouncedRefresh = (needsTickets = false) => {
            if (needsTickets) pendingFetchTickets = true;
            if (refreshTimeout) clearTimeout(refreshTimeout);

            refreshTimeout = setTimeout(() => {
                refreshGame({ fetchTickets: pendingFetchTickets });
                pendingFetchTickets = false;
            }, 300);
        };

        // 1. Game State (Called Numbers) - Lightweight
        database.ref(`games2/${gameId}`).on('value', () => debouncedRefresh(false));

        // 2. Winners - Lightweight
        database.ref(`winners2/${gameId}`).on('value', () => debouncedRefresh(false));

        // 3. New Bookings - ONLY listen for new additions
        // This avoids the massive "value" listener on tickets/ which triggers on every mark
        const now = Date.now();
        const bookedRef = database.ref(`tickets/${gameId}/booked`);

        // Listen for NEW bookings
        bookedRef.orderByChild('bookedAt')
            .startAt(now)
            .on('child_added', () => debouncedRefresh(true));

        // Listen for UNBOOKINGS (removed from booked node)
        bookedRef.on('child_removed', () => {
            console.log("Ticket unbooked, refreshing...");
            debouncedRefresh(true);
        });

        // Note: We intentionally DO NOT listen to 'tickets/{gameId}' value event.
        // Marking numbers updates that path, but we calculate marks locally.

        setupSettingsListeners(gameId);
    }

    function applyTheme(themeId) {
        // Theme logic disabled: page styles managed statically
        return;
    }

    // ========== TICKET PRE-SELECTION & PINNING ==========

    window.togglePreSelect = function(ticketId, event) {
        if (event) event.stopPropagation();
        
        const tid = String(ticketId);
        const isNowSelected = !preSelectedTicketIds.has(tid);
        
        if (isNowSelected) {
            preSelectedTicketIds.add(tid);
            pinnedTicketIds.delete(tid);
            pinnedTicketIds.add(tid);
        } else {
            preSelectedTicketIds.delete(tid);
            pinnedTicketIds.delete(tid);
        }
        
        // Persist to localStorage
        localStorage.setItem(PRESELECT_STORAGE_KEY, JSON.stringify(Array.from(preSelectedTicketIds)));
        updatePinnedUI();

        // Direct DOM Manipulation for immediate visual feedback
        const btn = document.querySelector(`.preselect-btn[data-id="${ticketId}"]`);
        if (btn) {
            if (isNowSelected) {
                btn.classList.add('selected');
            } else {
                btn.classList.remove('selected');
            }
        }
        const card = document.querySelector(`.booked-ticket-card[data-id="${ticketId}"]`);
        if (card) {
            if (isNowSelected) {
                card.classList.add('preselected-card');
            } else {
                card.classList.remove('preselected-card');
            }
        }
        
        if (typeof displayBookedTickets === 'function' && cachedState) {
            displayBookedTickets(cachedState);
        }
    };

    function pinSearchResults(searchTerm) {
        if (!searchTerm || !cachedState) return;
        const gameHasStarted = cachedState.calledNumbers && cachedState.calledNumbers.length > 0;
        
        // Ambika specific logic: search domain changes based on game state
        const bookedTickets = cachedState.bookedTickets || [];
        const availableTickets = cachedState.availableTickets || [];
        let eligibleTickets = gameHasStarted ? [...bookedTickets] : [...bookedTickets, ...availableTickets];

        const searchParts = searchTerm.split(/[,\/]/).map(p => p.trim().toUpperCase()).filter(p => p !== '');

        const directMatches = eligibleTickets.filter(t => {
            const tId = String(t.id).toUpperCase();
            const bookedBy = (t.bookedBy || '').toUpperCase();
            const bookedByAgent = (t.bookedByAgent || '').toUpperCase();

            return searchParts.some(part => {
                if (/^\d+$/.test(part)) return tId === part || tId === `TN-${part}`;
                return tId.includes(part) || bookedBy.includes(part) || bookedByAgent.includes(part);
            });
        });

        const matchedOwners = new Set();
        const directMatchIds = new Set();

        directMatches.forEach(t => {
            directMatchIds.add(t.id);
            if (t.bookedBy) matchedOwners.add(t.bookedBy.toUpperCase());
        });

        const allMatches = eligibleTickets.filter(t => {
            if (directMatchIds.has(t.id)) return true;
            if (t.bookedBy && matchedOwners.has(t.bookedBy.toUpperCase())) return true;
            return false;
        });

        if (allMatches.length === 0) return;
        
        let addedNew = false;
        allMatches.forEach(t => {
            const tid = String(t.id);
            if (!pinnedTicketIds.has(tid) || !preSelectedTicketIds.has(tid)) {
                pinnedTicketIds.delete(tid);
                pinnedTicketIds.add(tid);
                preSelectedTicketIds.add(tid);
                addedNew = true;
            }
        });

        if (addedNew) {
            localStorage.setItem(PRESELECT_STORAGE_KEY, JSON.stringify(Array.from(preSelectedTicketIds)));
            updatePinnedUI();
            if (cachedState) displayBookedTickets(cachedState);
        }
    }

    function unpinTicket(ticketId) {
        if (pinnedTicketIds.has(ticketId)) {
            pinnedTicketIds.delete(String(ticketId));
            
            // Sync with preselect so it doesn't reappear on refresh
            if (preSelectedTicketIds.has(String(ticketId))) {
                preSelectedTicketIds.delete(String(ticketId));
                localStorage.setItem(PRESELECT_STORAGE_KEY, JSON.stringify(Array.from(preSelectedTicketIds)));
            }

            updatePinnedUI();
            
            // Turn off the selection ring visually if the card is in the grid
            const card = document.querySelector(`.booked-ticket-card[data-id="${ticketId}"]`);
            if (card) {
                card.classList.remove('preselected-card');
                const btn = card.querySelector('.preselect-btn');
                if (btn) btn.classList.remove('selected');
            }

            if (cachedState) displayBookedTickets(cachedState);
        }
    }

    function clearAllPinned() {
        pinnedTicketIds.clear();
        updatePinnedUI();
        if (cachedState) displayBookedTickets(cachedState);
    }

    function updatePinnedUI() {
        const badge = document.getElementById('pinnedTicketsBadge');
        const countSpan = badge ? badge.querySelector('.pinned-count') : null;
        
        if (badge && countSpan) {
            const count = pinnedTicketIds.size;
            countSpan.textContent = count;
            // Only show badge if there are pins OR if there is an active search
            const searchInput = document.getElementById('ticketSearchInput');
            const hasSearch = searchInput && searchInput.value.trim().length > 0;
            
            if (count > 0 || hasSearch) {
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }
    }

    // ========== DISPLAY FUNCTIONS ==========

    function setupSearchDetails() {
        const searchInput = document.getElementById('ticketSearchInput');
        const searchBtn = document.getElementById('ticketSearchBtn');
        if (!searchInput) return;

        // Shared search execution
        function executeSearch() {
            const term = searchInput.value.trim();
            if (term !== '' && cachedState) {
                pinSearchResults(term);
            }
            if (cachedState) displayBookedTickets(cachedState);
        }

        // Search ONLY on button click
        if (searchBtn) {
            searchBtn.addEventListener('click', executeSearch);
        }

        // Also trigger on Enter key
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                executeSearch();
            }
        });
    }

    function displayBookedTickets(state) {
        if (!bookedTicketsVirtualizer) {
            const container = document.getElementById('bookedTicketsGrid');
            if (container) bookedTicketsVirtualizer = new BookedTicketsVirtualizer(container);
        }

        const bookedTickets = state.bookedTickets || [];
        const availableTickets = state.availableTickets || [];
        const gameHasStarted = state.calledNumbers && state.calledNumbers.length > 0;

        // --- AUTO-LOAD PRE-SELECTED TICKETS ON GAME START ---
        if (gameHasStarted && !preSelectAutoLoaded) {
            preSelectAutoLoaded = true;
            if (preSelectedTicketIds.size > 0) {
                // Convert pre-selections into pins
                preSelectedTicketIds.forEach(id => pinnedTicketIds.add(String(id)));
                updatePinnedUI();
            }
        }
        // Reset auto-load tracker if game resets
        if (!gameHasStarted && preSelectAutoLoaded) {
            preSelectAutoLoaded = false;
        }

        const searchInput = document.getElementById('ticketSearchInput');

        let ticketsToShow = [];
        let emptyMessage = "No tickets found";

        // Separate modes based on Game State
        if (gameHasStarted) {
            // ===== LIVE GAME: Sticky/Pinned Search Mode =====
            // Only show tickets that were explicitly pinned via search button / Enter
            const pinnedSet = new Set(Array.from(pinnedTicketIds).map(String));

            // Show all pinned tickets
            ticketsToShow = bookedTickets.filter(t => pinnedSet.has(String(t.id)));

            if (ticketsToShow.length === 0) {
                emptyMessage = `
                <div style="text-align: center; padding: 40px 20px; background: rgba(0,0,0,0.2); border-radius: 16px; border: 1px dashed rgba(255,255,255,0.1); font-style: normal;">
                    <div style="font-size: 3rem; margin-bottom: 20px; filter: drop-shadow(0 0 10px var(--theme-accent-glow));">🎫</div>
                    <div style="font-size: 1.2rem; color: var(--theme-accent-secondary); font-weight: 700; margin-bottom: 12px; letter-spacing: 1px; text-transform: uppercase;">Game in Progress</div>
                    <p style="color: var(--theme-text-secondary); max-width: 320px; margin: 0 auto; line-height: 1.6; font-size: 0.95rem; opacity: 0.9;">
                        Enter your <strong>Ticket Number(s)</strong> above and tap the search icon to track live marking.<br>
                        <small style="opacity:0.7;">Tickets will stay pinned until you remove them.</small>
                    </p>
                </div>`.trim();
            }
        } else {
            // ===== PRE-GAME: Show all tickets =====
            const pinnedSet = new Set(Array.from(pinnedTicketIds).map(String));
            const orderedPinnedIds = Array.from(pinnedTicketIds).map(String).reverse();

            const pinnedTickets = [];
            const unpinnedTickets = [];

            let eligibleTickets = [...bookedTickets, ...availableTickets];
            eligibleTickets.forEach(t => {
                const tid = String(t.id);
                if (pinnedSet.has(tid)) {
                    pinnedTickets.push(t);
                } else {
                    unpinnedTickets.push(t);
                }
            });

            // Sort pinned by reverse-chronological order of pinning (newest first)
            pinnedTickets.sort((a, b) => {
                return orderedPinnedIds.indexOf(String(a.id)) - orderedPinnedIds.indexOf(String(b.id));
            });

            // Sort unpinned naturally by ID
            unpinnedTickets.sort((a, b) => {
                const numA = parseInt(a.id.replace(/\D/g, '')) || 0;
                const numB = parseInt(b.id.replace(/\D/g, '')) || 0;
                return numA - numB;
            });

            ticketsToShow = [...pinnedTickets, ...unpinnedTickets];
            if (ticketsToShow.length === 0) {
                emptyMessage = "No tickets available yet.";
            }
        }

        updatePinnedUI();

        if (bookedTicketsVirtualizer) {
            bookedTicketsVirtualizer.setData(ticketsToShow, state.calledNumbers || [], emptyMessage);
        }
    }

    class BookedTicketsVirtualizer {
        constructor(container) {
            this.container = container;
            this.allTickets = [];
            this.calledNumbers = [];
            this.emptyMessage = 'No tickets found';
            this.visibleTickets = new Map(); // id -> element
            this.observer = new IntersectionObserver(this.handleIntersect.bind(this), {
                root: null, // viewport
                rootMargin: '800px', // Balanced pre-render
                threshold: 0
            });
            this.container.style.minHeight = '100px';
        }

        setData(tickets, calledNumbers, emptyMessage = "No tickets found") {
            this.allTickets = tickets;
            this.calledNumbers = calledNumbers;
            this.emptyMessage = emptyMessage;
            this.render();
        }

        render() {
            if (this.allTickets.length === 0) {
                // FIXED: Cleanup observers and map when clearing DOM
                this.visibleTickets.forEach(el => this.observer.unobserve(el));
                this.visibleTickets.clear();

                this.container.innerHTML = `<div class="no-ticket-msg">${this.emptyMessage}</div>`;
                return;
            }

            // FIXED: Remove error message if present before rendering grid
            if (this.container.querySelector('.no-ticket-msg')) {
                this.container.innerHTML = '';
            }

            // If it's a fresh render or search changed
            const currentIds = new Set(this.allTickets.map(t => t.id));

            // Clean up old ones not in current set
            for (const [id, el] of this.visibleTickets.entries()) {
                if (!currentIds.has(id)) {
                    this.observer.unobserve(el);
                    el.remove();
                    this.visibleTickets.delete(id);
                }
            }

            // Batch place/create elements in correct order
            const fragment = document.createDocumentFragment();
            this.allTickets.forEach((ticket, index) => {
                let el = this.visibleTickets.get(ticket.id);
                if (!el) {
                    el = document.createElement('div');
                    el.className = 'booked-ticket-card';
                    el.dataset.id = ticket.id;
                    el.style.minHeight = '180px'; // Approx height

                    // OPTIMIZATION: Render first 30 tickets IMMEDIATELY upon creation.
                    if (index < 30) {
                        this.renderTicketContent(el, ticket);
                    } else {
                        el.classList.add('loading');
                        this.observer.observe(el);
                    }

                    this.visibleTickets.set(ticket.id, el);
                } else {
                    // Update existing content
                    if (!el.classList.contains('loading')) {
                        this.updateTicketContent(el, ticket);
                    }
                }
                fragment.appendChild(el);
            });

            this.container.appendChild(fragment);
        }

        handleIntersect(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const ticketId = el.dataset.id;
                    const ticket = this.allTickets.find(t => String(t.id) === String(ticketId));
                    if (ticket && el.classList.contains('loading')) {
                        this.renderTicketContent(el, ticket);
                    }
                }
            });
        }

        renderTicketContent(card, ticket) {
            card.classList.remove('loading');

            // Logic for Booked vs Available
            const isBooked = ticket.booked;
            const statusColor = isBooked ? 'var(--theme-accent-secondary)' : 'var(--theme-text-secondary)';
            const statusLabel = isBooked ? (ticket.bookedBy || 'Unknown') : 'Available';
            const statusStyle = isBooked ? 'font-weight: bold;' : 'font-style: italic; opacity: 0.7;';

            // Add status class for styling hooks
            card.classList.toggle('status-booked', isBooked);
            card.classList.toggle('status-available', !isBooked);

            // INJECT PRESELECT OR PIN BUTTON based on state
            const isSelected = preSelectedTicketIds.has(String(ticket.id));
            const isGameStarted = this.calledNumbers && this.calledNumbers.length > 0;
            const isPinned = window.GameController && typeof window.GameController.unpinTicket === 'function' ? pinnedTicketIds.has(String(ticket.id)) : false;

            // Apply preselected CSS class natively
            if (isSelected) {
                card.classList.add('preselected-card');
            } else {
                card.classList.remove('preselected-card');
            }

            let badgeHtml = `
                <div class="preselect-btn ${isSelected ? 'selected' : ''}" data-id="${ticket.id}" onclick="togglePreSelect('${ticket.id}', event)" title="Pre-select for tracking">
                    <span class="preselect-check">✓</span>
                </div>
            `;
            // Redundant pinned-remove-btn removed to unify UI/UX with the checkbox

            let html = `
                ${badgeHtml}
                <div class="booked-ticket-header">
                    <div class="booked-ticket-info">
                        <div class="booked-ticket-name" style="color: ${statusColor}; ${statusStyle}">
                            ${statusLabel}
                        </div>
                        <div class="booked-ticket-id">Ticket #${ticket.id}</div>
                    </div>
            `;

            // INJECT BOOK NOW BUTTON
            if (!isBooked && !isBookingCurrentlyClosed) {
                html += `
                    <button class="book-now-btn" onclick="GameController.bookSingleTicket('${ticket.id}')">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.878-.788-1.472-1.761-1.645-2.059-.173-.298-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.462 6.784h-.005c-1.254 0-2.484-.337-3.565-.975l-.255-.151-2.65.695.708-2.584-.166-.264c-.696-1.108-1.063-2.393-1.063-3.714 0-3.844 3.128-6.974 6.983-6.974 1.866 0 3.619.726 4.937 2.046 1.319 1.32 2.044 3.076 2.045 4.943 0 3.844-3.13 6.979-6.984 6.979m6.993-13.965c-1.87-1.87-4.354-2.9-6.999-2.9-5.454 0-9.894 4.44-9.897 9.894 0 1.745.456 3.447 1.322 4.948L1.5 24l5.362-1.406c1.455.79 3.09 1.206 4.767 1.206h.004c5.449 0 9.89-4.439 9.895-9.891 0-2.641-1.028-5.121-2.895-6.988"/>
                        </svg>
                        Book Now
                    </button>
                `;
            }

            html += `
                </div>
                <table class="ticket-table">
            `;

            const numbers = ticket.numbers || [];
            for (let row = 0; row < 3; row++) {
                html += '<tr>';
                const rowData = numbers[row] || [];
                for (let col = 0; col < 9; col++) {
                    const num = rowData[col];
                    if (!num) {
                        html += '<td class="empty"></td>';
                    } else {
                        const isMarked = this.calledNumbers.includes(num);
                        html += `<td class="number ${isMarked ? 'marked' : ''}" data-number="${num}">${num}</td>`;
                    }
                }
                html += '</tr>';
            }

            html += '</table>';
            card.innerHTML = html;
        }

        updateTicketContent(card, ticket) {
            const cells = card.querySelectorAll('td.number');
            const calledSet = new Set(this.calledNumbers);
            cells.forEach(cell => {
                const num = parseInt(cell.dataset.number);
                if (calledSet.has(num)) {
                    cell.classList.add('marked');
                } else {
                    cell.classList.remove('marked');
                }
            });

            // Update pre-selection state
            const isSelected = preSelectedTicketIds.has(String(ticket.id));
            if (isSelected) {
                card.classList.add('preselected-card');
            } else {
                card.classList.remove('preselected-card');
            }
            const btn = card.querySelector('.preselect-btn');
            if (btn) {
                if (isSelected) btn.classList.add('selected');
                else btn.classList.remove('selected');
            }
        }
    }


    function updateGameStatus(state) {
        const statusEl = document.getElementById('gameStatus');
        const gameId = state.gameId || sessionStorage.getItem('currentGameId');
        const countdownPanel = document.getElementById('gameCountdownPanel');
        const countdownTimer = document.getElementById('gameCountdownTimer');

        // Clear existing interval to avoid duplicates (will be restarted if needed)
        if (countdownInterval) {
            clearInterval(countdownInterval);
            countdownInterval = null;
        }

        // COUNTDOWN CHECK
        if (!state.gameActive && state.gameTime && state.gameTime > Date.now()) {
            if (countdownPanel) countdownPanel.style.display = 'block';

            const updateTimer = () => {
                const now = Date.now();
                const diff = state.gameTime - now;

                if (diff <= 0) {
                    clearInterval(countdownInterval);
                    countdownInterval = null;
                    if (countdownPanel) countdownPanel.style.display = 'none';
                    statusEl.textContent = "Starting...";
                    // Check for active via refreshGame() if needed, but Firebase listener handles it
                } else {
                    const hours = Math.floor(diff / (1000 * 60 * 60));
                    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                    if (countdownTimer) {
                        countdownTimer.textContent =
                            `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
                    }
                }
            };

            // Initial call
            updateTimer();
            // Start interval
            countdownInterval = setInterval(updateTimer, 1000);

            statusEl.textContent = "Starting Soon";
            statusEl.className = 'game-status inactive';
            updateBookingStatus(state);
            return; // Exit checking other statuses
        } else {
            if (countdownPanel) countdownPanel.style.display = 'none';
        }

        // Reset celebration tracker if a new game is detected
        if (lastCelebratedGameId && lastCelebratedGameId !== gameId) {
            lastCelebratedGameId = null;
        }

        // --- GAME OVER DETECTION ---
        // REVERT: Respect user configuration strictly. Do not force implicit prizes.
        // User explicitly requested to match "Active Prizes" set in Agent Panel.

        const totalPrizes = state.selectedPrizes ? state.selectedPrizes.length : 0;

        // Count actual winners (unique prize types won)
        // winners is an array of {prize, ticketId, userName, ...} from getGameState()
        const wonPrizesCount = new Set(state.winners ? state.winners.map(w => w.prize) : []).size;


        const allWinnersFound = totalPrizes > 0 && wonPrizesCount >= totalPrizes;
        const allNumbersCalled = state.calledNumbers && state.calledNumbers.length >= 90;
        const isGameOverVisual = state.gameOver === true || allWinnersFound || allNumbersCalled;

        if (state.gameActive && !isGameOverVisual) {
            statusEl.textContent = 'Game Active';
            statusEl.className = 'game-status active';
        } else if (isGameOverVisual) {
            statusEl.textContent = 'GAME OVER';
            statusEl.className = 'game-status inactive';
            // stopIdleSpin(); // Removed

            // Celebration!
            if (lastCelebratedGameId !== gameId && gameId) {
                lastCelebratedGameId = gameId;
                if (window.AudioManager) {
                    console.log('[GameController] Auto-Game Over detected! Playing Congratulation Sound...');
                    window.AudioManager.playCongratulationSound();
                }
            }
        } else {
            statusEl.textContent = 'Game Not Started';
            statusEl.className = 'game-status inactive';
            // stopIdleSpin(); // Removed
        }

        // Update booking status based on game state
        updateBookingStatus(state);
        
        // Update number panel expand/collapse state
        if (typeof updateNumberPanelCollapse === 'function') {
            updateNumberPanelCollapse(state, isGameOverVisual);
        }
    }

    function updateBookingStatus(state) {
        if (window.updateBookingDashboardStatsFromState) {
            window.updateBookingDashboardStatsFromState(state);
        }

        const ctaSection = document.getElementById('bookingCTA');
        const ctaButton = document.getElementById('ctaButton');
        const ctaTitle = document.getElementById('ctaTitle');
        const ctaText = document.getElementById('ctaText');
        const ctaIcon = document.getElementById('ctaIcon');
        const ctaSubtitle = document.getElementById('ctaSubtitle');

        if (!ctaSection || !ctaButton) return;

        // Check both gameActive AND bookingClosed flags
        const isBookingClosed = state.gameActive || state.bookingClosed;
        isBookingCurrentlyClosed = isBookingClosed;

        if (isBookingClosed) {
            // STATE 2: Booking Closed (Game Active OR Manually Closed)
            ctaSection.classList.add('closed');
            ctaButton.classList.add('booking-closed');
            ctaButton.removeAttribute('href');

            if (state.gameActive) {
                ctaTitle.textContent = 'Game In Progress';
                ctaText.textContent = 'Current game is active. Booking is temporarily closed.';
                ctaButton.innerHTML = '<span id="ctaIcon">🔒</span> Booking Closed - Game In Progress';
                ctaSubtitle.textContent = 'Booking will reopen when a new game is created';
            } else {
                // Booking manually closed by agent
                ctaTitle.textContent = 'Booking Closed';
                ctaText.textContent = 'Ticket booking has been closed by the admin.';
                ctaButton.innerHTML = '<span id="ctaIcon">🔒</span> Booking Closed';
                ctaSubtitle.textContent = 'Please wait for the admin to reopen booking';
            }
            ctaSubtitle.style.opacity = '1';
        } else {
            // STATE 1/3: Available (Before Game Starts or New Game Created)
            ctaSection.classList.remove('closed');
            ctaButton.classList.remove('booking-closed');
            ctaButton.setAttribute('href', 'select-ticket2.html');

            ctaTitle.textContent = 'Ready to Play?';
            ctaText.textContent = 'Select your lucky ticket and join the game!';
            ctaButton.innerHTML = '<span id="ctaIcon">✨</span> Check Available Tickets';
            ctaSubtitle.textContent = '';
            ctaSubtitle.style.opacity = '0';
        }
    }

    function updateWinnerCount(state) {
        const display = document.getElementById('winnerCountValue');
        if (!display) return;

        // Get total prizes from the game's selectedPrizes array
        // Respecting User Config strictly
        let effectivePrizes = new Set(state.selectedPrizes || []);
        const totalPrizes = effectivePrizes.size;

        // Calculate unique won prizes from winners array
        const wonPrizes = new Set();
        if (state.winners && Array.isArray(state.winners)) {
            state.winners.forEach(w => {
                // Only count winners that correspond to ACTIVE prizes
                if (effectivePrizes.has(w.prize)) {
                    wonPrizes.add(w.prize);
                }
            });
        }

        const claimedPrizes = wonPrizes.size;

        display.textContent = `${claimedPrizes}/${totalPrizes}`;

        display.textContent = `${claimedPrizes}/${totalPrizes}`;
    }


    // Removed displayActivePrizes for performance and clean UI

    // ========== WINNER NOTIFICATION QUEUE ==========
    const notificationQueue = [];
    let isProcessingNotification = false;

    function displayWinners(state) {
        const list = document.getElementById('winnerList');

        if (!state.winners || state.winners.length === 0) {
            list.innerHTML = `
                <li class="no-winners-placeholder">
                    <div class="no-winners-icon">🎉</div>
                    <div class="no-winners-text">Waiting for the first winner...</div>
                </li>`;
            const countBadge = document.getElementById('winnerPanelCountBadge');
            if (countBadge) countBadge.style.display = 'none';
            isFirstLoad = false;
            return;
        }

        const winnersByPrize = {};
        const newWinnersByPrize = {};

        state.winners.forEach(winner => {
            const uniqueId = `${winner.prize}-${winner.ticketId}`;
            if (!winnersByPrize[winner.prize]) winnersByPrize[winner.prize] = [];
            winnersByPrize[winner.prize].push(winner);

            if (!seenWinnerIds.has(uniqueId)) {
                seenWinnerIds.add(uniqueId);
                if (!isFirstLoad) {
                    if (!newWinnersByPrize[winner.prize]) newWinnersByPrize[winner.prize] = [];
                    newWinnersByPrize[winner.prize].push(winner);
                }
            }
        });

        // Sort entries by priority
        const PRIZE_PRIORITY = {
            'First Full House': 1, 'Second Full House': 2, 'Third Full House': 3, 'Fourth Full House': 4, 'Fifth Full House': 5,
            'Full Sheet': 6, 'Half Sheet': 7,
            'Top Line': 8, 'Middle Line': 9, 'Bottom Line': 10,
            'Star': 11, 'Early Five': 12, 'Early Seven': 13
        };

        const fragment = document.createDocumentFragment();
        const sortedEntries = Object.entries(winnersByPrize).sort((a, b) => {
            const priorityA = PRIZE_PRIORITY[a[0]] || 99;
            const priorityB = PRIZE_PRIORITY[b[0]] || 99;
            return priorityA - priorityB;
        });

        // Set total winners count
        const totalWinnersCount = state.winners.length;
        const countBadge = document.getElementById('winnerPanelCountBadge');
        if (countBadge) {
            countBadge.textContent = `${totalWinnersCount} Winner${totalWinnersCount > 1 ? 's' : ''}`;
            countBadge.style.display = 'inline-block';
        }

        sortedEntries.forEach(([prize, winners]) => {
            const isFullHouse = prize.includes('Full House');
            const cardLi = document.createElement('li');
            cardLi.className = `winner-card ${isFullHouse ? 'prize-highlight' : ''}`;
            
            // Generate initials for avatar helper
            const getInitials = (name) => {
                return name.trim().charAt(0).toUpperCase();
            };

            // Icon for prize
            let prizeIcon = '🏆';
            if (prize.includes('Full Sheet')) prizeIcon = '👑';
            else if (prize.includes('Half Sheet')) prizeIcon = '✨';
            else if (prize.includes('Line')) prizeIcon = '⚡';
            else if (prize.includes('Star')) prizeIcon = '⭐';
            else if (prize.includes('Early')) prizeIcon = '🎯';

            let headerHtml = `
                <div class="winner-card-header">
                    <div class="winner-card-title">
                        <span class="winner-card-title-icon">${prizeIcon}</span>
                        <span>${prize}</span>
                    </div>
                    <span class="winner-card-badge">${winners.length} won</span>
                </div>
            `;

            let rowsHtml = '<div class="winner-rows-container">';
            winners.forEach(w => {
                const displayName = w.userName || w.bookedBy || 'Unknown';
                const ticketId = w.ticketId;
                const avatarChar = getInitials(displayName);

                // Build tickets display pills
                let ticketsDisplay = '';
                if (w.relatedTickets && w.relatedTickets.length > 0) {
                    w.relatedTickets.forEach(tid => {
                        const isMain = tid === ticketId;
                        ticketsDisplay += `
                            <span class="winner-ticket-pill ${isMain ? 'main-winning-ticket' : ''}">
                                🎟️ ${tid}
                            </span>`;
                    });
                } else {
                    ticketsDisplay = `
                        <span class="winner-ticket-pill main-winning-ticket">
                            🎟️ ${ticketId}
                        </span>`;
                }

                // Row content
                rowsHtml += `
                    <div class="winner-row" data-winner-name="${displayName.toLowerCase()}" data-winner-tickets="${(w.relatedTickets ? w.relatedTickets.join(',') : ticketId).toLowerCase()}">
                        <div class="winner-info-left">
                            <div class="winner-avatar">${avatarChar}</div>
                            <div class="winner-details">
                                <span class="winner-name">${displayName}</span>
                                <div class="winner-tickets-list">${ticketsDisplay}</div>
                            </div>
                        </div>
                        <div class="winner-row-action">
                            <button class="winner-action-view-btn" onclick="GameController.showTicketDetails('${ticketId}', ${w.relatedTickets ? `'${w.relatedTickets.join(',')}'` : 'null'})">
                                <span>View</span>
                                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                `;
            });
            rowsHtml += '</div>';

            cardLi.innerHTML = headerHtml + rowsHtml;
            fragment.appendChild(cardLi);
        });

        list.innerHTML = '';
        list.appendChild(fragment);

        isFirstLoad = false;

        // Re-apply search filtering if there is a search term in the input
        filterWinnersList();

        Object.entries(newWinnersByPrize).forEach(([prize, winners]) => {
            queueWinnerNotification({ prize, winners });
        });
    }

    function filterWinnersList() {
        const searchInput = document.getElementById('winnerSearchInput');
        if (!searchInput) return;

        const query = searchInput.value.toLowerCase().trim();
        const rows = document.querySelectorAll('.winner-row');
        const cards = document.querySelectorAll('.winner-card');
        const clearBtn = document.getElementById('winnerSearchClearBtn');

        if (clearBtn) {
            clearBtn.style.display = query.length > 0 ? 'block' : 'none';
        }

        if (query === '') {
            rows.forEach(row => row.style.display = 'flex');
            cards.forEach(card => card.style.display = 'block');
            return;
        }

        cards.forEach(card => {
            const cardRows = card.querySelectorAll('.winner-row');
            let visibleRowsInCard = 0;

            cardRows.forEach(row => {
                const name = row.getAttribute('data-winner-name') || '';
                const tickets = row.getAttribute('data-winner-tickets') || '';

                if (name.includes(query) || tickets.includes(query)) {
                    row.style.display = 'flex';
                    visibleRowsInCard++;
                } else {
                    row.style.display = 'none';
                }
            });

            if (visibleRowsInCard > 0) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    }

    function setupWinnerSearch() {
        const searchInput = document.getElementById('winnerSearchInput');
        if (!searchInput) return;

        searchInput.addEventListener('input', () => {
            filterWinnersList();
        });
    }

    function queueWinnerNotification(winner) {
        console.log('[GameController2] Queuing notification:', winner.prize, 'Queue length before:', notificationQueue.length, 'isProcessing:', isProcessingNotification);
        notificationQueue.push(winner);
        // Start processing if not already doing so
        if (!isProcessingNotification) {
            console.log('[GameController2] Starting queue processing...');
            processNextNotification();
        } else {
            console.log('[GameController2] Already processing, added to queue. New length:', notificationQueue.length);
        }
    }

    function processNextNotification() {
        console.log('[GameController2] processNextNotification called. Queue length:', notificationQueue.length);
        if (notificationQueue.length === 0) {
            console.log('[GameController2] Queue empty, stopping processing');
            isProcessingNotification = false;
            return;
        }

        isProcessingNotification = true;
        const winner = notificationQueue.shift();
        console.log('[GameController2] Showing notification for:', winner.prize, 'Remaining in queue:', notificationQueue.length);
        showWinnerNotification(winner);
    }

    function showWinnerNotification(winnerData) {
        isWinnerNotificationActive = true;

        // 0. Stop Wheel Sound first
        if (window.AudioManager) {
            window.AudioManager.stopWheelSound();
        }

        // 1. Show Modal FIRST (ensures popup is visible)
        const modal = document.getElementById('winnerModal');
        const content = document.getElementById('winnerModalContent');
        const modalTitle = modal.querySelector('h2');

        if (!modal || !content) {
            console.error('Winner modal elements not found!');
            isWinnerNotificationActive = false;
            processNextNotification();
            return;
        }

        // Handle new grouped format: { prize, winners: [...] }
        const prize = winnerData.prize;
        const winners = winnerData.winners || [winnerData]; // Fallback for old format

        // Update title based on number of winners
        if (modalTitle) {
            modalTitle.textContent = winners.length > 1 ? '🎉 NEW WINNERS! 🎉' : '🎉 NEW WINNER! 🎉';
        }

        // Build content for single or multiple winners
        const displayPrize = PRIZE_DISPLAY_NAMES[prize] || prize;
        let contentHtml = `<div style="margin: 20px 0; font-size: 1.5rem; color: #FFD21C; font-weight: bold;">${displayPrize}</div>`;

        if (winners.length === 1) {
            // Single winner
            const w = winners[0];
            let ticketSection = '';

            if (w.relatedTickets && w.relatedTickets.length > 0) {
                ticketSection = `<div style="margin-top: 10px; background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px;">`;
                w.relatedTickets.forEach(tid => {
                    const isMain = tid === w.ticketId;
                    const color = isMain ? '#5D4E37' : '#8B7355'; // specific colors for v2
                    const weight = isMain ? 'bold' : 'normal';
                    ticketSection += `<div style="color: ${color}; font-weight: ${weight}; font-size: 1rem; margin-bottom: 2px;">${tid}</div>`;
                });
                ticketSection += `</div>`;
            } else {
                ticketSection = `<div style="font-size: 1rem; color: #8B7355;">Ticket #${w.ticketId}</div>`;
            }

            contentHtml += `
                <div style="font-size: 1.2rem; margin-bottom: 5px;">Winner: <span style="color: #5D4E37; font-weight: bold;">${w.userName}</span></div>
                ${ticketSection}
            `;
        } else {
            // Multiple winners
            contentHtml += `<div style="font-size: 1rem; color: #8B7355; margin-bottom: 10px;">${winners.length} tickets won simultaneously!</div>`;
            winners.forEach(winner => {
                let ticketSection = '';
                if (winner.relatedTickets && winner.relatedTickets.length > 0) {
                    ticketSection = `<div style="margin-top: 4px; border-top: 1px dashed rgba(93, 78, 55, 0.2); padding-top: 4px;">`;
                    winner.relatedTickets.forEach(tid => {
                        const isMain = tid === winner.ticketId;
                        ticketSection += `<span style="display:block; font-size: 0.85rem; color: ${isMain ? '#5D4E37' : '#8B7355'};">${tid}</span>`;
                    });
                    ticketSection += `</div>`;
                } else {
                    ticketSection = `<span style="color: #8B7355; font-size: 0.9rem;"> - Ticket #${winner.ticketId}</span>`;
                }

                contentHtml += `
                    <div style="font-size: 1.1rem; margin: 8px 0; padding: 8px 12px; background: rgba(255, 210, 28, 0.1); border-radius: 8px; border-left: 3px solid #FFD21C; text-align: left;">
                        <span style="color: #5D4E37; font-weight: bold;">${winner.userName}</span>
                        ${ticketSection}
                    </div>
                `;
            });
        }

        content.innerHTML = contentHtml;

        modal.classList.remove('hidden');

        // 2. Restart loading bar animation
        const barContainer = modal.querySelector('.loading-bar-container');
        if (barContainer) {
            const oldBar = barContainer.querySelector('.loading-bar');
            if (oldBar) {
                const newBar = oldBar.cloneNode(true);
                barContainer.replaceChild(newBar, oldBar);
            }
        }

        // 3. Play sound AFTER modal is visible (with slight delay for sync)
        setTimeout(() => {
            if (window.AudioManager && window.AudioManager.isEnabled()) {
                window.AudioManager.playWinnerSound();
            }
        }, 100); // 100ms delay ensures modal animation starts first

        // 4. Auto-hide after 5 seconds and process next in queue
        if (notificationTimeout) clearTimeout(notificationTimeout);
        notificationTimeout = setTimeout(() => {
            modal.classList.add('hidden');
            isWinnerNotificationActive = false;

            // CRITICAL: Reset processing flag BEFORE checking queue
            // This ensures new winners can trigger notifications even if queue was empty
            isProcessingNotification = false;
            console.log('[GameController2] Notification timeout complete. Queue length:', notificationQueue.length);

            // Process next notification in queue (if any)
            // Small delay before next notification for better UX
            setTimeout(() => {
                if (notificationQueue.length > 0) {
                    console.log('[GameController2] Processing next notification from queue');
                    processNextNotification();
                } else {
                    console.log('[GameController2] Queue empty, restarting wheel sound if spinning');
                    // Only restart wheel sound if no more notifications pending
                    const wheelSvg = document.getElementById('wheelSvg');
                    if (wheelSvg && wheelSvg.classList.contains('spinning') && window.AudioManager) {
                        window.AudioManager.playWheelSound();
                    }
                }
            }, 300);
        }, 5000);
    }

    function closeWinnerModal() {
        const modal = document.getElementById('winnerModal');
        if (modal) {
            modal.classList.add('hidden');
        }

        // Clear the auto-hide timeout since modal was closed manually
        if (notificationTimeout) {
            clearTimeout(notificationTimeout);
            notificationTimeout = null;
        }

        isWinnerNotificationActive = false;

        // CRITICAL: Reset processing flag when modal is manually closed
        isProcessingNotification = false;

        // Process next notification in queue if any
        setTimeout(() => {
            if (notificationQueue.length > 0) {
                processNextNotification();
            } else {
                // Restart wheel sound if wheel is spinning
                const wheelSvg = document.getElementById('wheelSvg');
                if (wheelSvg && wheelSvg.classList.contains('spinning') && window.AudioManager) {
                    window.AudioManager.playWheelSound();
                }
            }
        }, 300);
    }

    // ========== TICKET VIEW ==========

    function closeTicketViewModal() {
        const modal = document.getElementById('ticketViewModal');
        if (modal) modal.classList.add('hidden');
    }

    async function showTicketDetails(ticketId, relatedIdsString = null) {
        const modal = document.getElementById('ticketViewModal');
        const content = document.getElementById('ticketViewContent');

        if (!modal || !content) {
            console.warn('TicketViewModal not found in DOM');
            return;
        }

        modal.classList.remove('hidden');
        content.innerHTML = '<p style="text-align:center; padding: 20px;">Loading ticket data...</p>';

        try {
            const gameId = await TambolaGame2.getCurrentGameId();
            if (!gameId) throw new Error('No active game found');

            // Determine if we need to show multiple tickets
            let ticketIds = [ticketId];
            if (relatedIdsString) {
                ticketIds = relatedIdsString.split(',');
            }

            // Fetch Called Numbers for dynamic marking
            const calledSnap = await database.ref(`games2/${gameId}/calledNumbers`).once('value');
            const calledNumbers = calledSnap.val() || [];

            // Fetch all tickets in parallel
            const ticketPromises = ticketIds.map(async (tid) => {
                // Try booked first
                const bookedRef = database.ref(`tickets/${gameId}/booked/${tid}`);
                let snap = await bookedRef.once('value');
                let ticket = snap.val();

                if (!ticket) {
                    const availRef = database.ref(`tickets/${gameId}/available/${tid}`);
                    snap = await availRef.once('value');
                    ticket = snap.val();
                }
                return ticket;
            });

            const tickets = (await Promise.all(ticketPromises)).filter(t => t !== null);

            if (tickets.length === 0) {
                content.innerHTML = '<p style="text-align:center; color:#ff4c4c; padding: 20px;">Ticket(s) not found in current game.</p>';
                return;
            }

            // Render Header
            let html = `
                <div style="text-align:center; margin-bottom: 20px;">
                    <h3 style="color: var(--theme-accent); font-size: 1.5em; margin-bottom: 5px;">
                        ${tickets.length > 1 ? 'Sheet View' : 'Ticket #' + tickets[0].id}
                    </h3>
                    <p style="color: var(--theme-text-secondary); font-size: 0.9em;">
                        ${tickets[0].booked ? 'Winner: <span style="color:var(--theme-text-primary)">' + (tickets[0].bookedBy || tickets[0].userName) + '</span>' : 'Status: Available'}
                    </p>
                </div>
                <div class="ticket-container" style="display: flex; flex-direction: column; gap: 20px; align-items: center; max-height: 70vh; overflow-y: auto; padding: 10px;">
            `;

            // Render each ticket
            tickets.forEach(ticket => {
                html += `
                    <div style="width: 100%; border-bottom: 1px dashed rgba(255,255,255,0.1); padding-bottom: 15px; text-align: center;">
                        <div style="font-weight: bold; margin-bottom: 8px; color: var(--theme-accent-secondary);">Ticket #${ticket.id}</div>
                        <table class="ticket-table" style="border-collapse: separate; border-spacing: 2px; margin: 0 auto;">
                `;

                for (let row = 0; row < 3; row++) {
                    html += '<tr>';
                    for (let col = 0; col < 9; col++) {
                        const num = ticket.numbers[row][col];
                        const isMarked = num && calledNumbers.includes(num);

                        let cellStyle = 'width: 32px; height: 32px; text-align: center; border: 1px solid var(--theme-panel-border); border-radius: 4px; font-weight: bold; font-size: 13px;';

                        if (num) {
                            if (isMarked) {
                                cellStyle += 'background: var(--theme-marked-bg); color: var(--theme-marked-text); border-color: var(--theme-accent);';
                            } else {
                                cellStyle += 'background: var(--theme-panel-bg); color: var(--theme-text-primary);';
                            }
                        } else {
                            cellStyle += 'background: transparent; border: none;';
                        }

                        html += `<td style="${cellStyle}">${num || ''}</td>`;
                    }
                    html += '</tr>';
                }
                html += `
                        </table>
                    </div>
                `;
            });

            html += `
                </div>
                <div style="text-align: center; margin-top: 20px;">
                    <button class="cta-button" onclick="GameController.closeTicketViewModal()" style="padding: 10px 24px; font-size: 14px; min-height: unset;">Close</button>
                </div>
            `;

            content.innerHTML = html;

        } catch (e) {
            console.error('Error showing ticket details:', e);
            content.innerHTML = '<p style="text-align:center; color:#ff4c4c; padding: 20px;">Error loading ticket details.</p>';
        }
    }
    async function refreshGame(options = {}) {
        // Handle flexible arguments (boolean for backward compat, object for control)
        const isHydration = typeof options === 'boolean' ? options : (options.isHydration || false);
        // Default to fetching tickets unless explicitly disabled
        const fetchTickets = typeof options === 'object' ? (options.fetchTickets !== false) : true;

        if (isUpdatePending && !isHydration) return;
        if (!isHydration) isUpdatePending = true;

        const gameId = sessionStorage.getItem('currentGameId2');

        // HYDRATION: If this is the initial call, show cached data FIRST
        if (isHydration && gameId) {
            const cached = TambolaGame2.getCachedState(gameId);
            if (cached) {
                console.log('[GameController2] Hydrating from cache...');
                applyStateToUI(cached);
                cachedState = cached;
            }
        }

        if (isHydration) return; // Only hydrate, don't fetch yet

        requestAnimationFrame(async () => {
            try {
                // OPTIMIZATION: Pass fetchTickets flag to avoid huge downloads during game
                const state = await TambolaGame2.getGameState(fetchTickets);
                cachedState = state;
                applyStateToUI(state);
            } finally {
                isUpdatePending = false;
            }
        });
    }

    function applyStateToUI(state) {
        updateGameStatus(state);
        updateNumberPanel(state);
        updateWinnerCount(state);
        displayWinners(state);
        displayBookedTickets(state);

        // Ensure theme is applied from state (authority)
        if (state.settings && state.settings.theme) {
            applyTheme(state.settings.theme);
        }
    }

    // ========== PUBLIC API ==========

    return {
        initGamePage: init,
        closeWinnerModal,
        showTicketDetails,
        closeTicketViewModal,
        applyTheme,
        pinSearchResults,
        unpinTicket,
        clearAllPinned,
        togglePreSelect: window.togglePreSelect,
        bookSingleTicket: (ticketId, event) => {
            if (event) {
                if (typeof event.preventDefault === 'function') event.preventDefault();
                if (typeof event.stopPropagation === 'function') event.stopPropagation();
            }
            if (isBookingCurrentlyClosed) {
                alert("Booking is currently closed.");
                return;
            }
            const adminNumber = window.GameController?.getAdminContactNumber?.() || window.adminContactNumber || '916009594037';
            if (!adminNumber) {
                alert("Admin contact number is not available right now. Please try again later.");
                return;
            }
            const cleanId = String(ticketId).replace(/^TN-/i, '');
            const rawMessage = `I want to book TN - ${cleanId}`;
            const encodedMessage = encodeURIComponent(rawMessage);
            const cleanPhone = String(adminNumber).replace(/\D/g, '');

            const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
            window.open(whatsappUrl, '_blank');
        }
    };
})();

// Make it globally available
window.GameController = GameController;
