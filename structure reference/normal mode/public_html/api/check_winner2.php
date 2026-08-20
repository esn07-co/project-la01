<?php
header('Content-Type: application/json');
require_once 'db_config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['gameId']) || !isset($data['number'])) {
    echo json_encode(['error' => 'Missing fields']);
    exit;
}

$gameId = $data['gameId'];
$calledNumber = (int) $data['number'];

try {
    // 1. Fetch current game state
    $stmt = $pdo->prepare("SELECT called_numbers, active_prizes FROM games WHERE game_id = ?");
    $stmt->execute([$gameId]);
    $game = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$game) {
        echo json_encode(['error' => 'Game not found']);
        exit;
    }

    $calledNumbers = json_decode($game['called_numbers'], true) ?: [];

    // Avoid duplicates
    if (!in_array($calledNumber, $calledNumbers)) {
        $calledNumbers[] = $calledNumber;

        // Update game state
        $updateStmt = $pdo->prepare("UPDATE games SET called_numbers = ? WHERE game_id = ?");
        $updateStmt->execute([json_encode($calledNumbers), $gameId]);
    }

    // 2. Update marked numbers for ALL tickets in this game
    // We fetch all tickets, check if they have this number, and update their marked_numbers JSON
    // Optimization: only marks needed, but for simplicity we load, check, save.

    $ticketsStmt = $pdo->prepare("SELECT id, ticket_id, user_name, numbers, marked_numbers FROM tickets WHERE game_id = ?");
    $ticketsStmt->execute([$gameId]);
    $tickets = $ticketsStmt->fetchAll(PDO::FETCH_ASSOC);

    $winnersFound = [];

    // ========== TWO-PASS WINNER DETECTION ==========
    // Pass 1: Collect ALL potential winners for each prize
    // Pass 2: Check which prizes are unclaimed, then insert ALL simultaneous winners

    $prizeWinners = []; // prize => [{ticketId, userName, dbId}, ...]

    // LOGGING SETUP
    $logFile = __DIR__ . '/winner_check.log';
    $logMsg = "\n" . str_repeat('=', 80) . "\n";
    $logMsg .= date('Y-m-d H:i:s') . " - [GAME 2.0] Game: $gameId, Number Called: $calledNumber\n";
    $logMsg .= "Active Prizes for this game: " . $game['active_prizes'] . "\n";
    $logMsg .= str_repeat('-', 80) . "\n";

    // Get active prizes once
    $activePrizes = json_decode($game['active_prizes'], true) ?: [];

    // ========== PASS 1: Mark numbers and collect potential winners ==========
    foreach ($tickets as $ticket) {
        $numbers = json_decode($ticket['numbers'], true); // 3x9 grid
        $markedNumbers = json_decode($ticket['marked_numbers'], true) ?: [];
        $ticketId = $ticket['ticket_id'];
        $userName = $ticket['user_name'];
        $dbId = $ticket['id'];

        $hasNumber = false;
        // Check 3 rows
        foreach ($numbers as $row) {
            foreach ($row as $num) {
                if ($num == $calledNumber) {
                    if (!in_array($num, $markedNumbers)) {
                        $markedNumbers[] = $num;
                        $hasNumber = true;
                    }
                }
            }
        }

        if ($hasNumber) {
            // Update ticket in DB
            $markStmt = $pdo->prepare("UPDATE tickets SET marked_numbers = ? WHERE id = ?");
            $markStmt->execute([json_encode($markedNumbers), $dbId]);
        }

        // CHECK WINNING CONDITIONS
        $potentialWins = checkTicketWins($numbers, $markedNumbers, $ticket, $tickets);

        // DEBUG LOGGING
        if (!empty($potentialWins) || count($markedNumbers) >= 5) {
            $logMsg .= "  [Ticket {$ticketId}] Marked: " . count($markedNumbers) . " numbers - " . implode(', ', $markedNumbers) . "\n";
            $logMsg .= "  [Ticket {$ticketId}] Potential Wins: " . (empty($potentialWins) ? 'NONE' : implode(', ', $potentialWins)) . "\n";
        }

        // FILTER: Only keep wins that are active for this game
        $wins = array_values(array_intersect($potentialWins, $activePrizes));

        if (!empty($wins)) {
            $logMsg .= "  [Ticket {$ticketId}] After Filter: " . implode(', ', $wins) . "\n";
        }

        // Collect winners by prize (don't insert yet!)
        foreach ($wins as $prize) {
            if (!isset($prizeWinners[$prize])) {
                $prizeWinners[$prize] = [];
            }
            $prizeWinners[$prize][] = [
                'ticketId' => $ticketId,
                'userName' => $userName,
                'dbId' => $dbId
            ];
        }
    }

    // ========== PASS 2: Insert ALL simultaneous winners for unclaimed prizes ==========
    $fullHouseWinnerTicket = null; // Track Full House winner for Second Full House logic

    foreach ($prizeWinners as $prize => $winners) {
        // Check if this prize is already claimed
        $winCheck = $pdo->prepare("SELECT id FROM winners WHERE game_id = ? AND prize_type = ?");
        $winCheck->execute([$gameId, $prize]);

        if ($winCheck->rowCount() == 0) {
            // Prize is unclaimed! Insert ALL winners who achieved it on this number call
            $logMsg .= "  >> PRIZE '{$prize}' has " . count($winners) . " simultaneous winner(s)!\n";

            $winnersForFirebase = [];
            $timestamp = round(microtime(true) * 1000);

            foreach ($winners as $winner) {
                // Insert each winner into MySQL
                $winInsert = $pdo->prepare("INSERT INTO winners (game_id, prize_type, ticket_id, user_name) VALUES (?, ?, ?, ?)");
                $winInsert->execute([$gameId, $prize, $winner['ticketId'], $winner['userName']]);

                $winnerData = [
                    'prize' => $prize,
                    'ticketId' => $winner['ticketId'],
                    'userName' => $winner['userName'],
                    'won' => true,
                    'timestamp' => $timestamp
                ];

                $winnersFound[] = $winnerData;
                $winnersForFirebase[] = $winnerData;

                $logMsg .= "    -> NEW WINNER! {$prize} for {$winner['userName']} ({$winner['ticketId']})\n";

                // Track Full House winner for Second Full House logic
                if ($prize === 'Full House') {
                    $fullHouseWinnerTicket = $winner['ticketId'];
                }
            }

            // UPDATE FIREBASE with array of winners for this prize
            $encodedPrize = rawurlencode($prize);
            $firebaseData = [
                'won' => true,
                'winners' => $winnersForFirebase,
                'timestamp' => $timestamp
            ];
            $firebaseSuccess = updateFirebase("winners2/$gameId/$encodedPrize", $firebaseData);
            $logMsg .= "    -> Firebase Update (winners2/{$prize}): " . ($firebaseSuccess ? 'SUCCESS' : 'FAILED') . " (" . count($winnersForFirebase) . " winners)\n";
        }
    }

    // Special Second Full House block removed - now handled by generic winner detection


    // Write accumulated log
    file_put_contents($logFile, $logMsg, FILE_APPEND);

    // Ensure we send back JSON
    echo json_encode([
        'success' => true,
        'calledNumbers' => $calledNumbers,
        'newWinners' => $winnersFound
    ]);

} catch (Exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}

