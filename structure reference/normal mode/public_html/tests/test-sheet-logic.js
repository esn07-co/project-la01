
/**
 * Test Script for Sheet Logic
 * run with: node test-sheet-logic.js
 */

function calculateSheetStats(bookedTickets) {
    // 1. Group by Sheet ID
    const sheetGroups = {};

    bookedTickets.forEach(ticket => {
        // Extract numeric ID (assuming format "TN-123" or just "123")
        let idVal = 0;
        if (typeof ticket === 'string') {
            idVal = parseInt(ticket.replace('TN-', ''));
        } else {
            idVal = parseInt(ticket.id.replace('TN-', ''));
        }

        if (isNaN(idVal)) return;

        // Sheet ID: 1-6 = Sheet 1, 7-12 = Sheet 2, etc.
        const sheetId = Math.ceil(idVal / 6);

        if (!sheetGroups[sheetId]) {
            sheetGroups[sheetId] = [];
        }
        sheetGroups[sheetId].push(idVal);
    });

    let fullSheets = 0;
    let halfSheets = 0;

    // 2. Analyze each sheet
    Object.values(sheetGroups).forEach(group => {
        // Sort for consecutive check
        group.sort((a, b) => a - b);

        // FULL SHEET CHECK
        // A sheet has strictly 6 tickets. If we have 6 unique tickets in this group, it's a full sheet.
        // (Since grouping is by ceil(id/6), we can't have >6 unique ids in one sheetGroup)
        if (group.length === 6) {
            fullSheets++;
        }

        // HALF SHEET CHECK
        // Sliding window of 3
        if (group.length >= 3) {
            for (let i = 0; i <= group.length - 3; i++) {
                // Check if current, next, and next-next are consecutive
                if (group[i + 1] === group[i] + 1 && group[i + 2] === group[i] + 2) {
                    halfSheets++;
                }
            }
        }
    });

    return { fullSheets, halfSheets };
}

// --- TEST CASES ---
const testCases = [
    { name: "Single Ticket", tickets: ["TN-1"], expected: { fullSheets: 0, halfSheets: 0 } },
    { name: "Three Consecutive (1-3)", tickets: ["TN-1", "TN-2", "TN-3"], expected: { fullSheets: 0, halfSheets: 1 } },
    { name: "Three Non-Consecutive (1,3,5)", tickets: ["TN-1", "TN-3", "TN-5"], expected: { fullSheets: 0, halfSheets: 0 } },
    { name: "Four Consecutive (1-4)", tickets: ["TN-1", "TN-2", "TN-3", "TN-4"], expected: { fullSheets: 0, halfSheets: 2 } }, // 1-2-3, 2-3-4
    { name: "Full Sheet (1-6)", tickets: ["TN-1", "TN-2", "TN-3", "TN-4", "TN-5", "TN-6"], expected: { fullSheets: 1, halfSheets: 4 } }, // 123, 234, 345, 456
    { name: "Cross Boundary (5-7)", tickets: ["TN-5", "TN-6", "TN-7"], expected: { fullSheets: 0, halfSheets: 0 } }, // 5,6 are Sheet 1; 7 is Sheet 2. No 3-seq in either.
    { name: "Two Full Sheets", tickets: ["TN-1", "TN-2", "TN-3", "TN-4", "TN-5", "TN-6", "TN-7", "TN-8", "TN-9", "TN-10", "TN-11", "TN-12"], expected: { fullSheets: 2, halfSheets: 8 } }
];

console.log("Running Tests...");
let passed = 0;
testCases.forEach(test => {
    const result = calculateSheetStats(test.tickets);
    const pass = result.fullSheets === test.expected.fullSheets && result.halfSheets === test.expected.halfSheets;
    if (pass) passed++;
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${test.name}`);
    if (!pass) {
        console.log(`   Expected:`, test.expected);
        console.log(`   Got:     `, result);
    }
});

console.log(`\nPassed ${passed} / ${testCases.length}`);
