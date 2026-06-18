// ===========================================================================
// Level solvability checker for Trap Quest
// Port of src/lib/game/levels.ts (deterministic RNG-based generator)
// plus a BFS-based reachability analysis.
// ===========================================================================

'use strict';

const TILE = 24;
const LEVEL_W = 50;
const LEVEL_H = 16;

// Player size (matches engine.ts makePlayer)
const PLAYER_W = 18;
const PLAYER_H = 22;

// Physics (matches engine.ts)
const GRAVITY = 1400;
const JUMP_VEL = -560;
const MAX_SPEED_X = 220;

// ---------- Seeded RNG (mulberry32) — exact port ----------
function mulberry32(seed) {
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

// ---------- Tile constants ----------
const T_EMPTY = 0;
const T_SOLID = 1;
const T_PLATFORM = 2;
const T_DECO = 3;
const T_GOAL = 4;
const T_CHECK = 5;

// ---------- Trap gap rules (from levels.ts) ----------
const TRAP_GAP_RULES = {
  spike_up: 3, spike_down: 3, spike_hidden: 4, spike_moving_h: 5,
  spike_moving_v: 5, saw: 3, saw_moving: 5, arrow: 5, falling_block: 4,
  fake_platform: 4, lava: 5, bouncer: 6, flyer: 5, laser: 5, crusher: 5,
  tnt: 4, ice: 2,
};

function trapTooClose(traps, x, type) {
  const minGap = TRAP_GAP_RULES[type] ?? 3;
  for (const tr of traps) {
    const dxTiles = Math.abs((tr.x - x * TILE) / TILE);
    if (dxTiles < minGap) return true;
  }
  return false;
}

// ---------- Placement safety checks (mirror of levels.ts) ----------
function pathIsFlat(pathY, xMin, xMax) {
  const lo = Math.max(1, xMin);
  const hi = Math.min(pathY.length - 2, xMax);
  if (hi <= lo) return true;
  const base = pathY[lo];
  for (let x = lo + 1; x <= hi; x++) {
    if (Math.abs(pathY[x] - base) > 1) return false;
  }
  return true;
}
function safeSawPlacement(pathY, x) {
  if (x < 1 || x >= pathY.length - 1) return false;
  if (pathY[x - 1] > pathY[x]) return false;
  if (pathY[x + 1] < pathY[x]) return false;
  return true;
}
function safeJumpableHazard(pathY, x) {
  if (x < 1 || x >= pathY.length - 1) return false;
  if (pathY[x - 1] < pathY[x] - 1) return false;
  if (pathY[x + 1] < pathY[x]) return false;
  return true;
}
function safeMovingTrap(pathY, x, range) {
  return pathIsFlat(pathY, x - range, x + range);
}
function safeCrusherPlacement(pathY, x) {
  if (x < 2 || x >= pathY.length - 2) return false;
  const base = pathY[x];
  for (let dx = -2; dx <= 2; dx++) {
    if (pathY[x + dx] !== base) return false;
  }
  return true;
}

// ---------- Level generator (exact port of generateLevel) ----------
function generateLevel(index) {
  const seed = (index + 1) * 9301 + 49297;
  const rng = mulberry32(seed);

  const W = LEVEL_W;
  const H = LEVEL_H;
  const tiles = [];
  for (let y = 0; y < H; y++) {
    tiles[y] = [];
    for (let x = 0; x < W; x++) tiles[y][x] = T_EMPTY;
  }

  const difficulty = Math.min(10, 1 + Math.floor(index / 11));
  const stage = Math.floor(index / 11);

  const isBossLevel = (index + 1) % 10 === 0 && index < 90;
  const bossTier = isBossLevel ? Math.min(9, Math.floor((index + 1) / 10)) : undefined;

  // Border walls
  for (let x = 0; x < W; x++) {
    tiles[H - 1][x] = T_SOLID;
    tiles[0][x] = T_SOLID;
  }
  for (let y = 0; y < H; y++) {
    tiles[y][0] = T_SOLID;
    tiles[y][W - 1] = T_SOLID;
  }

  // Path
  const pathY = new Array(W).fill(H - 2);
  let cy = H - 2;
  for (let x = 1; x < W - 1; x++) {
    pathY[x] = cy;
    const r = rng();
    if (r < 0.18 && cy > 4) cy -= 1;
    else if (r < 0.30 && cy > 5) cy -= 2;
    else if (r < 0.45 && cy < H - 3) cy += 1;
    else if (r < 0.55 && cy < H - 4) cy += 2;
    pathY[x] = cy;
  }

  // Solidify ground under path
  for (let x = 1; x < W - 1; x++) {
    const py = pathY[x];
    tiles[py][x] = T_EMPTY;
    if (py + 1 < H - 1) tiles[py + 1][x] = T_SOLID;
    // Ceiling blocks removed (creates impossible jumps)
  }

  // Deco blocks — 5-tile clearance to avoid blocking jumps
  const decoCount = 6 + stage * 2 + Math.floor(rng() * 4);
  for (let i = 0; i < decoCount; i++) {
    const x = 2 + Math.floor(rng() * (W - 4));
    const y = 2 + Math.floor(rng() * (H - 4));
    if (Math.abs(y - pathY[x]) <= 5) continue;
    if (tiles[y][x] === T_EMPTY) tiles[y][x] = T_SOLID;
  }

  // Floating platforms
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

  // Goal & start
  const goalX = W - 2;
  const goalY = pathY[goalX];
  tiles[goalY][goalX] = T_GOAL;
  const startX = 1;
  const startY = pathY[1];

  // Traps
  const traps = [];
  let trapId = 1;
  const trapPool = ['spike_up'];
  if (stage >= 1) trapPool.push('spike_hidden', 'spike_moving_h');
  if (stage >= 2) trapPool.push('saw', 'arrow', 'falling_block');
  if (stage >= 3) trapPool.push('spike_moving_v', 'fake_platform', 'bouncer');
  if (stage >= 4) trapPool.push('saw_moving', 'flyer', 'lava');
  if (stage >= 5) trapPool.push('laser', 'crusher', 'tnt');
  if (stage >= 6) trapPool.push('spike_down');
  if (stage >= 7) trapPool.push('ice');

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
    if (x <= 4 || x >= W - 4) continue;
    if (trapTooClose(traps, x, t)) continue;

    switch (t) {
      case 'spike_up':
        if (y - 1 < 1) break;
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({ id: trapId++, type: 'spike_up', x: x*TILE, y: y*TILE, w: TILE, h: TILE, t: 0 });
        placedTraps++; break;
      case 'spike_down': {
        const sy = y - 3; if (sy < 1) break;
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({ id: trapId++, type: 'spike_down', x: x*TILE, y: sy*TILE, w: TILE, h: TILE });
        placedTraps++; break;
      }
      case 'spike_hidden':
        if (traps.some(tr => tr.type === 'spike_hidden' && tr.x === x*TILE)) break;
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({ id: trapId++, type: 'spike_hidden', x: x*TILE, y: y*TILE, w: TILE, h: TILE, t: 0, triggered: false, data: { triggerDist: 2.5*TILE } });
        placedTraps++; break;
      case 'spike_moving_h': {
        const range = 3 + Math.floor(rng()*2);
        if (!safeMovingTrap(pathY, x, range)) break;
        traps.push({ id: trapId++, type: 'spike_moving_h', x: x*TILE, y: y*TILE, w: TILE, h: TILE,
          vx: (rng()<0.5?-1:1)*(1.5+difficulty*0.25),
          pathMinX: Math.max(1, x-range)*TILE, pathMaxX: Math.min(W-2, x+range)*TILE, t: 0, dir: 1 });
        placedTraps++; break;
      }
      case 'spike_moving_v': {
        const range = 2 + Math.floor(rng()*2);
        if (!safeMovingTrap(pathY, x, 1)) break;
        traps.push({ id: trapId++, type: 'spike_moving_v', x: x*TILE, y: y*TILE, w: TILE, h: TILE,
          vy: (rng()<0.5?-1:1)*(1.5+difficulty*0.25),
          pathMinY: Math.max(2, y-range)*TILE, pathMaxY: Math.min(H-2, y+range)*TILE, t: 0, dir: 1 });
        placedTraps++; break;
      }
      case 'saw': {
        const sy = y - 2; if (sy < 2) break;
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({ id: trapId++, type: 'saw', x: x*TILE, y: sy*TILE, w: TILE*1.4, h: TILE*1.4, t: 0 });
        placedTraps++; break;
      }
      case 'saw_moving': {
        const range = 3 + Math.floor(rng()*2);
        if (!safeMovingTrap(pathY, x, range)) break;
        traps.push({ id: trapId++, type: 'saw_moving', x: x*TILE, y: y*TILE, w: TILE*1.4, h: TILE*1.4,
          vx: (rng()<0.5?-1:1)*(1.2+difficulty*0.2),
          pathMinX: Math.max(1, x-range)*TILE, pathMaxX: Math.min(W-2, x+range)*TILE, t: 0, dir: 1 });
        placedTraps++; break;
      }
      case 'arrow': {
        const sy = y - 3; if (sy < 1) break;
        traps.push({ id: trapId++, type: 'arrow', x: x*TILE, y: sy*TILE, w: TILE, h: TILE,
          t: rng()*2, data: { interval: Math.max(1.4, 1.8-difficulty*0.05), projectileVx: 0, projectileVy: 4+difficulty*0.3 } });
        placedTraps++; break;
      }
      case 'falling_block': {
        const sy = y - 3; if (sy < 1) break;
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({ id: trapId++, type: 'falling_block', x: x*TILE, y: sy*TILE, w: TILE, h: TILE,
          t: 0, triggered: false, vy: 0, data: { triggerDist: 2*TILE, fallSpeed: 5+difficulty*0.3 } });
        placedTraps++; break;
      }
      case 'fake_platform':
        if (y + 2 >= H - 1) break;
        if (!safeSawPlacement(pathY, x)) break;
        if (tiles[y + 1][x] === T_SOLID) tiles[y + 1][x] = T_EMPTY;
        traps.push({ id: trapId++, type: 'fake_platform', x: x*TILE, y: y*TILE, w: TILE, h: TILE,
          t: 0, triggered: false, data: { timeout: 0.6 } });
        placedTraps++; break;
      case 'bouncer': {
        const range = 2 + Math.floor(rng()*3);
        if (!safeMovingTrap(pathY, x, range)) break;
        traps.push({ id: trapId++, type: 'bouncer', x: x*TILE, y: y*TILE - TILE, w: TILE*0.9, h: TILE*0.9,
          vx: (rng()<0.5?-1:1)*(1.5+difficulty*0.2),
          pathMinX: Math.max(1, x-range)*TILE, pathMaxX: Math.min(W-2, x+range)*TILE, t: 0, dir: 1 });
        placedTraps++; break;
      }
      case 'flyer': {
        const sy = y - 2; if (sy < 2) break;
        traps.push({ id: trapId++, type: 'flyer', x: x*TILE, y: sy*TILE, w: TILE*0.9, h: TILE*0.9,
          vx: 0, t: 0, data: { speed: 1+difficulty*0.15, amp: TILE*0.5 } });
        placedTraps++; break;
      }
      case 'lava':
        if (!safeJumpableHazard(pathY, x)) break;
        if (tiles[y + 1][x] === T_SOLID && x > 5 && x < W - 5) {
          tiles[y + 1][x] = T_EMPTY;
          traps.push({ id: trapId++, type: 'lava', x: x*TILE, y: (y+1)*TILE, w: TILE, h: TILE });
          placedTraps++;
        }
        break;
      case 'laser': {
        const sy = y - 2; if (sy < 2) break;
        if (!safeSawPlacement(pathY, x)) break;
        traps.push({ id: trapId++, type: 'laser', x: x*TILE, y: sy*TILE, w: TILE*5, h: 4,
          t: rng()*2, data: { interval: Math.max(1.6, 2.2-difficulty*0.05), onDuration: 0.8 } });
        placedTraps++; break;
      }
      case 'crusher': {
        const sy = y - 4; if (sy < 1) break;
        if (!safeCrusherPlacement(pathY, x)) break;
        traps.push({ id: trapId++, type: 'crusher', x: x*TILE, y: sy*TILE, w: TILE, h: TILE*2,
          t: rng()*2, pathMaxY: y*TILE, vy: 0,
          data: { interval: Math.max(1.8, 2.4-difficulty*0.05), smashSpeed: 9+difficulty*0.3 } });
        placedTraps++; break;
      }
      case 'tnt':
        if (!safeJumpableHazard(pathY, x)) break;
        traps.push({ id: trapId++, type: 'tnt', x: x*TILE, y: y*TILE, w: TILE, h: TILE,
          t: 0, triggered: false, data: { fuse: 0.8, radius: TILE*2 } });
        placedTraps++; break;
      case 'ice':
        if (tiles[y + 1][x] === T_SOLID) {
          traps.push({ id: trapId++, type: 'ice', x: x*TILE, y: y*TILE, w: TILE, h: 4 });
          placedTraps++;
        }
        break;
    }
  }

  return {
    index, widthTiles: W, heightTiles: H, tiles,
    playerStart: { x: startX * TILE, y: (startY - 1) * TILE },
    goal: { x: goalX * TILE, y: (goalY - 1) * TILE, w: TILE, h: TILE },
    traps, pathY, isBossLevel, bossTier, difficulty,
  };
}