// --- LOGIC HELPER FUNCTIONS ---

function checkTicketWins($grid, $marked, $thisTicket, $allTickets)
{
    $wins = [];

    // 1. Early 5
    if (count($marked) >= 5)
        $wins[] = 'Early Five';

    // 2. Early 7
    if (count($marked) >= 7)
        $wins[] = 'Early Seven';

    // 3. Lines
    if (checkLine($grid[0], $marked))
        $wins[] = 'Top Line';
    if (checkLine($grid[1], $marked))
        $wins[] = 'Middle Line';
    if (checkLine($grid[2], $marked))
        $wins[] = 'Bottom Line';

    // 4. Star (Corners + Center)
    if (checkStar($grid, $marked))
        $wins[] = 'Star';

    // 5. Full House
    $allNums = [];
    foreach ($grid as $r)
        foreach ($r as $n)
            if ($n !== null)
                $allNums[] = $n;
    if (count(array_intersect($allNums, $marked)) == 15) {
        $wins[] = 'First Full House';
        $wins[] = 'Second Full House';
        $wins[] = 'Third Full House';
        $wins[] = 'Fourth Full House';
        $wins[] = 'Fifth Full House';
    }



    // 6. Half Sheet (requires access to all tickets)
    if (checkHalfSheet($thisTicket, $allTickets))
        $wins[] = 'Half Sheet';

    // 7. Full Sheet (requires access to all tickets)
    if (checkFullSheet($thisTicket, $allTickets))
        $wins[] = 'Full Sheet';

    return $wins;
}

