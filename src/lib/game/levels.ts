// ===========================================================================
// TRAP QUEST - Level generator
// 99 procedurally generated levels with guaranteed solvable paths.
// Deterministic per-level seed (mulberry32).
// Levels 10, 20, 30, ... 90 are BOSS levels with escalating features.
// ===========================================================================
import type {
  LevelData, TileType, TrapEntity, BonusEntity, TrapType, BonusType, BossTier,
} from './types';

export const TILE = 24;          // pixel size of one tile
export const LEVEL_W = 50;       // tiles wide
export const LEVEL_H = 16;       // tiles tall

// ---------- Seeded RNG (mulberry32) ----------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Level name generator ----------
const NAME_PREFIX = [
  'Erwachen', 'Hügel', 'Pech', 'Stachel', 'Höhle', 'Schmiede', 'Mühle',
  'Wipfel', 'Abgrund', 'Träne', 'Funke', 'Kerker', 'Sturm', 'Schatten',
  'Frost', 'Fluch', 'Drachen', 'Phantom', 'Klippensprung', 'Spiegel',
];
const NAME_SUFFIX = [
  'der Fallen', 'des Wahnsinns', 'der Hoffnung', 'der Angst', 'der Tränen',
  'des Schmerzes', 'des Ruhms', 'der Tritte', 'des Todes', 'der Zukunft',
  'der Versuchung', 'des Lasters', 'des Mutes', 'des Reichtums',
];

function levelName(idx: number, rng: () => number): string {
  const p = NAME_PREFIX[Math.floor(rng() * NAME_PREFIX.length)];
  const s = NAME_SUFFIX[Math.floor(rng() * NAME_SUFFIX.length)];
  return `${p} ${s}`;
}

const BOSS_NAMES: Record<number, string> = {
  9:  'Hüter der Schwelle',     // level 10 (idx 9)
  19: 'Der Türsteher',          // level 20
  29: 'Der blinde Wächter',     // level 30
  39: 'Knochenmalmer',          // level 40
  49: 'Der Schattenfürst',      // level 50
  59: 'Sturmbringer',           // level 60
  69: 'Der Vergelt',            // level 70
  79: 'Aschemund',              // level 80
  89: 'Der VERRÄTER',           // level 90
};

// ---------- Tile enum ----------
const T_EMPTY: TileType = 0;
const T_SOLID: TileType = 1;
const T_PLATFORM: TileType = 2;
const T_DECO: TileType = 3;
const T_GOAL: TileType = 4;
const T_CHECK: TileType = 5;

// ---------- Helpers for safe trap spacing ----------
const TRAP_GAP_RULES: Partial<Record<TrapType, number>> = {
  spike_up: 3,        // min 3 tiles between consecutive spike_ups
  spike_down: 3,
  spike_hidden: 4,
  spike_moving_h: 5,
  spike_moving_v: 5,
  saw: 3,
  saw_moving: 5,
  arrow: 5,
  falling_block: 4,
  fake_platform: 4,
  lava: 5,            // lava pits must be far apart
  bouncer: 6,
  flyer: 5,
  laser: 5,
  crusher: 5,
  tnt: 4,
  ice: 2,
};

function trapTooClose(traps: TrapEntity[], x: number, type: TrapType): boolean {
  const minGap = TRAP_GAP_RULES[type] ?? 3;
  for (const tr of traps) {
    const dxTiles = Math.abs((tr.x - x * TILE) / TILE);
    if (dxTiles < minGap) return true;
  }
  return false;
}

// ---------- Placement safety checks ----------
// These prevent "impossible" trap configurations where the player physically
// cannot pass (e.g., a saw placed where the path rises — the player has to
// jump to climb the path, but hits the saw mid-jump).
//
// Path Y semantics: LOWER pathY = HIGHER on screen.
// "Path rises from A to B" means pathY[B] < pathY[A] (player must jump UP).

// Check that the path is FLAT (no rise/fall > 1 tile) within [xMin, xMax].
// Used for moving traps whose entire range must be passable.
function pathIsFlat(pathY: number[], xMin: number, xMax: number): boolean {
  const lo = Math.max(1, xMin);
  const hi = Math.min(pathY.length - 2, xMax);
  if (hi <= lo) return true;
  const base = pathY[lo];
  for (let x = lo + 1; x <= hi; x++) {
    if (Math.abs(pathY[x] - base) > 1) return false;
  }
  return true;
}