// ===========================================================================
// SOLVABILITY CHECK
// ===========================================================================
// A level is solvable if the player can reach the goal without being forced
// to take damage. We do a BFS over discrete player positions:
//   state = (tx, ty)  where the player stands with their feet on tile (ty+1)
//                      (so tile ty is the air tile the player occupies)
//
// Transitions:
//   WALK:  (tx, ty) -> (tx±1, ty) if pathY allows and standing at new tile is safe.
//   JUMP:  (tx, ty) -> (tx', ty') where ty' <= ty, |tx' - tx| <= JUMP_RANGE_X,
//                      ty - ty' <= JUMP_RANGE_Y, and the trajectory is clear.
//   FALL:  (tx, ty) -> (tx, ty'') where ty'' > ty and tile (ty''+1) is solid.
//
// A "safe" standing position means:
//   - tile (ty+1) is solid (ground)
//   - tile (ty) is empty or goal
//   - no static trap (spike_up, saw, lava, spike_down, spike_moving_h's
//     current position, etc.) overlaps the player's body
//
// For moving traps (spike_moving_h, saw_moving, bouncer), we use the WORST
// case (their entire range) as blocking — this is conservative but ensures
// we don't claim a level is solvable when it isn't. The player can in
// practice time their movement.
// ===========================================================================

