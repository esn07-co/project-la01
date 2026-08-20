import { initializeApp, getApps, getApp } from "firebase/app";
import { getDatabase, ref, set, onValue, push, get, child, remove, type Database } from "firebase/database";
import type { SymbolKey } from "./symbols";

export const firebaseConfig = {
  apiKey: "AIzaSyAVgZ3Y2jl7_n4CefJy-4_JpkxAyozz37M",
  authDomain: "laponlo-lagao.firebaseapp.com",
  databaseURL: "https://laponlo-lagao-default-rtdb.firebaseio.com",
  projectId: "laponlo-lagao",
  storageBucket: "laponlo-lagao.firebasestorage.app",
  messagingSenderId: "34936624873",
  appId: "1:34936624873:web:3ccd3d95e48fd4c8374278",
  measurementId: "G-WB7S4DYKTZ"
};

// Initialize Firebase App
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const database: Database = getDatabase(app);

export type GameState = "IDLE" | "BETTING" | "ROLLING" | "RESULT";

export interface SymbolPlacement {
  id: string;
  name: string;
  amount: number;
}

export interface CurrentRoundData {
  roundId: string;
  bets: Partial<Record<SymbolKey, number>>;
  symbolPlacements?: Partial<Record<SymbolKey, SymbolPlacement[]>>;
  currency: string;
  rollOutcome: SymbolKey[];
  totalBet: number;
  totalPayout: number;
  netProfit: number;
  details: Record<string, { matches: number; multiplier: number; payout: number }>;
  timestamp: number;
}

// Database references
const DB_PATH = "lagao_game";

export async function updateGameState(state: GameState) {
  try {
    await set(ref(database, `${DB_PATH}/gameState`), state);
  } catch (err) {
    console.error("Firebase updateGameState error:", err);
  }
}

export async function updateSymbolPlacements(placements: Partial<Record<SymbolKey, SymbolPlacement[]>>) {
  try {
    await set(ref(database, `${DB_PATH}/symbolPlacements`), placements);
  } catch (err) {
    console.error("Firebase updateSymbolPlacements error:", err);
  }
}

export async function updateCurrentRound(roundData: CurrentRoundData) {
  try {
    await set(ref(database, `${DB_PATH}/currentRound`), roundData);
  } catch (err) {
    console.error("Firebase updateCurrentRound error:", err);
  }
}

export async function pushRoundHistory(roundData: CurrentRoundData) {
  try {
    const historyRef = ref(database, `${DB_PATH}/history`);
    await push(historyRef, roundData);
  } catch (err) {
    console.error("Firebase pushRoundHistory error:", err);
  }
}

export function subscribeGameState(callback: (state: GameState) => void) {
  const gameStateRef = ref(database, `${DB_PATH}/gameState`);
  return onValue(gameStateRef, (snapshot) => {
    const val = snapshot.val();
    if (val) callback(val as GameState);
  });
}

export function subscribeSymbolPlacements(callback: (placements: Partial<Record<SymbolKey, SymbolPlacement[]>>) => void) {
  const placementsRef = ref(database, `${DB_PATH}/symbolPlacements`);
  return onValue(placementsRef, (snapshot) => {
    const val = snapshot.val();
    callback(val || {});
  });
}

export function subscribeCurrentRound(callback: (data: CurrentRoundData | null) => void) {
  const currentRoundRef = ref(database, `${DB_PATH}/currentRound`);
  return onValue(currentRoundRef, (snapshot) => {
    callback(snapshot.val());
  });
}

export async function updateWhatsAppNumber(phone: string) {
  try {
    await set(ref(database, `${DB_PATH}/whatsappNumber`), phone);
  } catch (err) {
    console.error("Firebase updateWhatsAppNumber error:", err);
  }
}

export function subscribeWhatsAppNumber(callback: (phone: string) => void) {
  const phoneRef = ref(database, `${DB_PATH}/whatsappNumber`);
  return onValue(phoneRef, (snapshot) => {
    const val = snapshot.val();
    callback(val || "");
  });
}

export async function updateWhatsAppGroupLink(link: string) {
  try {
    await set(ref(database, `${DB_PATH}/whatsappGroupLink`), link);
  } catch (err) {
    console.error("Firebase updateWhatsAppGroupLink error:", err);
  }
}

export function subscribeWhatsAppGroupLink(callback: (link: string) => void) {
  const linkRef = ref(database, `${DB_PATH}/whatsappGroupLink`);
  return onValue(linkRef, (snapshot) => {
    const val = snapshot.val();
    callback(val || "");
  });
}


export function subscribeHistory(callback: (history: CurrentRoundData[]) => void) {
  const historyRef = ref(database, `${DB_PATH}/history`);
  return onValue(historyRef, (snapshot) => {
    const val = snapshot.val();
    if (val) {
      const list = Object.values(val) as CurrentRoundData[];
      callback(list.slice(-10)); // keep last 10
    } else {
      callback([]);
    }
  });
}

// Game Live status — controls player-side betting visibility
export async function updateGameLive(live: boolean) {
  try {
    await set(ref(database, `${DB_PATH}/gameLive`), live);
  } catch (err) {
    console.error("Firebase updateGameLive error:", err);
  }
}

export function subscribeGameLive(callback: (live: boolean) => void) {
  const liveRef = ref(database, `${DB_PATH}/gameLive`);
  return onValue(liveRef, (snapshot) => {
    const val = snapshot.val();
    callback(val === true);
  });
}

// Full game reset — clears all round data, placements, history, and current round
export async function resetGameData() {
  try {
    await set(ref(database, `${DB_PATH}/gameState`), "IDLE");
    await set(ref(database, `${DB_PATH}/symbolPlacements`), null);
    await set(ref(database, `${DB_PATH}/currentRound`), null);
    await remove(ref(database, `${DB_PATH}/history`));
    await set(ref(database, `${DB_PATH}/gameLive`), false);
  } catch (err) {
    console.error("Firebase resetGameData error:", err);
  }
}

// Timer Configuration Realtime Sync
export interface TimerConfig {
  targetTimestamp: number;
  remainingSeconds: number;
  dateString: string;
  timeString: string;
  isRunning: boolean;
}

export async function updateTimerConfig(config: TimerConfig) {
  try {
    await set(ref(database, `${DB_PATH}/timerConfig`), config);
  } catch (err) {
    console.error("Firebase updateTimerConfig error:", err);
  }
}

export function subscribeTimerConfig(callback: (config: TimerConfig | null) => void) {
  const timerRef = ref(database, `${DB_PATH}/timerConfig`);
  return onValue(timerRef, (snapshot) => {
    const val = snapshot.val();
    callback(val || null);
  });
}