// Check that a static saw at (x, pathY[x]-2) is safe to place:
//   - The path must NOT rise into x (pathY[x-1] <= pathY[x])
//     Otherwise the player has to jump up to reach x and hits the saw.
//   - The path must NOT rise out of x (pathY[x+1] >= pathY[x])
//     Otherwise the player has to jump up to leave x and hits the saw.
function safeSawPlacement(pathY: number[], x: number): boolean {
  if (x < 1 || x >= pathY.length - 1) return false;
  // No climb INTO x  (path was higher-or-equal y at x-1)
  if (pathY[x - 1] > pathY[x]) return false;
  // No climb OUT of x (path stays higher-or-equal y at x+1)
  if (pathY[x + 1] < pathY[x]) return false;
  return true;
}

// Check that a 1-tile hazard (spike_up, lava, tnt) at (x, pathY[x]) can be
// jumped over: the path must be level or lower at x-1 and x+1 (within 2 tiles)
// so the player can approach and land.
function safeJumpableHazard(pathY: number[], x: number): boolean {
  if (x < 1 || x >= pathY.length - 1) return false;
  // Player must be able to start the jump from x-1 (path not higher than x+2)
  if (pathY[x - 1] < pathY[x] - 1) return false;   // x-1 is too high — would still be in hazard zone
  // Player must be able to land at x+1 (path not higher than x)
  if (pathY[x + 1] < pathY[x]) return false;        // x+1 is higher — would need to jump into wall
  return true;
}

// Check that a 'spike_moving_h' (or saw_moving) with given range is safe:
// the path within [x-range, x+range] must be flat (no rises), otherwise the
// player has to jump while the trap is moving and could get hit.
function safeMovingTrap(pathY: number[], x: number, range: number): boolean {
  return pathIsFlat(pathY, x - range, x + range);
}

// Check that a crusher (or other periodic ceiling trap) at tile x is safe.
// The crusher smashes DOWN to pathY[x] every `interval` seconds, so the player
// must be able to walk past it safely:
//   - The path must be FLAT (within ±0 tiles — i.e. exactly equal) for at
//     least 2 tiles on each side. Otherwise the player has to jump up/down
//     while crossing, which makes it nearly impossible to time the crusher
//     AND the landing. This was the bug in Level 73 — the path dropped 2 tiles
//     across the crusher, so the player was airborne while the crusher fired.
//   - The crusher must have at least 3 tiles of free space above the path
//     (provided by the caller's `y - 4` spawn offset — we only validate the
//     path here).
function safeCrusherPlacement(pathY: number[], x: number): boolean {
  if (x < 2 || x >= pathY.length - 2) return false;
  const base = pathY[x];
  // Path must be EXACTLY flat across x-2 .. x+2 (no ±1 tolerance)
  for (let dx = -2; dx <= 2; dx++) {
    if (pathY[x + dx] !== base) return false;
  }
  return true;
}

