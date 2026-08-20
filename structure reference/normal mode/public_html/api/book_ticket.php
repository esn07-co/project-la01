<?php
header('Content-Type: application/json');
require_once 'db_config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['gameId']) || !isset($data['ticketId']) || !isset($data['userName']) || !isset($data['numbers'])) {
    echo json_encode(['error' => 'Missing required fields']);
    exit;
}

try {
    $stmt = $pdo->prepare("INSERT INTO tickets (game_id, ticket_id, user_name, numbers, marked_numbers) VALUES (?, ?, ?, ?, '[]')");
    $stmt->execute([
        $data['gameId'],
        $data['ticketId'],
        $data['userName'],
        json_encode($data['numbers']) // Store the 3x9 grid as JSON
    ]);

    echo json_encode(['success' => true, 'message' => 'Ticket booked in MySQL']);
} catch (Exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
?>