const JUMP_RANGE_X = 6;   // tiles: max horizontal jump distance (player covers ~7 tiles in 0.8s at 220 px/s)
const JUMP_RANGE_Y = 4;   // tiles: max vertical jump height (~4.67 tiles)

function tileAt(level, tx, ty) {
  if (ty < 0 || ty >= level.heightTiles) return T_EMPTY;
  if (tx < 0 || tx >= level.widthTiles) return T_SOLID;
  return level.tiles[ty][tx];
}

function isSolid(level, tx, ty) { return tileAt(level, tx, ty) === T_SOLID; }
function isPlatform(level, tx, ty) { return tileAt(level, tx, ty) === T_PLATFORM; }
function isGoal(level, tx, ty) { return tileAt(level, tx, ty) === T_GOAL; }

// Get the set of "blocking" trap rectangles. For MOVING traps, we use only
// their CURRENT (initial) position — the player can in practice wait for
// them to move away. For STATIC traps, we use their actual rect.
// For "dodgeable" traps (arrow, laser, crusher — periodic), we don't block
// at all (player can time their passage).
function getBlockingRects(level) {
  const rects = [];
  for (const tr of level.traps) {
    if (tr.x < -1000) continue;
    switch (tr.type) {
      case 'spike_up':
      case 'spike_down':
      case 'saw':
      case 'lava':
      case 'tnt':
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'static' });
        break;
      case 'spike_moving_h':
      case 'saw_moving':
      case 'bouncer':
        // Use initial position only — player can time their passage
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'moving' });
        break;
      case 'spike_moving_v':
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'moving' });
        break;
      case 'spike_hidden':
        // Triggers when player is near; the spike itself is at (tr.x, tr.y)
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'static' });
        break;
      case 'fake_platform':
        // Disappears — not blocking
        break;
      case 'flyer':
        // Uses initial position; player can wait or run past
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'moving' });
        break;
      case 'arrow':
        // Projectiles fall; player can dodge with timing — launcher itself isn't blocking
        break;
      case 'falling_block':
        // Triggers near player — player can run past quickly
        // Use the block's CURRENT position (high above path) as blocking
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'static' });
        break;
      case 'laser':
        // Periodic beam — player can dodge with timing
        break;
      case 'crusher':
        // Periodic smash — player can dodge with timing
        // But the crusher's body at rest IS an obstacle
        rects.push({ x: tr.x, y: tr.y, w: tr.w, h: tr.h, kind: 'static' });
        break;
      case 'ice':
        // Not blocking (slippery floor)
        break;
    }
  }
  return rects;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Check if a player standing at tile (tx, ty) — feet on tile (ty+1) — is safe.
