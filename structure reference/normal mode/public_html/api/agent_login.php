<?php
header('Content-Type: application/json');
require_once 'db_config.php';

// Debug Logging with Absolute Path
$debugFile = __DIR__ . '/login_debug.txt';

function logDebug($message)
{
    global $debugFile;
    $entry = "[" . date('Y-m-d H:i:s') . "] " . $message . "\n";
    file_put_contents($debugFile, $entry, FILE_APPEND);
}

logDebug("IP: " . $_SERVER['REMOTE_ADDR']);

// Allow from any origin
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: {$_SERVER['HTTP_ORIGIN']}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Max-Age: 86400');
}

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_METHOD']))
        header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
    if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']))
        header("Access-Control-Allow-Headers: {$_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']}");
    exit(0);
}

// Get JSON input
$rawInput = file_get_contents('php://input');
logDebug("Input: " . $rawInput);

$data = json_decode($rawInput, true);
$password = trim($data['password'] ?? '');

if (empty($password)) {
    logDebug("Error: Password empty");
    echo json_encode(['success' => false, 'message' => 'Password required']);
    exit;
}

try {
    // 1. Check Admin
    $stmt = $pdo->prepare("SELECT password_hash FROM agents WHERE username = 'admin'");
    $stmt->execute();
    $admin = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$admin) {
        logDebug("Warning: Admin user 'admin' NOT FOUND in database!");
    } else {
        logDebug("Admin user 'admin' found. Verifying password...");
    }

    if ($admin && password_verify($password, $admin['password_hash'])) {
        logDebug("Success: Admin login");
        echo json_encode([
            'success' => true,
            'message' => 'Login successful',
            'agentId' => 'Main',
            'agentName' => 'Admin'
        ]);
        exit;
    }

    // 2. Check Sub-Agents
    $stmt = $pdo->query("SELECT sub_agent_id, username, display_name, password_hash FROM sub_agents");
    $subAgents = $stmt->fetchAll(PDO::FETCH_ASSOC);
    logDebug("Found " . count($subAgents) . " sub-agents.");

    foreach ($subAgents as $agent) {
        if (password_verify($password, $agent['password_hash'])) {
            logDebug("Success: Sub-agent login (" . $agent['display_name'] . ")");
            echo json_encode([
                'success' => true,
                'message' => 'Login successful',
                'agentId' => $agent['sub_agent_id'],
                'agentName' => $agent['display_name']
            ]);
            exit;
        }
    }

    // 3. No match found
    logDebug("Failure: Invalid password.");

    // Diagnostic message to frontend (TEMPORARY DEBUGGING)
    $diagMsg = "Invalid password. ";
    if (!$admin)
        $diagMsg .= "(Admin user not found in DB!) ";
    $diagMsg .= "(Checked " . count($subAgents) . " sub-agents)";

    echo json_encode(['success' => false, 'message' => $diagMsg]);

} catch (PDOException $e) {
    $errorMsg = "Database Error: " . $e->getMessage();
    logDebug("EXCEPTION: $errorMsg");
    echo json_encode(['success' => false, 'message' => $errorMsg]);
}
?>