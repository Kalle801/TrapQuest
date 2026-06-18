// ===========================================================================
// LocalStorage helpers for Trap Quest
// Stats, settings, highscores, unlocked levels, skins, coin balance
// ===========================================================================
import type { GameStats, GameSettings, HighscoreEntry, Difficulty } from './types';
import { SKINS } from './skins';
import { cloudWrite, cloudRead, isTauri, type CloudFileKey } from '@/lib/steam/bridge';

const KEY_STATS      = 'trapquest_stats_v2';
const KEY_SETTINGS   = 'trapquest_settings_v1';
const KEY_SCORES     = 'trapquest_highscores_v1';
const KEY_PROGRESS   = 'trapquest_progress_v1'; // highest unlocked level (1..99)
const KEY_ACHIEVEMENTS = 'trapquest_achievements_v1';

export const DEFAULT_STATS: GameStats = {
  totalDeaths: 0,
  totalJumps: 0,
  totalCoins: 0,
  totalGems: 0,
  totalPowerups: 0,
  highestLevel: 1,
  totalPlayTime: 0,
  gamesPlayed: 0,
  gamesCompleted: 0,
  totalScore: 0,
  achievements: [],
  levelDeaths: {},
  levelBestTime: {},
  coinBalance: 0,
  unlockedSkins: ['default'],
  selectedSkin: 'default',
  hunterEncounters: 0,
  hunterEscapes: 0,
  dropBacks: 0,
  skinsPurchased: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.4,
  sfxVolume: 0.7,
  musicOn: true,
  sfxOn: true,
  particles: true,
  screenShake: true,
  difficulty: 'normal',
  playerColor: '#7CFC00',
  showHitboxes: false,
  playerName: 'Anonym',
};

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migration: ensure new fields exist
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function loadStats(): GameStats {
  const s = safeGet(KEY_STATS, DEFAULT_STATS);
  // Migration safety: ensure new fields exist
  if (s.coinBalance === undefined) s.coinBalance = 0;
  if (!Array.isArray(s.unlockedSkins) || s.unlockedSkins.length === 0) {
    s.unlockedSkins = ['default'];
  }
  if (!s.selectedSkin || !s.unlockedSkins.includes(s.selectedSkin)) {
    s.selectedSkin = 'default';
  }
  if (s.hunterEncounters === undefined) s.hunterEncounters = 0;
  if (s.hunterEscapes === undefined) s.hunterEscapes = 0;
  if (s.dropBacks === undefined) s.dropBacks = 0;
  if (s.skinsPurchased === undefined) s.skinsPurchased = 0;
  return s;
}
export function saveStats(stats: GameStats) {
  safeSet(KEY_STATS, stats);
  void syncToCloud(KEY_STATS);
}

export function loadSettings(): GameSettings {
  const s = safeGet(KEY_SETTINGS, DEFAULT_SETTINGS);
  // Migration safety: ensure playerName exists
  if (!s.playerName || typeof s.playerName !== 'string') {
    s.playerName = 'Anonym';
  }
  return s;
}
export function saveSettings(s: GameSettings) {
  safeSet(KEY_SETTINGS, s);
  void syncToCloud(KEY_SETTINGS);
}

export function loadHighscores(): HighscoreEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEY_SCORES);
    if (!raw) return [];
    const arr = JSON.parse(raw) as HighscoreEntry[];
    return arr.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch {
    return [];
  }
}
export function saveHighscore(entry: HighscoreEntry): HighscoreEntry[] {
  const all = loadHighscores();
  all.push(entry);
  all.sort((a, b) => b.score - a.score);
  const top = all.slice(0, 10);
  safeSet(KEY_SCORES, top);
  void syncToCloud(KEY_SCORES);
  return top;
}