// ---------- Level generator ----------
export function generateLevel(index: number): LevelData {
  const seed = (index + 1) * 9301 + 49297;
  const rng = mulberry32(seed);

  const W = LEVEL_W;
  const H = LEVEL_H;
  const tiles: TileType[][] = [];
  for (let y = 0; y < H; y++) {
    tiles[y] = [];
    for (let x = 0; x < W; x++) tiles[y][x] = T_EMPTY;
  }

  // Difficulty curve 1..10 across 99 levels
  const difficulty = Math.min(10, 1 + Math.floor(index / 11));
  const stage = Math.floor(index / 11); // 0..8

  // Boss level flag: levels 10, 20, 30, ..., 90 (0-indexed: 9, 19, 29, ..., 89)
  const isBossLevel = (index + 1) % 10 === 0 && index < 90;
  const bossTier = isBossLevel
    ? Math.min(9, Math.floor((index + 1) / 10)) as BossTier
    : undefined;

  // ---- 1) Border walls ----
  for (let x = 0; x < W; x++) {
    tiles[H - 1][x] = T_SOLID;
    tiles[0][x] = T_SOLID;
  }
  for (let y = 0; y < H; y++) {
    tiles[y][0] = T_SOLID;
    tiles[y][W - 1] = T_SOLID;
  }

  // ---- 2) Build a guaranteed path from start (left) to goal (right) ----
  const pathY: number[] = new Array(W).fill(H - 2);
  let cy = H - 2;
  for (let x = 1; x < W - 1; x++) {
    pathY[x] = cy;
    const r = rng();
    if (r < 0.18 && cy > 4) {
      cy -= 1;
    } else if (r < 0.30 && cy > 5) {
      cy -= 2;
    } else if (r < 0.45 && cy < H - 3) {
      cy += 1;
    } else if (r < 0.55 && cy < H - 4) {
      cy += 2;
    }
    pathY[x] = cy;
  }

  // ---- 3) Solidify ground under path tiles ----
  for (let x = 1; x < W - 1; x++) {
    const py = pathY[x];
    tiles[py][x] = T_EMPTY;
    if (py + 1 < H - 1) tiles[py + 1][x] = T_SOLID;
    // NOTE: ceiling blocks (at py-4) removed — they create impossible
    // configurations where the player can't jump over a spike/lava/etc.
    // because the ceiling blocks the required jump height.
  }

  // ---- 4) Decorative solid blocks (obstacles) — NOT on path ----
  // Stricter: must leave at least 5 tiles of vertical clearance around path
  // so they don't block the player's jump trajectories (player jumps ~4.67 tiles).
  const decoCount = 6 + stage * 2 + Math.floor(rng() * 4);
  for (let i = 0; i < decoCount; i++) {
    const x = 2 + Math.floor(rng() * (W - 4));
    const y = 2 + Math.floor(rng() * (H - 4));
    if (Math.abs(y - pathY[x]) <= 5) continue;  // 5 tiles clearance for jumps
    if (tiles[y][x] === T_EMPTY) tiles[y][x] = T_SOLID;
  }

  // ---- 5) Floating platforms (one-way) ----
  const platCount = 3 + stage;
  for (let i = 0; i < platCount; i++) {
    const x = 3 + Math.floor(rng() * (W - 6));
    const len = 2 + Math.floor(rng() * 3);
    const y = 3 + Math.floor(rng() * (H - 6));
    let blocked = false;
    for (let dx = 0; dx < len; dx++) {
      const xx = x + dx;
      if (xx >= W - 1) break;
      if (Math.abs(y - pathY[xx]) <= 2) { blocked = true; break; }
    }
    if (blocked) continue;
    for (let dx = 0; dx < len; dx++) {
      const xx = x + dx;
      if (xx >= W - 1) break;
      tiles[y][xx] = T_PLATFORM;
    }
  }

  // ---- 6) Goal tile (right side) ----
  const goalX = W - 2;
  const goalY = pathY[goalX];
  tiles[goalY][goalX] = T_GOAL;

  // ---- 7) Player start (left side) ----
  const startX = 1;
  const startY = pathY[1];

  // ---- 8) Place traps — never on the path itself, only around it ----
  const traps: TrapEntity[] = [];
  let trapId = 1;

  const trapPool: TrapType[] = ['spike_up'];
  if (stage >= 1) trapPool.push('spike_hidden', 'spike_moving_h');
  if (stage >= 2) trapPool.push('saw', 'arrow', 'falling_block');
  if (stage >= 3) trapPool.push('spike_moving_v', 'fake_platform', 'bouncer');
  if (stage >= 4) trapPool.push('saw_moving', 'flyer', 'lava');
  if (stage >= 5) trapPool.push('laser', 'crusher', 'tnt');
  if (stage >= 6) trapPool.push('spike_down');
  if (stage >= 7) trapPool.push('ice');

  // Boss levels: fewer standard traps — boss IS the obstacle.
  const trapCount = isBossLevel
    ? Math.min(8, 3 + Math.floor(rng() * 4))
    : Math.min(24, 5 + stage * 2 + Math.floor(rng() * 4));

  let placedTraps = 0;
  let safety = 0;
  while (placedTraps < trapCount && safety < 600) {
    safety++;
    const x = 2 + Math.floor(rng() * (W - 4));
    const y = pathY[x];
    const t = trapPool[Math.floor(rng() * trapPool.length)];

    // Skip placement too close to start or goal (more breathing room now)
    if (x <= 4 || x >= W - 4) continue;

    // Enforce global trap spacing rule
    if (trapTooClose(traps, x, t)) continue;

    switch (t) {
      case 'spike_up': {
        if (y - 1 < 1) break;
        // Must be jumpable: path can't rise on either side
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'spike_up',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          t: 0,
        });
        placedTraps++;
        break;
      }
      case 'spike_down': {
        const sy = y - 3;
        if (sy < 1) break;
        // Player walks under: path must not rise on either side
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'spike_down',
          x: x * TILE, y: sy * TILE, w: TILE, h: TILE,
        });
        placedTraps++;
        break;
      }
      case 'spike_hidden': {
        if (traps.some(tr => tr.type === 'spike_hidden' && tr.x === x * TILE)) break;
        // Hidden spikes occupy the path tile — must be jumpable
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'spike_hidden',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          t: 0, triggered: false,
          data: { triggerDist: 2.5 * TILE },
        });
        placedTraps++;
        break;
      }
      case 'spike_moving_h': {
        const range = 3 + Math.floor(rng() * 2);
        // The spike patrols [x-range, x+range] — the path within that
        // range must be flat so the player can run past at the right moment.
        if (!safeMovingTrap(pathY, x, range)) break;
        const minX = Math.max(1, x - range) * TILE;
        const maxX = Math.min(W - 2, x + range) * TILE;
        traps.push({
          id: trapId++, type: 'spike_moving_h',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          vx: (rng() < 0.5 ? -1 : 1) * (1.5 + difficulty * 0.25),
          pathMinX: minX, pathMaxX: maxX,
          t: 0, dir: 1,
        });
        placedTraps++;
        break;
      }
      case 'spike_moving_v': {
        const range = 2 + Math.floor(rng() * 2);
        // Vertical-moving spikes still need a flat path so the player can
        // stand and wait for them to move away.
        if (!safeMovingTrap(pathY, x, 1)) break;
        const minY = Math.max(2, y - range) * TILE;
        const maxY = Math.min(H - 2, y + range) * TILE;
        traps.push({
          id: trapId++, type: 'spike_moving_v',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          vy: (rng() < 0.5 ? -1 : 1) * (1.5 + difficulty * 0.25),
          pathMinY: minY, pathMaxY: maxY,
          t: 0, dir: 1,
        });
        placedTraps++;
        break;
      }
      case 'saw': {
        const sy = y - 2;
        if (sy < 2) break;
        // CRITICAL: a saw 2 tiles above the path is impassable if the path
        // rises on either side — the player would have to jump to climb the
        // path and would collide with the saw mid-jump.
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'saw',
          x: x * TILE, y: sy * TILE, w: TILE * 1.4, h: TILE * 1.4,
          t: 0,
        });
        placedTraps++;
        break;
      }
      case 'saw_moving': {
        const range = 3 + Math.floor(rng() * 2);
        // Moving saw patrols [x-range, x+range] on the path — the path
        // within that range must be flat so the player can wait and run past.
        if (!safeMovingTrap(pathY, x, range)) break;
        const minX = Math.max(1, x - range) * TILE;
        const maxX = Math.min(W - 2, x + range) * TILE;
        traps.push({
          id: trapId++, type: 'saw_moving',
          x: x * TILE, y: y * TILE, w: TILE * 1.4, h: TILE * 1.4,
          vx: (rng() < 0.5 ? -1 : 1) * (1.2 + difficulty * 0.2),
          pathMinX: minX, pathMaxX: maxX,
          t: 0, dir: 1,
        });
        placedTraps++;
        break;
      }
      case 'arrow': {
        const sy = y - 3;
        if (sy < 1) break;
        traps.push({
          id: trapId++, type: 'arrow',
          x: x * TILE, y: sy * TILE, w: TILE, h: TILE,
          t: rng() * 2,
          data: { interval: Math.max(1.4, 1.8 - difficulty * 0.05), projectileVx: 0, projectileVy: 4 + difficulty * 0.3 },
        });
        placedTraps++;
        break;
      }
      case 'falling_block': {
        const sy = y - 3;
        if (sy < 1) break;
        // Falling block lands on the path — path must be jumpable-across
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'falling_block',
          x: x * TILE, y: sy * TILE, w: TILE, h: TILE,
          t: 0, triggered: false, vy: 0,
          data: { triggerDist: 2 * TILE, fallSpeed: 5 + difficulty * 0.3 },
        });
        placedTraps++;
        break;
      }
      case 'fake_platform': {
        if (y + 2 >= H - 1) break;
        // Fake platform disappears — player needs to keep moving. The path
        // on both sides must be at the same level so the player can run
        // across without needing to jump.
        if (!safeSawPlacement(pathY, x)) break;
        if (tiles[y + 1][x] === T_SOLID) {
          tiles[y + 1][x] = T_EMPTY;
        }
        traps.push({
          id: trapId++, type: 'fake_platform',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          t: 0, triggered: false,
          data: { timeout: 0.6 },
        });
        placedTraps++;
        break;
      }
      case 'bouncer': {
        const range = 2 + Math.floor(rng() * 3);
        // Bouncer patrols horizontally — path within range must be flat
        if (!safeMovingTrap(pathY, x, range)) break;
        const minX = Math.max(1, x - range) * TILE;
        const maxX = Math.min(W - 2, x + range) * TILE;
        traps.push({
          id: trapId++, type: 'bouncer',
          x: x * TILE, y: y * TILE - TILE, w: TILE * 0.9, h: TILE * 0.9,
          vx: (rng() < 0.5 ? -1 : 1) * (1.5 + difficulty * 0.2),
          pathMinX: minX, pathMaxX: maxX,
          t: 0, dir: 1,
        });
        placedTraps++;
        break;
      }
      case 'flyer': {
        const sy = y - 2;
        if (sy < 2) break;
        traps.push({
          id: trapId++, type: 'flyer',
          x: x * TILE, y: sy * TILE, w: TILE * 0.9, h: TILE * 0.9,
          vx: 0, t: 0,
          data: { speed: 1 + difficulty * 0.15, amp: TILE * 0.5 },
        });
        placedTraps++;
        break;
      }
      case 'lava': {
        // 1-tile lava pit; ground tile replaced with empty + lava entity below
        // Player must be able to jump over — path must be flat across x-1..x+1
        if (!safeJumpableHazard(pathY, x)) break;
        if (tiles[y + 1][x] === T_SOLID && x > 5 && x < W - 5) {
          tiles[y + 1][x] = T_EMPTY;
          traps.push({
            id: trapId++, type: 'lava',
            x: x * TILE, y: (y + 1) * TILE, w: TILE, h: TILE,
          });
          placedTraps++;
        }
        break;
      }
      case 'laser': {
        const sy = y - 2;
        if (sy < 2) break;
        // Laser is high above the path; player walks under — must not rise
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'laser',
          x: x * TILE, y: sy * TILE, w: TILE * 5, h: 4,
          t: rng() * 2,
          data: { interval: Math.max(1.6, 2.2 - difficulty * 0.05), onDuration: 0.8 },
        });
        placedTraps++;
        break;
      }
      case 'crusher': {
        const sy = y - 4;
        if (sy < 1) break;
        // Crusher smashes down to the path — player must be able to walk
        // past it on flat ground, otherwise timing becomes impossible.
        // (safeCrusherPlacement requires EXACTLY flat path for ±2 tiles.)
        if (!safeCrusherPlacement(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'crusher',
          x: x * TILE, y: sy * TILE, w: TILE, h: TILE * 2,
          t: rng() * 2,
          pathMaxY: y * TILE,
          vy: 0,
          data: { interval: Math.max(1.8, 2.4 - difficulty * 0.05), smashSpeed: 9 + difficulty * 0.3 },
        });
        placedTraps++;
        break;
      }
      case 'tnt': {
        // TNT sits on the path — player must be able to jump over it
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({
          id: trapId++, type: 'tnt',
          x: x * TILE, y: y * TILE, w: TILE, h: TILE,
          t: 0, triggered: false,
          data: { fuse: 0.8, radius: TILE * 2 },
        });
        placedTraps++;
        break;
      }
      case 'ice': {
        if (tiles[y + 1][x] === T_SOLID) {
          traps.push({
            id: trapId++, type: 'ice',
            x: x * TILE, y: y * TILE, w: TILE, h: 4,
          });
          placedTraps++;
        }
        break;
      }
    }
  }

  // ---- 9) Bonuses ----
  const bonuses: BonusEntity[] = [];
  let bonusId = 1;

  // Coins scattered along the path (more coins on boss levels for incentive)
  const coinCount = (isBossLevel ? 10 : 6) + Math.floor(rng() * 4);
  for (let i = 0; i < coinCount; i++) {
    const x = 2 + Math.floor(rng() * (W - 4));
    const y = pathY[x] - 1;
    if (y < 1) continue;
    if (traps.some(tr => tr.x === x * TILE && tr.y === y * TILE)) continue;
    bonuses.push({
      id: bonusId++, type: 'coin',
      x: x * TILE + 6, y: y * TILE + 4, w: 12, h: 12,
      collected: false, t: 0,
    });
  }
  const gemCount = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < gemCount; i++) {
    const x = 4 + Math.floor(rng() * (W - 8));
    const y = pathY[x] - 2;
    if (y < 1) continue;
    bonuses.push({
      id: bonusId++, type: 'gem',
      x: x * TILE + 4, y: y * TILE + 4, w: 16, h: 16,
      collected: false, t: 0,
    });
  }
  const powerups: BonusType[] = ['shield', 'slowmo', 'doublejump', 'speed', 'magnet'];
  const powerupCount = isBossLevel ? 3 : (stage < 2 ? 1 : 2);
  for (let i = 0; i < powerupCount; i++) {
    const x = 5 + Math.floor(rng() * (W - 10));
    const y = pathY[x] - 2;
    if (y < 1) continue;
    const type = powerups[Math.floor(rng() * powerups.length)];
    bonuses.push({
      id: bonusId++, type,
      x: x * TILE + 4, y: y * TILE + 4, w: 16, h: 16,
      collected: false, t: 0,
    });
  }

  // ---- 10) Background hue ----
  const bgHue = isBossLevel
    ? 0  // blood-red hue for boss levels
    : (index * 23) % 360;

  // ---- 11) Time limit — boss levels get generous time, the Jäger still comes ----
  const baseTime = isBossLevel ? 60 : 35 + stage * 5;
  const timeLimit = baseTime;

  // ---- 12) Optional hint ----
  let hint: string | undefined;
  if (index === 0) hint = 'Pfeiltasten zum Bewegen, Leertaste zum Springen. Erreiche das Ziel!';
  else if (index === 1) hint = 'Vorsicht: manche Stacheln sind versteckt!';
  else if (index === 2) hint = 'Bewegliche Fallen - timing ist alles!';
  else if (index === 4) hint = 'Sammle Power-Ups für besondere Fähigkeiten!';
  else if (index === 8) hint = 'ACHTUNG: Nächstes Level ist ein BOSS-Level!';
  else if (isBossLevel) hint = `BOSS: ${BOSS_NAMES[index] ?? 'Wächter'} — erreiche das Ziel trotz des Bosses!`;
  else if (index === 18 || index === 28 || index === 38 || index === 48 || index === 58 || index === 68 || index === 78 || index === 88)
    hint = 'ACHTUNG: Nächstes Level ist ein BOSS-Level!';
  else if (index === 24) hint = 'Die Hälfte ist geschafft - du schaffst den Rest!';
  else if (index === 49) hint = 'Du bist ein echter Trap Master!';
  else if (index === 74) hint = 'Fast am Ziel - nur noch 25 Level!';
  else if (index === 97) hint = 'Nurnoch 2 Level bis zur Legende!';

  return {
    index,
    name: isBossLevel ? (BOSS_NAMES[index] ?? levelName(index, rng)) : levelName(index, rng),
    widthTiles: W,
    heightTiles: H,
    tiles,
    playerStart: { x: startX * TILE, y: (startY - 1) * TILE },
    goal: { x: goalX * TILE, y: (goalY - 1) * TILE, w: TILE, h: TILE },
    traps,
    bonuses,
    bgHue,
    timeLimit,
    difficulty,
    hint,
    isBossLevel,
    bossTier,
  };
}

// Pre-generate and cache all 99 levels (cheap, deterministic).
const _cache = new Map<number, LevelData>();
export function getLevel(index: number): LevelData {
  if (_cache.has(index)) return _cache.get(index)!;
  const lvl = generateLevel(index);
  _cache.set(index, lvl);
  return lvl;
}

export const TOTAL_LEVELS = 99;

// Helper: is the given level index a boss level?
export function isBossIndex(index: number): boolean {
  return (index + 1) % 10 === 0 && index < 90;
}
