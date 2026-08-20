<?php
// Database Configuration
$host = 'localhost';
$dbname = 'u234343746_ganggang';
$username = 'u234343746_ganggang01';
$password = 'v/5huQeaXO';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    die(json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]));
}

// Firebase Configuration
define('FIREBASE_DB_URL', 'https://laponlo-test-default-rtdb.firebaseio.com/');
// Database Secret from Firebase Console -> Project Settings -> Service Accounts -> Database Secrets
$firebase_secret = 'dpehATrH4OPUuU7blhmLgM1pWqOGYAcvynOS2N3E';

function updateFirebase($path, $data)
{
    global $firebase_secret;
    // Database URL from firebase-config.js
    $url = FIREBASE_DB_URL . "$path.json?auth=$firebase_secret";

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, 'PATCH'); // Use PATCH to update
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    // Log Firebase update result
    error_log("Firebase Update: Path=$path, HTTP=$httpCode, Response=$response");

    return $httpCode == 200;
}
?>