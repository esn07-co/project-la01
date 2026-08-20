/**
 * TAMBOLA TICKET ENGINE — PIPELINE LOGIC (FINAL / PRODUCTION CONTRACT)
 *
 * This engine implements the strict pipeline rules defined for the project.
 *
 * CORE DEFINITIONS:
 * - SET: 6 tickets, sequential.
 * - LAYOUT: 3x9 binary grid, 15 ones, 5 per row, 1-3 per col.
 *
 * PIPELINE FLOW:
 * 1. Load Layout Pool (25 Immutable Templates).
 * 2. Initialize Engine State (Usage Counts, Hash Registry).
 * 3. Set Loop:
 *    a. SELECT 6 Unique Layouts (Set-Scoped, Global Limit Check).
 *    b. SHUFFLE Number Buckets (1-90).
 *    c. GENERATE Tickets (Fill columns).
 *    d. HARD SET VALIDATION (Strict Rules).
 *    e. GLOBAL VALIDATION (Ticket Uniqueness).
 *    f. LOCK & PERSIST.
 * 4. Failure Handling: Discard entire set on any error.
 *
 * @version 8.0 (Final Pipeline)
 */

const TicketEngine = (() => {

    // --- 0. CONSTANTS & CONFIG ---
    const SET_SIZE = 6;
    const TOTAL_NUMBERS = 90;
    const COLS = 9;

    // Strict Column Counts for a full set of 6 tickets
    const TARGET_COL_COUNTS = [9, 10, 10, 10, 10, 10, 10, 10, 11];

    const COL_RANGES = [
        { min: 1, max: 9 }, { min: 10, max: 19 }, { min: 20, max: 29 },
        { min: 30, max: 39 }, { min: 40, max: 49 }, { min: 50, max: 59 },
        { min: 60, max: 69 }, { min: 70, max: 79 }, { min: 80, max: 90 }
    ];

    // --- 1. THE REGISTRY (25 Immutable Templates) ---
    // NO MUTATION ALLOWED.
    // --- 1. THE REGISTRY (6 FIXED "GOLDEN" TEMPLATES) ---
    // These 6 templates are mathematically perfect to cover exactly 90 numbers (9+10+10+10+10+10+10+10+11).
    const RAW_TEMPLATES = {
        "T1": parseHash("101010101|110101010|001011101"),
        "T2": parseHash("100101101|011110010|001011011"),
        "T3": parseHash("110010101|011101010|100011110"),
        "T4": parseHash("100101011|011110100|001011011"),
        "T5": parseHash("110100101|011011010|100101101"),
        "T6": parseHash("110100101|011010011|011100110")
    };

    const APPROVED_TEMPLATE_IDS = Object.keys(RAW_TEMPLATES);
    const APPROVED_HASHES = new Set(Object.values(RAW_TEMPLATES).map(grid => layoutHash(grid)));

    // --- 2. ENGINE STATE ---
    let layoutUsageCount = new Map(); // Track how many times each layout is used globally
    let usedTicketHashes = new Set(); // Track exact ticket content to prevent duplicates

    function resetEngine() {
        layoutUsageCount.clear();
        usedTicketHashes.clear();
    }

    // --- 3. HELPER FUNCTIONS ---

    function parseHash(hash) {
        return hash.split('|').map(row => row.split('').map(Number));
    }

    function layoutHash(grid) {
        return grid.map(r => r.join("")).join("|");
    }

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    // --- 4. STEP 3.1: LAYOUT SELECTION ---

    function selectLayoutsForSet() {
        // Since we now have a fixed set of 6 templates that form a perfect set,
        // we essentially just take all of them.
        // We shuffle them to ensure the "Ticket 1" isn't always "T1".

        let selected = [...APPROVED_TEMPLATE_IDS];
        shuffleArray(selected);
        return selected;
    }

    function validateSetStructure(selectedIds) {
        let colSum = Array(9).fill(0);
        selectedIds.forEach(id => {
            let grid = RAW_TEMPLATES[id];
            for (let c = 0; c < 9; c++) {
                for (let r = 0; r < 3; r++) if (grid[r][c] === 1) colSum[c]++;
            }
        });

        // Strict Check
        for (let c = 0; c < 9; c++) {
            if (colSum[c] !== TARGET_COL_COUNTS[c]) return false;
        }
        return true;
    }

    // --- 5. STEP 3.3: GENERATE TICKETS ---

    function generateSet(setId, startTicketIndex, idPrefix) {
        let attempts = 0;

        while (attempts++ < 1000) {
            // A. Select Layouts
            let layoutIds = selectLayoutsForSet();
            if (!layoutIds) continue; // Retry layout selection

            // B. Prepare Buckets (1-90)
            let colBuckets = [];
            for (let c = 0; c < COLS; c++) {
                let nums = [];
                for (let n = COL_RANGES[c].min; n <= COL_RANGES[c].max; n++) nums.push(n);
                shuffleArray(nums);
                colBuckets.push(nums);
            }

            // C. Generate Tickets
            let tickets = [];
            let validGeneration = true;

            for (let i = 0; i < SET_SIZE; i++) {
                let id = `${idPrefix}-${startTicketIndex + i}`;
                let layoutId = layoutIds[i];
                let grid = RAW_TEMPLATES[layoutId]; // Clone check not needed as we read-only

                let ticket = {
                    id: id,
                    layoutId: layoutId,
                    numbers: [[null, null, null, null, null, null, null, null, null],
                    [null, null, null, null, null, null, null, null, null],
                    [null, null, null, null, null, null, null, null, null]],
                    booked: false,
                    markedNumbers: []
                };

                // Fill Columns
                for (let c = 0; c < COLS; c++) {
                    let countInCol = 0;
                    for (let r = 0; r < 3; r++) if (grid[r][c] === 1) countInCol++;

                    if (colBuckets[c].length < countInCol) {
                        validGeneration = false; break; // Should not happen if structural validation passed
                    }

                    let allocated = colBuckets[c].splice(0, countInCol);
                    allocated.sort((a, b) => a - b);

                    let ai = 0;
                    for (let r = 0; r < 3; r++) {
                        if (grid[r][c] === 1) ticket.numbers[r][c] = allocated[ai++];
                    }
                }
                if (!validGeneration) break;
                tickets.push(ticket);
            }

            if (!validGeneration) continue;

            // D. STEP 3.4 & 3.5: HARD VALIDATION & GLOBAL CHECK
            try {
                validateSetStrict(tickets);

                // Commit Usage
                tickets.forEach(t => {
                    let current = layoutUsageCount.get(t.layoutId) || 0;
                    layoutUsageCount.set(t.layoutId, current + 1);

                    let sig = t.numbers.flat().filter(n => n !== null).join(",");
                    usedTicketHashes.add(sig);
                });

                return tickets; // SUCCESS!

            } catch (e) {
                // console.warn("Set Validation Failed, retrying...", e.message);
                continue; // Discard and Retry
            }
        }
        throw new Error("Unable to generate valid set after 1000 attempts.");
    }


    // --- 6. STEP 3.4: HARD VALIDATOR (STRICT) ---

    function validateSetStrict(tickets) {
        // RULE 1: Set Size
        if (tickets.length !== SET_SIZE) throw new Error("Set size must be 6");

        let setNumbers = new Set();
        let setLayouts = new Set();

        tickets.forEach(t => {
            // RULE 3: Ticket Validity
            let nums = t.numbers.flat().filter(n => n !== null);
            if (nums.length !== 15) throw new Error("Ticket must have 15 numbers");

            // Row Check
            t.numbers.forEach(row => {
                if (row.filter(n => n !== null).length !== 5) throw new Error("Row must have 5 numbers");
            });

            // RULE 5: Ticket Uniqueness Global
            let sig = nums.join(",");
            if (usedTicketHashes.has(sig)) throw new Error("Duplicate Ticket Detected Globally");

            // Collect for Set Checks
            nums.forEach(n => {
                if (setNumbers.has(n)) throw new Error("Duplicate Number Inside Set: " + n);
                setNumbers.add(n);
            });

            if (setLayouts.has(t.layoutId)) throw new Error("Duplicate Layout Inside Set: " + t.layoutId);
            setLayouts.add(t.layoutId);
        });

        // RULE 2: Number Distribution
        if (setNumbers.size !== 90) throw new Error("Set must contain exactly 90 unique numbers");
    }


    // --- PUBLIC API ---

    function generateTickets(count, idPrefix = 'TN') {
        // Reset if starting fresh generation or keep state? 
        // For robustness, if 'count' is large, we assume a fresh run. 
        // If appending, one should be careful. Here we reset for safety.
        resetEngine();

        let allTickets = [];
        let setsNeeded = Math.ceil(count / SET_SIZE);

        console.log(`Starting Generation for ${count} tickets (${setsNeeded} sets)...`);

        for (let s = 0; s < setsNeeded; s++) {
            let startIdx = (s * SET_SIZE) + 1;
            let set = generateSet(s + 1, startIdx, idPrefix);
            allTickets.push(...set);
        }

        return allTickets.slice(0, count);
    }

    function test(count = 120) {
        console.time("Gen");
        try {
            const tickets = generateTickets(count);
            console.log(`✅ Success! Generated ${tickets.length} tickets.`);
            return tickets;
        } catch (e) {
            console.error("❌ Test Failed:", e.message);
        }
        console.timeEnd("Gen");
    }

    return {
        generateTickets,
        test
    };

})();

// Export
window.TicketEngine = TicketEngine;
