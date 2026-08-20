/**
 * Agent Controller 2.0 - Handles all UI logic for the agent page
 * Separates concerns: UI updates, event handling, and display logic
 */

const AgentController = (() => {
    // Private variables
    let autoCallTimer = null;
    let agentAvailableTickets = [];
    let agentSelectedTicketData = null;
    let currentConfirmCallback = null;
    let lastRenderedTicketCount = 0;
    let lastRenderedGameId = null;
    let isUpdatePending = false;
    let agentTicketsVirtualizer = null;
    let activeGameId = null; // Shared game ID for all functions

    // Time interval for number calling (in seconds)
    let currentTimeInterval = 7; // Default 7 seconds
    const FIXED_OVERHEAD = 3; // 1s initial delay + ~2s for reveal/animations

    // ========== THEME CONFIGURATION ==========
    const THEME_CONFIG = [
        { id: 'luxury-silk', name: 'Luxury Silk', file: 'theme-luxury-silk.jpeg' },
        { id: 'zen-serenity', name: 'Zen Serenity', file: 'theme-zen-serenity.jpeg' },
        { id: 'deep-ocean', name: 'Deep Ocean', file: 'theme-deep-ocean.jpeg' },
        { id: 'cotton-candy', name: 'Cotton Candy', file: 'theme-cotton-candy.jpeg' },
        { id: 'tropical-sun', name: 'Tropical Sun', file: 'theme-tropical-sun.jpeg' },
        { id: 'amber-bokeh', name: 'Amber Bokeh', file: 'theme-amber-bokeh.jpg' },
        { id: 'neon-cubes', name: 'Neon Cubes', file: 'theme-neon-cubes.jpeg' },
        { id: 'green-hills', name: 'Green Hills', file: 'theme-green-hills.jpeg' },
        { id: 'emerald-mist', name: 'Emerald Mist', file: 'theme-emerald-mist.jpeg' },
        { id: 'urban-night', name: 'Urban Night', file: 'theme-urban-night.jpeg' },
        { id: 'luxury-dark', name: 'Luxury Dark', file: 'theme-luxury-dark.jpg' },
        { id: 'sunrise-pastel', name: 'Sunrise Pastel', file: 'theme-sunrise-pastel.jpeg' }
    ];
    let currentThemeId = 'luxury-silk'; // Default

    // ========== LOGIN/LOGOUT (FIREBASE AUTH) ==========

    async function handleLogin() {
        console.log('handleLogin called');
        const emailEl = document.getElementById('loginEmail');
        const passwordEl = document.getElementById('loginPassword');

        const email = emailEl ? emailEl.value.trim() : 'ganggang@001.com';
        const password = passwordEl ? passwordEl.value.trim() : '';

        if (!email || !password) {
            alert('Please enter both email and password');
            return;
        }

        try {
            // Attempt Firebase Auth sign-in
            if (typeof firebase !== 'undefined' && firebase.auth) {
                const userCredential = await firebase.auth().signInWithEmailAndPassword(email, password);
                console.log('🔥 Firebase Auth Success:', userCredential.user.email);

                localStorage.setItem('agentLoggedIn', 'true');
                localStorage.setItem('agentEmail', userCredential.user.email);
                localStorage.setItem('agentId', userCredential.user.uid);

                document.getElementById('loginModal').classList.add('hidden');
                document.getElementById('agentContent').style.display = 'block';
                initAgentPanel();
                return;
            }

            // Fallback to TambolaGame2.login if Firebase Auth is not loaded
            const success = await TambolaGame2.login(password);
            if (success) {
                document.getElementById('loginModal').classList.add('hidden');
                document.getElementById('agentContent').style.display = 'block';
                initAgentPanel();
            } else {
                alert('Invalid login credentials!');
            }
        } catch (e) {
            console.error('Error in handleLogin:', e);
            alert('Login error: ' + (e.message || 'Authentication failed'));
        }
    }

    function handleLogout() {
        stopAutoCalling();
        if (typeof firebase !== 'undefined' && firebase.auth) {
            firebase.auth().signOut().catch(console.error);
        }
        localStorage.removeItem('agentLoggedIn');
        localStorage.removeItem('agentEmail');
        localStorage.removeItem('agentId');
        TambolaGame2.logout();
        location.reload();
    }

    function checkLogin() {
        if (typeof firebase !== 'undefined' && firebase.auth) {
            firebase.auth().onAuthStateChanged((user) => {
                if (user || localStorage.getItem('agentLoggedIn') === 'true') {
                    const modal = document.getElementById('loginModal');
                    const content = document.getElementById('agentContent');
                    if (modal) modal.classList.add('hidden');
                    if (content) content.style.display = 'block';
                    initAgentPanel();
                } else {
                    const modal = document.getElementById('loginModal');
                    const content = document.getElementById('agentContent');
                    if (modal) modal.classList.remove('hidden');
                    if (content) content.style.display = 'none';
                }
            });
        } else if (TambolaGame2.isAgentLoggedIn()) {
            document.getElementById('loginModal').classList.add('hidden');
            document.getElementById('agentContent').style.display = 'block';
            initAgentPanel();
        }
    }

    // ========== INITIALIZATION ==========

    async function initAgentPanel() {
        initPrizeCheckboxes();
        initThemeSelector();
        initTimeIntervalSelector();
        initAdminContactSettings();
        await loadAgentAvailableTickets();
        setupEventListeners();

        // Restore Draft Settings (Create Game Inputs) - Await Firebase fetch
        await restoreDraftSettings();

        // Init logic for agent panel
        // FAST BOOT: Use cached ID
        let gameId = TambolaGame2.getCachedGameId();

        if (gameId) {
            console.log('🚀 Agent Panel Fast Boot:', gameId);
            setupFirebaseListeners(gameId);
            refreshAgentData(); // Fire and forget
            loadAgentAvailableTickets(); // Fire and forget
        }

        // Verify with network
        const verifiedId = await TambolaGame2.getCurrentGameId();

        if (verifiedId && verifiedId !== gameId) {
            console.log('🔄 Agent Panel: Game ID updated from', gameId, 'to', verifiedId);
            setupFirebaseListeners(verifiedId);
            await refreshAgentData();
            await loadAgentAvailableTickets();
        } else if (!gameId && verifiedId) {
            setupFirebaseListeners(verifiedId);
            await refreshAgentData();
            await loadAgentAvailableTickets();
        }

        // Listen for future changes
        database.ref('metadata2/activeGameId').on('value', async (snapshot) => {
            const newGameId = snapshot.val();
            // CHANGE: Prioritize exact match or update if changed. Use module variable 'activeGameId' check
            if (newGameId && newGameId !== activeGameId) {
                // Handle game change dynamically
                console.log('Agent Panel - New Game ID from metadata:', newGameId);
                activeGameId = newGameId;
                setupFirebaseListeners(activeGameId);
                await refreshAgentData();
                await loadAgentAvailableTickets();
            }
        });
    }

    function setupFirebaseListeners(gameId) {
        console.log('Setting up Firebase listeners for game:', gameId);

        database.ref(`games2/${gameId}`).on('value', async (snapshot) => {
            await refreshAgentData();
        });

        database.ref(`tickets/${gameId}`).on('value', async (snapshot) => {
            await refreshAgentData();
            await loadAgentAvailableTickets();
        });

        database.ref(`winners2/${gameId}`).on('value', async (snapshot) => {
            renderModalWinners(snapshot.val() || {});
            await refreshAgentData();
        });
    }

    // ===== REALTIME WINNER MODAL LOGIC =====
    const PRIZE_ORDER_MODAL = [
        'First Full House', 'Second Full House', 'Third Full House',
        'Fourth Full House', 'Fifth Full House',
        'Full Sheet', 'Half Sheet',
        'Top Line', 'Middle Line', 'Bottom Line',
        'Star', 'Early Five', 'Early Seven'
    ];

    function getPrizeChipClass(prize) {
        if (prize.includes('Full House') || prize.includes('Sheet')) return 'prize-fh';
        if (prize.includes('Line') || prize === 'Star') return 'prize-line';
        return 'prize-early';
    }

    function getPrizeIcon(prize) {
        if (prize.includes('Full House')) return '🏆';
        if (prize === 'Full Sheet') return '📚';
        if (prize.includes('Line')) return '✨';
        if (prize.includes('Early')) return '⚡';
        return '🎉';
    }

    function renderModalWinners(winnersData) {
        const list = document.getElementById('modalWinnersList');
        const badge = document.getElementById('modalWinnersCount');
        if (!list || !badge) return;

        // 1. Flatten Data
        const entries = [];
        Object.entries(winnersData).forEach(([prize, data]) => {
            if (!data || data.won !== true) return;
            
            if (data.winners && Array.isArray(data.winners)) {
                // Shared winners
                data.winners.forEach(w => entries.push({ prize, userName: w.userName, ticketId: w.ticketId }));
            } else if (data.ticketId) {
                // Single winner
                entries.push({ prize, userName: data.userName, ticketId: data.ticketId });
            }
        });

        // 2. Sort Hierarchy
        entries.sort((a, b) => {
            const ia = PRIZE_ORDER_MODAL.indexOf(a.prize);
            const ib = PRIZE_ORDER_MODAL.indexOf(b.prize);
            return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });

        // 3. Update DOM
        badge.textContent = entries.length;
        if (entries.length === 0) {
            list.innerHTML = '<div class="modal-winners-empty">No winners yet</div>';
            return;
        }

        list.innerHTML = '';
        entries.forEach(entry => {
            const chipClass = getPrizeChipClass(entry.prize);
            const icon = getPrizeIcon(entry.prize);
            const ticketNum = entry.ticketId ? String(entry.ticketId).replace('TN-', '') : '?';
            
            const chip = document.createElement('div');
            chip.className = `modal-winner-chip ${chipClass}`;
            chip.innerHTML = `
                <span class="modal-winner-chip-icon">${icon}</span>
                <div class="modal-winner-chip-body">
                    <div class="modal-winner-chip-prize">${entry.prize}</div>
                    <div class="modal-winner-chip-name">${entry.userName || 'Unknown'}</div>
                </div>
                <span class="modal-winner-chip-ticket">#${ticketNum}</span>
            `;
            list.appendChild(chip);
        });
    }

    function setupEventListeners() {
        // Agent ticket search
        const searchInput = document.getElementById('agentSearchTicketInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => filterAgentTickets(e.target.value));
        }

        // const dropdown = document.getElementById('agentTicketDropdown');
        // if (dropdown) {
        //     dropdown.addEventListener('change', handleAgentTicketDropdown);
        // }

        // --- DRAFT SETTINGS LISTENERS ---
        const inputsToTrack = ['ticketCount', 'ticketPrice', 'gameStartTime'];
        inputsToTrack.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', saveDraftSettings);
                el.addEventListener('change', saveDraftSettings);
            }
        });
    }

    // ========== PRIZE CONFIGURATION ==========

    function getDefaultPrizeAmount(prize) {
        // Default prize amounts based on type
        const defaults = {
            'Early Five': 20,
            'Early Seven': 20,
            'Top Line': 20,
            'Middle Line': 20,
            'Bottom Line': 20,
            'Corner': 20,
            'Star': 20,
            'First Full House': 50,
            'Second Full House': 40,
            'Third Full House': 30,
            'Fourth Full House': 20,
            'Fifth Full House': 10,
            'Half Sheet': 100,
            'Full Sheet': 200
        };
        return defaults[prize] || 20;
    }

    function validatePrizeHierarchy(changedCheckbox) {
        const prizeName = changedCheckbox.value;
        const isChecked = changedCheckbox.checked;

        // Only enforce for Full House prizes
        if (!prizeName.includes("Full House")) return;

        // Explicit order of Full House prizes
        const fhOrder = [
            'First Full House',
            'Second Full House',
            'Third Full House',
            'Fourth Full House',
            'Fifth Full House'
        ];

        const currentIndex = fhOrder.indexOf(prizeName);
        if (currentIndex === -1) return;

        // Logic 1: If checking a Higher FH (e.g. 5th), force check all Lower FHs (1st-4th)
        if (isChecked) {
            for (let i = 0; i < currentIndex; i++) {
                const lowerPrize = fhOrder[i];
                const div = document.querySelector(`.prize-item[data-prize="${lowerPrize}"]`);
                if (div) {
                    const checkbox = div.querySelector('input[type="checkbox"]');
                    if (checkbox && !checkbox.checked) {
                        checkbox.checked = true;
                    }
                }
            }
        }
        // Logic 2: If unchecking a Lower FH (e.g. 3rd), force uncheck all Higher FHs (4th-5th)
        else {
            for (let i = currentIndex + 1; i < fhOrder.length; i++) {
                const higherPrize = fhOrder[i];
                const div = document.querySelector(`.prize-item[data-prize="${higherPrize}"]`);
                if (div) {
                    const checkbox = div.querySelector('input[type="checkbox"]');
                    if (checkbox && checkbox.checked) {
                        checkbox.checked = false;
                    }
                }
            }
        }
    }

    function toggleAllPrizes(enable) {
        document.querySelectorAll('.prize-item input[type="checkbox"]').forEach(cb => {
            cb.checked = enable;
        });
        syncPrizesToPoster();
        saveDraftSettings();
    }

    function initPrizeCheckboxes() {
        console.log('Initializing Prize Checkboxes...');
        const container = document.getElementById('prizeCheckboxes');
        if (!container) {
            console.error('Prize checkbox container not found!');
            return;
        }

        if (typeof TambolaGame2 === 'undefined' || !TambolaGame2.PRIZE_TYPES) {
            console.error('TambolaGame2 or PRIZE_TYPES not loaded!');
            container.innerHTML = '<p style="color: #ef4444; font-size: 12px;">Error loading game data.</p>';
            return;
        }

        try {
            const prizes = Object.keys(TambolaGame2.PRIZE_TYPES);
            container.innerHTML = '';

            prizes.forEach(prize => {
                const div = document.createElement('div');
                div.className = 'prize-item';
                div.dataset.prize = prize;
                div.style.cssText = 'display: flex; gap: 8px; align-items: center; margin-bottom: 4px;';

                div.innerHTML = `
                    <label style="display: flex; align-items: center; gap: 8px; flex: 1; cursor: pointer;">
                        <input type="checkbox" value="${prize}" 
                            onchange="AgentController.validatePrizeHierarchy(this); AgentController.syncPrizesToPoster(); AgentController.saveDraftSettings()">
                        <span style="font-size: 14px;">${prize}</span>
                    </label>
                    <input type="number" value="${getDefaultPrizeAmount(prize)}" min="0" step="5" 
                        class="prize-amount-input" 
                        style="width: 70px; padding: 4px; border-radius: 4px; border: 1px solid var(--glass-border); background: rgba(0,0,0,0.2); color: white;"
                        onchange="AgentController.syncPrizesToPoster(); AgentController.saveDraftSettings()">
                `;
                container.appendChild(div);
            });

            // Initial sync
            setTimeout(syncPrizesToPoster, 500);
            console.log('Prize checkboxes initialized successfully.');
        } catch (e) {
            console.error('Error in initPrizeCheckboxes:', e);
            container.innerHTML = '<p style="color: #ef4444; font-size: 12px;">Error rendering prizes.</p>';
        }
    }

    function syncPrizesToPoster() {
        const selectedPrizes = [];
        const prizeAmounts = {};

        // Gather all checked prizes and their amounts
        document.querySelectorAll('.prize-item input[type="checkbox"]:checked').forEach(cb => {
            const prizeName = cb.value;
            selectedPrizes.push(prizeName);

            // Find corresponding input in the same container
            const container = cb.closest('.prize-item');
            const amountInput = container.querySelector('.prize-amount-input');
            if (amountInput) {
                prizeAmounts[prizeName] = parseFloat(amountInput.value) || 0;
            }
        });

        // Format for poster-design page consumption
        const posterPrizes = selectedPrizes.map(name => ({
            name: name,
            amount: (prizeAmounts[name] || 0).toLocaleString()
        }));

        // Save to localStorage - poster-design2 reads this on load
        localStorage.setItem('laponlo_game_prizes_v2', JSON.stringify(posterPrizes));
    }

    // ========== DRAFT SETTINGS PERSISTENCE (V2) ==========
    let draftSaveTimer = null;

    function saveDraftSettings() {
        try {
            const countEl = document.getElementById('ticketCount');
            const priceEl = document.getElementById('ticketPrice');
            const timeEl = document.getElementById('gameStartTime');

            const count = countEl ? countEl.value : '';
            const price = priceEl ? priceEl.value : '';

            // Time input removed from create game

            const selectedPrizes = {};
            document.querySelectorAll('.prize-item').forEach(div => {
                const checkbox = div.querySelector('input[type="checkbox"]');
                const amountInput = div.querySelector('.prize-amount-input');
                const prizeName = div.dataset.prize;

                if (checkbox) {
                    selectedPrizes[prizeName] = {
                        checked: checkbox.checked,
                        amount: amountInput ? amountInput.value : 0
                    };
                }
            });

            const draftData = {
                ticketCount: count,
                ticketPrice: price,
                prizes: selectedPrizes,
                lastUpdated: Date.now()
            };

            // 1. Local Storage (Immediate)
            localStorage.setItem('tambola_draft_v2', JSON.stringify(draftData));

            // 2. Firebase (Debounced)
            clearTimeout(draftSaveTimer);
            draftSaveTimer = setTimeout(() => {
                if (database) {
                    database.ref('adminSettings/draft_v2').set(draftData).catch(e =>
                        console.error('Failed to sync draft to Firebase:', e)
                    );
                }
            }, 1000);

        } catch (e) {
            console.error('Failed to save draft settings:', e);
        }
    }

    async function restoreDraftSettings() {
        try {
            let draft = null;

            // 1. Try Firebase first (if online)
            try {
                const snapshot = await database.ref('adminSettings/draft_v2').once('value');
                if (snapshot.exists()) {
                    draft = snapshot.val();
                    console.log('✅ Restored draft from Firebase (V4)');
                    // Update local storage to match
                    localStorage.setItem('tambola_draft_v2', JSON.stringify(draft));
                }
            } catch (fbError) {
                console.warn('Firebase draft fetch failed, falling back to local:', fbError);
            }

            // 2. Fallback to LocalStorage
            if (!draft) {
                const stored = localStorage.getItem('tambola_draft_v2');
                if (stored) {
                    draft = JSON.parse(stored);
                    console.log('⚠️ Restored draft from LocalStorage (V4)');
                }
            }

            if (!draft) {
                console.log('No draft settings found.');
                return;
            }

            // Apply settings
            const countEl = document.getElementById('ticketCount');
            const priceEl = document.getElementById('ticketPrice');
            const timeEl = document.getElementById('gameStartTime');

            if (countEl && draft.ticketCount) countEl.value = draft.ticketCount;
            if (priceEl && draft.ticketPrice) priceEl.value = draft.ticketPrice;
            // gameStartTime ref removed from create game section

            if (draft.prizes) {
                document.querySelectorAll('.prize-item').forEach(div => {
                    const prizeName = div.dataset.prize;
                    const savedPrize = draft.prizes[prizeName];

                    const checkbox = div.querySelector('input[type="checkbox"]');
                    const amountInput = div.querySelector('.prize-amount-input');

                    if (savedPrize && savedPrize.checked !== undefined) {
                        // Respect user's saved preference for all prizes
                        if (checkbox) checkbox.checked = savedPrize.checked;

                        if (amountInput) amountInput.value = savedPrize.amount;
                    } else {
                        // Default: Keep checkbox CHECKED if not explicitly set in draft
                        // This ensures new prizes added to the system are always included
                        if (checkbox) checkbox.checked = true;
                    }
                });
                // Sync to poster after restoring (visual update)
                syncPrizesToPoster();
            }
        } catch (e) {
            console.error('Failed to restore draft settings:', e);
        }
    }

    // ========== THEME SELECTOR ==========
    const LOCKED_THEME_KEY_V2 = 'tambola_locked_theme_v2';

    function initThemeSelector() {
        const container = document.getElementById('themeGrid');
        if (!container) return;

        container.innerHTML = '';

        THEME_CONFIG.forEach(theme => {
            const div = document.createElement('div');
            div.className = 'theme-item';
            div.dataset.themeId = theme.id;
            div.innerHTML = `
                <img src="../assets/themes/${theme.file}" alt="${theme.name}" loading="lazy">
                <span class="theme-name">${theme.name}</span>
            `;
            div.addEventListener('click', () => changeGameTheme(theme.id));
            container.appendChild(div);
        });

        // Load persisted lock state from Firebase
        if (typeof database !== 'undefined') {
            database.ref('adminSettings/v2_lockedTheme').once('value').then(snapshot => {
                const lockedTheme = snapshot.val();
                if (lockedTheme) {
                    localStorage.setItem(LOCKED_THEME_KEY_V2, lockedTheme);
                    console.log('🔒 Restored Locked Theme from Firebase:', lockedTheme);
                } else {
                    // If firebase says not locked, but local says locked, trust firebase (admin override)
                    // Or trust local if offline? Ideally trust Firebase for "clear cache" scenario.
                    // But if user cleared cache, local is empty anyway.
                    // If user manually unlocked on another device, we should probably respect that.
                    // For now, simple restore is safer.
                }
                updateLockInUI();
            });
        }

        // Load current theme from Firebase
        loadCurrentTheme();
        // Reflect lock-in state on UI (initial)
        updateLockInUI();
    }

    async function loadCurrentTheme() {
        const gameId = await TambolaGame2.getCurrentGameId();

        // 1. If Game Exists: Sync
        if (gameId) {
            database.ref(`games2/${gameId}/settings/theme`).on('value', (snapshot) => {
                let themeId = snapshot.val();

                // If no theme set for this game, check for a locked/preferred theme
                if (!themeId) {
                    const lockedTheme = localStorage.getItem(LOCKED_THEME_KEY_V2);
                    const lastPreferred = localStorage.getItem('tambola_agent_last_theme_v2');

                    if (lockedTheme && THEME_CONFIG.find(t => t.id === lockedTheme)) {
                        themeId = lockedTheme;
                        // Auto-apply the locked theme to Firebase for this game
                        database.ref(`games2/${gameId}/settings/theme`).set(lockedTheme);
                    } else if (lastPreferred && THEME_CONFIG.find(t => t.id === lastPreferred)) {
                        themeId = lastPreferred;
                        database.ref(`games2/${gameId}/settings/theme`).set(lastPreferred);
                    } else {
                        themeId = 'luxury-silk';
                    }
                }

                currentThemeId = themeId;
                updateThemeUI(themeId);
            });
        }
        // 2. No Game: Use Local Preference
        else {
            const lockedTheme = localStorage.getItem(LOCKED_THEME_KEY_V2);
            const lastPreferred = localStorage.getItem('tambola_agent_last_theme_v2');

            let themeId = lockedTheme || lastPreferred || 'luxury-silk';

            if (!THEME_CONFIG.find(t => t.id === themeId)) {
                themeId = 'luxury-silk';
            }

            currentThemeId = themeId;
            updateThemeUI(themeId);
        }
    }

    function updateThemeUI(themeId) {
        // Update active state in grid
        document.querySelectorAll('.theme-item').forEach(item => {
            item.classList.toggle('active', item.dataset.themeId === themeId);
        });

        // Update current theme name display
        const theme = THEME_CONFIG.find(t => t.id === themeId);
        const nameEl = document.getElementById('currentThemeName');
        if (nameEl && theme) {
            nameEl.textContent = theme.name;
        }

        // VISUAL LOCK ONLY IF LOCKED BY ADMIN/USER - NOT BY GAME STATE
        const themeGrid = document.getElementById('themeGrid');
        if (themeGrid) {
            if (!localStorage.getItem(LOCKED_THEME_KEY_V2)) {
                themeGrid.style.opacity = '1';
                themeGrid.style.pointerEvents = 'auto';
            }
        }
    }

    async function changeGameTheme(themeId) {
        console.warn('Theme settings are blocked/disabled for Bumper game.');
        return;
    }

    // ========== THEME LOCK-IN ==========

    function lockInTheme() {
        localStorage.setItem(LOCKED_THEME_KEY_V2, currentThemeId);
        // PERSIST TO FIREBASE
        if (typeof database !== 'undefined') {
            database.ref('adminSettings/v2_lockedTheme').set(currentThemeId);
        }
        updateLockInUI();
        console.log('🔒 Theme locked in (V2):', currentThemeId);
    }

    function unlockTheme() {
        localStorage.removeItem(LOCKED_THEME_KEY_V2);
        // REMOVE FROM FIREBASE
        if (typeof database !== 'undefined') {
            database.ref('adminSettings/v2_lockedTheme').remove();
        }
        updateLockInUI();
        console.log('🔓 Theme unlocked (V2)');
    }

    function updateLockInUI() {
        const btn = document.getElementById('lockThemeBtn');
        const status = document.getElementById('lockedThemeStatus');
        const themeGrid = document.getElementById('themeGrid');

        if (!btn) return;

        const lockedId = localStorage.getItem(LOCKED_THEME_KEY_V2);
        if (lockedId) {
            const theme = THEME_CONFIG.find(t => t.id === lockedId);
            const themeName = theme ? theme.name : lockedId;
            btn.textContent = '🔓 Unlock';
            btn.onclick = unlockTheme;
            btn.style.background = 'linear-gradient(135deg, #e17055, #d63031)';
            if (status) {
                status.textContent = `Locked: ${themeName}`;
                status.style.color = 'var(--color-accent-primary)';
            }
            // VISUAL LOCK: Disable grid when locked
            if (themeGrid) {
                themeGrid.style.opacity = '0.5';
                themeGrid.style.pointerEvents = 'none'; // Disable clicks
                console.log('🔒 Theme Grid DISABLED (Locked by User)');
            }
        } else {
            btn.textContent = '🔒 Lock In';
            btn.onclick = lockInTheme;
            btn.style.background = 'linear-gradient(135deg, var(--color-accent-primary), #7c3aed)';
            if (status) {
                status.textContent = '';
            }
            // UNLOCK: Re-enable grid immediately
            if (themeGrid) {
                themeGrid.style.opacity = '1';
                themeGrid.style.pointerEvents = 'auto'; // Enable clicks
                console.log('🔓 Theme Grid ENABLED (Unlocked by User)');

                // DISABLED: Game Active check removed to allow always-changeable themes
                /*
                TambolaGame2.getGameState().then(state => {
                    if (state.gameActive) { ... }
                });
                */
            }
        }
    }

    // ========== AGENT TICKET BOOKING ==========

    // Updated loadAgentAvailableTickets now handled by the Premium UI block below
    // This function body is now redundant but kept as a stub or redirected if called elsewhere.
    // Ideally, we move the Premium UI block's load function to specific place or merge.
    // For now, let's just make this function call the Premium one or be empty/redirected.
    // The previous tool replacement added a NEW 'loadAgentAvailableTickets' inside the Premium block.
    // This old one is now a duplicate declaration which is bad. 
    // Wait, the previous tool ADDED code, existing code remains. 
    // So we have TWO `loadAgentAvailableTickets`.

    // ACTION: Delete this old function completely to avoid conflict.

    // Obsolete functions removed (handleAgentTicketSearch, handleAgentTicketDropdown, showAgentSelectedTicket)

    // ========== AGENT TICKET SELECTION & BOOKING (PREMIUM UI) ==========

    let agentSelectedTickets = new Set();
    let agentSelectionVirtualizer = null;
    let agentCarouselIndex = 0;

    // --- Virtualizer Class for Agent Grid ---
    class AgentSelectionVirtualizer {
        constructor(container) {
            this.container = container;
            this.allTickets = [];
            this.visibleElements = new Map();
            this.observer = new IntersectionObserver(this.handleIntersect.bind(this), {
                root: this.container, // Constrain to scrollable container
                rootMargin: '200px',
                threshold: 0
            });
            this.lastTicketCount = 0;
        }

        setData(tickets) {
            this.allTickets = tickets;
            this.render();
        }

        render() {
            if (this.allTickets.length === 0) {
                this.container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-text-muted);">No tickets available.</p>';
                this.visibleElements.clear();
                return;
            }

            if (this.allTickets.length !== this.lastTicketCount) {
                this.container.innerHTML = '';
                this.visibleElements.clear();
                this.lastTicketCount = this.allTickets.length;

                const fragment = document.createDocumentFragment();
                this.allTickets.forEach((ticket, index) => {
                    const btn = document.createElement('button');
                    // USE NEW UNIQUE CLASS
                    btn.className = 'agent2-ticket-btn';

                    // Reset inline styles to ensure CSS class takes precedence for layout
                    // Only setting crucial functional styles inline
                    btn.dataset.id = ticket.id;

                    // Immediate render for first screen to avoid pop-in
                    if (index < 50) {
                        this.renderButton(btn, ticket);
                    } else {
                        btn.classList.add('loading-placeholder');
                        btn.textContent = ticket.id.replace('TN-', '');
                        this.observer.observe(btn);
                    }
                    fragment.appendChild(btn);
                    this.visibleElements.set(ticket.id, btn);
                });
                this.container.appendChild(fragment);
            } else {
                // Just update states
                this.allTickets.forEach(ticket => {
                    const el = this.visibleElements.get(ticket.id);
                    if (el && !el.classList.contains('loading-placeholder')) {
                        this.updateButtonState(el, ticket);
                    }
                });
            }
        }

        handleIntersect(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const ticket = this.allTickets.find(t => t.id === el.dataset.id);
                    if (ticket) this.renderButton(el, ticket);
                }
            });
        }

        renderButton(el, ticket) {
            el.classList.remove('loading-placeholder');
            el.textContent = ticket.id.replace('TN-', '');
            this.observer.unobserve(el);
            this.updateButtonState(el, ticket);
        }

        updateButtonState(el, ticket) {
            const isSelected = agentSelectedTickets.has(ticket.id);
            const isBooked = !!ticket.bookedBy; // Agent view shows all

            // Strict Class Management
            // Reset base class
            el.className = 'agent2-ticket-btn';

            // Clean Inline Styles to let CSS grid gap work
            el.style = '';

            if (isBooked) {
                el.classList.add('booked');
                el.title = `Booked by ${ticket.bookedBy}`;
                el.onclick = () => alert(`Ticket ${ticket.id} is already booked by ${ticket.bookedBy}`);
            } else if (isSelected) {
                el.classList.add('selected');
                el.onclick = () => toggleAgentTicketSelection(ticket.id);
            } else {
                el.className = 'agent2-ticket-btn available';
                // Reset to default white
                el.style.background = '#ffffff';
                el.style.color = '#000000';
                el.style.border = '1px solid rgba(0,0,0,0.1)';
                el.style.cursor = 'pointer';

                el.onclick = () => toggleAgentTicketSelection(ticket.id);
            }
        }
    }

    // --- Loading & Filtering ---
    async function loadAgentAvailableTickets() {
        // Use TambolaGame2 API
        const gameId = await TambolaGame2.getCurrentGameId();
        if (!gameId) return;

        // Get ALL tickets (Available + Booked) for Admin View
        // Use parallel fetch for speed
        const [gameState, availableTickets] = await Promise.all([
            TambolaGame2.getGameState(),
            TambolaGame2.getAvailableTickets()
        ]);

        let allGameTickets = [...availableTickets, ...(gameState.bookedTickets || [])];

        // Sort
        allGameTickets.sort((a, b) => parseInt(a.id.replace('TN-', '')) - parseInt(b.id.replace('TN-', '')));
        agentAvailableTickets = allGameTickets; // Update global var

        renderAgentGrid(agentAvailableTickets);
    }

    function renderAgentGrid(tickets) {
        const grid = document.getElementById('agentTicketSelectionGrid');
        if (!grid) return;

        if (!agentSelectionVirtualizer) {
            agentSelectionVirtualizer = new AgentSelectionVirtualizer(grid);
        }
        agentSelectionVirtualizer.setData(tickets);
    }

    function filterAgentTickets(query) {
        if (!query) {
            renderAgentGrid(agentAvailableTickets);
            return;
        }
        const filtered = agentAvailableTickets.filter(t =>
            t.id.toLowerCase().includes(query.toLowerCase()) ||
            t.id.replace('TN-', '').includes(query)
        );
        renderAgentGrid(filtered);
    }

    // --- Interaction ---
    function toggleAgentTicketSelection(ticketId) {
        if (agentSelectedTickets.has(ticketId)) {
            agentSelectedTickets.delete(ticketId);
        } else {
            agentSelectedTickets.add(ticketId);
            // Auto slide to new
            agentCarouselIndex = agentSelectedTickets.size - 1;
        }
        updateAgentSelectionUI();
    }

    function updateAgentSelectionUI() {
        // Update Count
        document.getElementById('agentSelectionCount').textContent = agentSelectedTickets.size;

        // Update Grid State
        renderAgentGrid(agentAvailableTickets); // Re-render to update highlights

        // Update Carousel & Summary
        renderAgentCarousel();
        updateAgentTicketSummary();
    }

    // --- Carousel Logic ---
    function renderAgentCarousel() {
        const track = document.getElementById('agentCarouselTrack');
        const dots = document.getElementById('agentCarouselDots');
        if (!track) return;

        track.innerHTML = '';
        dots.innerHTML = '';

        if (agentSelectedTickets.size === 0) {
            track.innerHTML = '<div style="width: 100%; padding: 30px; text-align: center; color: rgba(255,255,255,0.4);">?? Select tickets from the grid below</div>';
            return;
        }

        Array.from(agentSelectedTickets).forEach((tid, idx) => {
            const ticket = agentAvailableTickets.find(t => t.id === tid);
            if (!ticket) return;

            const slide = document.createElement('div');
            slide.style.minWidth = '100%';
            slide.style.padding = '0 10px';
            slide.style.boxSizing = 'border-box';
            slide.style.display = 'flex';
            slide.style.alignItems = 'center';
            slide.style.justifyContent = 'center';

            // Generate Table HTML with size constraints
            let html = `
                <div style="background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 8px; padding: 8px; position: relative; max-width: 100%; width: 100%;">
                    <button onclick="AgentController.toggleAgentTicketSelection('${tid}')" style="position: absolute; right: 6px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: #ff4c4c; color: white; border: none; cursor: pointer; font-size: 14px; line-height: 1; z-index: 10;">&times;</button>
                    <div style="text-align: center; margin-bottom: 4px; color: var(--color-accent-teal); font-weight: bold; font-size: 0.85em;">Ticket #${tid.replace('TN-', '')}</div>
                    <table class="ticket-table" style="width: 100%; max-width: 100%; border-collapse: separate; border-spacing: 1px; table-layout: fixed;">
            `;

            for (let r = 0; r < 3; r++) {
                html += '<tr>';
                for (let c = 0; c < 9; c++) {
                    const n = ticket.numbers[r][c];
                    html += `<td style="width: 11.11%; padding: 2px; text-align: center; font-size: clamp(0.6em, 1.5vw, 0.75em); border-radius: 3px; ${n ? 'background: #ffffff; border: 1px solid rgba(0,0,0,0.1); color: #000000;' : 'background: transparent; border: none;'}">${n || ''}</td>`;
                }
                html += '</tr>';
            }
            html += '</table></div>';

            slide.innerHTML = html;
            track.appendChild(slide);

            // Dot
            const dot = document.createElement('div');
            dot.style.cssText = `width: 6px; height: 6px; border-radius: 50%; background: ${idx === agentCarouselIndex ? 'var(--color-accent-teal)' : 'rgba(255,255,255,0.3)'}; transition: all 0.2s;`;
            dots.appendChild(dot);
        });

        // Loop adjustment
        if (agentCarouselIndex >= agentSelectedTickets.size) agentCarouselIndex = agentSelectedTickets.size - 1;
        if (agentCarouselIndex < 0) agentCarouselIndex = 0;

        track.style.transform = `translateX(-${agentCarouselIndex * 100}%)`;
    }

    function prevSlide() {
        if (agentCarouselIndex > 0) {
            agentCarouselIndex--;
            renderAgentCarousel();
        }
    }

    function nextSlide() {
        if (agentCarouselIndex < agentSelectedTickets.size - 1) {
            agentCarouselIndex++;
            renderAgentCarousel();
        }
    }

    // --- Summary Logic ---
    function updateAgentTicketSummary() {
        const container = document.getElementById('agentTicketSummary');
        if (!container) return;

        if (agentSelectedTickets.size === 0) {
            container.innerHTML = '<span style="color: var(--color-text-muted);">No tickets selected.</span>';
            return;
        }

        const nums = Array.from(agentSelectedTickets).map(id => parseInt(id.replace('TN-', ''))).sort((a, b) => a - b);

        // Grouping logic (Matched from select-ticket.html)
        let full = [], half = [], random = [];
        let pool = [...nums];

        // 1. Find Full Sheets (6 consecutive in a block of 6 starting at 1, 7, 13...)
        // A full sheet is strictly 1-6, 7-12, etc. logic from select-ticket page
        // Logic: Check buckets of 6 (1-6, 7-12...)

        // Simplified approach that matches most printed tickets:
        // Check if we have 6 sequential numbers that form a valid sheet range
        // Actually, let's just stick to "6 Consecutive" for now or use the strict logic if we know the rules.
        // Let's use flexible logic: any 6 consecutive numbers = Full Sheet ??
        // NO, standard Tambola is sets of 6 tickets share all 90 numbers.
        // Let's rely on simple consecutive checks for visual feedback:

        // Check strictly for standard blocks if possible, or just strict sets of 6
        // V2 Logic:
        // 1. Check for Full Sheets (blocks of 6, e.g. 1-6, 7-12)
        // 2. Check for Half Sheets (blocks of 3, e.g. 1-3, 4-6)
        // 3. Rest are Random

        // Map available standard sheets. 
        // Since we don't assume data structure, we check simple "is consecutive 6"

        let consecutiveGroups = [];
        let currentGroup = [pool[0]];

        for (let i = 1; i < pool.length; i++) {
            if (pool[i] === pool[i - 1] + 1) {
                currentGroup.push(pool[i]);
            } else {
                consecutiveGroups.push(currentGroup);
                currentGroup = [pool[i]];
            }
        }
        consecutiveGroups.push(currentGroup);

        // Analyze groups
        consecutiveGroups.forEach(group => {
            while (group.length >= 6) {
                full.push(group.splice(0, 6));
            }
            while (group.length >= 3) {
                half.push(group.splice(0, 3));
            }
            while (group.length > 0) {
                random.push(group.shift());
            }
        });

        let summaryHtml = '';
        if (full.length > 0) summaryHtml += `<span style="color: var(--color-accent-teal); margin-right: 10px;">?? ${full.length} Full Sheet(s)</span>`;
        if (half.length > 0) summaryHtml += `<span style="color: var(--color-accent-yellow); margin-right: 10px;">?? ${half.length} Half Sheet(s)</span>`;
        if (random.length > 0) summaryHtml += `<span style="color: var(--color-text-secondary);">?? ${random.length} Random</span>`;

        container.innerHTML = summaryHtml;
    }

    // --- Booking ---
    async function agentBookTicket() {
        if (agentSelectedTickets.size === 0) {
            alert('Please select at least one ticket!');
            return;
        }

        const name = document.getElementById('agentBookingNameInput').value.trim();
        const adminName = document.getElementById('agentBookingAdminNameInput').value.trim();

        if (!name) {
            alert('Please enter player name!');
            return;
        }

        if (!adminName) {
            alert('Please enter admin name!');
            return;
        }

        const ticketsToBook = Array.from(agentSelectedTickets);
        // Get logged-in agent ID (default to Main if missing)
        const currentAgentId = sessionStorage.getItem('agentId') || 'Main';

        const results = await Promise.all(ticketsToBook.map(tid =>
            TambolaGame2.bookTicket(tid, name, 'single', currentAgentId, adminName)
        ));

        const successCount = results.filter(r => r === true).length;

        if (successCount > 0) {
            alert(`✅ Successfully booked ${successCount} tickets for ${name}!`);
            agentSelectedTickets.clear();
            agentCarouselIndex = 0;
            agentSelectedTickets.clear();
            agentCarouselIndex = 0;
            document.getElementById('agentBookingNameInput').value = '';
            // Don't clear admin name user might want to re-use it
            // document.getElementById('agentBookingAdminNameInput').value = '';

            await refreshAgentData();
            await loadAgentAvailableTickets();
            updateAgentSelectionUI();
        } else {
            alert('❌ Booking failed. These tickets may have been taken.');
            await loadAgentAvailableTickets();
        }
    }

    // ========== GAME CONTROL MODAL ==========

    function openGameControlModal() {
        document.getElementById('gameControlModal').classList.remove('hidden');
        updateModalDisplay();
    }

    function closeGameControlModal() {
        document.getElementById('gameControlModal').classList.add('hidden');
    }

    async function updateModalDisplay() {
        const state = await TambolaGame2.getGameState();
        const calledCount = state.calledNumbers ? state.calledNumbers.length : 0;

        const calledEl = document.getElementById('calledCounter');
        if (calledEl) {
            calledEl.innerHTML = `${calledCount} <span class="called-total">/ 90</span>`;
        }

        if (calledCount > 0) {
            const lastNumber = state.calledNumbers[calledCount - 1];
            document.getElementById('currentNumberDisplay').textContent = lastNumber;
        } else {
            document.getElementById('currentNumberDisplay').textContent = '--';
        }
    }

    // ========== TIME INTERVAL CONTROL ==========

    function initTimeIntervalSelector() {
        const containers = document.querySelectorAll('.time-interval-selector-container');
        if (containers.length === 0) return;

        // Add change listener to all radio buttons in ALL containers
        containers.forEach(container => {
            container.querySelectorAll('input[type="radio"]').forEach(radio => {
                radio.addEventListener('change', async (e) => {
                    const newInterval = parseInt(e.target.value);
                    await setTimeInterval(newInterval);
                });
            });
        });

        // Load current interval from Firebase
        loadTimeIntervalFromFirebase();
    }

    async function loadTimeIntervalFromFirebase() {
        const gameId = await TambolaGame2.getCurrentGameId();
        if (!gameId) return;

        database.ref(`games2/${gameId}/settings/timeInterval`).on('value', (snapshot) => {
            const interval = snapshot.val() || 5; // Default 5s
            currentTimeInterval = interval;
            updateTimeIntervalUI(interval);
        });
    }

    function updateTimeIntervalUI(interval) {
        const containers = document.querySelectorAll('.time-interval-selector-container');

        containers.forEach(container => {
            // Find the radio with this value (regardless of name)
            const radio = container.querySelector(`input[value="${interval}"]`);
            if (radio) {
                radio.checked = true;
            }
        });

        // Update the display text on dashboard
        const display = document.getElementById('timeIntervalDisplay');
        if (display) {
            display.textContent = `${interval}s`;
        }

        const displayModal = document.getElementById('timeIntervalDisplayModal');
        if (displayModal) {
            displayModal.textContent = `${interval}s`;
        }
    }

    async function setTimeInterval(seconds) {
        let gameId = TambolaGame2.getCachedGameId();
        if (!gameId) gameId = await TambolaGame2.getCurrentGameId();

        if (!gameId) {
            alert('Please create a game first!');
            return;
        }

        try {
            await database.ref(`games2/${gameId}/settings/timeInterval`).set(seconds);
            currentTimeInterval = seconds;
            console.log('Time interval changed to:', seconds, 'seconds');

            // AutoCaller2.js listens to Firebase and adjusts automatically
            // so we do not need to restart any local timer here.

        } catch (error) {
            console.error('Failed to set time interval:', error);
            alert('Failed to change time interval.');
        }
    }

    function getSpinDuration() {
        return currentTimeInterval * 1000; // Convert to milliseconds
    }

    function getTotalCycleDuration() {
        return (currentTimeInterval + FIXED_OVERHEAD) * 1000; // Spin + overhead in ms
    }

    // ========== AUTO-CALLING ==========

    function isGameComplete(state) {
        if (!state) return false;
        const totalPrizes = state.selectedPrizes ? state.selectedPrizes.length : 0;
        const uniqueWonPrizesCount = new Set(state.winners ? state.winners.map(w => w.prize) : []).size;
        const allPrizesWon = totalPrizes > 0 && uniqueWonPrizesCount >= totalPrizes;
        const allNumbersCalled = state.calledNumbers && state.calledNumbers.length >= 90;
        return allPrizesWon || allNumbersCalled;
    }

    async function startAutoCalling() {
        const state = await TambolaGame2.getGameState();
        if (state.autoCallEnabled || isGameComplete(state)) return;

        // Simply enable in Firebase. AutoCaller2.js handles the loop.
        if (state.gameId) {
            await database.ref(`games2/${state.gameId}`).update({
                autoCallEnabled: true,
                updatedAt: Date.now()
            });
        }
    }

    const startNumberCalling = startAutoCalling;

    async function stopAutoCalling() {
        console.log('Stopping auto calling via Firebase...');
        const gameId = TambolaGame2.getCachedGameId();
        if (gameId) {
            await database.ref(`games2/${gameId}`).update({
                autoCallEnabled: false,
                updatedAt: Date.now()
            });
        }
    }

    async function updateGameSchedule() {
        if (!activeGameId) {
            alert('No active game found. Please create a game first.');
            return;
        }

        const scheduleInput = document.getElementById('gameScheduleInput');
        if (!scheduleInput) return;

        if (!scheduleInput.value) {
            if (!confirm('Clear the scheduled time? The countdown will be removed.')) return;
            try {
                await database.ref(`games2/${activeGameId}/gameTime`).set(null);
                await database.ref(`games2/${activeGameId}/updatedAt`).set(Date.now());
                alert('Game schedule cleared!');
            } catch (error) {
                console.error('Error clearing schedule:', error);
                alert('Failed to clear schedule.');
            }
            return;
        }

        const newGameTime = new Date(scheduleInput.value).getTime();

        if (newGameTime <= Date.now()) {
            if (!confirm('The selected time is in the past. Are you sure?')) {
                return;
            }
        }

        try {
            await database.ref(`games2/${activeGameId}/gameTime`).set(newGameTime);
            await database.ref(`games2/${activeGameId}/updatedAt`).set(Date.now());
            alert('Game schedule updated successfully!');
        } catch (error) {
            console.error('Error updating game schedule:', error);
            alert('Failed to update schedule. Check console.');
        }
    }

    // ========== GAME ACTIONS ==========

    async function createGame() {
        const count = parseInt(document.getElementById('ticketCount').value);
        if (count < 6 || count > 1999) {
            alert('Please enter a valid number of tickets (6-1999)');
            return;
        }

        const price = parseInt(document.getElementById('ticketPrice').value) || 0;

        // V2 Update: Game Schedule Integrated into Create Flow (User Request)
        // Check if user set a time in "Game Schedule" panel pre-creation
        const scheduleInput = document.getElementById('gameScheduleInput');
        let gameTime = null;
        if (scheduleInput && scheduleInput.value) {
            const timeVal = new Date(scheduleInput.value).getTime();
            if (timeVal > Date.now()) {
                gameTime = timeVal;
            } else {
                if (!confirm('The scheduled time is in the past. Game will start immediately. Continue?')) {
                    return;
                }
                gameTime = timeVal; // Accept anyway
            }
        }

        // Set display mode to 'panel' (Spinning wheel removed)
        const displayMode = 'panel';

        const selectedPrizes = [];
        const prizeAmounts = {};

        document.querySelectorAll('.prize-item').forEach(div => {
            const checkbox = div.querySelector('input[type="checkbox"]');
            const amountInput = div.querySelector('.prize-amount-input');
            const prizeName = div.dataset.prize;

            if (checkbox && checkbox.checked) {
                selectedPrizes.push(prizeName);
                if (amountInput) {
                    prizeAmounts[prizeName] = parseFloat(amountInput.value) || 0;
                }
            }
        });

        if (selectedPrizes.length === 0) {
            alert('Please select at least one prize.');
            return;
        }

        // Disable button to prevent double-click
        const btn = document.querySelector('button[onclick="confirmCreateGame()"]');
        // Note: confirmCreateGame calls createGame, verify user flow
        // Assuming this function is called BY confirmCreateGame logic if separate, OR directly.
        // Actually, user is clicking confirmCreateGame() in HTML.

        try {
            // Create game via logic layer
            const newGameId = await TambolaGame2.createGame(
                count,
                price,
                selectedPrizes,
                prizeAmounts,
                displayMode,
                gameTime // Pass strictly
            );

            if (newGameId) {
                // CRITICAL FIX: Explicitly set activeGameId immediately
                activeGameId = newGameId;

                // Auto-apply locked theme to the new game
                // Bind current theme (or locked theme) to the new game
                // Priority: Locked Theme > Current Visible Theme > Default
                let themeToApply = localStorage.getItem(LOCKED_THEME_KEY_V2) || currentThemeId || 'luxury-silk';

                // Validate theme exists in config
                if (!THEME_CONFIG.find(t => t.id === themeToApply)) {
                    themeToApply = 'luxury-silk';
                }

                await database.ref(`games2/${newGameId}/settings/theme`).set(themeToApply);

                // Ensure UI stays in sync
                currentThemeId = themeToApply;
                updateThemeUI(themeToApply);
                console.log('🎨 Theme bound to new V2 game:', themeToApply);

                // Save prizes to localStorage for poster-design2 sync to ensure persistence
                const posterPrizes = selectedPrizes.map(name => ({
                    name: name,
                    amount: (prizeAmounts[name] || 0).toLocaleString()
                }));
                localStorage.setItem('laponlo_game_prizes_v2', JSON.stringify(posterPrizes));

                // Save game details for poster-design2 sync
                let formattedDate = '';
                // Use gameTime if set, otherwise current time
                const d = gameTime ? new Date(gameTime) : new Date();
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const year = d.getFullYear();
                let hours = d.getHours();
                const minutes = String(d.getMinutes()).padStart(2, '0');
                const ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12; // the hour '0' should be '12'
                formattedDate = `DRAW ON ${day}-${month}-${year}, ${hours}:${minutes} ${ampm}`;

                const gameDetails = {
                    ticketPrice: price,
                    ticketCount: count,
                    gameDateString: formattedDate
                };
                localStorage.setItem('laponlo_game_details_v2', JSON.stringify(gameDetails));
                console.log('Saved game details to localStorage (V2):', gameDetails);

                // Sync Admin Contact explicitly for V2
                const adminContactInput = document.getElementById('adminContactNumber');
                if (adminContactInput) {
                    const contactVal = adminContactInput.value.trim();
                    if (contactVal) {
                        localStorage.setItem('laponlo_admin_contact_v2', contactVal);
                    }
                }

                // Update the ticketCount input to match the actual created game's ticket count
                // This ensures the draft settings are in sync with the actual game
                const ticketCountInput = document.getElementById('ticketCount');
                if (ticketCountInput) {
                    ticketCountInput.value = count;
                }
                // Save draft settings to persist the correct ticket count
                saveDraftSettings();

                alert(`Game Created Successfully! ID: ${newGameId}\nTickets: ${count}\nPrice: ₹${price}`);

                // Refresh UI immediately
                setupFirebaseListeners(activeGameId);
                await refreshAgentData();
                await loadAgentAvailableTickets();

            } else {
                alert('Failed to create game. Please try again.');
            }
        } catch (error) {
            console.error('Create Game Error:', error);
            alert('Error creating game: ' + error.message);
        }
    }



    async function startGame() {
        const gameId = await TambolaGame2.getCurrentGameId();
        if (!gameId) {
            alert('Please create a game first!');
            return;
        }

        // Explicitly set gameActive=true AND autoCallEnabled=false
        // This prevents the auto-caller from starting immediately if it was left on
        // Note: Using games2/ path for V2
        await database.ref(`games2/${gameId}`).update({
            gameActive: true,
            autoCallEnabled: false,
            updatedAt: Date.now()
        });

        openGameControlModal();
    }

    async function beginNumberCalling() {
        startAutoCalling();
        document.getElementById('startCallingBtn').disabled = true;
        document.getElementById('startCallingBtn').textContent = '⏸️ Calling...';
    }

    async function endGame() {
        showConfirmationModal('End Game', 'Are you sure you want to end the game? This will stop number calling.', async () => {
            stopAutoCalling();
            closeGameControlModal();
            document.getElementById('startCallingBtn').disabled = false;
            document.getElementById('startCallingBtn').textContent = '▶️ Start Number Calling';
        });
    }


    async function toggleBookingStatus() {
        console.log('[Agent V2] toggleBookingStatus called');

        try {
            const gameId = await TambolaGame2.getCurrentGameId();
            if (!gameId) {
                alert('Please create a game first!');
                console.log('[Agent V2] No active game found');
                return;
            }

            const state = await TambolaGame2.getGameState();
            const currentStatus = state.bookingClosed || false;
            console.log('[Agent V2] Current booking status:', currentStatus, '-> Toggling to:', !currentStatus);

            await TambolaGame2.setBookingStatus(!currentStatus);
            console.log('[Agent V2] Booking status updated in Firebase');

            // Force refresh to update UI immediately
            await refreshAgentData();

            // Show confirmation
            const newStatus = !currentStatus ? 'closed' : 'open';
            console.log(`[Agent V2] Booking is now ${newStatus}`);
        } catch (error) {
            console.error('[Agent V2] Error toggling booking status:', error);
            alert('Failed to toggle booking status. Please try again.');
        }
    }

    async function resetGame() {
        showConfirmationModal('Reset Game', 'Are you sure you want to reset the game? This will clear all data and reset the Create Game panel.', async () => {
            stopAutoCalling();
            closeGameControlModal();
            await TambolaGame2.resetGame();

            // Clear draft settings on reset (Both Local and Firebase)
            localStorage.removeItem('tambola_draft_v2');

            try {
                await database.ref('adminSettings/draft').remove();
                console.log('Firebase draft settings cleared.');
            } catch (e) {
                console.error('Error clearing Firebase draft:', e);
            }

            alert('Game reset successfully!');
            location.reload();
        });
    }

    // ========== DISPLAY FUNCTIONS ==========

    async function refreshAgentData() {
        if (isUpdatePending) return;
        isUpdatePending = true;

        requestAnimationFrame(async () => {
            try {
                const state = await TambolaGame2.getGameState();
                updateUIWithState(state);
            } finally {
                isUpdatePending = false;
            }
        });
    }

    function updateUIWithState(state) {
        const bookings = state.bookedTickets || [];
        const ticketPrice = state.ticketPrice || 0;

        // --- AUTO-END LOGIC (ALL PRIZES WON OR ALL NUMBERS CALLED) ---
        if (state.gameActive && state.gameId) {
            const totalPrizes = state.selectedPrizes ? state.selectedPrizes.length : 0;
            const uniqueWonPrizesCount = new Set(state.winners ? state.winners.map(w => w.prize) : []).size;
            const allPrizesWon = totalPrizes > 0 && uniqueWonPrizesCount >= totalPrizes;
            const allNumbersCalled = state.calledNumbers && state.calledNumbers.length >= 90;

            if (allPrizesWon || allNumbersCalled) {
                console.log('🏁 [Agent V2] Game Over conditions met! Auto-ending game activities.');
                stopAutoCalling();

                // We update Firebase to mark the game as inactive + game over
                // This will trigger "GAME OVER" UI for all players
                database.ref(`games2/${state.gameId}`).update({
                    gameActive: false,
                    gameOver: true,
                    autoCallEnabled: false,
                    updatedAt: Date.now()
                }).catch(err => console.error('Failed to auto-end game V2:', err));
            }
        }

        // --- BUTTON STATE SYNC + AUTO-RESTART ---
        const startCallingBtn = document.getElementById('startCallingBtn');
        if (startCallingBtn) {
            if (state.gameActive && state.autoCallEnabled) {
                startCallingBtn.disabled = true;
                startCallingBtn.textContent = '⏸️ Calling...';

                // Auto-restart logic removed (handled by AutoCaller2.js)

            } else {
                startCallingBtn.disabled = false;
                startCallingBtn.textContent = '▶️ Start Number Calling';
            }
        }

        // Update Status Badge
        const statusBadge = document.getElementById('gameStatusBadge');
        if (state.gameActive) {
            statusBadge.textContent = 'Active';
            statusBadge.className = 'status-badge active';
        } else {
            statusBadge.textContent = 'Inactive';
            statusBadge.className = 'status-badge inactive';
        }



        // Update Stats
        document.getElementById('gameIdDisplay').textContent = state.gameId || 'None';
        document.getElementById('calledCountDisplay').textContent = state.calledNumbers ? state.calledNumbers.length : 0;

        // Booking Status
        const bookingStatusDisplay = document.getElementById('bookingStatusDisplay');
        const toggleBookingBtn = document.getElementById('toggleBookingBtn');
        if (bookingStatusDisplay && toggleBookingBtn) {
            const isClosed = state.bookingClosed || false;
            bookingStatusDisplay.textContent = isClosed ? 'Closed' : 'Open';
            bookingStatusDisplay.style.color = isClosed ? '#ff4c4c' : 'var(--color-accent-teal)';
            toggleBookingBtn.textContent = isClosed ? 'Open Booking' : 'Close Booking';
        }

        // --- UPDATE GAME SCHEDULE INPUT ---
        const scheduleInput = document.getElementById('gameScheduleInput');
        if (scheduleInput && state.gameTime) {
            // Only update if not currently focused to avoid interrupting user typing
            if (document.activeElement !== scheduleInput) {
                // Convert timestamp to datetime-local format (YYYY-MM-DDTHH:mm)
                // Note: This needs local time adjustment
                const d = new Date(state.gameTime);
                // Adjust for timezone offset to match input requirement
                const offsetMs = d.getTimezoneOffset() * 60000;
                const localISOTime = (new Date(d.getTime() - offsetMs)).toISOString().slice(0, 16);
                scheduleInput.value = localISOTime;
            }
        } else if (scheduleInput && !state.gameTime && document.activeElement !== scheduleInput) {
            scheduleInput.value = '';
        }

        const availCount = state.availableTickets ? state.availableTickets.length : 0;
        const bookedCount = bookings.length;

        // Update Ticket Stats Panel
        if (document.getElementById('bizTicketsLeft')) document.getElementById('bizTicketsLeft').textContent = availCount;
        if (document.getElementById('bizTotalBooked')) document.getElementById('bizTotalBooked').textContent = bookedCount;

        // Business Info
        if (document.getElementById('bizTotalTickets')) document.getElementById('bizTotalTickets').textContent = availCount + bookedCount;
        if (document.getElementById('bizTicketPrice')) document.getElementById('bizTicketPrice').textContent = '₹' + ticketPrice;

        // Full/Half Sheets Logic (Strict Sheet-Based Calculation)
        let fullSheets = 0;
        let halfSheets = 0;

        // Group booked tickets by Sheet ID considering 1-6 as Sheet 1, 7-12 as Sheet 2...
        const sheetGroups = {};

        bookings.forEach(ticket => {
            // Handle both object (ticket.id) and string legacy formats if any
            let idStr = ticket.id || ticket;
            // Extract numeric part (e.g. "TN-123" -> 123)
            const idVal = parseInt(String(idStr).replace('TN-', ''), 10);

            if (!isNaN(idVal)) {
                const sheetId = Math.ceil(idVal / 6);
                if (!sheetGroups[sheetId]) {
                    sheetGroups[sheetId] = [];
                }
                sheetGroups[sheetId].push(idVal);
            }
        });

        // Analyze each sheet group
        Object.values(sheetGroups).forEach(group => {
            // Sort to ensure sequence check works
            group.sort((a, b) => a - b);

            // 1. FULL SHEET CHECK
            // A sheet has max 6 tickets. If we booked all 6 tickets of this sheet -> Full Sheet
            if (group.length === 6) {
                fullSheets++;
            }

            // 2. HALF SHEET CHECK (Sliding Window of 3)
            // Any sequence of 3 consecutive tickets within the sheet counts as a Half Sheet
            // Example: [1,2,3,4] -> 1-2-3 (Match), 2-3-4 (Match) -> 2 Half Sheets
            if (group.length >= 3) {
                for (let i = 0; i <= group.length - 3; i++) {
                    if (group[i + 1] === group[i] + 1 && group[i + 2] === group[i] + 2) {
                        halfSheets++;
                    }
                }
            }
        });

        if (document.getElementById('bizFullSheets')) document.getElementById('bizFullSheets').textContent = fullSheets;
        if (document.getElementById('bizHalfSheets')) document.getElementById('bizHalfSheets').textContent = halfSheets;

        // Financials
        const totalRevenue = bookedCount * ticketPrice;
        let prizeMoney = 0;
        if (state.prizeAmounts) {
            Object.values(state.prizeAmounts).forEach(amt => prizeMoney += parseInt(amt || 0));
        }

        // Sub-Agent Commission & Breakdown
        let subAgentCommission = 0;
        const agentBookings = {};

        bookings.forEach(ticket => {
            // Default to 'Main' if no agentId specific
            const bookedByAgent = ticket.bookedByAgent || 'Main';

            if (!agentBookings[bookedByAgent]) {
                agentBookings[bookedByAgent] = 0;
            }
            agentBookings[bookedByAgent]++;

            // Calculate commission if NOT Main agent (matches logic from agent-controller.js)
            if (bookedByAgent !== 'Main' && bookedByAgent !== 'Admin' && bookedByAgent !== 'Agent') {
                subAgentCommission += (ticketPrice * 0.10);
            }
        });

        const profit = totalRevenue - prizeMoney - subAgentCommission;

        if (document.getElementById('bizRevenue')) document.getElementById('bizRevenue').textContent = '₹' + totalRevenue;
        if (document.getElementById('bizPrizeMoney')) document.getElementById('bizPrizeMoney').textContent = '-₹' + prizeMoney;
        if (document.getElementById('bizCommission')) document.getElementById('bizCommission').textContent = '-₹' + subAgentCommission.toFixed(0);

        const profitEl = document.getElementById('bizProfit');
        if (profitEl) {
            profitEl.textContent = '₹' + profit.toFixed(0);
            // Color coding profit relative to break-even (0)
            if (profit >= 0) {
                profitEl.style.color = 'var(--color-accent-yellow)';
            } else {
                profitEl.style.color = '#ff4c4c'; // Red for loss
            }
        }

        // Sub-Agent Stats
        // Aggregate bookings by agent (Main vs Sub-Agents)
        // Note: agentBookings is already calculated above

        const subAgentTable = document.getElementById('bizSubAgentTable');
        if (subAgentTable) {
            subAgentTable.innerHTML = '';
            let rowsRendered = 0;

            console.log('Agent Bookings Data:', agentBookings); // Debug log

            for (const [agent, count] of Object.entries(agentBookings)) {
                if (agent === 'Main') continue; // Only show sub-agents

                rowsRendered++;
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
                tr.innerHTML = `
                    <td style="padding: 6px; color: var(--color-text-primary); text-transform: capitalize;">${agent}</td>
                    <td style="padding: 6px; text-align: right; font-weight: bold; color: var(--color-accent-teal);">${count}</td>
                `;
                subAgentTable.appendChild(tr);
            }

            if (rowsRendered === 0) {
                subAgentTable.innerHTML = '<tr><td colspan="2" style="text-align:center; padding:8px; color:var(--color-text-muted);">No bookings yet</td></tr>';
            }
        }

        displayWinners(state.winners || []);

        // Render New Quick Manage Panel
        renderQuickManagePanel(state.bookedTickets || []);

        displayAgentTickets(state.availableTickets || [], bookings);

        if (!document.getElementById('gameControlModal').classList.contains('hidden')) {
            updateModalDisplay();
        }
    }

    async function displayAgentTickets(available, booked) {
        if (!agentTicketsVirtualizer) {
            const grid = document.getElementById('agentTicketGrid');
            if (grid) {
                agentTicketsVirtualizer = new AgentTicketsVirtualizer(grid);
            }
        }

        const allTickets = [...(available || []), ...(booked || [])].sort((a, b) => {
            const numA = parseInt(a.id.replace('TN-', ''));
            const numB = parseInt(b.id.replace('TN-', ''));
            return numA - numB;
        });

        if (agentTicketsVirtualizer) {
            agentTicketsVirtualizer.setData(allTickets);
        }
    }

    class AgentTicketsVirtualizer {
        constructor(container) {
            this.container = container;
            this.allTickets = [];
            this.visibleElements = new Map(); // id -> element
            this.observer = new IntersectionObserver(this.handleIntersect.bind(this), {
                root: null,
                rootMargin: '1000px',
                threshold: 0
            });
            this.lastTicketCount = 0;
        }

        setData(tickets) {
            this.allTickets = tickets;
            this.render();
        }

        render() {
            if (this.allTickets.length === 0) {
                this.container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-text-muted);">No tickets generated yet.</p>';
                this.visibleElements.clear();
                this.lastTicketCount = 0;
                return;
            }

            if (this.allTickets.length !== this.lastTicketCount) {
                this.container.innerHTML = '';
                this.visibleElements.clear();
                this.lastTicketCount = this.allTickets.length;

                const fragment = document.createDocumentFragment();
                this.allTickets.forEach((ticket, index) => {
                    const placeholder = document.createElement('div');
                    placeholder.className = 'number-btn';
                    placeholder.dataset.id = ticket.id;

                    // OPTIMIZATION: Render first 30 tickets IMMEDIATELY
                    if (index < 30) {
                        this.renderButton(placeholder, ticket);
                    } else {
                        placeholder.classList.add('loading-placeholder');
                        placeholder.textContent = ticket.id.replace('TN-', '');
                        placeholder.style.minHeight = '40px';
                        this.observer.observe(placeholder);
                    }

                    this.visibleElements.set(ticket.id, placeholder);
                    fragment.appendChild(placeholder);
                });
                this.container.appendChild(fragment);
            } else {
                this.allTickets.forEach(ticket => {
                    const el = this.visibleElements.get(ticket.id);
                    if (el && !el.classList.contains('loading-placeholder')) {
                        this.updateButtonState(el, ticket);
                    }
                });
            }
        }

        handleIntersect(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const ticketId = el.dataset.id;
                    const ticket = this.allTickets.find(t => t.id === ticketId);
                    if (ticket && el.classList.contains('loading-placeholder')) {
                        this.renderButton(el, ticket);
                    }
                }
            });
        }

        renderButton(el, ticket) {
            el.classList.remove('loading-placeholder');
            el.textContent = ticket.id.replace('TN-', '');
            this.updateButtonState(el, ticket);

            el.onclick = () => {
                if (ticket.booked) {
                    showTicketDetails(ticket.id);
                } else {
                    openBookingModal(ticket.id);
                }
            };
        }

        updateButtonState(el, ticket) {
            const isBooked = !!ticket.booked;
            const wasBooked = el.classList.contains('booked');
            if (isBooked !== wasBooked) {
                if (isBooked) {
                    el.classList.add('booked');
                } else {
                    el.classList.remove('booked');
                }
            }
            el.title = isBooked ? `Booked by ${ticket.bookedBy} (${ticket.bookedByAgent || 'Main'})` : 'Available';
        }
    }

    function displayWinners(winners) {
        const container = document.getElementById('winnersDisplay');
        if (!winners || winners.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--color-text-muted); padding: var(--spacing-lg);">No winners yet</p>';
            return;
        }

        // Prize display order
        const PRIZE_ORDER = [
            'First Full House',
            'Second Full House',
            'Third Full House',
            'Fourth Full House',
            'Fifth Full House',
            'Full Sheet',
            'Half Sheet',
            'Top Line',
            'Middle Line',
            'Bottom Line',
            'Star',
            'Early Five',
            'Early Seven'
        ];

        // Sort winners by prize order
        const sortedWinners = [...winners].sort((a, b) => {
            const indexA = PRIZE_ORDER.indexOf(a.prize);
            const indexB = PRIZE_ORDER.indexOf(b.prize);
            // Prizes not in list go to end
            const orderA = indexA === -1 ? 999 : indexA;
            const orderB = indexB === -1 ? 999 : indexB;
            return orderA - orderB;
        });

        container.innerHTML = '';
        sortedWinners.forEach(winner => {
            const div = document.createElement('div');
            // Flex row, space-between
            div.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: var(--spacing-sm); background: rgba(0, 255, 198, 0.1); border: 1px solid var(--color-accent-teal); border-radius: var(--radius-md); margin-bottom: var(--spacing-sm);';
            div.innerHTML = `
                <div>
                    <strong style="color: var(--color-accent-yellow); font-size: 1.1em; display: block;">${winner.prize}</strong>
                    <span style="font-size: var(--font-size-sm); color: var(--color-text-primary); opacity: 0.9;">${winner.userName} - ${winner.ticketId.replace('TN-', '')}</span>
                    ${winner.relatedTickets ? `<div style="font-size: 11px; color: var(--color-text-primary); opacity: 0.7; margin-top: 2px;">Set: ${winner.relatedTickets.join(', ')}</div>` : ''}
                </div>
                <button class="btn btn-primary btn-small" onclick="AgentController.showTicketDetails('${winner.ticketId}', ${winner.relatedTickets ? `'${winner.relatedTickets.join(',')}'` : 'null'}, true)" style="min-width: 60px; padding: 4px 12px; font-size: 12px;">
                    View
                </button>
            `;
            container.appendChild(div);
        });
    }

    // ========== SUB-AGENT MANAGEMENT ==========

    const SUB_AGENTS_PATH = 'subAgents2'; // Dedicated sub-agent path for Game 2.0

    async function initCreateSubAgent() {
        const name = document.getElementById('subAgentName').value.trim();
        const username = document.getElementById('subAgentUsername').value.trim();
        const password = document.getElementById('subAgentPassword').value;

        if (!name || !username || !password) {
            alert('Please fill in all fields (Name, Username, Password)');
            return;
        }

        if (password.length < 6) {
            alert('Password must be at least 6 characters');
            return;
        }

        showConfirmationModal('Create Sub-Agent', `Create agent "${name}" with username "${username}"?`, () => {
            confirmCreateSubAgent(name, username, password);
        });
    }

    async function confirmCreateSubAgent(name, username, password) {
        try {
            // Check if username exists
            const snapshot = await database.ref(SUB_AGENTS_PATH).orderByChild('username').equalTo(username).once('value');
            if (snapshot.exists()) {
                alert('Username already exists! Please choose another.');
                return;
            }

            const newAgentRef = database.ref(SUB_AGENTS_PATH).push();
            await newAgentRef.set({
                id: newAgentRef.key,
                name: name,
                username: username,
                password: password, // In production, hash this!
                createdAt: Date.now()
            });

            alert('Sub-agent created successfully!');
            // Clear inputs
            document.getElementById('subAgentName').value = '';
            document.getElementById('subAgentUsername').value = '';
            document.getElementById('subAgentPassword').value = '';
        } catch (error) {
            console.error('Error creating sub-agent:', error);
            alert('Failed to create sub-agent.');
        }
    }

    function openManageSubAgentsModal() {
        document.getElementById('manageSubAgentsModal').classList.remove('hidden');
        loadSubAgentList();
    }

    function closeManageSubAgentsModal() {
        document.getElementById('manageSubAgentsModal').classList.add('hidden');
    }

    async function loadSubAgentList() {
        const container = document.getElementById('subAgentListModal');
        container.innerHTML = '<p style="text-align:center; color:var(--color-text-muted);">Loading...</p>';

        try {
            const snapshot = await database.ref(SUB_AGENTS_PATH).once('value');
            const agents = snapshot.val() || {};

            if (Object.keys(agents).length === 0) {
                container.innerHTML = '<p style="text-align:center; color:var(--color-text-muted);">No sub-agents found.</p>';
                return;
            }

            container.innerHTML = '';
            Object.values(agents).forEach(agent => {
                const div = document.createElement('div');
                div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:10px; border-radius:8px; border:1px solid var(--glass-border);';
                div.innerHTML = `
                    <div>
                        <div style="font-weight:bold; color:var(--color-text-primary);">${agent.name}</div>
                        <div style="font-size:12px; color:var(--color-text-secondary);">@${agent.username}</div>
                    </div>
                    <button onclick="AgentController.initDeleteSubAgent('${agent.id}')" 
                        class="btn btn-secondary btn-small" 
                        style="background:rgba(255,107,107,0.2); color:#ff6b6b; border-color:rgba(255,107,107,0.5);">
                        Delete
                    </button>
                `;
                container.appendChild(div);
            });
        } catch (error) {
            console.error('Error loading sub-agents:', error);
            container.innerHTML = '<p style="text-align:center; color:var(--color-text-muted);">Error loading list.</p>';
        }
    }

    function initDeleteSubAgent(subAgentId) {
        showConfirmationModal('Delete Sub-Agent', 'Are you sure you want to delete this sub-agent?', () => {
            confirmDeleteSubAgent(subAgentId);
        });
    }

    async function confirmDeleteSubAgent(subAgentId) {
        try {
            await database.ref(`${SUB_AGENTS_PATH}/${subAgentId}`).remove();
            loadSubAgentList(); // Refresh list
        } catch (error) {
            console.error('Error deleting sub-agent:', error);
            alert('Failed to delete sub-agent.');
        }
    }

    // ========== CONFIRMATION MODAL ==========

    function showConfirmationModal(title, message, callback) {
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;
        currentConfirmCallback = callback;
        document.getElementById('confirmationModal').classList.remove('hidden');

        // Remove old listener to prevent duplicates
        const yesBtn = document.getElementById('confirmYesBtn');
        const newBtn = yesBtn.cloneNode(true);
        yesBtn.parentNode.replaceChild(newBtn, yesBtn);

        newBtn.addEventListener('click', () => {
            if (currentConfirmCallback) currentConfirmCallback();
            closeConfirmationModal();
        });
    }

    function closeConfirmationModal() {
        document.getElementById('confirmationModal').classList.add('hidden');
        currentConfirmCallback = null;
    }

    // ========== GAME HISTORY ==========

    function openGameHistoryModal() {
        document.getElementById('gameHistoryModal').classList.remove('hidden');
        fetchGameHistory();
    }

    function closeGameHistoryModal() {
        document.getElementById('gameHistoryModal').classList.add('hidden');
    }

    async function fetchGameHistory() {
        const tbody = document.getElementById('gameHistoryTableBody');
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px;">Loading history...</td></tr>';

        try {
            const snapshot = await database.ref('games2').limitToLast(10).once('value');
            const games = snapshot.val() || {};

            // Sort by timestamp descending
            const sortedGames = Object.values(games).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

            tbody.innerHTML = '';
            if (sortedGames.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px;">No games found in history.</td></tr>';
                return;
            }

            sortedGames.forEach(game => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid rgba(255,255,255,0.05)';

                const createdTime = game.createdAt ? new Date(game.createdAt).toLocaleString() : 'N/A';
                const endTime = (!game.gameActive && game.updatedAt) ? new Date(game.updatedAt).toLocaleString() : 'Running/Active';

                tr.innerHTML = `
                    <td style="padding: 12px;">${game.gameId}</td>
                    <td style="padding: 12px;">${createdTime}</td>
                    <td style="padding: 12px;">${endTime}</td>
                    <td style="padding: 12px;">
                        <button class="btn btn-primary btn-small" onclick="AgentController.downloadGameDetails('${game.gameId}')">
                            📥 Download
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error('Error fetching game history:', error);
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: #ff4c4c;">Failed to load history.</td></tr>';
        }
    }

    async function downloadGameDetails(gameId) {
        try {
            // Show loading state
            const btn = event.target;
            const originalText = btn.textContent;
            btn.textContent = '📥 ...';
            btn.disabled = true;

            // Fetch all necessary data
            const [gameSnap, ticketsSnap, winnersSnap] = await Promise.all([
                database.ref(`games2/${gameId}`).once('value'),
                database.ref(`tickets/${gameId}`).once('value'),
                database.ref(`winners2/${gameId}`).once('value')
            ]);

            const game = gameSnap.val();
            const tickets = ticketsSnap.val() || {};
            const winners = winnersSnap.val() || {};

            if (!game) {
                alert('Game not found!');
                btn.textContent = originalText;
                btn.disabled = false;
                return;
            }

            const bookedTickets = Object.values(tickets.booked || {});
            const availableTickets = Object.values(tickets.available || {});
            const totalTickets = bookedTickets.length + availableTickets.length;

            // Initialize jsPDF
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            let yPos = margin;

            // --- Header ---
            doc.setFillColor(102, 126, 234); // Purple branding
            doc.rect(0, 0, pageWidth, 40, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.text('LAPONLO - Game Report (v2)', pageWidth / 2, 18, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            const createdDate = new Date(game.createdAt).toLocaleString('en-IN');
            doc.text(`Game ID: ${gameId}  |  Date: ${createdDate}`, pageWidth / 2, 28, { align: 'center' });

            yPos = 50;

            // --- Game Summary Section ---
            doc.setFillColor(245, 245, 250);
            doc.roundedRect(margin, yPos, pageWidth - 2 * margin, 35, 3, 3, 'F');

            doc.setTextColor(60, 60, 60);
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('GAME SUMMARY', margin + 5, yPos + 8);

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Status: ${game.gameActive ? 'Active' : 'Completed'}`, margin + 10, yPos + 18);
            doc.text(`End Time: ${(!game.gameActive && game.updatedAt) ? new Date(game.updatedAt).toLocaleString('en-IN') : 'N/A'}`, margin + 10, yPos + 26);

            doc.text(`Total Tickets: ${totalTickets}`, margin + 100, yPos + 18);
            doc.text(`Booked Tickets: ${bookedTickets.length}`, margin + 100, yPos + 26);

            yPos += 45;

            // --- Ticket Booker Stats ---
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(102, 126, 234);
            doc.text('TICKET BOOKER STATS', margin, yPos);
            yPos += 8;

            const bookerStats = {};
            bookedTickets.forEach(t => {
                const agent = t.bookedByAgent || 'Main';
                bookerStats[agent] = (bookerStats[agent] || 0) + 1;
            });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(80, 80, 80);

            if (Object.keys(bookerStats).length === 0) {
                doc.text('No tickets booked.', margin + 5, yPos);
                yPos += 10;
            } else {
                Object.entries(bookerStats).forEach(([agent, count]) => {
                    doc.text(`• ${agent === 'Main' ? 'admin' : agent}: ${count} tickets`, margin + 5, yPos);
                    yPos += 7;
                });
            }
            yPos += 10;

            // --- Winners Section ---
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(102, 126, 234);
            doc.text('WINNERS LIST', margin, yPos);
            yPos += 8;

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(80, 80, 80);

            let winnersFound = false;
            Object.entries(winners).forEach(([prize, data]) => {
                if (data && data.won) {
                    winnersFound = true;
                    if (data.winners) {
                        data.winners.forEach(w => {
                            doc.text(`• ${prize}: ${w.userName} (Ticket #${w.ticketId})`, margin + 5, yPos);
                            yPos += 7;
                            if (yPos > pageHeight - 20) { doc.addPage(); yPos = 20; }
                        });
                    } else if (data.userName) {
                        doc.text(`• ${prize}: ${data.userName} (Ticket #${data.ticketId})`, margin + 5, yPos);
                        yPos += 7;
                        if (yPos > pageHeight - 20) { doc.addPage(); yPos = 20; }
                    }
                }
            });

            if (!winnersFound) {
                doc.text('No winners recorded for this game.', margin + 5, yPos);
                yPos += 10;
            }

            // --- Footer ---
            yPos = pageHeight - 20;
            doc.setDrawColor(200, 200, 210);
            doc.line(margin, yPos, pageWidth - margin, yPos);
            yPos += 8;
            doc.setTextColor(120, 120, 130);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'italic');
            doc.text('This report is auto-generated by Laponlo Tambola Game System.', pageWidth / 2, yPos, { align: 'center' });
            doc.text('© 2025 Laponlo. All rights reserved.', pageWidth / 2, yPos + 5, { align: 'center' });

            // --- Save PDF ---
            doc.save(`Laponlo_Game_Report_v2_${gameId}.pdf`);

            // Restore button
            btn.textContent = originalText;
            btn.disabled = false;

        } catch (error) {
            console.error('Error downloading report:', error);
            alert('Failed to download game report.');
            btn.textContent = '📥 Download';
            btn.disabled = false;
        }
    }

    async function downloadBookingDetailsPDF() {
        const gameId = await TambolaGame2.getCurrentGameId();
        if (!gameId) {
            alert("No active game found.");
            return;
        }

        try {
            // Fetch latest state to ensure accuracy
            const state = await TambolaGame2.getGameState();
            const bookedTickets = state.bookedTickets || [];

            if (bookedTickets.length === 0) {
                alert("No booked tickets to download.");
                return;
            }

            // Check if jsPDF is loaded
            if (typeof window.jspdf === 'undefined') {
                alert('PDF Generator library not loaded. Please refresh the page.');
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            const pageWidth = doc.internal.pageSize.width;
            let yPos = 20;

            // Header
            doc.setFontSize(18);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(40, 40, 40);
            doc.text('Booking Details Report', pageWidth / 2, yPos, { align: 'center' });
            yPos += 10;

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Game ID: ${gameId}`, pageWidth / 2, yPos, { align: 'center' });
            yPos += 8;
            doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, yPos, { align: 'center' });
            yPos += 15;

            // Table Headers
            const headers = [['Ticket', 'Player Name', 'Admin Name', 'Booked By (Agent)', 'Time']];
            const data = bookedTickets.map(t => [
                t.id.replace('TN-', ''),
                t.bookedBy || 'Unknown',
                t.adminBookerName || '-',
                t.bookedByAgent || 'Main',
                new Date(t.bookedAt || Date.now()).toLocaleTimeString()
            ]);

            // AutoTable if available, otherwise manual text
            if (doc.autoTable) {
                doc.autoTable({
                    head: headers,
                    body: data,
                    startY: yPos,
                    theme: 'striped',
                    headStyles: { fillColor: [66, 153, 225] },
                    alternateRowStyles: { fillColor: [245, 245, 245] }
                });
            } else {
                // Fallback basic text list
                doc.setFontSize(10);
                bookedTickets.forEach((t, i) => {
                    const adminStr = t.adminBookerName ? ` (Admin: ${t.adminBookerName})` : '';
                    const text = `${i + 1}. Ticket ${t.id} - ${t.bookedBy}${adminStr} (Agent: ${t.bookedByAgent || 'Main'})`;
                    doc.text(text, 14, yPos);
                    yPos += 7;
                    if (yPos > 280) {
                        doc.addPage();
                        yPos = 20;
                    }
                });
            }

            doc.save(`Bookings_Report_${gameId}.pdf`);

        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('Failed to generate PDF. Check console for details.');
        }
    }



    // ========== TICKET VIEW ==========

    function closeTicketViewModal() {
        const modal = document.getElementById('ticketViewModal');
        if (modal) modal.classList.add('hidden');
    }

    async function showTicketDetails(ticketId, relatedIdsString = null, isWinnerView = false) {
        const modal = document.getElementById('ticketViewModal');
        const content = document.getElementById('ticketViewContent');

        if (!modal || !content) {
            console.warn('TicketViewModal not found in DOM');
            alert('View Ticket: ' + ticketId);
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
                    <h3 style="color: var(--color-accent-teal); font-size: 1.5em; margin-bottom: 5px;">
                        ${tickets.length > 1 ? 'Sheet View' : 'Ticket #' + tickets[0].id}
                    </h3>
                    <div style="color: var(--color-text-secondary); font-size: 0.9em; min-height: 40px;">
                        ${tickets[0].booked
                    ? `
                                Booked by: <span id="ticket-name-${tickets[0].id}" data-original-name="${tickets[0].bookedBy}" style="color:white; font-weight:bold; margin-right:5px;">${tickets[0].bookedBy}</span>
                                ${!isWinnerView ? `<button onclick="AgentController.enableEditMode('${tickets[0].id}')" title="Edit Name" style="background:none; border:none; cursor:pointer; font-size:1.1em;">✏️</button>` : ''}
                            `
                    : 'Status: <span style="color:#00ffc6">Available</span>'
                }
                    </div>
                </div>
                <div class="ticket-container" style="display: flex; flex-direction: column; gap: 20px; align-items: center; max-height: 65vh; overflow-y: auto; padding: 10px;">
            `;

            // Render each ticket
            tickets.forEach(ticket => {
                html += `
                    <div style="width: 100%; border-bottom: 1px dashed rgba(255,255,255,0.1); padding-bottom: 15px; text-align: center;">
                        <div style="font-weight: bold; margin-bottom: 8px; color: var(--color-accent-yellow);">Ticket #${ticket.id}</div>
                        <table class="ticket-table" style="border-collapse: separate; border-spacing: 2px; margin: 0 auto;">
                `;

                for (let row = 0; row < 3; row++) {
                    html += '<tr>';
                    for (let col = 0; col < 9; col++) {
                        const num = ticket.numbers[row][col];
                        const isMarked = ticket.markedNumbers && ticket.markedNumbers.includes(num);

                        let cellStyle = 'width: 32px; height: 32px; text-align: center; border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; font-weight: bold; font-size: 13px;';

                        if (num) {
                            if (isMarked) {
                                cellStyle += 'background: var(--color-accent-teal); color: black; border-color: var(--color-accent-teal);';
                            } else {
                                cellStyle += 'background: #ffffff; color: #000000; border: 1px solid rgba(0,0,0,0.1);';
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
                <div style="text-align: center; margin-top: 20px; display: flex; justify-content: center; gap: 10px;">
                    <button class="btn btn-secondary" onclick="AgentController.closeTicketViewModal()" style="padding: 8px 20px;">Close</button>
                    ${(!isWinnerView && tickets.length === 1 && tickets[0].booked) ? `<button class="btn btn-primary" onclick="AgentController.initUnbookTicket('${tickets[0].id}')" style="padding: 8px 20px; background: #ff4c4c; border: none; color: white;">Unbook Ticket</button>` : ''}
                </div>
            `;

            content.innerHTML = html;

        } catch (e) {
            console.error('Error showing ticket details:', e);
            content.innerHTML = '<p style="text-align:center; color:#ff4c4c; padding: 20px;">Error loading ticket details.</p>';
        }
    }

    // --- Ticket Modification Logic ---
    function enableEditMode(ticketId) {
        const nameSpan = document.getElementById(`ticket-name-${ticketId}`);
        if (!nameSpan) return;

        const currentName = nameSpan.getAttribute('data-original-name');

        // Replace parent content safely
        const container = nameSpan.parentElement;
        container.innerHTML = `
            <div style="display: flex; gap: 5px; align-items: center; justify-content: center; margin-top: 5px;">
                <input type="text" id="edit-name-input-${ticketId}" value="${currentName}" 
                    style="background: rgba(0,0,0,0.3); color: white; border: 1px solid var(--color-accent-teal); padding: 4px 8px; border-radius: 4px; width: 150px; text-align: center;">
                <button onclick="AgentController.saveTicketName('${ticketId}')" class="btn btn-primary btn-small" style="padding: 4px 8px; min-width:30px;">💾</button>
                <button onclick="AgentController.showTicketDetails('${ticketId}')" class="btn btn-secondary btn-small" style="padding: 4px 8px; min-width:30px;">❌</button>
            </div>
            <div style="font-size: 0.8em; color: var(--color-accent-yellow); margin-top: 2px;">Editing Name...</div>
        `;

        // Focus input
        setTimeout(() => {
            const input = document.getElementById(`edit-name-input-${ticketId}`);
            if (input) input.focus();
        }, 100);
    }

    async function saveTicketName(ticketId) {
        const input = document.getElementById(`edit-name-input-${ticketId}`);
        if (!input) return;

        const newName = input.value.trim();
        if (!newName) {
            alert("Name cannot be empty!");
            return;
        }

        const success = await TambolaGame2.updateTicketName(ticketId, newName);
        if (success) {
            // Refresh logic handled inside showTicketDetails when called again
            await refreshAgentData(); // Update main grid names
            showTicketDetails(ticketId); // Reload modal to show new static name
        } else {
            alert("Failed to update name. Please try again.");
        }
    }

    function initUnbookTicket(ticketId) {
        showConfirmationModal('Unbook Ticket', `Are you sure you want to unbook Ticket ${ticketId}? It will be available for others to buy immediately.`, async () => {
            const success = await TambolaGame2.unbookTicket(ticketId);
            if (success) {
                closeConfirmationModal();
                closeTicketViewModal();
                await refreshAgentData();
                await loadAgentAvailableTickets();
                alert(`Ticket ${ticketId} unbooked successfully!`);
            } else {
                alert("Failed to unbook ticket. Please try again.");
            }
        });
    }


    // --- Quick Manage Panel Logic (V2) ---
    function renderQuickManagePanel(bookedTickets) {
        try {
            const container = document.getElementById('quickBookedList');
            const headerEl = document.querySelector('#quickManagePanelHeader') ||
                Array.from(document.querySelectorAll('.control-card h3')).find(h => h.textContent.includes('Quick Manage'));

            if (headerEl) {
                const count = bookedTickets ? bookedTickets.length : 0;
                // Preserve the icon and text, check if we need to set original
                if (!headerEl.getAttribute('data-original-html')) {
                    headerEl.setAttribute('data-original-html', headerEl.innerHTML);
                }
                // V2 style uses Emoji
                headerEl.innerHTML = `📝 Quick Manage Booked Tickets <span style="font-size:0.7em; color:var(--color-accent-teal);">(${count})</span>`;
            }

            if (!container) return;

            if (!bookedTickets || bookedTickets.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: var(--color-text-muted);">No booked tickets found</p>';
                return;
            }

            // Sort by ID safely
            const sortedTickets = [...bookedTickets].sort((a, b) => {
                if (!a || !b) return 0;
                const idA = a.id ? (parseInt(a.id.replace(/\D/g, '')) || 0) : 0;
                const idB = b.id ? (parseInt(b.id.replace(/\D/g, '')) || 0) : 0;
                return idA - idB;
            });

            let html = '<ul style="list-style: none; padding: 0; margin: 0;">';

            sortedTickets.forEach(ticket => {
                if (!ticket || !ticket.id) return;
                const displayName = ticket.bookedBy || 'Unknown';
                const adminInfo = ticket.adminBookerName ? `<span style="color: var(--color-accent-yellow); opacity: 0.8;">admin : ${ticket.adminBookerName}</span>` : '';

                html += `
                    <li style="display: flex; justify-content: space-between; align-items: center; padding: 8px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <div onclick="AgentController.initUnbookTicket('${ticket.id}')" 
                             style="cursor: pointer; color: var(--color-accent-error); font-weight: bold; font-family: monospace; min-width: 80px;"
                             title="Click to Unbook">
                            ${ticket.id}
                        </div>
                        <div style="flex: 1; text-align: center; margin: 0 10px;">${adminInfo}</div>
                        <div id="quick-name-container-${ticket.id}" style="min-width: 150px; text-align: right;">
                            <span id="quick-name-${ticket.id}" 
                                  data-original-name="${displayName}"
                                  onclick="AgentController.enableQuickEdit('${ticket.id}')"
                                  style="cursor: pointer; color: white; border-bottom: 1px dotted var(--color-text-muted);"
                                  title="Click to Edit">
                                ${displayName}
                            </span>
                        </div>
                    </li>
                `;
            });

            html += '</ul>';
            container.innerHTML = html;
        } catch (e) {
            console.error('Error rendering Quick Manage Panel:', e);
            const container = document.getElementById('quickBookedList');
            if (container) container.innerHTML = `<p style="color:red; text-align:center;">Error loading panel</p>`;
        }
    }

    function enableQuickEdit(ticketId) {
        const nameSpan = document.getElementById(`quick-name-${ticketId}`);
        if (!nameSpan) return;

        const currentName = nameSpan.getAttribute('data-original-name');
        const container = document.getElementById(`quick-name-container-${ticketId}`);

        container.innerHTML = `
            <div style="display: flex; justify-content: flex-end; gap: 5px;">
                <input type="text" id="quick-edit-input-${ticketId}" value="${currentName}" 
                    style="background: rgba(0,0,0,0.5); color: white; border: 1px solid var(--color-accent-teal); padding: 2px 5px; border-radius: 4px; width: 120px; font-size: 0.9em;">
                <button onclick="AgentController.saveQuickName('${ticketId}')" style="background:none; border:none; cursor:pointer;">💾</button>
                <button onclick="AgentController.cancelQuickEdit('${ticketId}', '${currentName}')" style="background:none; border:none; cursor:pointer;">❌</button>
            </div>
        `;

        setTimeout(() => document.getElementById(`quick-edit-input-${ticketId}`).focus(), 50);
    }

    function cancelQuickEdit(ticketId, originalName) {
        const container = document.getElementById(`quick-name-container-${ticketId}`);
        container.innerHTML = `
            <span id="quick-name-${ticketId}" 
                  data-original-name="${originalName}"
                  onclick="AgentController.enableQuickEdit('${ticketId}')"
                  style="cursor: pointer; color: white; border-bottom: 1px dotted var(--color-text-muted);"
                  title="Click to Edit">
                ${originalName}
            </span>
        `;
    }

    async function saveQuickName(ticketId) {
        const input = document.getElementById(`quick-edit-input-${ticketId}`);
        if (!input) return;

        const newName = input.value.trim();
        if (!newName) {
            alert("Name cannot be empty!");
            return;
        }

        const success = await TambolaGame2.updateTicketName(ticketId, newName);
        if (success) {
            await refreshAgentData(); // This will re-render the panel with new name
        } else {
            alert("Failed to update name.");
        }
    }



    // ========== ADMIN CONTACT SETTINGS ==========

    function initAdminContactSettings() {
        // Load from Firebase global metadata (using metadata2 specific for this version if separate, 
        // but typically admin contact might be shared or separate. Let's use metadata2 to be safe/consistent)
        database.ref('metadata2/adminContactNumber').on('value', (snapshot) => {
            const number = snapshot.val() || '';
            const input = document.getElementById('adminContactNumber');
            if (input) {
                input.value = number;
            }
            // Sync to localStorage for poster design 2
            localStorage.setItem('laponlo_admin_contact_v2', number);
        });
    }

    async function saveAdminContact() {
        const input = document.getElementById('adminContactNumber');
        const status = document.getElementById('adminContactStatus');

        if (!input || !status) return;

        const number = input.value.trim();
        if (!number) {
            status.textContent = '⚠️ Number cannot be empty';
            status.style.color = '#ff4c4c';
            return;
        }

        try {
            await database.ref('metadata2/adminContactNumber').set(number);
            // Sync to localStorage for poster design
            localStorage.setItem('laponlo_admin_contact', number);

            status.textContent = '✅ Saved successfully!';
            status.style.color = 'var(--color-accent-yellow)';
            setTimeout(() => {
                status.textContent = '';
            }, 3000);
        } catch (error) {
            console.error('Error saving admin number:', error);
            status.textContent = '❌ Error saving to database';
            status.style.color = '#ff4c4c';
        }
    }

    // ========== REPLAY PREVIOUS GAME BOOKINGS ==========

    let replayPanelOpen = false;

    function openReplayBookingsPanel() {
        const panel = document.getElementById('replayBookingsPanel');
        if (!panel) return;
        replayPanelOpen = true;
        panel.style.display = 'block';
        requestAnimationFrame(() => {
            panel.style.opacity = '1';
            panel.style.transform = 'translateY(0)';
        });
        fetchLast5GamesForReplay();
    }

    function closeReplayBookingsPanel() {
        const panel = document.getElementById('replayBookingsPanel');
        if (!panel) return;
        replayPanelOpen = false;
        panel.style.opacity = '0';
        panel.style.transform = 'translateY(20px)';
        setTimeout(() => { panel.style.display = 'none'; }, 280);
    }

    async function fetchLast5GamesForReplay() {
        const listEl = document.getElementById('replayGamesList');
        if (!listEl) return;

        listEl.innerHTML = '<p style="text-align:center; padding: 20px; color: rgba(255,255,255,0.5);">⏳ Loading recent games...</p>';

        try {
            // Exclude the current active game from the list
            const currentGameId = TambolaGame2.getCachedGameId() || await TambolaGame2.getCurrentGameId();

            // Fetch 7 to have enough after filtering out current game
            const snapshot = await database.ref('games2').limitToLast(7).once('value');
            const allGames = snapshot.val() || {};

            const pastGames = Object.values(allGames)
                .filter(g => g.gameId && g.gameId !== currentGameId)
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                .slice(0, 5);

            if (pastGames.length === 0) {
                listEl.innerHTML = '<p style="text-align:center; padding: 20px; color: rgba(255,255,255,0.5);">No previous games found.</p>';
                return;
            }

            listEl.innerHTML = '';
            pastGames.forEach(game => {
                const date = game.createdAt ? new Date(game.createdAt).toLocaleString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit', hour12: true
                }) : 'Unknown date';

                const totalTickets = game.ticketCount || '?';
                const statusLabel = game.gameActive ? '🟢 Active' : '⚫ Ended';

                const card = document.createElement('div');
                card.className = 'replay-game-card';
                card.dataset.gameId = game.gameId;
                card.style.cssText = `
                    background: rgba(255,255,255,0.05);
                    border: 1px solid rgba(255,255,255,0.1);
                    border-radius: 10px;
                    padding: 14px 16px;
                    margin-bottom: 10px;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    position: relative;
                    overflow: hidden;
                `;
                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                        <div>
                            <div style="font-family: monospace; font-size: 0.8em; color: var(--color-accent-teal); margin-bottom:3px;">${game.gameId}</div>
                            <div style="font-size: 0.85em; color: rgba(255,255,255,0.6);">📅 ${date}</div>
                        </div>
                        <div style="text-align:right; flex-shrink:0;">
                            <div style="font-size: 0.75em; color: rgba(255,255,255,0.5);">${statusLabel}</div>
                            <div style="font-size: 0.75em; color: rgba(255,255,255,0.5);">🎫 ${totalTickets} tickets</div>
                        </div>
                    </div>
                    <div id="replay-preview-${game.gameId}" style="display:none; margin-top:12px; border-top:1px solid rgba(255,255,255,0.1); padding-top:12px;"></div>
                `;
                card.addEventListener('mouseenter', () => {
                    card.style.background = 'rgba(0,255,198,0.08)';
                    card.style.borderColor = 'rgba(0,255,198,0.3)';
                });
                card.addEventListener('mouseleave', () => {
                    if (!card.classList.contains('expanded')) {
                        card.style.background = 'rgba(255,255,255,0.05)';
                        card.style.borderColor = 'rgba(255,255,255,0.1)';
                    }
                });
                card.addEventListener('click', (e) => {
                    if (e.target.closest('button')) return;
                    toggleReplayCardExpand(game.gameId);
                });
                listEl.appendChild(card);
            });

        } catch (err) {
            console.error('[Replay] Error fetching games:', err);
            listEl.innerHTML = '<p style="text-align:center; padding: 20px; color:#ff4c4c;">Failed to load games.</p>';
        }
    }

    async function toggleReplayCardExpand(gameId) {
        const card = document.querySelector(`.replay-game-card[data-game-id="${gameId}"]`);
        const preview = document.getElementById(`replay-preview-${gameId}`);
        if (!card || !preview) return;

        const isExpanded = card.classList.contains('expanded');

        // Collapse all other cards first
        document.querySelectorAll('.replay-game-card.expanded').forEach(c => {
            c.classList.remove('expanded');
            c.style.background = 'rgba(255,255,255,0.05)';
            c.style.borderColor = 'rgba(255,255,255,0.1)';
            const p = document.getElementById(`replay-preview-${c.dataset.gameId}`);
            if (p) p.style.display = 'none';
        });

        if (isExpanded) return; // Toggle: clicking expanded card collapses it

        card.classList.add('expanded');
        card.style.background = 'rgba(0,255,198,0.08)';
        card.style.borderColor = 'rgba(0,255,198,0.4)';
        preview.style.display = 'block';
        preview.innerHTML = '<p style="color:rgba(255,255,255,0.5); font-size:0.85em;">⏳ Loading booking details...</p>';

        try {
            const snap = await database.ref(`tickets/${gameId}/booked`).once('value');
            const bookedList = Object.values(snap.val() || {});

            if (bookedList.length === 0) {
                preview.innerHTML = '<p style="color:rgba(255,255,255,0.5); font-size:0.85em; text-align:center;">No booked tickets in this game.</p>';
                return;
            }

            // Show up to 5 as a preview sample
            const sampleSize = Math.min(5, bookedList.length);
            const sampleHtml = bookedList.slice(0, sampleSize).map(t =>
                `<div style="font-size:0.8em; color:rgba(255,255,255,0.7); padding:3px 0;">
                    <span style="color:var(--color-accent-yellow); font-family:monospace;">${t.id}</span>
                    → ${t.bookedBy || 'Unknown'}
                    ${t.adminBookerName ? `<span style="opacity:0.6;">(${t.adminBookerName})</span>` : ''}
                </div>`
            ).join('');

            const moreText = bookedList.length > sampleSize
                ? `<div style="font-size:0.75em; color:rgba(255,255,255,0.4); margin-top:4px;">...and ${bookedList.length - sampleSize} more tickets</div>`
                : '';

            preview.innerHTML = `
                <div style="margin-bottom:10px;">
                    <div style="font-size:0.8em; color:var(--color-accent-teal); font-weight:bold; margin-bottom:8px;">
                        📋 ${bookedList.length} booked ticket(s) will be replayed:
                    </div>
                    ${sampleHtml}
                    ${moreText}
                </div>
                <button id="confirm-replay-${gameId}"
                    onclick="AgentController.confirmReplayBookings('${gameId}')"
                    style="width:100%; padding:10px; border-radius:8px; border:none;
                           background:linear-gradient(135deg,#6C3483 0%,#1A5276 100%);
                           color:white; font-weight:700; font-size:0.9em; cursor:pointer;">
                    ♻️ Confirm — Replay ${bookedList.length} Bookings into Current Game
                </button>
            `;
        } catch (err) {
            console.error('[Replay] Error loading preview:', err);
            preview.innerHTML = '<p style="color:#ff4c4c; font-size:0.85em;">Failed to load booking data.</p>';
        }
    }

    async function confirmReplayBookings(sourceGameId) {
        // Guard: active game must exist
        const currentGameId = TambolaGame2.getCachedGameId() || await TambolaGame2.getCurrentGameId();
        if (!currentGameId) {
            alert('❌ No active game found! Create a new game first.');
            return;
        }
        if (currentGameId === sourceGameId) {
            alert('❌ Cannot replay a game into itself.');
            return;
        }

        const btn = document.getElementById(`confirm-replay-${sourceGameId}`);
        const preview = document.getElementById(`replay-preview-${sourceGameId}`);
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Replaying...'; }

        // Add live progress indicator
        const progressEl = document.createElement('div');
        progressEl.style.cssText = 'margin-top:10px; font-size:0.82em; color:rgba(255,255,255,0.7); text-align:center;';
        progressEl.textContent = '⏳ Starting replay...';
        if (preview) preview.appendChild(progressEl);

        try {
            const snap = await database.ref(`tickets/${sourceGameId}/booked`).once('value');
            const bookedList = Object.values(snap.val() || {});

            if (bookedList.length === 0) {
                progressEl.textContent = '⚠️ No booked tickets found in that game.';
                if (btn) { btn.disabled = false; btn.textContent = '♻️ Confirm Replay'; }
                return;
            }

            let successCount = 0;
            let skippedCount = 0;
            const skippedTickets = [];

            // Process bookings one at a time (atomic transactions)
            for (let i = 0; i < bookedList.length; i++) {
                const ticket = bookedList[i];
                progressEl.textContent = `⏳ Booking ${i + 1} / ${bookedList.length}...`;

                const result = await TambolaGame2.bookTicket(
                    ticket.id,                          // Ticket ID (e.g. "TN-1")
                    ticket.bookedBy || 'Unknown',        // Player name
                    ticket.bookingType || 'single',      // Booking type
                    ticket.bookedByAgent || 'Main',      // Agent ID
                    ticket.adminBookerName || null        // Admin name
                );

                if (result === true) {
                    successCount++;
                } else {
                    skippedCount++;
                    skippedTickets.push(ticket.id);
                }
            }

            // Render final result summary
            if (preview) {
                preview.innerHTML = `
                    <div style="background:rgba(0,255,198,0.08); border:1px solid rgba(0,255,198,0.25);
                                border-radius:8px; padding:14px; text-align:center;">
                        <div style="font-size:1.4em; margin-bottom:6px;">✅</div>
                        <div style="font-weight:bold; color:var(--color-accent-teal); margin-bottom:8px;">Replay Complete!</div>
                        <div style="font-size:0.85em; color:rgba(255,255,255,0.8); margin-bottom:6px;">
                            <strong style="color:var(--color-accent-teal);">${successCount}</strong> tickets re-booked successfully
                        </div>
                        ${skippedCount > 0 ? `
                        <div style="font-size:0.8em; color:rgba(255,180,0,0.9); background:rgba(255,180,0,0.08);
                                    border-radius:6px; padding:8px; margin-top:8px;">
                            ⚠️ <strong>${skippedCount}</strong> ticket(s) skipped — not in new game's available pool
                            ${skippedTickets.length <= 10 ? `<div style="margin-top:4px; font-family:monospace;">${skippedTickets.join(', ')}</div>` : ''}
                        </div>` : ''}
                        <button onclick="AgentController.closeReplayBookingsPanel()"
                            style="margin-top:12px; padding:8px 20px; border-radius:6px;
                                   border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.1);
                                   color:white; cursor:pointer; font-size:0.85em;">
                            Close Panel
                        </button>
                    </div>
                `;
            }

            // Refresh the agent panel to reflect new bookings
            await refreshAgentData();
            await loadAgentAvailableTickets();

        } catch (err) {
            console.error('[Replay] Error during replay:', err);
            progressEl.textContent = '❌ Replay failed. Check console.';
            if (btn) { btn.disabled = false; btn.textContent = '♻️ Retry Replay'; }
        }
    }

    // ========== PUBLIC API ==========

    return {
        // Initialization
        initAgentPage: checkLogin,

        // Login/Logout
        handleLogin,
        handleLogout,

        // Game Actions
        createGame,
        startGame,
        resetGame,

        // Modal Actions
        closeGameControlModal,
        openGameControlModal,
        startNumberCalling: beginNumberCalling,
        endGame,

        // Booking
        toggleBookingStatus,

        // Multi-Ticket Cart (Premium UI)
        agentBookTicket,
        filterAgentTickets,
        toggleAgentTicketSelection,
        prevSlide,
        nextSlide,

        // Ticket Details & Modals
        showTicketDetails,
        closeTicketViewModal,
        enableEditMode,
        saveTicketName,
        initUnbookTicket,

        // Quick Manage Panel
        renderQuickManagePanel,
        enableQuickEdit,
        cancelQuickEdit,
        saveQuickName,

        // Sub-Agent Management
        initCreateSubAgent,
        confirmCreateSubAgent, // Alias
        openManageSubAgentsModal,
        closeManageSubAgentsModal,
        initDeleteSubAgent,

        // Utils
        closeConfirmationModal,

        // Game History
        openGameHistoryModal,
        closeGameHistoryModal,
        downloadGameDetails,
        downloadBookingDetailsPDF,

        // Time Interval & Theme
        setTimeInterval,
        changeGameTheme,



        // Others
        syncPrizesToPoster,
        saveAdminContact,
        saveDraftSettings,
        validatePrizeHierarchy,

        lockInTheme,
        unlockTheme,

        // Schedule
        updateGameSchedule,

        // Replay Previous Bookings
        openReplayBookingsPanel,
        closeReplayBookingsPanel,
        confirmReplayBookings
    };
})();

// Make it globally available
window.AgentController = AgentController;

