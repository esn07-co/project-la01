<?php
/**
 * Change Admin Password API
 * Updates admin password and pushes a session revoke token to Firebase.
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'db_config.php';

// 1. CHOOSE THE NEW PASSWORD HERE
$newPassword = 'enaoba@ambika@12345';

try {
    // Generate secure password hash
    $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);

    // 2. Verify admin exists in the MySQL table
    $stmt = $pdo->prepare("SELECT username FROM agents WHERE username = 'admin'");
    $stmt->execute();
    $adminExists = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($adminExists) {
        // Update password in database
        $updateStmt = $pdo->prepare("UPDATE agents SET password_hash = ? WHERE username = 'admin'");
        $updateStmt->execute([$passwordHash]);
        
        // PUSH SESSION RESET: Generate a unique timestamp and update Firebase metadata
        $newSessionVersion = time();
        updateFirebase('metadata', ['admin_session_version' => $newSessionVersion]);
        updateFirebase('metadata2', ['admin_session_version' => $newSessionVersion]); // If V2 is also active
        
        echo json_encode([
            'success' => true,
            'message' => 'Password updated successfully. All devices forced to logout.',
            'action' => 'UPDATE',
            'username' => 'admin'
        ]);
    } else {
        // Create admin user if it does not exist
        $insertStmt = $pdo->prepare("INSERT INTO agents (username, password_hash) VALUES ('admin', ?)");
        $insertStmt->execute([$passwordHash]);

        $newSessionVersion = time();
        updateFirebase('metadata', ['admin_session_version' => $newSessionVersion]);
        updateFirebase('metadata2', ['admin_session_version' => $newSessionVersion]);

        echo json_encode([
            'success' => true,
            'message' => 'Admin user created and password set successfully.',
            'action' => 'INSERT',
            'username' => 'admin'
        ]);
    }

} catch (PDOException $e) {
    echo json_encode([
        'success' => false,
        'message' => 'Database error occurred: ' . $e->getMessage()
    ]);
}
?>