// Save-or-update highscore by player name (deduped).
// - If no entry with this name exists yet: add it.
// - If an entry with this name exists and the new score is HIGHER: replace it.
// - If an entry with this name exists and the new score is LOWER or EQUAL: keep the existing entry.
// This keeps the Top 10 list clean — one row per player showing their personal best.
// Returns the resulting top-10 list (sorted desc).
export function saveOrUpdateHighscore(entry: HighscoreEntry): HighscoreEntry[] {
  if (typeof window === 'undefined') return [];
  // Load raw (untrimmed) list so we can inspect every entry, not just top 10.
  let all: HighscoreEntry[] = [];
  try {
    const raw = window.localStorage.getItem(KEY_SCORES);
    if (raw) all = JSON.parse(raw) as HighscoreEntry[];
  } catch { /* ignore */ }

  const name = (entry.name || 'Anonym').trim() || 'Anonym';
  const existingIdx = all.findIndex(
    e => (e.name || '').trim().toLowerCase() === name.toLowerCase()
  );

  if (existingIdx === -1) {
    all.push({ ...entry, name });
  } else if (entry.score > (all[existingIdx].score || 0)) {
    // Replace with higher score (keep the more recent timestamp + difficulty)
    all[existingIdx] = { ...entry, name };
  } else {
    // Lower or equal — no change needed. Still re-sort + persist so the
    // returned list reflects the current state.
  }

  all.sort((a, b) => b.score - a.score);
  const top = all.slice(0, 10);
  safeSet(KEY_SCORES, top);
  void syncToCloud(KEY_SCORES);
  return top;
}
export function clearHighscores() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEY_SCORES);
}

export function loadProgress(): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.localStorage.getItem(KEY_PROGRESS);
  const n = raw ? parseInt(raw, 10) : 1;
  return isNaN(n) ? 1 : Math.max(1, Math.min(99, n));
}
export function saveProgress(level: number) {
  if (typeof window === 'undefined') return;
  const cur = loadProgress();
  if (level > cur) {
    window.localStorage.setItem(KEY_PROGRESS, String(Math.min(99, level)));
    void syncToCloud(KEY_PROGRESS);
  }
}

export function loadUnlockedAchievements(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEY_ACHIEVEMENTS);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}
export function saveUnlockedAchievements(ids: string[]) {
  safeSet(KEY_ACHIEVEMENTS, ids);
  void syncToCloud(KEY_ACHIEVEMENTS);
}

// ---- Full reset (used by the victory screen + settings "Spielstand löschen") ----
// Wipes ALL trapquest_* keys from localStorage and returns fresh defaults.
// The caller should setStats(DEFAULT_STATS), setSettings(DEFAULT_SETTINGS),
// and reload the page (or otherwise force a state reset) afterwards.
export function resetAllProgress(): void {
  if (typeof window === 'undefined') return;
  const keys = [
    KEY_STATS,
    KEY_SETTINGS,
    KEY_SCORES,
    KEY_PROGRESS,
    KEY_ACHIEVEMENTS,
  ];
  for (const k of keys) {
    try { window.localStorage.removeItem(k); } catch { /* ignore */ }
  }
  // Also wipe Steam Cloud copies so a reset really is a reset.
  if (isTauri()) {
    for (const cloudKey of Object.values(KEY_TO_CLOUD)) {
      try { void cloudWrite(cloudKey, ''); } catch { /* ignore */ }
    }
  }
}

// ---- Skin shop helpers ----
export function purchaseSkin(stats: GameStats, skinId: string): { success: boolean; newStats: GameStats; reason?: string } {
  const skin = SKINS.find(s => s.id === skinId);
  if (!skin) return { success: false, newStats: stats, reason: 'Skin nicht gefunden' };
  if (stats.unlockedSkins.includes(skinId)) {
    // Already owned — just equip
    return { success: true, newStats: { ...stats, selectedSkin: skinId } };
  }
  if (stats.coinBalance < skin.price) {
    return { success: false, newStats: stats, reason: 'Nicht genug Münzen' };
  }
  return {
    success: true,
    newStats: {
      ...stats,
      coinBalance: stats.coinBalance - skin.price,
      unlockedSkins: [...stats.unlockedSkins, skinId],
      selectedSkin: skinId,
    },
  };
}

