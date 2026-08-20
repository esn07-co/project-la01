/**
 * Enhanced Tambola Game Data Management with Firebase Realtime Database
 * Real-time synchronization across all devices and browsers
 */

const TambolaGame = {
    // Prize definitions with winning conditions
    PRIZE_TYPES: {
        'First Full House': { id: 'firstFullHouse', order: 1 },
        'Second Full House': { id: 'secondHouse', order: 2 },
        'Third Full House': { id: 'thirdHouse', order: 3 },
        'Fourth Full House': { id: 'fourthHouse', order: 4 },
        'Fifth Full House': { id: 'fifthHouse', order: 5 },
        'Full Sheet': { id: 'fullSheet', order: 6 },
        'Half Sheet': { id: 'halfSheet', order: 7 },
        'Top Line': { id: 'topLine', order: 8 },
        'Middle Line': { id: 'middleLine', order: 9 },
        'Bottom Line': { id: 'bottomLine', order: 10 },
        'Star': { id: 'star', order: 11 },
        'Early Five': { id: 'early5', order: 12 },
        'Early Seven': { id: 'early7', order: 13 }
    },

    // Initialize game
    init() {
        console.log('🎮 Tambola Game initialized with Firebase');
        // Listen for active game changes
        try {
            database.ref('metadata/activeGameId').on('value', (snapshot) => {
                const gameId = snapshot.val();
                if (gameId) {
                    sessionStorage.setItem('currentGameId', gameId);
                    // Reset cache on new game
                    this._localBookedTicketsCache = null;
                    // Dispatch event for UI updates
                    window.dispatchEvent(new Event('gameIdChanged'));
                }
            });

            // Watch for admin force logout/session version changes in real-time
            if (typeof database !== 'undefined' && database) {
                database.ref('metadata/admin_session_version').on('value', (snapshot) => {
                    const currentVersion = snapshot.val();
                    const localVersion = localStorage.getItem('agentSessionVersion');
                    const isLoggedIn = localStorage.getItem('agentLoggedIn') === 'true';

                    // Triggers if logged in and EITHER:
                    // 1. They don't have a version saved (Legacy sessions logged in before the update)
                    // 2. The local version does not match the active remote version in Firebase
                    if (isLoggedIn && currentVersion && (!localVersion || currentVersion !== localVersion)) {
                        console.warn('Force logout triggered: Session revoked due to password change.');
                        
                        // Clean credentials immediately
                        localStorage.removeItem('agentLoggedIn');
                        localStorage.removeItem('agentId');
                        localStorage.removeItem('agentName');
                        localStorage.removeItem('agentSessionVersion');
                        
                        // Alert user and reload to login screen
                        alert('Your session has expired or the password was changed. Please log in again.');
                        location.reload();
                    }
                });
            }
        } catch (e) {
            console.error('Error initializing listeners:', e);
        }
    },

    // Set visual status (IDLE/SPINNING)
    async setVisualStatus(status) {
        const gameId = await this.getCurrentGameId();
        if (gameId) {
            await database.ref(`games/${gameId}/visualStatus`).set(status);
        }
    },

    // Get current game ID (Async - tries to get from Firebase if not in session)
    async getCurrentGameId() {
        // First check session storage
        let gameId = sessionStorage.getItem('currentGameId');

        // If not in session, try to fetch from Firebase
        if (!gameId) {
            try {
                const snapshot = await database.ref('metadata/activeGameId').once('value');
                gameId = snapshot.val();
                if (gameId) {
                    sessionStorage.setItem('currentGameId', gameId);
                }
            } catch (error) {
                console.error('Error fetching active game ID:', error);
            }
        }

        return gameId;
    },

    // Synchronous check for cached Game ID (Zero Latency)
    getCachedGameId() {
        return sessionStorage.getItem('currentGameId');
    },

    // Cached tickets data
    _cachedTicketsData: null,
    _localBookedTicketsCache: null, // Optimization for callNumber


    // Get game state from Firebase
    async getGameState(refreshTickets = true) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) {
            return this.getInitialState();
        }

        try {
            // Determine what to fetch
            const promises = [
                database.ref(`games/${gameId}`).once('value'),
                database.ref(`winners/${gameId}`).once('value')
            ];

            // Only fetch tickets if requested or not cached
            if (refreshTickets || !this._cachedTicketsData) {
                promises.push(database.ref(`tickets/${gameId}`).once('value'));
            }

            const results = await Promise.all(promises);
            const gameSnapshot = results[0];
            const winnersSnapshot = results[1];

            // Handle tickets data
            let ticketsData;
            if (refreshTickets || !this._cachedTicketsData) {
                const ticketsSnapshot = results[2];
                ticketsData = ticketsSnapshot.val() || {};
                this._cachedTicketsData = ticketsData; // Update cache
            } else {
                ticketsData = this._cachedTicketsData; // Use cache
            }

            const gameData = gameSnapshot.val();
            if (!gameData) {
                return this.getInitialState();
            }

            const winnersData = winnersSnapshot.val() || {};

            const winnersArray = [];
            Object.entries(winnersData).forEach(([prize, data]) => {
                if (data !== false && data.won === true) {
                    if (data.winners && Array.isArray(data.winners)) {
                        data.winners.forEach(winner => {
                            winnersArray.push({
                                prize,
                                ticketId: winner.ticketId,
                                userName: winner.userName,
                                timestamp: winner.timestamp || data.timestamp,
                                relatedTickets: winner.relatedTickets || data.relatedTickets
                            });
                        });
                    } else if (data.ticketId) {
                        winnersArray.push({
                            prize,
                            ticketId: data.ticketId,
                            userName: data.userName,
                            timestamp: data.timestamp,
                            relatedTickets: data.relatedTickets
                        });
                    }
                }
            });

            const state = {
                ...gameData,
                availableTickets: Object.values(ticketsData.available || {}),
                bookedTickets: Object.values(ticketsData.booked || {}),
                winners: winnersArray
            };

            // CACHING
            try {
                localStorage.setItem(`tambola_cached_state_v1_${gameId}`, JSON.stringify(state));
            } catch (e) { }

            return state;
        } catch (error) {
            console.error('Error getting game state:', error);
            return this.getInitialState();
        }
    },

    // Get initial state
    getInitialState() {
        return {
            gameActive: false,
            gameId: null,
            calledNumbers: [],
            availableTickets: [],
            bookedTickets: [],
            winners: [],
            selectedPrizes: Object.keys(this.PRIZE_TYPES),
            claimedPrizes: [],
            autoCallEnabled: false,
            autoCallInterval: 5000,
            agentLoggedIn: false,
            bookingClosed: false,
            displayMode: 'wheel' // Default to wheel for backward compatibility
        };
    },

    // Save game state to Firebase
    async saveGameState(gameData) {
        if (!gameData.gameId) return;

        try {
            await database.ref(`games/${gameData.gameId}`).update({
                gameId: gameData.gameId,
                gameActive: gameData.gameActive,
                autoCallEnabled: gameData.autoCallEnabled,
                autoCallInterval: gameData.autoCallInterval,
                selectedPrizes: gameData.selectedPrizes,
                claimedPrizes: gameData.claimedPrizes,
                calledNumbers: gameData.calledNumbers,
                updatedAt: Date.now()
            });
        } catch (error) {
            console.error('Error saving game state:', error);
        }
    },

    // Reset game
    async resetGame() {
        const gameId = await this.getCurrentGameId();
        if (gameId) {
            try {
                // Don't delete the data, just clear the active game ID
                await database.ref('metadata/activeGameId').remove();
                sessionStorage.removeItem('currentGameId');
            } catch (error) {
                console.error('Error resetting game:', error);
            }
        }
    },

    // Generate unique Tambola ticket (3 rows x 9 columns)
    generateTicket(ticketId) {
        const ticket = {
            id: ticketId,
            numbers: [],
            booked: false,
            bookedBy: null,
            markedNumbers: []
        };

        for (let row = 0; row < 3; row++) {
            const rowNumbers = [];
            const columnsToFill = this.getRandomColumns(5);

            for (let col = 0; col < 9; col++) {
                if (columnsToFill.includes(col)) {
                    const min = col === 0 ? 1 : col * 10;
                    const max = col === 8 ? 90 : (col + 1) * 10 - 1;
                    let num;
                    do {
                        num = Math.floor(Math.random() * (max - min + 1)) + min;
                    } while (ticket.numbers.flat().includes(num));
                    rowNumbers.push(num);
                } else {
                    rowNumbers.push(null);
                }
            }
            ticket.numbers.push(rowNumbers);
        }

        // Sort numbers in each column
        for (let col = 0; col < 9; col++) {
            const colNumbers = [];
            for (let row = 0; row < 3; row++) {
                if (ticket.numbers[row][col] !== null) {
                    colNumbers.push({ row, num: ticket.numbers[row][col] });
                }
            }
            colNumbers.sort((a, b) => a.num - b.num);
            colNumbers.forEach((item, idx) => {
                ticket.numbers[item.row][col] = colNumbers[idx].num;
            });
        }

        return ticket;
    },

    // Generate a unique signature for a ticket based on its numbers
    getTicketSignature(ticket) {
        // Create a unique string from sorted numbers
        const allNumbers = ticket.numbers.flat().filter(n => n !== null).sort((a, b) => a - b);
        return allNumbers.join(',');
    },

    // Generate a guaranteed unique ticket that doesn't match any existing signatures
    generateUniqueTicket(ticketId, existingSignatures, maxAttempts = 100) {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const ticket = this.generateTicket(ticketId);
            const signature = this.getTicketSignature(ticket);

            if (!existingSignatures.has(signature)) {
                existingSignatures.add(signature);
                return ticket;
            }
        }

        // If we couldn't generate a unique ticket after many attempts,
        // use a more deterministic approach
        return this.generateDeterministicTicket(ticketId, existingSignatures);
    },

    // Fallback: Generate ticket with deterministic number selection
    generateDeterministicTicket(ticketId, existingSignatures) {
        const maxAttempts = 500;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const ticket = {
                id: ticketId,
                numbers: [],
                booked: false,
                bookedBy: null,
                markedNumbers: []
            };

            // Use a different randomization seed for variety
            const usedNumbers = new Set();

            for (let row = 0; row < 3; row++) {
                const rowNumbers = [];
                // Shuffle column selection differently each attempt
                const allCols = [0, 1, 2, 3, 4, 5, 6, 7, 8];
                for (let i = allCols.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [allCols[i], allCols[j]] = [allCols[j], allCols[i]];
                }
                const columnsToFill = allCols.slice(0, 5).sort((a, b) => a - b);

                for (let col = 0; col < 9; col++) {
                    if (columnsToFill.includes(col)) {
                        const min = col === 0 ? 1 : col * 10;
                        const max = col === 8 ? 90 : (col + 1) * 10 - 1;

                        // Get all available numbers for this column
                        const availableNums = [];
                        for (let n = min; n <= max; n++) {
                            if (!usedNumbers.has(n)) {
                                availableNums.push(n);
                            }
                        }

                        if (availableNums.length === 0) {
                            // Column exhausted, retry
                            break;
                        }

                        const num = availableNums[Math.floor(Math.random() * availableNums.length)];
                        usedNumbers.add(num);
                        rowNumbers.push(num);
                    } else {
                        rowNumbers.push(null);
                    }
                }

                if (rowNumbers.filter(n => n !== null).length !== 5) {
                    // Row didn't get 5 numbers, retry whole ticket
                    break;
                }

                ticket.numbers.push(rowNumbers);
            }

            if (ticket.numbers.length === 3) {
                // Sort numbers in each column
                for (let col = 0; col < 9; col++) {
                    const colNumbers = [];
                    for (let row = 0; row < 3; row++) {
                        if (ticket.numbers[row][col] !== null) {
                            colNumbers.push({ row, num: ticket.numbers[row][col] });
                        }
                    }
                    colNumbers.sort((a, b) => a.num - b.num);
                    colNumbers.forEach((item, idx) => {
                        ticket.numbers[item.row][col] = colNumbers[idx].num;
                    });
                }

                const signature = this.getTicketSignature(ticket);
                if (!existingSignatures.has(signature)) {
                    existingSignatures.add(signature);
                    return ticket;
                }
            }
        }

        // Final fallback - should never reach here with proper algorithm
        console.warn(`Warning: Could not generate unique ticket ${ticketId} after ${maxAttempts} attempts`);
        const ticket = this.generateTicket(ticketId);
        existingSignatures.add(this.getTicketSignature(ticket));
        return ticket;
    },

    getRandomColumns(count) {
        const columns = [];
        while (columns.length < count) {
            const col = Math.floor(Math.random() * 9);
            if (!columns.includes(col)) {
                columns.push(col);
            }
        }
        return columns.sort((a, b) => a - b);
    },

    // Create new game with prize selection and financials
    async createGame(ticketCount, selectedPrizes = null, ticketPrice = 0, prizeAmounts = {}, displayMode = 'wheel', gameStartTime = null) {
        const gameId = 'GAME_' + Date.now();
        const existingSignatures = new Set();
        const ticketsBatch = {}; // Object for batch write

        // Generate unique tickets (synchronous, fast)
        console.log(`Generating ${ticketCount} unique tickets using TicketEngine (Strip Logic) for V1...`);
        const startTime = Date.now();

        // Game strictly respects selectedPrizes passed from Agent Panel.
        if (selectedPrizes && Array.isArray(selectedPrizes)) {
            console.log('[GameData] Creating game with selected prizes:', selectedPrizes);
        }

        // Use Validation-Pipeline TicketEngine if available
        let generatedTickets = [];
        if (typeof TicketEngine !== 'undefined') {
            console.log(`✅ Using STRICT PIPELINE ENGINE (Set-Based Generation)`);
            generatedTickets = TicketEngine.generateTickets(ticketCount);
        } else {
            console.error('TicketEngine not found! Falling back to legacy generation.');
            for (let i = 0; i < ticketCount; i++) {
                generatedTickets.push(this.generateUniqueTicket(`TN-${i + 1}`, existingSignatures));
            }
        }

        generatedTickets.forEach(ticket => {
            ticketsBatch[ticket.id] = ticket;
        });

        console.log(`Generated ${ticketCount} unique tickets in ${Date.now() - startTime}ms`);

        try {
            // Save game data
            console.log('Saving game data to Firebase...');
            await database.ref(`games/${gameId}`).set({
                gameId: gameId,
                gameActive: false,
                visualStatus: 'IDLE',
                displayMode: displayMode, // 'wheel' or 'panel'
                gameTime: gameStartTime,  // Store start time (timestamp)
                autoCallEnabled: false,
                autoCallInterval: 5000,
                selectedPrizes: selectedPrizes || Object.keys(this.PRIZE_TYPES),
                ticketPrice: parseFloat(ticketPrice) || 0,
                ticketCount: ticketCount, // Save for poster data sync
                prizeAmounts: prizeAmounts || {},
                claimedPrizes: [],
                calledNumbers: [],
                createdAt: Date.now(),
                updatedAt: Date.now()
            });

            // BATCH WRITE: Save ALL tickets in a single operation
            console.log('Saving tickets to Firebase (batch write)...');
            await database.ref(`tickets/${gameId}/available`).set(ticketsBatch);
            console.log('Tickets saved successfully!');

            // Initialize winners node
            const winnersStructure = {};
            const prizesToUse = selectedPrizes || Object.keys(this.PRIZE_TYPES);
            prizesToUse.forEach(prize => {
                winnersStructure[prize] = false;
            });
            await database.ref(`winners/${gameId}`).set(winnersStructure);

            // Set global active game ID
            await database.ref('metadata/activeGameId').set(gameId);
            sessionStorage.setItem('currentGameId', gameId);

            // --- PHP SYNC (non-blocking) ---
            fetch('../api/create_game.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    gameId,
                    selectedPrizes: prizesToUse
                })
            }).catch(e => console.error('PHP Sync Error:', e));

            console.log(`Game ${gameId} created successfully with ${ticketCount} tickets!`);
            return gameId;
        } catch (error) {
            console.error('Error creating game:', error);
            return null;
        }
    },

    // Start game
    async startGame() {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return;

        try {
            await database.ref(`games/${gameId}`).update({
                gameActive: true,
                updatedAt: Date.now()
            });
        } catch (error) {
            console.error('Error starting game:', error);
        }
    },

    // Pause auto calling
    async pauseAutoCalling() {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return;

        try {
            await database.ref(`games/${gameId}`).update({
                autoCallEnabled: false,
                updatedAt: Date.now()
            });
        } catch (error) {
            console.error('Error pausing game:', error);
        }
    },

    // Set booking status (Open/Closed)
    async setBookingStatus(closed) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return;

        try {
            await database.ref(`games/${gameId}`).update({
                bookingClosed: closed,
                updatedAt: Date.now()
            });
        } catch (error) {
            console.error('Error updating booking status:', error);
        }
    },


    // Call next random number (for auto-calling)
    async callNextRandomNumber() {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return null;

        try {
            const snapshot = await database.ref(`games/${gameId}/calledNumbers`).once('value');
            const calledNumbers = snapshot.val() || [];

            const uncalledNumbers = [];
            for (let i = 1; i <= 90; i++) {
                if (!calledNumbers.includes(i)) {
                    uncalledNumbers.push(i);
                }
            }

            if (uncalledNumbers.length === 0) {
                await database.ref(`games/${gameId}`).update({
                    autoCallEnabled: false
                });
                return null;
            }

            const randomIndex = Math.floor(Math.random() * uncalledNumbers.length);
            const numberToCall = uncalledNumbers[randomIndex];

            await this.callNumber(numberToCall);

            return numberToCall;
        } catch (error) {
            console.error('Error calling next number:', error);
            return null;
        }
    },

    // Call a number
    async callNumber(number) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return;

        try {
            const calledNumbersRef = database.ref(`games/${gameId}/calledNumbers`);
            let finalCalledNumbers = [];
            let numberAdded = false;

            // USE TRANSACTION to prevent race conditions/data loss
            // This ensures that even if multiple agents are calling, the list remains consistent
            await calledNumbersRef.transaction((currentNumbers) => {
                if (currentNumbers === null) {
                    return [number];
                }
                if (Array.isArray(currentNumbers)) {
                    if (currentNumbers.includes(number)) {
                        // Already called, abort
                        return;
                    }
                    return [...currentNumbers, number];
                }
                return [number]; // Should not happen if data is clean
            }, (error, committed, snapshot) => {
                if (error) {
                    console.error('Transaction failed:', error);
                } else if (committed) {
                    finalCalledNumbers = snapshot.val() || [];
                    numberAdded = true;
                }
            });

            if (numberAdded) {
                // Number successfully added to DB. Now verify winners.

                // Update timestamp (fire and forget, generic update)
                database.ref(`games/${gameId}`).update({ updatedAt: Date.now() });

                // --- 🏆 CLIENT-SIDE WINNER DETECTION (WinnerEngine) ---
                // "The Best Winner Detection Engine" - Handles sequential Full Houses & prevents double claiming
                if (window.WinnerEngine) {
                    try {
                        let mappedBookedTickets = this._localBookedTicketsCache;

                        // OPTIMIZATION: Fetch tickets ONLY if not cached locally
                        if (!mappedBookedTickets) {
                            console.log('⚡ fetching tickets from DB for WinnerEngine (Caching V1)...');
                            const bookedSnap = await database.ref(`tickets/${gameId}/booked`).once('value');
                            mappedBookedTickets = bookedSnap.val() || {};
                            this._localBookedTicketsCache = mappedBookedTickets;
                        }

                        const [winnersSnap, settingsSnap] = await Promise.all([
                            database.ref(`winners/${gameId}`).once('value'),
                            database.ref(`games/${gameId}/selectedPrizes`).once('value')
                        ]);

                        const currentWinners = winnersSnap.val() || {};
                        const activePrizes = settingsSnap.val() || null;

                        // SANITIZE: Ensure calledNumbers is an array of numbers (Type-Strictness)
                        const sanitizedCalled = (finalCalledNumbers || []).map(n => parseInt(n)).filter(n => !isNaN(n));

                        console.log(`[WinnerEngine V1] Checking winners for number ${number}. Sanitized Called List: ${sanitizedCalled.length}`);

                        // Run the robust detection logic using the TRANSACTION-VERIFIED list
                        const detected = window.WinnerEngine.checkWinners(sanitizedCalled, mappedBookedTickets, currentWinners, activePrizes);

                        if (detected.length > 0) {
                            console.log("🏆 WinnerEngine detected winners:", detected.map(w => w.prize).join(', '));
                            const updates = {};

                            // Group winners by prize to handle shared wins (simultaneous winners)
                            const winnersByPrize = {};
                            detected.forEach(w => {
                                if (!winnersByPrize[w.prize]) winnersByPrize[w.prize] = [];
                                winnersByPrize[w.prize].push(w);
                            });

                            Object.entries(winnersByPrize).forEach(([prize, winners]) => {
                                const primary = winners[0];
                                const entry = {
                                    won: true,
                                    ticketId: primary.ticketId, // Legacy/Primary support
                                    userName: primary.userName,
                                    timestamp: primary.timestamp || Date.now(),
                                    numbers: primary.numbers,
                                    relatedTickets: primary.relatedTickets // Save the full set (e.g. 1-6)
                                };

                                // If shared win, add detailed list
                                if (winners.length > 1) {
                                    entry.winners = winners.map(w => ({
                                        ticketId: w.ticketId,
                                        userName: w.userName,
                                        timestamp: w.timestamp || Date.now(),
                                        numbers: w.numbers,
                                        relatedTickets: w.relatedTickets
                                    }));
                                }

                                updates[`winners/${gameId}/${prize}`] = entry;
                            });

                            if (Object.keys(updates).length > 0) {
                                await database.ref().update(updates);
                                console.log("✅ Winners committed to Firebase by Client Engine");
                            }
                        }
                    } catch (e) {
                        console.error("WinnerEngine Error:", e);
                    }
                }
            } else {
                console.warn(`⚠️ Number ${number} was already called! (Race condition prevented duplicate)`);
            }

        } catch (error) {
            console.error('Error calling number:', error);
        }
    },

    // Book a ticket
    async bookTicket(ticketId, userName, bookingType = 'single', agentId = 'Main', adminBookerName = null) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return false;

        try {
            const ticketRef = database.ref(`tickets/${gameId}/available/${ticketId}`);
            const snapshot = await ticketRef.once('value');
            const ticket = snapshot.val();

            if (!ticket) return false;

            // Update ticket
            ticket.booked = true;
            ticket.bookedBy = userName; // Player Name
            ticket.bookedByAgent = agentId; // Agent Account ID
            if (adminBookerName) {
                ticket.adminBookerName = adminBookerName; // Specific Admin Name
            }
            ticket.bookingType = bookingType;
            ticket.markedNumbers = [];
            ticket.bookedAt = Date.now();

            // Move to booked
            await database.ref(`tickets/${gameId}/booked/${ticketId}`).set(ticket);
            await ticketRef.remove();

            // Invalidate cache so WinnerEngine gets fresh data
            this._localBookedTicketsCache = null;

            // --- PHP SYNC ---
            fetch('../api/book_ticket.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    gameId,
                    ticketId: ticket.id,
                    userName: ticket.bookedBy,
                    agentId: ticket.bookedByAgent,
                    adminBookerName: ticket.adminBookerName || null,
                    numbers: ticket.numbers
                })
            }).catch(e => console.error('PHP Sync Error:', e));

            // Reset local cache to ensure WinnerEngine sees the new booking next check
            this._localBookedTicketsCache = null;
            return true;
        } catch (error) {
            console.error('Error booking ticket:', error);
            return false;
        }
    },

    // Unbook a ticket (Return to available)
    async unbookTicket(ticketId) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return false;

        try {
            const ticketRef = database.ref(`tickets/${gameId}/booked/${ticketId}`);
            const snapshot = await ticketRef.once('value');
            const ticket = snapshot.val();

            if (!ticket) return false;

            // Remove booking data
            ticket.booked = false;
            ticket.bookedBy = null;
            ticket.bookedByAgent = null;
            ticket.bookingType = null;
            ticket.bookedAt = null;
            ticket.markedNumbers = [];

            // Move to available
            await database.ref(`tickets/${gameId}/available/${ticketId}`).set(ticket);
            await ticketRef.remove();

            // Invalidate cache so WinnerEngine gets fresh data
            this._localBookedTicketsCache = null;

            console.log(`Ticket ${ticketId} unbooked successfully.`);
            // Reset local cache
            this._localBookedTicketsCache = null;
            return true;
        } catch (error) {
            console.error('Error unbooking ticket:', error);
            return false;
        }
    },

    // Update booked ticket name
    async updateTicketName(ticketId, newName) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return false;

        try {
            // 1. Update the bookedBy field in TICKETS node
            await database.ref(`tickets/${gameId}/booked/${ticketId}/bookedBy`).set(newName);

            // Also update updatedAt timestamp
            await database.ref(`tickets/${gameId}/booked/${ticketId}/updatedAt`).set(Date.now());

            // 2. ALSO Update the WINNERS node if this ticket has won any prize
            // Fetch current winners
            const winnersSnapshot = await database.ref(`winners/${gameId}`).once('value');
            const winnersData = winnersSnapshot.val();

            if (winnersData) {
                const updates = {};
                let hasUpdates = false;

                Object.keys(winnersData).forEach(prizeKey => {
                    const prizeData = winnersData[prizeKey];
                    // Check if this prize was won by this ticketId
                    // Case 1: Simple object (single winner)
                    if (prizeData && prizeData.ticketId === ticketId) {
                        updates[`winners/${gameId}/${prizeKey}/userName`] = newName;
                        hasUpdates = true;
                    }
                    // Case 2: Array or shared winners (if specific structure exists)
                    else if (prizeData && prizeData.winners && Array.isArray(prizeData.winners)) {
                        prizeData.winners.forEach((w, index) => {
                            if (w.ticketId === ticketId) {
                                updates[`winners/${gameId}/${prizeKey}/winners/${index}/userName`] = newName;
                                hasUpdates = true;
                            }
                        });
                    }
                });

                if (hasUpdates) {
                    await database.ref().update(updates);
                    console.log(`Synced name update to winners node for Ticket ${ticketId}`);
                }
            }

            console.log(`Ticket ${ticketId} name updated to ${newName}`);
            // Reset local cache
            this._localBookedTicketsCache = null;
            return true;
        } catch (error) {
            console.error('Error updating ticket name:', error);
            return false;
        }
    },

    // Get available tickets
    async getAvailableTickets() {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return [];

        try {
            const snapshot = await database.ref(`tickets/${gameId}/available`).once('value');
            const tickets = snapshot.val() || {};
            return Object.values(tickets);
        } catch (error) {
            console.error('Error getting available tickets:', error);
            return [];
        }
    },

    // Generate additional tickets for an existing game
    async generateAdditionalTickets(count, generatedBy = 'Main') {
        const gameId = await this.getCurrentGameId();
        if (!gameId) {
            console.error('No active game found');
            return { success: false, error: 'No active game', generatedCount: 0 };
        }

        if (count < 1 || count > 500) {
            return { success: false, error: 'Invalid count (1-500)', generatedCount: 0 };
        }

        try {
            // Get existing tickets to avoid duplicates
            const [availableSnapshot, bookedSnapshot] = await Promise.all([
                database.ref(`tickets/${gameId}/available`).once('value'),
                database.ref(`tickets/${gameId}/booked`).once('value')
            ]);

            const existingAvailable = availableSnapshot.val() || {};
            const existingBooked = bookedSnapshot.val() || {};

            // Build existing signatures set
            const existingSignatures = new Set();
            Object.values(existingAvailable).forEach(ticket => {
                existingSignatures.add(this.getTicketSignature(ticket));
            });
            Object.values(existingBooked).forEach(ticket => {
                existingSignatures.add(this.getTicketSignature(ticket));
            });

            // Find the highest existing ticket number
            let maxTicketNum = 0;
            [...Object.keys(existingAvailable), ...Object.keys(existingBooked)].forEach(id => {
                const num = parseInt(id.replace('TN-', ''));
                if (num > maxTicketNum) maxTicketNum = num;
            });

            // Generate new unique tickets using TicketEngine
            const newTickets = {};
            console.log(`Generating ${count} additional tickets using TicketEngine (Strip Logic) for V1...`);
            const startTime = Date.now();

            let newBatch = [];
            if (typeof TicketEngine !== 'undefined') {
                const tempBatch = TicketEngine.generateTickets(count);
                newBatch = tempBatch.map((t, idx) => {
                    t.id = `TN-${maxTicketNum + 1 + idx}`;
                    t.generatedBy = generatedBy;
                    t.generatedAt = Date.now();
                    return t;
                });
            } else {
                console.error('TicketEngine not found! Falling back to legacy.');
                for (let i = 0; i < count; i++) {
                    const ticketId = `TN-${maxTicketNum + 1 + i}`;
                    const ticket = this.generateUniqueTicket(ticketId, existingSignatures);
                    ticket.generatedBy = generatedBy;
                    ticket.generatedAt = Date.now();
                    newBatch.push(ticket);
                }
            }

            newBatch.forEach(t => newTickets[t.id] = t);

            console.log(`Generated ${count} tickets in ${Date.now() - startTime}ms`);

            // Save to Firebase (merge with existing)
            await database.ref(`tickets/${gameId}/available`).update(newTickets);

            console.log(`Successfully added ${count} new tickets to game ${gameId}`);
            return {
                success: true,
                generatedCount: count,
                startingTicketId: `TN-${maxTicketNum + 1}`,
                endingTicketId: `TN-${maxTicketNum + count}`
            };
        } catch (error) {
            console.error('Error generating additional tickets:', error);
            return { success: false, error: error.message, generatedCount: 0 };
        }
    },

    // ========== SUB-AGENT MANAGEMENT ==========

    // Get all sub-agents
    async getSubAgents() {
        try {
            const response = await fetch('../api/get_sub_agents.php');
            const data = await response.json();
            if (data.success) {
                return data.subAgents.map(a => ({
                    ...a,
                    name: a.display_name // Map for compatibility
                }));
            }
            return [];
        } catch (error) {
            console.error('Error fetching sub-agents:', error);
            return [];
        }
    },

    // Create a sub-agent
    async createSubAgent(displayName, username, password) {
        try {
            const response = await fetch('../api/create_sub_agent.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ displayName, username, password })
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to create sub-agent');
            }
            return data;
        } catch (error) {
            console.error('Error creating sub-agent:', error);
            throw error;
        }
    },

    // Delete a sub-agent
    async deleteSubAgent(subAgentId) {
        try {
            const response = await fetch('../api/delete_sub_agent.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subAgentId })
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to delete sub-agent');
            }
            return true;
        } catch (error) {
            console.error('Error deleting sub-agent:', error);
            throw error;
        }
    },

    // Get booked tickets for a user
    async getUserTickets(userName) {
        const gameId = await this.getCurrentGameId();
        if (!gameId) return [];

        try {
            const snapshot = await database.ref(`tickets/${gameId}/booked`).once('value');
            const tickets = snapshot.val() || {};
            return Object.values(tickets).filter(t => t.bookedBy === userName);
        } catch (error) {
            console.error('Error getting user tickets:', error);
            return [];
        }
    },

    // Check all winning conditions
    // DEPRECATED: Winner checking is now handled by server-side PHP
    async checkAllWinners() {
        console.log('Client-side winner check disabled. Relying on server push.');
    },

    // Check specific win condition
    // DEPRECATED
    checkWinCondition(prizeName, bookedTickets, gameData) {
        return null;
    },

    checkLine(ticket, rowIndex) { return false; },
    checkStar(ticket) { return false; },
    checkFullHouse(ticket) { return false; },
    checkHalfSheet(ticket, bookedTickets) { return false; },
    checkFullSheet(ticket, bookedTickets) { return false; },

    // Add winner
    // DEPRECATED: Winners are added by PHP backend
    async addWinner(prize, ticketId, userName) {
        // No-op
    },

    // Agent login
    async login(password) {
        try {
            const response = await fetch('../api/agent_login.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            });
            const data = await response.json();

            if (data.success) {
                // --- NEW: Fetch current session version from Firebase ---
                let currentVersion = '1';
                try {
                    const snapshot = await database.ref('metadata/admin_session_version').once('value');
                    currentVersion = snapshot.val() || '1';
                } catch (err) {
                    console.error('Error fetching admin_session_version:', err);
                }

                // Save credentials and session version
                localStorage.setItem('agentLoggedIn', 'true');
                localStorage.setItem('agentId', data.agentId || 'Main');
                localStorage.setItem('agentName', data.agentName || 'Admin');
                localStorage.setItem('agentSessionVersion', currentVersion); // <-- Save version
                return true;
            } else {
                console.warn('Login failed:', data.message);
            }
        } catch (error) {
            console.error('Login API error:', error);
        }
        return false;
    },

    // Agent logout
    logout() {
        // CHANGED: Use localStorage instead of sessionStorage
        localStorage.removeItem('agentLoggedIn');
        localStorage.removeItem('agentId');
        localStorage.removeItem('agentName');
        localStorage.removeItem('agentSessionVersion'); // <-- Clear version
    },

    // Check if agent is logged in
    isAgentLoggedIn() {
        // CHANGED: Use localStorage instead of sessionStorage
        return localStorage.getItem('agentLoggedIn') === 'true';
    }
};

// Make it globally available
window.TambolaGame = TambolaGame;

// Initialize on load
TambolaGame.init();

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TambolaGame;
}