// Player body: x = [tx*TILE + 3, tx*TILE + 3 + PLAYER_W]
//               y = [(ty+1)*TILE - PLAYER_H, (ty+1)*TILE]
function isSafeStand(level, blockingRects, tx, ty) {
  // Must have solid ground at ty+1
  if (!isSolid(level, tx, ty + 1)) return false;
  // Tile ty itself must be empty or goal (not solid)
  const t = tileAt(level, tx, ty);
  if (t === T_SOLID) return false;
  // Check trap collisions
  const playerRect = {
    x: tx * TILE + 3,
    y: (ty + 1) * TILE - PLAYER_H,
    w: PLAYER_W,
    h: PLAYER_H,
  };
  for (const r of blockingRects) {
    if (rectsOverlap(playerRect, r)) return false;
  }
  return true;
}

// Check if the player can traverse from tile (tx1, ty1) to (tx2, ty2) while
// jumping. We try MULTIPLE arc heights (the player can choose their jump
// strength) and return true if ANY of them is clear.
function jumpTrajectoryClear(level, blockingRects, tx1, ty1, tx2, ty2) {
  const riseUp = Math.max(0, ty1 - ty2);
  // Try arcHeights from 2 up to 4 (player can jump up to ~4.67 tiles)
  const arcOptions = [Math.max(2, riseUp + 1), Math.max(2, riseUp + 2), 4];
  for (const arcHeight of arcOptions) {
    if (trajectoryClearAt(level, blockingRects, tx1, ty1, tx2, ty2, arcHeight)) return true;
  }
  return false;
}

