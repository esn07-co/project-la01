/**
 * Firebase Configuration and Initialization
 * Laponlo Tambola Game - Real-time Database
 */

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyAxlem4bsdj_oza-zK0cfLBkyMtCs6tT-c",
    authDomain: "laponlo-test.firebaseapp.com",
    databaseURL: "https://laponlo-test-default-rtdb.firebaseio.com",
    projectId: "laponlo-test",
    storageBucket: "laponlo-test.firebasestorage.app",
    messagingSenderId: "207271648729",
    appId: "1:207271648729:web:e219e2f88c9bc7245fcdc8",
    measurementId: "G-DXG4SHTM2X"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Get database reference
const database = firebase.database();

// Helper function to get current game ID
function getCurrentGameId() {
    return sessionStorage.getItem('currentGameId') || null;
}

// Helper function to set current game ID
function setCurrentGameId(gameId) {
    sessionStorage.setItem('currentGameId', gameId);
}

console.log('🔥 Firebase initialized successfully!');
