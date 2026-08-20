<?php
/**
 * Create Sub-Agent API
 * Creates a new sub-agent with hashed password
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
$displayName = trim($data['displayName'] ?? '');

// Validation
if (empty($username) || empty($password)) {
    echo json_encode(['success' => false, 'error' => 'Username and password are required']);
    exit;
}

if (strlen($username) < 3) {
    echo json_encode(['success' => false, 'error' => 'Username must be at least 3 characters']);
    exit;
}

if (strlen($password) < 6) {
    echo json_encode(['success' => false, 'error' => 'Password must be at least 6 characters']);
    exit;
}

try {
    // Check if username already exists
    $stmt = $pdo->prepare("SELECT id FROM sub_agents WHERE username = ?");
    $stmt->execute([$username]);
    if ($stmt->fetch()) {
        echo json_encode(['success' => false, 'error' => 'Username already exists']);
        exit;
    }

    // Generate unique sub-agent ID
    $stmt = $pdo->query("SELECT MAX(id) as max_id FROM sub_agents");
    $result = $stmt->fetch(PDO::FETCH_ASSOC);
    $nextId = ($result['max_id'] ?? 0) + 1;
    $subAgentId = 'SA-' . str_pad($nextId, 3, '0', STR_PAD_LEFT);

    // Hash password securely
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    // Insert sub-agent
    $stmt = $pdo->prepare("INSERT INTO sub_agents (sub_agent_id, username, password_hash, display_name) VALUES (?, ?, ?, ?)");
    $stmt->execute([$subAgentId, $username, $passwordHash, $displayName ?: $username]);

    echo json_encode([
        'success' => true,
        'subAgentId' => $subAgentId,
        'message' => 'Sub-agent created successfully'
    ]);

} catch (PDOException $e) {
    error_log("Create sub-agent error: " . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Database error occurred']);
}
?>