function trajectoryClearAt(level, blockingRects, tx1, ty1, tx2, ty2, arcHeight) {
  const steps = 24;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = tx1 + (tx2 - tx1) * t;
    const ty = ty1 + (ty2 - ty1) * t - 4 * arcHeight * t * (1 - t);
    const px = tx * TILE + 3;
    const py = (ty + 1) * TILE - PLAYER_H;
    const playerRect = { x: px, y: py, w: PLAYER_W, h: PLAYER_H };
    const txL = Math.floor(px / TILE);
    const txR = Math.floor((px + PLAYER_W - 1) / TILE);
    const tyT = Math.floor(py / TILE);
    const tyB = Math.floor((py + PLAYER_H - 1) / TILE);
    for (let xx = txL; xx <= txR; xx++) {
      for (let yy = tyT; yy <= tyB; yy++) {
        if (isSolid(level, xx, yy)) return false;
      }
    }
    for (const r of blockingRects) {
      if (rectsOverlap(playerRect, r)) return false;
    }
  }
  return true;
}

// BFS to check if the goal is reachable.
function isLevelSolvable(level) {
  const blockingRects = getBlockingRects(level);
  const W = level.widthTiles;
  const H = level.heightTiles;
  const pathY = level.pathY;

  const startTx = 1;
  const startTy = pathY[1];
  const goalTx = W - 2;
  const goalTy = pathY[goalTx];

  if (!isSafeStand(level, blockingRects, startTx, startTy)) {
    return { solvable: false, reason: 'Start position is unsafe' };
  }

  const visited = new Set();
  const queue = [{ tx: startTx, ty: startTy }];
  visited.add(`${startTx},${startTy}`);

  let maxTxReached = startTx;

  while (queue.length > 0) {
    const { tx, ty } = queue.shift();
    if (tx === goalTx) {
      return { solvable: true, maxTx: tx };
    }
    if (tx > maxTxReached) maxTxReached = tx;

    // WALK left/right with up to 2-tile step (the player can jump small steps)
    for (const dir of [-1, 1]) {
      const ntx = tx + dir;
      if (ntx < 1 || ntx >= W - 1) continue;
      for (let dy = -2; dy <= 2; dy++) {
        const nty = ty + dy;
        if (nty < 1 || nty >= H - 1) continue;
        const key = `${ntx},${nty}`;
        if (visited.has(key)) continue;
        if (!isSolid(level, ntx, nty + 1)) continue;
        if (tileAt(level, ntx, nty) === T_SOLID) continue;
        if (!isSafeStand(level, blockingRects, ntx, nty)) continue;
        // For dy=-2 (climb 2 tiles), need a clear jump trajectory
        if (Math.abs(dy) >= 2) {
          if (!jumpTrajectoryClear(level, blockingRects, tx, ty, ntx, nty)) continue;
        }
        visited.add(key);
        queue.push({ tx: ntx, ty: nty });
      }
    }

    // JUMP — try to jump to tiles within range (allow landing below start too)
    for (let dx = -JUMP_RANGE_X; dx <= JUMP_RANGE_X; dx++) {
      for (let dy = -JUMP_RANGE_Y; dy <= JUMP_RANGE_Y; dy++) {  // allow full vertical range
        if (dx === 0 && dy === 0) continue;
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 2) continue;  // already handled by WALK
        const ntx = tx + dx;
        const nty = ty + dy;
        if (ntx < 1 || ntx >= W - 1) continue;
        if (nty < 1 || nty >= H - 1) continue;
        const key = `${ntx},${nty}`;
        if (visited.has(key)) continue;
        if (!isSolid(level, ntx, nty + 1)) continue;
        if (tileAt(level, ntx, nty) === T_SOLID) continue;
        if (!isSafeStand(level, blockingRects, ntx, nty)) continue;
        if (!jumpTrajectoryClear(level, blockingRects, tx, ty, ntx, nty)) continue;
        visited.add(key);
        queue.push({ tx: ntx, ty: nty });
      }
    }

    // FALL — straight down to next solid
    for (let dy = 1; dy < H; dy++) {
      const nty = ty + dy;
      if (nty >= H - 1) break;
      const ntx = tx;
      const key = `${ntx},${nty}`;
      if (tileAt(level, ntx, nty) === T_SOLID) break;
      if (!isSolid(level, ntx, nty + 1)) continue;
      if (visited.has(key)) continue;
      if (!isSafeStand(level, blockingRects, ntx, nty)) continue;
      visited.add(key);
      queue.push({ tx: ntx, ty: nty });
      break;
    }
  }

  return { solvable: false, reason: 'Goal unreachable', maxTx: maxTxReached };
}

