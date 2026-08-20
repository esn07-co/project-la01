/**
 * Tambola Winner Engine V2.1
 * Updated with STAR, HALF SHEET, and FULL SHEET conditions.
 * "The Best Winner Detection Engine"
 * 
 * Objectives:
 * 1. 100% Accurate detection of all standard Tambola patterns.
 * 2. Strict adherence to precedence rules (First FH, Second FH, etc.).
 * 3. Prevention of "Double Dipping" on sequential prizes (e.g., Ticket 41 cannot win FH1 and FH2).
 * 4. High Performance for checking 500+ tickets instantly.
 */

const WinnerEngine = (() => {

    // Prize Definitions and precendence
    const PATTERNS = {
        'Early Five': { type: 'count', count: 5, exclusive: true }, // Once claimed, gone (usually)
        'Early Seven': { type: 'count', count: 7, exclusive: true },
        'Star': { type: 'custom' },
        'Top Line': { type: 'row', rowIndex: 0 },
        'Middle Line': { type: 'row', rowIndex: 1 },
        'Bottom Line': { type: 'row', rowIndex: 2 },
        'First Full House': { type: 'full', rank: 1 },
        'Second Full House': { type: 'full', rank: 2 },
        'Third Full House': { type: 'full', rank: 3 },
        'Fourth Full House': { type: 'full', rank: 4 },
        'Fifth Full House': { type: 'full', rank: 5 },
        'Half Sheet': { type: 'sheet' },
        'Full Sheet': { type: 'sheet' }
    };

    /**
     * Main Check Function
     * @param {Array} calledNumbers Array of numbers called so far (integers)
     * @param {Object} ticketsMap Object of { ticketId: TicketData }
     * @param {Object} currentWinners State of winners from Firebase/DB { prizeKey: { won: boolean, ticketId: string, ... } }
     * @param {Array} activePrizes Optional list of strings. If provided, ONLY these prizes are checked.
     * @returns {Array} New winners detected in this tick [{ prize, ticketId, numbers }]
     */
    function checkWinners(calledNumbers, ticketsMap, currentWinners = {}, activePrizes = null) {
        const newWinners = [];
        // Ensure calledNumbers is a flat array
        const flatCalled = Array.isArray(calledNumbers) ? calledNumbers : Object.values(calledNumbers || {});
        // STRICT TYPE LOGIC: Ensure all called numbers are Integers for Set lookup
        const calledSet = new Set(flatCalled.map(n => parseInt(n)).filter(n => !isNaN(n)));

        console.log(`[WinnerEngine] Total Booked Tickets to check: ${Object.keys(ticketsMap).length}`);
        console.log(`[WinnerEngine] Numbers called: ${flatCalled.length}`);
        console.log(`[WinnerEngine] Global Prize Filter (null=check all):`, activePrizes);

        console.log(`[WinnerEngine] Global Prize Filter Type: ${typeof activePrizes}`, activePrizes);

        // Helper to check if prize is enabled in this game
        const isPrizeActive = (key) => {
            if (!activePrizes) return true; // If null, assume all active (legacy behavior)

            const prizesArray = Array.isArray(activePrizes) ? activePrizes : Object.values(activePrizes);
            // Robust check: trim strings to avoid whitespace mismatch
            return prizesArray.some(p => String(p).trim() === key.trim());
        };

        // 1. Pre-calculate marked counts/status for allow tickets for speed
        // Filter out unbooked tickets if passed in raw
        let activeTickets = Object.values(ticketsMap).filter(t => t.booked);

        // Fallback: If 0 booked tickets found but map has items, assume all are booked (Safety Net)
        if (activeTickets.length === 0 && Object.keys(ticketsMap).length > 0) {
            console.warn('[WinnerEngine] ⚠️ No tickets with "booked: true" found. Falling back to treating ALL as active.');
            activeTickets = Object.values(ticketsMap);
        }

        // Track who has ALREADY won Full House prizes to prevent duplicates in sequential FH
        const fhWinnersSet = new Set();
        Object.entries(currentWinners).forEach(([key, data]) => {
            if (key.includes('Full House') && data && (data.won === true || data.ticketId)) {
                if (data.ticketId) fhWinnersSet.add(data.ticketId);
                if (data.winners && Array.isArray(data.winners)) {
                    data.winners.forEach(w => {
                        if (w.ticketId) fhWinnersSet.add(w.ticketId);
                    });
                }
            }
        });

        // 2. Iterate all tickets
        for (const ticket of activeTickets) {
            try {
                analyzeTicket(ticket, calledSet, currentWinners, newWinners, fhWinnersSet, isPrizeActive, activePrizes);
            } catch (err) {
                console.error(`[WinnerEngine] CRASH analyzing ticket ${ticket.id}:`, err);
            }
        }

        // 3. CHECK SHEET/BOOKING BASED PRIZES (Half/Full Sheet)
        try {
            checkSheetWinners(activeTickets, calledSet, currentWinners, newWinners, isPrizeActive);
        } catch (err) {
            console.error('[WinnerEngine] CRASH in checkSheetWinners:', err);
        }

        if (newWinners.length > 0) {
            console.log(`[WinnerEngine] DETECTION SUCCESS: Found ${newWinners.length} new winners!`);
        }

        return newWinners;
    }

    /**
     * Analyzes a single ticket against all available prizes
     */
    function analyzeTicket(ticket, calledSet, currentWinners, newWinners, fhWinnersSet, isPrizeActive, activePrizes) {
        // Fast Markup Calculation
        let totalMarked = 0;
        let rowMarked = [0, 0, 0];
        let markedIndices = [];

        // CRITICAL FIX: Firebase converts arrays with null to sparse objects.
        // When reading ticket.numbers[r][c], if cell was null it returns undefined (NOT null).
        // The old check `num !== null` passed for undefined, then parseInt(undefined) = NaN.
        // calledSet.has(NaN) always false - causing one number per row to never match!
        for (let r = 0; r < 3; r++) {
            // Handle Firebase sparse array: row might be object or array
            const row = ticket.numbers[r] || [];
            for (let c = 0; c < 9; c++) {
                const rawNum = row[c];
                // Robust check: must be a valid number (not null, undefined, 0, "", NaN)
                if (rawNum !== null && rawNum !== undefined && rawNum !== 0 && rawNum !== '') {
                    const num = parseInt(rawNum);
                    // Guard against NaN from bad parse
                    if (!isNaN(num) && calledSet.has(num)) {
                        totalMarked++;
                        rowMarked[r]++;
                        markedIndices.push({ r, c, val: num });
                    }
                }
            }
        }

        // --- CHECK PRIZES ---
        const isMiddleActive = isPrizeActive('Middle Line');
        const isMiddleClaimed = isPrizeClaimed(currentWinners, 'Middle Line');

        // Debug ONLY if close to winning or specific prize issues
        // Enhanced Debugging for "Missing Winner" investigation
        if (totalMarked >= 13 || rowMarked[1] >= 4 || rowMarked[0] === 5 || rowMarked[2] === 5) {
            const mLineActive = isPrizeActive('Middle Line');
            const mLineClaimed = isPrizeClaimed(currentWinners, 'Middle Line');

            // Only log high-interest tickets
            if (totalMarked >= 14 || (rowMarked[1] === 5 && !mLineClaimed)) {
                console.log(`[WinnerEngine] Ticket ${ticket.id} Analysis:
                 Total Marks: ${totalMarked}
                 Row Marks: [${rowMarked.join(', ')}]
                 Middle Line: Active=${mLineActive}, Claimed=${mLineClaimed}
                 First FH Claimed: ${isPrizeClaimed(currentWinners, 'First Full House')}
                 `);
            }
        }

        // 0. STAR (Top 1st&5th, Middle 3rd, Bottom 1st&5th)
        if (isPrizeActive('Star') && !isPrizeClaimed(currentWinners, 'Star')) {
            // Fix: Filter for valid numbers (handle Firebase sparse arrays)
            const isValidNum = n => n !== null && n !== undefined && n !== 0 && n !== '';
            const row0 = ticket.numbers[0] || [];
            const row1 = ticket.numbers[1] || [];
            const row2 = ticket.numbers[2] || [];
            const r0 = Object.values(row0).filter(isValidNum);
            const r1 = Object.values(row1).filter(isValidNum);
            const r2 = Object.values(row2).filter(isValidNum);

            if (r0.length >= 5 && r1.length >= 3 && r2.length >= 5) {
                const starNumbers = [r0[0], r0[4], r1[2], r2[0], r2[4]].map(n => parseInt(n));
                if (starNumbers.every(num => !isNaN(num) && calledSet.has(num))) {
                    addWinner(newWinners, 'Star', ticket);
                }
            }
        }

        // 1. EARLY FIVE
        if (isPrizeActive('Early Five') && !isPrizeClaimed(currentWinners, 'Early Five')) {
            if (totalMarked >= 5) addWinner(newWinners, 'Early Five', ticket);
        }

        // 2. EARLY SEVEN
        if (isPrizeActive('Early Seven') && !isPrizeClaimed(currentWinners, 'Early Seven')) {
            if (totalMarked >= 7) addWinner(newWinners, 'Early Seven', ticket);
        }

        // 3. LINES
        if (isPrizeActive('Top Line') && !isPrizeClaimed(currentWinners, 'Top Line') && rowMarked[0] === 5) {
            addWinner(newWinners, 'Top Line', ticket);
        } else if (rowMarked[0] === 5) {
            console.error(`[WinnerEngine] ⚠️ Ticket ${ticket.id} has TOP LINE but ignored! Active: ${isPrizeActive('Top Line')}, Claimed: ${isPrizeClaimed(currentWinners, 'Top Line')}`);
        }
        if (rowMarked[1] === 5) {
            if (isPrizeActive('Middle Line')) {
                if (!isPrizeClaimed(currentWinners, 'Middle Line')) {
                    addWinner(newWinners, 'Middle Line', ticket);
                } else {
                    // console.log(`[Debug] Middle Line for ${ticket.id} ignored: ALREADY CLAIMED`);
                }
            } else {
                if (rowMarked[1] === 5) {
                    console.warn(`[WinnerEngine] Middle Line for ${ticket.id} IGNORED. Reason: Not in activePrizes list. Active:`, activePrizes);
                }
            }
        }

        if (isPrizeActive('Bottom Line') && !isPrizeClaimed(currentWinners, 'Bottom Line') && rowMarked[2] === 5) {
            addWinner(newWinners, 'Bottom Line', ticket);
        } else if (rowMarked[2] === 5) {
            console.error(`[WinnerEngine] ⚠️ Ticket ${ticket.id} has BOTTOM LINE but ignored! Active: ${isPrizeActive('Bottom Line')}, Claimed: ${isPrizeClaimed(currentWinners, 'Bottom Line')}`);
        }

        // 4. FULL HOUSE LOGIC (Sequential)
        if (totalMarked === 15) {
            // Check if this ticket already won a Full House prize (to prevent one ticket winning FH1 AND FH2)
            if (fhWinnersSet.has(ticket.id)) {
                return;
            }

            let prizeFound = false;

            // Determine which FH prize is next available
            // If multiple people win in same tick, they all get the SAME 'next' prize (Shared Win)

            if (isPrizeActive('First Full House') && !isPrizeClaimed(currentWinners, 'First Full House')) {
                addWinner(newWinners, 'First Full House', ticket); prizeFound = true;
            } else if (isPrizeActive('Second Full House') && !isPrizeClaimed(currentWinners, 'Second Full House')) {
                addWinner(newWinners, 'Second Full House', ticket); prizeFound = true;
            } else if (isPrizeActive('Third Full House') && !isPrizeClaimed(currentWinners, 'Third Full House')) {
                addWinner(newWinners, 'Third Full House', ticket); prizeFound = true;
            } else if (isPrizeActive('Fourth Full House') && !isPrizeClaimed(currentWinners, 'Fourth Full House')) {
                addWinner(newWinners, 'Fourth Full House', ticket); prizeFound = true;
            } else if (isPrizeActive('Fifth Full House') && !isPrizeClaimed(currentWinners, 'Fifth Full House')) {
                addWinner(newWinners, 'Fifth Full House', ticket); prizeFound = true;
            }

            if (!prizeFound) {
                console.log(`[WinnerEngine] Full House for Ticket ${ticket.id} IGNORED. Reason: No next FH prize is active/unclaimed.`);
            }
        }
    }

    /**
     * Checks for Sheet-based prizes (Half Sheet, Full Sheet)
     * Requires grouping tickets by User and Sheet
     */
    function checkSheetWinners(activeTickets, calledSet, currentWinners, newWinners, isPrizeActive) {
        // Optimization: Quick exit if neither is active
        const checkHalf = isPrizeActive('Half Sheet') && !isPrizeClaimed(currentWinners, 'Half Sheet');
        const checkFull = isPrizeActive('Full Sheet') && !isPrizeClaimed(currentWinners, 'Full Sheet');

        if (!checkHalf && !checkFull) return;

        // Group by BookedBy User
        const userMap = {};
        for (const t of activeTickets) {
            if (!t.bookedBy) continue;
            if (!userMap[t.bookedBy]) userMap[t.bookedBy] = [];
            userMap[t.bookedBy].push(t);
        }

        // Define helper for counting marks
        const getMarkedCount = (t) => {
            let count = 0;
            // Iterate 3x9 grid - handle Firebase sparse arrays
            for (let r = 0; r < 3; r++) {
                const row = t.numbers[r] || [];
                for (let c = 0; c < 9; c++) {
                    const rawNum = row[c];
                    if (rawNum !== null && rawNum !== undefined && rawNum !== 0 && rawNum !== '') {
                        const num = parseInt(rawNum);
                        if (!isNaN(num) && calledSet.has(num)) count++;
                    }
                }
            }
            return count;
        };

        // Helper to extract numeric ID from ticket ID (e.g., "TN-123" -> 123)
        const extractNumericId = (ticketId) => {
            const match = String(ticketId).match(/(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
        };

        // Analyze each user
        Object.entries(userMap).forEach(([user, tickets]) => {
            // Sort tickets by numeric ID
            tickets.sort((a, b) => extractNumericId(a.id) - extractNumericId(b.id));

            // Process tickets to attach Sheet ID and Mark Count
            const processed = tickets.map(t => {
                const idVal = extractNumericId(t.id);
                return {
                    id: idVal,
                    sheetId: Math.ceil(idVal / 6),
                    marks: getMarkedCount(t),
                    original: t
                };
            });

            // Group by Sheet ID
            const sheetGroups = {};
            processed.forEach(p => {
                if (!sheetGroups[p.sheetId]) sheetGroups[p.sheetId] = [];
                sheetGroups[p.sheetId].push(p);
            });

            // Check each sheet group
            Object.values(sheetGroups).forEach(group => {
                // Ensure sorted
                group.sort((a, b) => a.id - b.id);

                // --- HALF SHEET (3 consecutive tickets, >= 2 marks on each) ---
                if (checkHalf) {
                    // We look for any sequence of 3: [1,2,3], [2,3,4], etc.
                    // Iterate through the group
                    for (let i = 0; i <= group.length - 3; i++) {
                        const sub = group.slice(i, i + 3);

                        // Check Consecutive IDs
                        if (sub[1].id === sub[0].id + 1 && sub[2].id === sub[1].id + 1) {
                            // Check Marks: User Rule -> "The only 2 on each ticket"
                            if (sub.every(p => p.marks >= 2)) {
                                const relatedIds = sub.map(s => s.original.id);
                                addWinner(newWinners, 'Half Sheet', sub[0].original, relatedIds);
                            }
                        }
                    }
                }

                // --- FULL SHEET (6 consecutive tickets 1-6) ---
                if (checkFull) {
                    // Full sheet must have exactly 6 tickets
                    if (group.length === 6) {
                        // Check Marks: User Rule -> "The only 2 on each ticket"
                        if (group.every(p => p.marks >= 2)) {
                            // Use the first ticket as the reference for the win
                            const relatedIds = group.map(s => s.original.id);
                            addWinner(newWinners, 'Full Sheet', group[0].original, relatedIds);
                        }
                    }
                }
            });
        });
    }

    function isPrizeClaimed(currentWinners, prizeKey) {
        // If it exists in DB and 'won' is true (or it's an object with ticketId)
        const w = currentWinners[prizeKey];
        if (!w) return false;
        if (w === false) return false;
        if (w.won === true || w.ticketId) return true;
        return false;
    }

    function addWinner(list, prize, ticket, relatedTickets = null) {
        // Prevent duplicate addition in same batch
        const exists = list.find(w => w.prize === prize && w.ticketId === ticket.id);
        if (!exists) {
            list.push({
                prize: prize,
                ticketId: ticket.id,
                ticketNumber: ticket.id, // redundancy
                userName: ticket.bookedBy,
                numbers: ticket.numbers,
                relatedTickets: relatedTickets, // Array of ticket IDs (e.g. ['TN-1', 'TN-2'])
                timestamp: Date.now()
            });
        }
    }

    /**
     * For Testing/Simulation
     */
    function simulateGame(numbersSequence, tickets) {
        const winnersLog = [];
        const state = {}; // Mock DB state
        const called = [];

        for (const num of numbersSequence) {
            called.push(num);
            const newWins = checkWinners(called, tickets, state);

            if (newWins.length > 0) {
                // Update state
                newWins.forEach(w => {
                    // In simulation, we blindly accept the first claim for simplicity,
                    // or handle sharing. For FH, if we have multiple, they share.
                    if (!state[w.prize]) {
                        state[w.prize] = { won: true, ticketId: w.ticketId, winners: [w] };
                        winnersLog.push({ num, ...w });
                    } else {
                        // Shared win scenario
                        state[w.prize].winners.push(w);
                        winnersLog.push({ num, ...w, note: 'Shared' });
                    }
                });
            }
        }
        return winnersLog;
    }

    return {
        checkWinners,
        simulateGame
    };

})();

// Export globally
window.WinnerEngine = WinnerEngine;
