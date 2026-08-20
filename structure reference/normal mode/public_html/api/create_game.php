<?php
header('Content-Type: application/json');
require_once 'db_config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['gameId'])) {
    echo json_encode(['error' => 'Missing gameId']);
    exit;
}

try {
    $activePrizes = isset($data['selectedPrizes']) ? json_encode($data['selectedPrizes']) : '[]';

    $stmt = $pdo->prepare("INSERT INTO games (game_id, status, called_numbers, active_prizes) VALUES (?, 'IDLE', '[]', ?)");
    $stmt->execute([$data['gameId'], $activePrizes]);

    // Also initialize the winners structure in Firebase via this script if needed, 
    // but the JS client is already doing that. 
    // We mainly need to ensure MySQL is in sync.

    echo json_encode(['success' => true, 'message' => 'Game created in MySQL']);
} catch (Exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
?>