function checkLine($row, $marked)
{
    $nums = array_filter($row, function ($n) {
        return $n !== null && $n !== 0;
    });
    if (empty($nums))
        return false;
    foreach ($nums as $n) {
        if (!in_array($n, $marked))
            return false;
    }
    return true;
}

function checkStar($grid, $marked)
{
    // Corners: [0][0], [0][8], [2][0], [2][8] (or first/last non-null in row)
    // Center: [1][4] (or middle element)
    // Finding actual indices is tricky if nulls are random. 
    // Standard Tambola ticket rules: 5 numbers per row, sorted by column.

    // Strategy: Find first and last valid number of top and bottom rows.
    $r1 = array_values(array_filter($grid[0]));
    $r3 = array_values(array_filter($grid[2]));

    if (empty($r1) || empty($r3))
        return false;

    $c1 = $r1[0];
    $c2 = end($r1);
    $c3 = $r3[0];
    $c4 = end($r3);

    // Middle of middle row
    $r2 = array_values(array_filter($grid[1]));
    if (count($r2) < 3)
        return false; // Hard to define middle if < 3
    $c5 = $r2[2]; // 3rd number is middle of 5

    $required = [$c1, $c2, $c3, $c4, $c5];

    foreach ($required as $n) {
        if (!in_array($n, $marked))
            return false;
    }
    return true;
}

function checkHalfSheet($ticket, $allTickets)
{
    if (!$ticket['user_name'])
        return false;

    $ticketNum = (int) str_replace('TN-', '', $ticket['ticket_id']);
    // Half sheet: 1-3, 4-6, etc.
    $groupStart = floor(($ticketNum - 1) / 3) * 3 + 1;
    $requiredIds = [$groupStart, $groupStart + 1, $groupStart + 2];

    // Find user's tickets that match this group
    $userGroupTickets = [];
    foreach ($allTickets as $t) {
        $tNum = (int) str_replace('TN-', '', $t['ticket_id']);
        if ($t['user_name'] === $ticket['user_name'] && in_array($tNum, $requiredIds)) {
            $userGroupTickets[] = $t;
        }
    }

    if (count($userGroupTickets) !== 3)
        return false;

    // Condition: Every ticket in the group must have at least 2 marked numbers
    foreach ($userGroupTickets as $t) {
        $marked = json_decode($t['marked_numbers'], true) ?: [];
        if (count($marked) < 2)
            return false;
    }
    return true;
}

function checkFullSheet($ticket, $allTickets)
{
    if (!$ticket['user_name'])
        return false;

    $ticketNum = (int) str_replace('TN-', '', $ticket['ticket_id']);
    // Full sheet: 1-6, 7-12, etc. (Assumes blocks of 6)
    $groupStart = floor(($ticketNum - 1) / 6) * 6 + 1;
    $requiredIds = [];
    for ($i = 0; $i < 6; $i++)
        $requiredIds[] = $groupStart + $i;

    // Find user's tickets that match this group
    $userGroupTickets = [];
    foreach ($allTickets as $t) {
        $tNum = (int) str_replace('TN-', '', $t['ticket_id']);
        if ($t['user_name'] === $ticket['user_name'] && in_array($tNum, $requiredIds)) {
            $userGroupTickets[] = $t;
        }
    }

    if (count($userGroupTickets) !== 6)
        return false;

    // Condition: Every ticket in the group must have at least 2 marked numbers
    foreach ($userGroupTickets as $t) {
        $marked = json_decode($t['marked_numbers'], true) ?: [];
        if (count($marked) < 2)
            return false;
    }
    return true;
}


?>