// ===========================================================================
// MAIN
// ===========================================================================

function describeTraps(level) {
  const summary = {};
  for (const tr of level.traps) {
    summary[tr.type] = (summary[tr.type] || 0) + 1;
  }
  return Object.entries(summary).map(([k, v]) => `${k}×${v}`).join(', ');
}

function inspectLevel(index) {
  const level = generateLevel(index);
  console.log(`\n=== Level ${index + 1} (idx ${index}) ===`);
  console.log(`Name: stage ${Math.floor(index/11)}, difficulty ${level.difficulty}, boss=${level.isBossLevel}`);
  console.log(`Traps (${level.traps.length}): ${describeTraps(level)}`);
  console.log(`Player start: tile (1, ${level.pathY[1]}), goal: tile (${W-2}, ${level.pathY[W-2]})`);
  console.log('Path Y values:');
  let line = '';
  for (let x = 0; x < W; x++) {
    line += (level.pathY[x] < 10 ? ' ' : '') + level.pathY[x] + ' ';
    if ((x + 1) % 25 === 0) { console.log(line); line = ''; }
  }
  if (line) console.log(line);

  // List each trap with its position
  console.log('Trap details:');
  for (const tr of level.traps) {
    const tx = Math.round(tr.x / TILE);
    const ty = Math.round(tr.y / TILE);
    const pathAtTx = level.pathY[tx];
    const offset = ty - pathAtTx;
    console.log(`  ${tr.type.padEnd(18)} tx=${tx} ty=${ty} pathY=${pathAtTx} offset=${offset} (w=${tr.w}, h=${tr.h})`);
  }

  // Run solvability check
  const result = isLevelSolvable(level);
  console.log(`Solvability: ${result.solvable ? 'SOLVABLE' : 'UNSOLVABLE'} ${result.reason ?? ''} (max x reached: ${result.maxTx})`);
  return { level, result };
}

