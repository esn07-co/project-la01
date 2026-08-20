<?php
/**
 * Validate Sub-Agent Login API
 * Validates username and password against stored credentials
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db_config.php';

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$username = trim($data['username'] ?? '');
$password = $data['password'] ?? '';

// Validation
if (empty($username) || empty($password)) {
    echo json_encode(['valid' => false, 'error' => 'Username and password are required']);
    exit;
}

try {
    // Fetch sub-agent by username
    $stmt = $pdo->prepare("SELECT sub_agent_id, username, password_hash, display_name, is_active FROM sub_agents WHERE username = ?");
    $stmt->execute([$username]);
    $subAgent = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$subAgent) {
        echo json_encode(['valid' => false, 'error' => 'Invalid credentials']);
        exit;
    }

    if (!$subAgent['is_active']) {
        echo json_encode(['valid' => false, 'error' => 'Account is deactivated']);
        exit;
    }

    // Verify password
    if (password_verify($password, $subAgent['password_hash'])) {
        echo json_encode([
            'valid' => true,
            'subAgentId' => $subAgent['sub_agent_id'],
            'displayName' => $subAgent['display_name'],
            'username' => $subAgent['username']
        ]);
    } else {
        echo json_encode(['valid' => false, 'error' => 'Invalid credentials']);
    }

} catch (PDOException $e) {
    error_log("Validate sub-agent error: " . $e->getMessage());
    echo json_encode(['valid' => false, 'error' => 'Database error occurred']);
}
?>