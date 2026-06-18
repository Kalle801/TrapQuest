// ===========================================================================
// Trap Quest — Steam integration bridge
// ===========================================================================
// Thin wrapper around Tauri's `invoke()` that calls into the native Rust
// host (src-tauri/src/lib.rs). When the desktop app was built WITHOUT the
// `steam` feature flag (or Steam isn't running / Steam SDK missing), every
// call gracefully returns false / null and the game falls back to
// localStorage-only mode.
//
// Achievement IDs are mapped from Trap Quest's internal achievement ids
// (see src/lib/game/achievements.ts) to Steamworks API IDs (configured in
// the Steam partner backend). The mapping table is below; you must set the
// same IDs in your Steamworks partner dashboard for the achievements to
// actually unlock on Steam.
// ===========================================================================

import { invoke } from '@tauri-apps/api/core';

// Set to true at runtime if we're inside a Tauri WebView and Steam is ready.
let _tauriAvailable: boolean | null = null;
let _steamAvailable: boolean | null = null;

/**
 * Detects whether the game is running inside a Tauri WebView.
 * (In a normal browser this returns false and all Steam calls become no-ops.)
 */
export function isTauri(): boolean {
  if (_tauriAvailable !== null) return _tauriAvailable;
  if (typeof window === 'undefined') return (_tauriAvailable = false);
  // Tauri injects `window.__TAURI_INTERNALS__` into every WebView.
  _tauriAvailable = !!(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  return _tauriAvailable;
}

/**
 * Detects whether Steam is initialised and available for this session.
 * Caches the result so subsequent calls are cheap.
 */
export async function isSteamAvailable(): Promise<boolean> {
  if (_steamAvailable !== null) return _steamAvailable;
  if (!isTauri()) return (_steamAvailable = false);
  try {
    _steamAvailable = await invoke<boolean>('steam_is_available');
  } catch {
    _steamAvailable = false;
  }
  return _steamAvailable;
}

// ---------------------------------------------------------------------------
// Achievement mapping
// ---------------------------------------------------------------------------
// Map internal achievement IDs to Steamworks API IDs. Steam achievement IDs
// must match exactly what you set in the Steam partner dashboard.
// Update the right-hand side once you've configured your achievements on Steam.
const STEAM_ACHIEVEMENT_MAP: Record<string, string> = {
  first_level:      'ACH_FIRST_LEVEL',
  level_10:         'ACH_LEVEL_10',
  level_25:         'ACH_LEVEL_25',
  level_50:         'ACH_LEVEL_50',
  level_75:         'ACH_LEVEL_75',
  level_99:         'ACH_LEVEL_99',
  speed_run:        'ACH_SPEED_RUN',
  boss_reached:     'ACH_BOSS_REACHED',
  boss_t5:          'ACH_BOSS_TIER_5',
  boss_t9:          'ACH_BOSS_TIER_9',
  hunter_first:     'ACH_HUNTER_FIRST',
  hunter_caught:    'ACH_HUNTER_CAUGHT',
  hunter_escape:    'ACH_HUNTER_ESCAPE',
  hunter_survivor:  'ACH_HUNTER_SURVIVOR',
  coin_100:         'ACH_COINS_100',
  coin_500:         'ACH_COINS_500',
  coin_save_300:    'ACH_COIN_BANK_300',
  gem_50:           'ACH_GEMS_50',
  powerup_10:       'ACH_POWERUPS_10',
  shield_save:      'ACH_SHIELD_SAVE',
  skin_equipped:    'ACH_SKIN_EQUIPPED',
  complete_normal:  'ACH_COMPLETE_NORMAL',
  complete_hard:    'ACH_COMPLETE_HARD',
  complete_insane:  'ACH_COMPLETE_INSANE',
};

/**
 * Unlock a Steam achievement. Silently no-ops if Steam is unavailable.
 * Returns true if successfully unlocked on Steam.
 */
export async function unlockSteamAchievement(internalId: string): Promise<boolean> {
  if (!await isSteamAvailable()) return false;
  const steamId = STEAM_ACHIEVEMENT_MAP[internalId];
  if (!steamId) {
    console.warn(`[Steam] No mapping for achievement "${internalId}" — add it to STEAM_ACHIEVEMENT_MAP.`);
    return false;
  }
  try {
    return await invoke<boolean>('steam_unlock_achievement', { id: steamId });
  } catch (e) {
    console.warn('[Steam] Failed to unlock achievement:', e);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Steam Cloud — save data sync
// ---------------------------------------------------------------------------
// We mirror the localStorage save files (stats, settings, highscores,
// progress, achievements) to Steam Cloud so they sync across devices.

const CLOUD_FILES = {
  stats:        'trapquest_stats.json',
  settings:     'trapquest_settings.json',
  highscores:   'trapquest_highscores.json',
  progress:     'trapquest_progress.json',
  achievements: 'trapquest_achievements.json',
} as const;

export type CloudFileKey = keyof typeof CLOUD_FILES;

/**
 * Push a JSON-serialisable value to Steam Cloud. No-op if Steam unavailable.
 */
export async function cloudWrite(key: CloudFileKey, content: string): Promise<boolean> {
  if (!await isSteamAvailable()) return false;
  try {
    return await invoke<boolean>('steam_cloud_write', {
      path: CLOUD_FILES[key],
      content,
    });
  } catch (e) {
    console.warn(`[Steam] Cloud write failed for "${key}":`, e);
    return false;
  }
}

/**
 * Read a file from Steam Cloud. Returns null if not present or unavailable.
 */
export async function cloudRead(key: CloudFileKey): Promise<string | null> {
  if (!await isSteamAvailable()) return null;
  try {
    return await invoke<string | null>('steam_cloud_read', { path: CLOUD_FILES[key] });
  } catch (e) {
    console.warn(`[Steam] Cloud read failed for "${key}":`, e);
    return null;
  }
}

/**
 * Get the local save data directory (used as a fallback when Steam Cloud is
 * unavailable). On Windows this is %APPDATA%/com.trapquest.game/saves/.
 */
export async function getLocalSaveDir(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<string>('get_save_data_path');
  } catch {
    return null;
  }
}

/**
 * One-time initialisation. Call this from the React app on first mount.
 * Currently just primes the availability caches and logs status.
 */
export async function initSteamIntegration(): Promise<void> {
  const tauri = isTauri();
  const steam = await isSteamAvailable();
  console.log(`[Steam] Tauri: ${tauri ? 'yes' : 'no'}, Steam: ${steam ? 'yes' : 'no'}`);
}
