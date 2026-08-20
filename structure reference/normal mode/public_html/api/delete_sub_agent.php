<?php
/**
 * Delete Sub-Agent API
 * Deactivates a sub-agent (soft delete)
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db_config.php';

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$subAgentId = trim($data['subAgentId'] ?? '');

if (empty($subAgentId)) {
    echo json_encode(['success' => false, 'error' => 'Sub-agent ID is required']);
    exit;
}

try {
    // Hard delete - remove row completely
    $stmt = $pdo->prepare("DELETE FROM sub_agents WHERE sub_agent_id = ?");
    $stmt->execute([$subAgentId]);

    if ($stmt->rowCount() > 0) {
        echo json_encode([
            'success' => true,
            'message' => 'Sub-agent deleted successfully'
        ]);
    } else {
        echo json_encode(['success' => false, 'error' => 'Sub-agent not found']);
    }

} catch (PDOException $e) {
    error_log("Delete sub-agent error: " . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Database error occurred']);
}
?>