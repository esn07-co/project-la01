<?php
/**
 * Get Sub-Agents List API
 * Returns all sub-agents (without passwords)
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'db_config.php';

try {
    $stmt = $pdo->query("SELECT sub_agent_id, username, display_name, created_at, is_active FROM sub_agents ORDER BY created_at DESC");
    $subAgents = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'success' => true,
        'subAgents' => $subAgents
    ]);

} catch (PDOException $e) {
    error_log("Get sub-agents error: " . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Database error occurred']);
}
?>