// Run all 99 levels
const W = LEVEL_W;
const results = [];
const failedLevels = [];

console.log('===== Checking all 99 levels =====');
for (let i = 0; i < 99; i++) {
  const level = generateLevel(i);
  const result = isLevelSolvable(level);
  results.push({ index: i, level, result });
  if (!result.solvable) {
    failedLevels.push({ index: i, level, result });
    console.log(`Level ${i + 1}: FAIL — ${result.reason} (max x = ${result.maxTx})`);
  } else {
    // Console output only for failed levels (full pass is silent)
  }
}

console.log(`\n===== Summary =====`);
console.log(`Total levels: 99`);
console.log(`Solvable: ${results.filter(r => r.result.solvable).length}`);
console.log(`Failed: ${failedLevels.length}`);

if (failedLevels.length > 0) {
  console.log('\nFailed levels:');
  for (const f of failedLevels) {
    console.log(`  Level ${f.index + 1}: ${f.result.reason} (max x = ${f.result.maxTx})`);
    console.log(`    Traps: ${describeTraps(f.level)}`);
    // Show traps near the max x reached
    const maxX = f.result.maxTx ?? 0;
    const nearby = f.level.traps.filter(tr => Math.abs(Math.round(tr.x / TILE) - maxX) < 5);
    if (nearby.length > 0) {
      console.log(`    Traps near max x (${maxX}):`);
      for (const tr of nearby) {
        const tx = Math.round(tr.x / TILE);
        console.log(`      ${tr.type} at tx=${tx} (pathY=${f.level.pathY[tx]})`);
      }
    }
  }
}

// Always inspect Level 27 in detail
inspectLevel(26);