export function equipSkin(stats: GameStats, skinId: string): GameStats {
  if (!stats.unlockedSkins.includes(skinId)) return stats;
  return { ...stats, selectedSkin: skinId };
}

// Difficulty multipliers — no longer affect lives (infinite retries now).
// They affect trap speed, time limit, and score multiplier.
export const DIFFICULTY_MULT: Record<Difficulty, {
  deaths: number;     // legacy, unused now
  traps: number;      // trap speed multiplier
  timeLimit: number;  // time limit multiplier
  score: number;      // score multiplier
  livesStart: number; // legacy, unused now
}> = {
  easy:   { deaths: 1.5, traps: 0.8, timeLimit: 1.25, score: 0.8, livesStart: 999 },
  normal: { deaths: 1.0, traps: 1.0, timeLimit: 1.0,  score: 1.0, livesStart: 999 },
  hard:   { deaths: 0.7, traps: 1.25, timeLimit: 0.85, score: 1.5, livesStart: 999 },
  insane: { deaths: 0.5, traps: 1.5, timeLimit: 0.7,  score: 2.5, livesStart: 999 },
};

// ===========================================================================
// Steam Cloud sync — pushes each save file to Steam Cloud after every local
// save. Fire-and-forget (returns immediately, sync happens in background).
// When the game starts, call `restoreFromSteamCloud()` once to pull the
// latest cloud state into localStorage before any reads happen.
// ===========================================================================

// Map each localStorage key to its Steam Cloud file slot.
const KEY_TO_CLOUD: Record<string, CloudFileKey> = {
  [KEY_STATS]:        'stats',
  [KEY_SETTINGS]:     'settings',
  [KEY_SCORES]:       'highscores',
  [KEY_PROGRESS]:     'progress',
  [KEY_ACHIEVEMENTS]: 'achievements',
};

/**
 * Push a single localStorage key to Steam Cloud (no-op outside Tauri/Steam).
 * Called internally by every `saveXxx()` function — never throws.
 */
async function syncToCloud(localStorageKey: string): Promise<void> {
  if (!isTauri()) return;
  const cloudKey = KEY_TO_CLOUD[localStorageKey];
  if (!cloudKey) return;
  try {
    const raw = window.localStorage.getItem(localStorageKey);
    if (raw === null) return;
    await cloudWrite(cloudKey, raw);
  } catch (e) {
    console.warn(`[Steam] syncToCloud failed for ${localStorageKey}:`, e);
  }
}

/**
 * Pull every save file from Steam Cloud and overwrite localStorage.
 * Called once on app startup. If Steam is unavailable, this is a no-op
 * and localStorage keeps whatever it had.
 *
 * Returns true if any file was actually restored from the cloud.
 */
export async function restoreFromSteamCloud(): Promise<boolean> {
  if (!isTauri()) return false;
  let restored = false;
  for (const [localStorageKey, cloudKey] of Object.entries(KEY_TO_CLOUD)) {
    try {
      const cloudContent = await cloudRead(cloudKey);
      if (cloudContent !== null && cloudContent.length > 0) {
        // Only overwrite if cloud content differs from local — avoids
        // unnecessary writes / event storms.
        const localContent = window.localStorage.getItem(localStorageKey);
        if (localContent !== cloudContent) {
          window.localStorage.setItem(localStorageKey, cloudContent);
          restored = true;
        }
      }
    } catch (e) {
      console.warn(`[Steam] restoreFromSteamCloud failed for ${localStorageKey}:`, e);
    }
  }
  if (restored) {
    console.log('[Steam] Restored save data from Steam Cloud.');
  }
  return restored;
}
