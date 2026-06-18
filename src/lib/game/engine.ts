// ===========================================================================
// TRAP QUEST - Game engine
// Pure TS module: physics, collision, traps, bonuses, particles,
// hunter (Jäger) on time-out, boss entities on boss levels, infinite retries.
// Framework-agnostic. The React component drives update() & render().
// ===========================================================================
import type {
  LevelData, PlayerState, TrapEntity, BonusEntity, Particle,
  GameSettings, Difficulty, Dir, BossEntity, HunterEntity, BossTier,
} from './types';
import { TILE } from './levels';
import { audio } from './audio';
import { DIFFICULTY_MULT } from './storage';
import { getSkin } from './skins';

// ----- Physics constants -----
const GRAVITY = 1400;
const MOVE_ACCEL = 2400;
const MAX_SPEED_X = 220;
const MAX_SPEED_X_SPRINT = 320;
const FRICTION_GROUND = 2400;     // higher = snappier stop
const FRICTION_AIR = 600;
const JUMP_VEL = -560;
const DOUBLE_JUMP_VEL = -480;
const COYOTE_TIME = 0.10;
const JUMP_BUFFER_TIME = 0.10;
const ICE_FRICTION = 200;

// ----- Engine state -----
export interface EngineCallbacks {
  onDeath?: (cause: string) => void;
  onLevelComplete?: (timeSec: number, coins: number, deaths: number) => void;
  onCollect?: (type: string) => void;
  onAchievement?: (id: string) => void;
  onPowerup?: (type: string) => void;
  onHunterSpawn?: () => void;
  onHunterCatch?: () => void;        // player caught → drop 1 level back
  onBossDefeated?: () => void;       // boss HP depleted (optional, not required to win)
}

export interface EngineState {
  level: LevelData;
  player: PlayerState;
  particles: Particle[];
  camX: number;
  camY: number;
  shake: number;
  flash: { t: number; color: string };
  timeScale: number;
  levelTime: number;     // seconds elapsed in current level
  score: number;
  coinsThisLevel: number;
  deathsThisLevel: number;
  invincibleFrames: number;
  completed: boolean;
  failed: boolean;            // unused now (infinite retries), kept for type compat
  bgPulse: number;
  checkpoints: { x: number; y: number }[];
  hunter: HunterEntity | null;
  hunterWarning: number;   // >0 = show "Jäger in X Sek" countdown
  boss: BossEntity | null;
  bossProjectiles: Particle[];  // boss-specific projectiles (separate from particles)
  dropBackPending: boolean;     // set when hunter catches player → caller should drop a level
  skinId: string;
  coinMultiplier: number;       // from skin
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;     // current pressed (for buffer)
  jumpPressed: boolean; // edge this frame
  sprint: boolean;
}

function makePlayer(level: LevelData, skinId: string): PlayerState {
  const skin = getSkin(skinId);
  return {
    x: level.playerStart.x,
    y: level.playerStart.y,
    w: 18,
    h: 22,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    jumps: skin.permanentDoubleJump ? 2 : 1,
    maxJumps: skin.permanentDoubleJump ? 2 : 1,
    alive: true,
    deathT: 0,
    invincible: 0,
    shield: 0,
    slowmo: 0,
    speedBoost: 0,
    magnet: 0,
    coyote: 0,
    jumpBuffer: 0,
    spawnX: level.playerStart.x,
    spawnY: level.playerStart.y,
    skinId,
  };
}

function makeBoss(level: LevelData, tier: BossTier): BossEntity {
  const hpByTier: Record<number, number> = { 1: 3, 2: 4, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 10, 9: 12 };
  return {
    x: level.widthTiles * TILE - TILE * 6,
    y: TILE * 2,
    w: TILE * 3,
    h: TILE * 3,
    vx: 0,
    vy: 0,
    hp: hpByTier[tier] ?? 3,
    maxHp: hpByTier[tier] ?? 3,
    tier,
    t: 0,
    attackT: 2.5,         // first attack after 2.5s
    attackPhase: 0,
    onGround: false,
    facing: -1,
    enraged: false,
  };
}

export function createEngine(
  level: LevelData,
  difficulty: Difficulty,
  cb: EngineCallbacks = {},
  skinId: string = 'default',
): EngineState {
  const skin = getSkin(skinId);
  const player = makePlayer(level, skinId);
  // Apply skin start bonuses
  if (skin.startShield) player.shield = skin.startShield;
  if (skin.startSlowmo) player.slowmo = skin.startSlowmo;
  if (skin.startMagnet) player.magnet = skin.startMagnet;
  if (skin.startSpeed) player.speedBoost = skin.startSpeed;

  return {
    level,
    player,
    particles: [],
    camX: 0,
    camY: 0,
    shake: 0,
    flash: { t: 0, color: '#fff' },
    timeScale: 1,
    levelTime: 0,
    score: 0,
    coinsThisLevel: 0,
    deathsThisLevel: 0,
    invincibleFrames: 0,
    completed: false,
    failed: false,
    bgPulse: 0,
    checkpoints: [{ x: level.playerStart.x, y: level.playerStart.y }],
    hunter: null,
    hunterWarning: 0,
    boss: level.isBossLevel && level.bossTier ? makeBoss(level, level.bossTier) : null,
    bossProjectiles: [],
    dropBackPending: false,
    skinId,
    coinMultiplier: 1 + (skin.coinBonus ?? 0),
  };
}

// Reset player to last checkpoint (infinite retries — no lives counter)
export function respawnAtCheckpoint(s: EngineState) {
  const cp = s.checkpoints[s.checkpoints.length - 1];
  const skin = getSkin(s.skinId);
  s.player.x = cp.x;
  s.player.y = cp.y;
  s.player.vx = 0;
  s.player.vy = 0;
  s.player.alive = true;
  s.player.deathT = 0;
  s.player.invincible = 1.5;
  // Apply skin start bonuses on respawn too
  s.player.shield = skin.startShield ?? 0;
  s.player.slowmo = skin.startSlowmo ?? 0;
  s.player.speedBoost = skin.startSpeed ?? 0;
  s.player.magnet = skin.startMagnet ?? 0;
  s.player.maxJumps = skin.permanentDoubleJump ? 2 : 1;
  s.player.jumps = s.player.maxJumps;
  s.player.onGround = false;
}

// ===== Collision helpers =====
interface Rect { x: number; y: number; w: number; h: number; }

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function tileAt(level: LevelData, tx: number, ty: number): number {
  if (ty < 0 || ty >= level.heightTiles) return 0;
  if (tx < 0 || tx >= level.widthTiles) return 1;
  return level.tiles[ty][tx];
}

function isSolid(level: LevelData, tx: number, ty: number): boolean {
  return tileAt(level, tx, ty) === 1;
}
function isPlatform(level: LevelData, tx: number, ty: number): boolean {
  return tileAt(level, tx, ty) === 2;
}
function isGoal(level: LevelData, tx: number, ty: number): boolean {
  return tileAt(level, tx, ty) === 4;
}
function isCheckpoint(level: LevelData, tx: number, ty: number): boolean {
  return tileAt(level, tx, ty) === 5;
}

// ===== Particle helpers =====
function spawnParticles(s: EngineState, x: number, y: number, n: number, opts: Partial<Particle> & { type: Particle['type'] }) {
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = (opts.vx ?? 60) * (0.5 + Math.random());
    s.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - (opts.type === 'death' ? 60 : 0),
      life: 0.5 + Math.random() * 0.5,
      maxLife: 0.5 + Math.random() * 0.5,
      color: opts.color ?? '#fff',
      size: opts.size ?? 3,
      type: opts.type,
      gravity: opts.gravity ?? 600,
    });
  }
}

function addShake(s: EngineState, amt: number) {
  s.shake = Math.min(20, s.shake + amt);
}
function addFlash(s: EngineState, color: string, t: number = 0.2) {
  s.flash = { t, color };
}

// ===== Update trap state =====
function updateTraps(s: EngineState, dt: number, cb: EngineCallbacks) {
  const p = s.player;
  for (const tr of s.level.traps) {
    tr.t = (tr.t ?? 0) + dt;

    switch (tr.type) {
      case 'spike_moving_h': {
        if (tr.vx === undefined) break;
        tr.x += tr.vx * dt;
        if (tr.x <= (tr.pathMinX ?? 0)) { tr.x = tr.pathMinX ?? 0; tr.vx = Math.abs(tr.vx); }
        if (tr.x >= (tr.pathMaxX ?? 0)) { tr.x = tr.pathMaxX ?? 0; tr.vx = -Math.abs(tr.vx); }
        break;
      }
      case 'spike_moving_v': {
        if (tr.vy === undefined) break;
        tr.y += tr.vy * dt;
        if (tr.y <= (tr.pathMinY ?? 0)) { tr.y = tr.pathMinY ?? 0; tr.vy = Math.abs(tr.vy); }
        if (tr.y >= (tr.pathMaxY ?? 0)) { tr.y = tr.pathMaxY ?? 0; tr.vy = -Math.abs(tr.vy); }
        break;
      }
      case 'saw_moving': {
        if (tr.vx === undefined) break;
        tr.x += tr.vx * dt;
        if (tr.x <= (tr.pathMinX ?? 0)) { tr.x = tr.pathMinX ?? 0; tr.vx = Math.abs(tr.vx); }
        if (tr.x >= (tr.pathMaxX ?? 0)) { tr.x = tr.pathMaxX ?? 0; tr.vx = -Math.abs(tr.vx); }
        break;
      }
      case 'bouncer': {
        if (tr.vx === undefined) break;
        // Boss-spawned slimes have a lifetime — despawn after it expires
        // so the arena doesn't accumulate endless minions.
        if ((tr.data?.bossSpawned ?? 0) === 1) {
          const life = (tr.data?.lifetime ?? 8) - dt;
          if (life <= 0) {
            // Poof — push despawn particles and move offscreen
            spawnParticles(s, tr.x + tr.w / 2, tr.y + tr.h / 2, 8, {
              type: 'spark', color: '#9933cc', size: 3, gravity: 100,
            });
            tr.x = -9999;
            tr.y = -9999;
            break;
          }
          tr.data = { ...tr.data, lifetime: life };
        }
        tr.vy = (tr.vy ?? 0) + GRAVITY * 0.4 * dt;
        tr.x += tr.vx * dt;
        tr.y += (tr.vy ?? 0) * dt;
        const groundY = Math.floor((tr.y + tr.h) / TILE);
        const txL = Math.floor(tr.x / TILE);
        const txR = Math.floor((tr.x + tr.w - 1) / TILE);
        if (isSolid(s.level, txL, groundY) || isSolid(s.level, txR, groundY)) {
          tr.y = groundY * TILE - tr.h;
          tr.vy = 0;
        }
        if (tr.x <= (tr.pathMinX ?? 0)) { tr.x = tr.pathMinX ?? 0; tr.vx = Math.abs(tr.vx); }
        if (tr.x + tr.w >= (tr.pathMaxX ?? 0) + TILE) { tr.x = (tr.pathMaxX ?? 0) + TILE - tr.w; tr.vx = -Math.abs(tr.vx); }
        break;
      }
      case 'flyer': {
        const speed = tr.data?.speed ?? 1.5;
        const amp = tr.data?.amp ?? TILE * 0.5;
        const baseY = tr.y;
        const dx = p.x - tr.x;
        if (Math.abs(dx) < 6 * TILE) {
          tr.x += Math.sign(dx) * speed * 40 * dt;
        } else {
          tr.x += (tr.dir ?? 1) * speed * 40 * dt;
          if (tr.x < (tr.pathMinX ?? 0)) tr.dir = 1;
          if (tr.x > (tr.pathMaxX ?? 0)) tr.dir = -1;
        }
        tr.y = baseY + Math.sin(tr.t * 3) * amp;
        break;
      }
      case 'arrow': {
        const interval = tr.data?.interval ?? 1.6;
        if (tr.t >= interval) {
          tr.t = 0;
          s.particles.push({
            x: tr.x + tr.w / 2 - 3,
            y: tr.y + tr.h,
            vx: 0,
            vy: tr.data?.projectileVy ?? 250,
            life: 5,
            maxLife: 5,
            color: '#ffcc66',
            size: 6,
            type: 'spark',
            gravity: 0,
          });
          audio.sfxArrow();
        }
        break;
      }
      case 'falling_block': {
        const triggerDist = tr.data?.triggerDist ?? 2 * TILE;
        const dx = (p.x + p.w / 2) - (tr.x + tr.w / 2);
        if (!tr.triggered && Math.abs(dx) < triggerDist && p.y > tr.y) {
          tr.triggered = true;
          tr.vy = 0;
        }
        if (tr.triggered) {
          tr.vy = (tr.vy ?? 0) + GRAVITY * dt;
          tr.y += (tr.vy ?? 0) * dt;
          const groundY = Math.floor((tr.y + tr.h) / TILE);
          const tx = Math.floor(tr.x / TILE);
          if (isSolid(s.level, tx, groundY)) {
            tr.y = groundY * TILE - tr.h;
            tr.vy = 0;
          }
        }
        break;
      }
      case 'crusher': {
        const interval = tr.data?.interval ?? 2.0;
        const smashSpeed = tr.data?.smashSpeed ?? 9;
        if (tr.data?.phase === undefined) tr.data = { ...tr.data, phase: 0, baseY: tr.y };
        const phase = tr.data.phase;
        if (phase === 0) {
          if (tr.t >= interval) {
            tr.data.phase = 1;
            tr.t = 0;
          }
        } else if (phase === 1) {
          tr.y += smashSpeed * 60 * dt;
          if (tr.y >= (tr.pathMaxY ?? tr.y)) {
            tr.y = tr.pathMaxY ?? tr.y;
            tr.data.phase = 2;
            tr.t = 0;
            addShake(s, 6);
            audio.sfxLand();
          }
        } else if (phase === 2) {
          tr.y -= smashSpeed * 30 * dt;
          if (tr.y <= (tr.data.baseY ?? tr.y)) {
            tr.y = tr.data.baseY ?? tr.y;
            tr.data.phase = 0;
            tr.t = 0;
          }
        }
        break;
      }
      case 'tnt': {
        if (tr.triggered) {
          if (tr.t >= (tr.data?.fuse ?? 0.8)) {
            const radius = tr.data?.radius ?? TILE * 2;
            const cx = tr.x + tr.w / 2;
            const cy = tr.y + tr.h / 2;
            if (Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy) < radius) {
              killPlayer(s, 'tnt', cb);
            }
            spawnParticles(s, cx, cy, 30, { type: 'explosion', color: '#ff6600', size: 5, gravity: 200 });
            addShake(s, 12);
            addFlash(s, '#ff6600', 0.3);
            audio.sfxExplosion();
            tr.x = -9999;
            tr.y = -9999;
          }
        }
        break;
      }
      case 'fake_platform': {
        if (tr.triggered) {
          if (tr.t >= (tr.data?.timeout ?? 0.6)) {
            tr.x = -9999;
            tr.y = -9999;
          }
        }
        break;
      }
      case 'spike_hidden': {
        const triggerDist = tr.data?.triggerDist ?? 2.5 * TILE;
        const dx = (p.x + p.w / 2) - (tr.x + tr.w / 2);
        if (Math.abs(dx) < triggerDist) {
          tr.triggered = true;
        }
        if (tr.triggered) {
          tr.data = tr.data ?? {};
          tr.data.offset = Math.min(1, (tr.data.offset ?? 0) + dt / 0.2);
        }
        break;
      }
      case 'laser': {
        const interval = tr.data?.interval ?? 2.0;
        const onDuration = tr.data?.onDuration ?? 0.8;
        const warningDuration = tr.data?.warningDuration ?? 1.0;
        const isBossLaser = (tr.data?.bossSpawned ?? 0) === 1;
        if (tr.data?.phase === undefined) tr.data = { ...tr.data, phase: 0 };
        const phase = tr.data.phase;
        if (phase === 0) {
          // Level-placed laser idle phase — boss lasers never enter here.
          // (Boss lasers despawn when transitioning back from active.)
          if (tr.t >= interval) {
            tr.data.phase = 1;
            tr.t = 0;
            audio.sfxLaser();
          }
        } else if (phase === 1) {
          // Active beam — after it expires, boss lasers despawn,
          // level-placed lasers return to idle.
          if (tr.t >= onDuration) {
            if (isBossLaser) {
              tr.x = -9999;
              tr.y = -9999;
              break;
            }
            tr.data.phase = 0;
            tr.t = 0;
          }
        } else if (phase === 2) {
          // WARNING / charging phase — emit orange sparks at the
          // emitter points so the player sees where the laser will appear.
          if (Math.random() < 0.4) {
            for (const ex of [tr.x + 3, tr.x + tr.w - 3]) {
              s.particles.push({
                x: ex + (Math.random() - 0.5) * 8,
                y: tr.y + 2,
                vx: (Math.random() - 0.5) * 30,
                vy: -40 - Math.random() * 40,
                life: 0.5,
                maxLife: 0.5,
                color: '#ffaa00',
                size: 2,
                type: 'spark',
                gravity: 120,
              });
            }
          }
          if (tr.t >= warningDuration) {
            tr.data.phase = 1;
            tr.t = 0;
            audio.sfxLaser();
          }
        }
        break;
      }
    }
  }
}

// ===== Check trap collisions =====
function checkTrapCollisions(s: EngineState, cb: EngineCallbacks) {
  const p = s.player;
  if (!p.alive) return;
  if (p.invincible > 0) {
    p.invincible -= 1 / 60;
    if (p.invincible < 0) p.invincible = 0;
  }

  const pRect = { x: p.x, y: p.y, w: p.w, h: p.h };

  for (const tr of s.level.traps) {
    if (tr.x < -1000) continue;
    const tRect = { x: tr.x, y: tr.y, w: tr.w, h: tr.h };

    let hits = false;
    switch (tr.type) {
      case 'spike_up':
      case 'spike_down':
      case 'spike_moving_h':
      case 'spike_moving_v':
      case 'saw':
      case 'saw_moving':
      case 'bouncer':
      case 'flyer':
      case 'lava':
      case 'crusher':
      case 'tnt':
        hits = rectsOverlap(pRect, tRect);
        break;
      case 'spike_hidden':
        if (tr.triggered && (tr.data?.offset ?? 0) > 0.5) {
          hits = rectsOverlap(pRect, tRect);
        }
        break;
      case 'fake_platform':
        if (rectsOverlap(pRect, tRect) && p.onGround && !tr.triggered) {
          tr.triggered = true;
          tr.t = 0;
        }
        break;
      case 'arrow':
        break;
      case 'laser': {
        const phase = tr.data?.phase ?? 0;
        if (phase === 1) {
          const beamRect = { x: tr.x, y: tr.y - 2, w: tr.w, h: 4 };
          hits = rectsOverlap(pRect, beamRect);
        }
        break;
      }
      case 'falling_block':
        hits = rectsOverlap(pRect, tRect);
        break;
      case 'ice':
        break;
    }

    if (hits) {
      if (p.shield > 0) {
        p.shield = 0;
        p.invincible = 1.0;
        audio.sfxShieldHit();
        addFlash(s, '#00ffff', 0.2);
        cb.onPowerup?.('shield_save');
        spawnParticles(s, p.x + p.w / 2, p.y + p.h / 2, 12, { type: 'spark', color: '#00ffff', size: 4, gravity: 0 });
        continue;
      }
      if (p.invincible > 0) continue;

      killPlayer(s, tr.type, cb);
      return;
    }
  }

  // Arrow projectiles
  for (const part of s.particles) {
    if (part.color === '#ffcc66' && part.type === 'spark') {
      const partRect = { x: part.x - 3, y: part.y - 3, w: 6, h: 6 };
      if (rectsOverlap(pRect, partRect)) {
        if (p.shield > 0) {
          p.shield = 0;
          p.invincible = 1.0;
          audio.sfxShieldHit();
          part.life = 0;
          continue;
        }
        if (p.invincible > 0) continue;
        killPlayer(s, 'arrow', cb);
        return;
      }
    }
  }

  // Boss projectile collisions (bossProjectiles array)
  if (s.boss) {
    for (const proj of s.bossProjectiles) {
      const partRect = { x: proj.x - 4, y: proj.y - 4, w: 8, h: 8 };
      if (rectsOverlap(pRect, partRect)) {
        if (p.shield > 0) {
          p.shield = 0;
          p.invincible = 1.0;
          audio.sfxShieldHit();
          proj.life = 0;
          continue;
        }
        if (p.invincible > 0) continue;
        killPlayer(s, 'boss_projectile', cb);
        return;
      }
    }
  }
}

// ===== Kill player (infinite retries — no lives counter) =====
function killPlayer(s: EngineState, cause: string, cb: EngineCallbacks) {
  if (!s.player.alive) return;
  s.player.alive = false;
  s.player.deathT = 0;
  s.deathsThisLevel++;
  spawnParticles(s, s.player.x + s.player.w / 2, s.player.y + s.player.h / 2, 20, {
    type: 'death', color: '#ff3344', size: 4, gravity: 400,
  });
  addShake(s, 10);
  addFlash(s, '#ff0033', 0.25);
  audio.sfxDeath();
  cb.onDeath?.(cause);
}

// ===== Check bonus collection =====
function checkBonusCollection(s: EngineState, cb: EngineCallbacks) {
  const p = s.player;
  if (!p.alive) return;
  const pRect = { x: p.x, y: p.y, w: p.w, h: p.h };

  for (const b of s.level.bonuses) {
    if (b.collected) continue;
    const bRect = { x: b.x, y: b.y, w: b.w, h: b.h };
    let hit = rectsOverlap(pRect, bRect);

    if (!hit && p.magnet > 0 && (b.type === 'coin' || b.type === 'gem')) {
      const dx = (p.x + p.w / 2) - (b.x + b.w / 2);
      const dy = (p.y + p.h / 2) - (b.y + b.h / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 6 * TILE) {
        const pull = 400;
        b.x += (dx / dist) * pull * (1 / 60);
        b.y += (dy / dist) * pull * (1 / 60);
      }
    }

    if (hit) {
      b.collected = true;
      applyBonus(s, b, cb);
    }
  }
}

function applyBonus(s: EngineState, b: BonusEntity, cb: EngineCallbacks) {
  const p = s.player;
  switch (b.type) {
    case 'coin': {
      // Apply skin coin bonus
      const amount = Math.round(10 * s.coinMultiplier);
      s.score += amount;
      s.coinsThisLevel++;
      audio.sfxCoin();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 6, { type: 'coin', color: '#ffcc33', size: 3, gravity: -200 });
      cb.onCollect?.('coin');
      break;
    }
    case 'gem':
      s.score += 50;
      audio.sfxGem();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'coin', color: '#33ffcc', size: 4, gravity: -200 });
      cb.onCollect?.('gem');
      break;
    case 'heart':
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#ff3366', size: 4, gravity: -200 });
      addFlash(s, '#ff3366', 0.2);
      cb.onPowerup?.('heart');
      break;
    case 'shield':
      p.shield = Math.max(p.shield, 8);
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#00ccff', size: 4, gravity: -200 });
      cb.onPowerup?.('shield');
      break;
    case 'slowmo':
      p.slowmo = Math.max(p.slowmo, 4);
      audio.sfxSlowmo();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#9966ff', size: 4, gravity: -200 });
      cb.onPowerup?.('slowmo');
      break;
    case 'doublejump':
      p.maxJumps = Math.max(p.maxJumps, 2);
      p.jumps = Math.max(p.jumps, 2);
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#66ff99', size: 4, gravity: -200 });
      cb.onPowerup?.('doublejump');
      break;
    case 'speed':
      p.speedBoost = Math.max(p.speedBoost, 6);
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#ffaa33', size: 4, gravity: -200 });
      cb.onPowerup?.('speed');
      break;
    case 'magnet':
      p.magnet = Math.max(p.magnet, 8);
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 12, { type: 'powerup', color: '#ff66ff', size: 4, gravity: -200 });
      cb.onPowerup?.('magnet');
      break;
    case 'key':
      s.score += 100;
      audio.sfxPowerup();
      spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 16, { type: 'powerup', color: '#ffdd33', size: 5, gravity: -200 });
      cb.onCollect?.('key');
      break;
  }
}

// ===== Update player physics =====
function updatePlayer(s: EngineState, dt: number, input: InputState) {
  const p = s.player;
  if (!p.alive) {
    p.deathT += dt;
    return;
  }

  // Decay timers
  if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);
  if (p.slowmo > 0) p.slowmo = Math.max(0, p.slowmo - dt);
  if (p.speedBoost > 0) p.speedBoost = Math.max(0, p.speedBoost - dt);
  if (p.magnet > 0) p.magnet = Math.max(0, p.magnet - dt);
  if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

  // Detect ice
  const feetY = Math.floor((p.y + p.h + 1) / TILE);
  const feetX = Math.floor((p.x + p.w / 2) / TILE);
  const onIce = s.level.traps.some(tr => tr.type === 'ice' &&
    Math.abs(tr.x - feetX * TILE) < TILE && Math.abs(tr.y - feetY * TILE) < TILE);

  // Horizontal movement — instant stop when no input (no slide)
  const maxSpeed = (p.speedBoost > 0 ? MAX_SPEED_X_SPRINT : MAX_SPEED_X);
  const accel = MOVE_ACCEL * (onIce ? 0.3 : 1) * (input.sprint ? 1.3 : 1);

  if (input.left && !input.right) {
    p.vx -= accel * dt;
    p.facing = -1;
  } else if (input.right && !input.left) {
    p.vx += accel * dt;
    p.facing = 1;
  } else {
    // INSTANT STOP when no direction key is pressed (unless on ice)
    if (onIce) {
      const fr = ICE_FRICTION;
      if (p.vx > 0) p.vx = Math.max(0, p.vx - fr * dt);
      else if (p.vx < 0) p.vx = Math.min(0, p.vx + fr * dt);
    } else {
      // Snap to zero immediately
      p.vx = 0;
    }
  }
  p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));

  // Jump (with buffer + coyote)
  if (input.jumpPressed) {
    p.jumpBuffer = JUMP_BUFFER_TIME;
  }
  if (p.jumpBuffer > 0) {
    if (p.onGround || p.coyote > 0) {
      p.vy = JUMP_VEL;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.jumps = p.maxJumps - 1;
      audio.sfxJump();
      spawnParticles(s, p.x + p.w / 2, p.y + p.h, 5, { type: 'jump', color: '#aaffaa', size: 2, gravity: 200 });
    } else if (p.jumps > 0) {
      p.vy = DOUBLE_JUMP_VEL;
      p.jumps--;
      p.jumpBuffer = 0;
      audio.sfxDoubleJump();
      spawnParticles(s, p.x + p.w / 2, p.y + p.h / 2, 10, { type: 'jump', color: '#66ffff', size: 3, gravity: 100 });
    }
  }

  // Variable jump height
  if (!input.jump && p.vy < -200) {
    p.vy *= 0.85;
  }

  // Gravity
  p.vy += GRAVITY * dt;
  if (p.vy > 800) p.vy = 800;

  // Move X
  p.x += p.vx * dt;
  collideX(s);

  // Move Y
  const wasOnGround = p.onGround;
  p.onGround = false;
  p.y += p.vy * dt;
  collideY(s, wasOnGround);

  // Coyote
  if (wasOnGround && !p.onGround && p.vy >= 0) {
    p.coyote = COYOTE_TIME;
  }
  if (p.onGround) {
    p.jumps = p.maxJumps;
  }
}

function collideX(s: EngineState) {
  const p = s.player;
  const lvl = s.level;
  const txL = Math.floor(p.x / TILE);
  const txR = Math.floor((p.x + p.w - 1) / TILE);
  const tyT = Math.floor(p.y / TILE);
  const tyB = Math.floor((p.y + p.h - 1) / TILE);

  for (let ty = tyT; ty <= tyB; ty++) {
    for (let tx = txL; tx <= txR; tx++) {
      if (!isSolid(lvl, tx, ty)) continue;
      const tileX = tx * TILE;
      if (p.vx > 0) {
        p.x = tileX - p.w;
        p.vx = 0;
      } else if (p.vx < 0) {
        p.x = tileX + TILE;
        p.vx = 0;
      }
    }
  }
}

function collideY(s: EngineState, wasOnGround: boolean) {
  const p = s.player;
  const lvl = s.level;
  const txL = Math.floor(p.x / TILE);
  const txR = Math.floor((p.x + p.w - 1) / TILE);
  const tyT = Math.floor(p.y / TILE);
  const tyB = Math.floor((p.y + p.h - 1) / TILE);

  // Goal / checkpoint
  for (let ty = tyT; ty <= tyB; ty++) {
    for (let tx = txL; tx <= txR; tx++) {
      if (isGoal(lvl, tx, ty)) {
        s.completed = true;
        return;
      }
      if (isCheckpoint(lvl, tx, ty)) {
        const cx = tx * TILE;
        const cy = (ty - 1) * TILE;
        if (!s.checkpoints.some(c => c.x === cx && c.y === cy)) {
          s.checkpoints.push({ x: cx, y: cy });
        }
      }
    }
  }

  for (let ty = tyT; ty <= tyB; ty++) {
    for (let tx = txL; tx <= txR; tx++) {
      if (isSolid(lvl, tx, ty)) {
        const tileY = ty * TILE;
        if (p.vy > 0) {
          p.y = tileY - p.h;
          if (!wasOnGround && p.vy > 200) {
            audio.sfxLand();
            spawnParticles(s, p.x + p.w / 2, p.y + p.h, 4, { type: 'land', color: '#cccccc', size: 2, gravity: 100 });
          }
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = tileY + TILE;
          p.vy = 0;
        }
      }
      else if (isPlatform(lvl, tx, ty) && p.vy > 0) {
        const tileY = ty * TILE;
        const prevFeetY = p.y - p.vy * (1 / 60) + p.h;
        if (prevFeetY <= tileY + 2) {
          p.y = tileY - p.h;
          if (!wasOnGround && p.vy > 200) {
            audio.sfxLand();
          }
          p.vy = 0;
          p.onGround = true;
        }
      }
    }
  }

  // Out of bounds bottom = death (auto-respawn, infinite retries)
  if (p.y > s.level.heightTiles * TILE + 200) {
    p.alive = false;
    s.deathsThisLevel++;
    audio.sfxDeath();
    addShake(s, 8);
  }
}

// ===== Update particles =====
function updateParticles(s: EngineState, dt: number) {
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const p = s.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.life -= dt;
    if (p.life <= 0) s.particles.splice(i, 1);
  }
  // Update boss projectiles too
  for (let i = s.bossProjectiles.length - 1; i >= 0; i--) {
    const p = s.bossProjectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.life -= dt;
    if (p.life <= 0) s.bossProjectiles.splice(i, 1);
  }
}

// ===== Hunter (Jäger) update =====
// Design notes:
//   * The hunter spawns BEHIND the player (left side, where the player starts).
//   * The hunter does NOT mirror the player's jumps. It only jumps when it
//     actually needs to climb up to reach the player's elevation, and only
//     after a cooldown. This makes it escapable rather than infuriating.
//   * The hunter moves at 90 px/s by default — well below the player's
//     220 px/s walking speed, so a player who keeps moving will outrun it.
function updateHunter(s: EngineState, dt: number, cb: EngineCallbacks) {
  if (!s.hunter) return;
  const h = s.hunter;
  const p = s.player;

  if (!h.active) {
    // Countdown phase
    h.spawnDelay -= dt;
    if (h.spawnDelay <= 0) {
      h.active = true;
      h.t = 0;
      cb.onHunterSpawn?.();
      addFlash(s, '#ff0000', 0.4);
      addShake(s, 6);
      audio.sfxExplosion();
    }
    return;
  }

  h.t += dt;
  if (h.jumpCooldown > 0) h.jumpCooldown = Math.max(0, h.jumpCooldown - dt);

  // Hunter moves towards player at a moderate, escapable speed.
  const skin = getSkin(s.skinId);
  const slowFactor = 1 - (skin.hunterSlow ?? 0);
  const baseSpeed = 90 * slowFactor;   // player max walk is 220 — easily outrun
  const dx = (p.x + p.w / 2) - (h.x + h.w / 2);
  const dy = (p.y + p.h / 2) - (h.y + h.h / 2);

  // Horizontal chase — only move toward the player; do not oscillate when very close.
  if (Math.abs(dx) > 6) {
    h.vx = Math.sign(dx) * baseSpeed;
  } else {
    h.vx = 0;
  }
  h.x += h.vx * dt;

  // Apply gravity to hunter (slightly weaker than player's so it can keep up)
  h.vy = (h.vy ?? 0) + GRAVITY * 0.7 * dt;
  h.y += h.vy * dt;

  // Land on ground / collide with solid tiles
  const groundY = Math.floor((h.y + h.h) / TILE);
  const txL = Math.floor(h.x / TILE);
  const txR = Math.floor((h.x + h.w - 1) / TILE);
  if (isSolid(s.level, txL, groundY) || isSolid(s.level, txR, groundY)) {
    h.y = groundY * TILE - h.h;
    h.vy = 0;
    h.onGround = true;
  } else {
    h.onGround = false;
  }

  // ---- SMART JUMP ----
  // The hunter only jumps when it actually needs to climb up to the player's
  // elevation AND there's a wall/ledge blocking horizontal progress. It does
  // NOT react to the player pressing the jump button (no mirror-jumping).
  // A cooldown prevents the hunter from bouncing constantly.
  if (h.onGround && h.jumpCooldown <= 0) {
    // Reason 1: player is significantly higher (>= 2 tiles) AND the hunter
    // would otherwise hit a wall in its current direction of travel.
    const ahead = Math.sign(dx) >= 0 ? 1 : -1;   // direction toward player
    const probeX = Math.floor((h.x + (ahead > 0 ? h.w + 2 : -2)) / TILE);
    const probeY = Math.floor(h.y / TILE);
    const wallAhead = isSolid(s.level, probeX, probeY) || isSolid(s.level, probeX, probeY + 1);

    const playerHigher = dy < -TILE * 2;
    const needsJump = playerHigher && wallAhead;

    // Reason 2: there's a one-way platform directly above the hunter AND the
    // player is meaningfully higher (climb to follow player up).
    if (!needsJump && playerHigher) {
      // Only jump if the player is on a platform above and we're stuck on ground
      const above = Math.floor((h.y - 2) / TILE);
      const cxMid = Math.floor((h.x + h.w / 2) / TILE);
      if (isPlatform(s.level, cxMid, above) && h.onGround) {
        // jump to climb the platform
        h.vy = -460;
        h.onGround = false;
        h.jumpCooldown = 1.0;
      }
    }

    if (needsJump) {
      h.vy = -480;
      h.onGround = false;
      h.jumpCooldown = 1.0;   // at most one jump per second
    }
  }

  // Keep hunter inside the level (don't fall through floor at borders)
  if (h.x < TILE) h.x = TILE;
  if (h.x + h.w > (s.level.widthTiles - 1) * TILE) h.x = (s.level.widthTiles - 1) * TILE - h.w;

  // Visual trail particles
  if (Math.random() < 0.4) {
    s.particles.push({
      x: h.x + Math.random() * h.w,
      y: h.y + Math.random() * h.h,
      vx: (Math.random() - 0.5) * 30,
      vy: -20,
      life: 0.4,
      maxLife: 0.4,
      color: '#880000',
      size: 3,
      type: 'spark',
      gravity: -50,
    });
  }

  // Check catch — only when hunter is active and not on cooldown after a recent shield save
  const hRect = { x: h.x, y: h.y, w: h.w, h: h.h };
  const pRect = { x: p.x, y: p.y, w: p.w, h: p.h };
  if (rectsOverlap(hRect, pRect)) {
    // Player caught → drop 1 level back
    if (p.shield > 0) {
      // Shield saves you from the catch this time
      p.shield = 0;
      p.invincible = 2.0;
      audio.sfxShieldHit();
      addFlash(s, '#00ffff', 0.3);
      // Push hunter back so it doesn't immediately re-catch
      h.x += (h.x < p.x ? -180 : 180);
      h.jumpCooldown = 1.2;   // brief cooldown so the player has time to flee
      return;
    }
    if (p.invincible > 0) return;

    s.dropBackPending = true;
    cb.onHunterCatch?.();
    audio.sfxDeath();
    addShake(s, 15);
    addFlash(s, '#ff0000', 0.5);
    spawnParticles(s, p.x + p.w / 2, p.y + p.h / 2, 30, {
      type: 'death', color: '#ff0000', size: 5, gravity: 400,
    });
  }
}

// ===== Boss update =====
function updateBoss(s: EngineState, dt: number, cb: EngineCallbacks) {
  if (!s.boss) return;
  const b = s.boss;
  const p = s.player;
  const lvl = s.level;

  b.t += dt;
  b.attackT -= dt;

  // Enrage when below 30% HP
  if (!b.enraged && b.hp <= b.maxHp * 0.3) {
    b.enraged = true;
    addFlash(s, '#ff0000', 0.5);
    addShake(s, 10);
    audio.sfxExplosion();
  }

  // Movement: hover / pace at top of arena
  const targetX = lvl.widthTiles * TILE * 0.6;
  const speedMul = b.enraged ? 1.6 : 1.0;
  if (Math.abs(b.x - targetX) > TILE) {
    b.vx = Math.sign(targetX - b.x) * 50 * speedMul;
  } else {
    b.vx = 0;
  }
  b.x += b.vx * dt;
  // Bob vertically
  b.y = TILE * 2 + Math.sin(b.t * 2) * TILE * 0.5;

  // Face player
  b.facing = (p.x < b.x) ? -1 : 1;

  // Attacks
  if (b.attackT <= 0) {
    const tier = b.tier;
    // NERF: attack interval slightly longer so the boss gives the player
    // more breathing room. Enraged is still faster, but less spammy.
    const intervalBase = b.enraged ? 1.4 : 2.2;
    b.attackT = Math.max(0.7, intervalBase - tier * 0.08);

    // Tier 1+: projectile spray.
    // NERF (per user feedback "3-4 Projektile sind zu schwer"):
    //   - Fewer projectiles: 1 + tier/3 (was 1 + tier/2).
    //     Tier 1-2: 1 proj, Tier 3-5: 2 proj, Tier 6-8: 3 proj, Tier 9: 4 proj.
    //   - Slower base speed: 140 + tier*10 (was 180 + tier*15).
    //     At Tier 9 max: 230 px/s (was 315 px/s).
    //   - Wider spread: 0.45 rad between shots (was 0.3 rad), so the
    //     gaps between projectiles are larger and easier to weave through.
    const numProj = Math.min(4, 1 + Math.floor(tier / 3));
    for (let i = 0; i < numProj; i++) {
      const angle = Math.PI + (i - (numProj - 1) / 2) * 0.45;  // wider spread
      const speed = 140 + tier * 10;
      s.bossProjectiles.push({
        x: b.x,
        y: b.y + b.h / 2,
        vx: Math.cos(angle) * speed * (b.facing < 0 ? 1 : -1),
        vy: Math.sin(angle) * speed,
        life: 4,
        maxLife: 4,
        color: '#ff3300',
        size: 6,
        type: 'spark',
        gravity: 100,
      });
    }
    audio.sfxArrow();

    // Tier 2+: falling block attack REMOVED.
    // Previously the boss spawned a falling_block directly above the player
    // every attack (~50% chance). These blocks:
    //   - appeared with no warning (started already triggered),
    //   - landed on the arena floor and stayed forever,
    //   - accumulated over a long fight until the player was walled in.
    // Falling blocks now exist ONLY as level-placed traps (see levels.ts),
    // where they have a fixed position, fall exactly once, and are visible
    // from the start of the level with a blinking warning indicator.

    // Tier 3+: spawn a bouncer (slime) minion.
    // NERF: cap concurrent boss slimes to MAX_BOSS_SLIMES,
    // reduced spawn probability, and give each a lifetime so
    // the arena doesn't fill up with persistent slimes.
    const MAX_BOSS_SLIMES = 3;
    const slimeCount = s.level.traps.reduce(
      (n, t) => n + (t.type === 'bouncer' && (t.data?.bossSpawned ?? 0) === 1 && t.x > -1000 ? 1 : 0),
      0,
    );
    const slimeChance = b.enraged ? 0.30 : 0.20;
    if (tier >= 3 && slimeCount < MAX_BOSS_SLIMES && Math.random() < slimeChance) {
      s.level.traps.push({
        id: 9100 + Math.floor(Math.random() * 999),
        type: 'bouncer',
        x: b.x, y: b.y + b.h, w: TILE * 0.9, h: TILE * 0.9,
        vx: (Math.random() < 0.5 ? -1 : 1) * 70,
        pathMinX: 2 * TILE,
        pathMaxX: (lvl.widthTiles - 3) * TILE,
        t: 0, dir: 1,
        data: { bossSpawned: 1, lifetime: 8.0 },  // despawn after 8s
      });
    }

    // Tier 4+: laser beam (horizontal beam at the player's height).
    // NERF: 
    //   - Only ~10 tiles wide (centered on player position when spawned),
    //     not the full arena width.
    //   - Starts in a 1-second WARNING phase (phase 2): emits orange sparks
    //     at the emitter points and shows a dashed preview line.
    //   - Active beam lasts only 0.5s, then the laser despawns entirely.
    //     (Previously the laser cycled on/off every ~0.7s forever because
    //      `interval: 0.1` made it re-fire almost instantly — walling the
    //      arena off with permanent beams.)
    //   - Spawn chance reduced from 0.4 to 0.30.
    if (tier >= 4 && Math.random() < 0.30) {
      const ly = Math.floor(p.y / TILE);
      if (ly > 1 && ly < lvl.heightTiles - 1) {
        const laserLen = 10 * TILE;
        const minX = 2 * TILE;
        const maxX = (lvl.widthTiles - 2) * TILE - laserLen;
        const lx = Math.max(minX, Math.min(maxX, p.x - laserLen / 2));
        s.level.traps.push({
          id: 9200 + Math.floor(Math.random() * 999),
          type: 'laser',
          x: lx,
          y: ly * TILE,
          w: laserLen,
          h: 4,
          t: 0,
          data: {
            bossSpawned: 1,
            warningDuration: 1.0,  // warning phase length
            onDuration: 0.5,       // active beam length
            phase: 2,              // start in warning phase
          },
        });
      }
    }

    // Tier 6+: HUNTER SUMMON REMOVED.
    // Previously the boss could spawn a Hunter (Jäger) at Tier 6+ with 20%
    // chance per attack. The Hunter then chased the player from behind while
    // the boss also fired projectiles from the front — this two-front assault
    // was too hard and made the player feel like the boss "owned" the Jäger.
    // The Jäger is now ONLY a time-out mechanic (appears when the level timer
    // runs out), never a boss attack.

    // Tier 7+: stomp shockwave (creates spike_up row briefly)
    if (tier >= 7 && Math.random() < 0.3) {
      addShake(s, 12);
      const groundRow = lvl.heightTiles - 2;
      for (let sx = 3; sx < lvl.widthTiles - 3; sx += 4) {
        s.particles.push({
          x: sx * TILE,
          y: groundRow * TILE,
          vx: 0, vy: -200,
          life: 0.6,
          maxLife: 0.6,
          color: '#ffaa00',
          size: 4,
          type: 'spark',
          gravity: 200,
        });
      }
    }
  }

  // Player can damage boss by jumping on it (top collision)
  const bRect = { x: b.x, y: b.y, w: b.w, h: b.h };
  const pRect = { x: p.x, y: p.y, w: p.w, h: p.h };
  if (rectsOverlap(bRect, pRect) && p.alive) {
    if (p.vy > 0 && p.y + p.h - p.vy <= b.y + 8) {
      // Player landed on top → damage boss
      b.hp--;
      p.vy = JUMP_VEL * 0.7;  // bounce
      audio.sfxHurt();
      addShake(s, 4);
      spawnParticles(s, b.x + b.w / 2, b.y, 8, { type: 'spark', color: '#ff3300', size: 4, gravity: 100 });
      if (b.hp <= 0) {
        // Boss defeated — clears the boss entity
        spawnParticles(s, b.x + b.w / 2, b.y + b.h / 2, 40, {
          type: 'explosion', color: '#ffaa00', size: 6, gravity: 200,
        });
        addFlash(s, '#ffaa00', 0.5);
        addShake(s, 15);
        audio.sfxExplosion();
        s.boss = null;
        cb.onBossDefeated?.();
      }
    } else {
      // Side collision → player dies (unless shielded)
      if (p.shield > 0) {
        p.shield = 0;
        p.invincible = 1.5;
        audio.sfxShieldHit();
        // Knockback
        p.vx = (p.x < b.x ? -250 : 250);
        p.vy = -300;
      } else if (p.invincible <= 0) {
        killPlayer(s, 'boss', cb);
      }
    }
  }
}

// ===== Camera target calculation =====
// Returns the ideal camera position to either track the player or
// center the level within the viewport when the level is smaller.
// When the level fits inside the viewport (level dimension <= view dimension),
// the camera is set to a negative value so the level is drawn centered
// (e.g. camX = (levelW - viewW) / 2 = -80 means the level is shifted right
// by 80 pixels to center it).
function calcCameraTarget(s: EngineState, viewW: number, viewH: number): { camX: number; camY: number } {
  const targetX = s.player.x + s.player.w / 2 - viewW / 2;
  const targetY = s.player.y + s.player.h / 2 - viewH / 2;
  const levelW = s.level.widthTiles * TILE;
  const levelH = s.level.heightTiles * TILE;

  let camX: number;
  if (levelW <= viewW) {
    // Level narrower than viewport — center horizontally
    camX = (levelW - viewW) / 2;
  } else {
    const maxX = levelW - viewW;
    camX = Math.max(0, Math.min(maxX, targetX));
  }

  let camY: number;
  if (levelH <= viewH) {
    // Level shorter than viewport — center vertically
    camY = (levelH - viewH) / 2;
  } else {
    const maxY = levelH - viewH;
    camY = Math.max(0, Math.min(maxY, targetY));
  }

  return { camX, camY };
}

// ===== Update camera =====
function updateCamera(s: EngineState, viewW: number, viewH: number) {
  const { camX, camY } = calcCameraTarget(s, viewW, viewH);
  s.camX += (camX - s.camX) * 0.12;
  s.camY += (camY - s.camY) * 0.12;
}

// ===== Main update =====
export function update(s: EngineState, dtRaw: number, input: InputState, cb: EngineCallbacks) {
  if (s.completed) return;

  // Time scale (slowmo)
  let dt = dtRaw;
  if (s.player.slowmo > 0) dt *= 0.4;

  // Drop-back has been requested by hunter catch — freeze logic, let caller handle
  if (s.dropBackPending) {
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dtRaw * 30);
    if (s.flash.t > 0) s.flash.t = Math.max(0, s.flash.t - dtRaw);
    updateParticles(s, dtRaw);
    return;
  }

  // Death animation (infinite retries — just respawn after timer)
  if (s.player.alive === false && s.player.deathT < 1.0) {
    s.player.deathT += dtRaw;
    updateParticles(s, dtRaw);
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dtRaw * 30);
    if (s.flash.t > 0) s.flash.t = Math.max(0, s.flash.t - dtRaw);
    if (s.player.deathT > 0.8) {
      respawnAtCheckpoint(s);
    }
    return;
  }

  s.levelTime += dt;
  s.bgPulse += dt;

  // Time limit handling — spawn hunter with countdown warning.
  // The hunter spawns BEHIND the player (at the level's player-start side)
  // so it chases the player from behind, not from the goal side.
  const timeLeft = s.level.timeLimit - s.levelTime;
  if (!s.hunter && !s.level.isBossLevel) {
    // Warning phase: last 5 seconds before timeout, show countdown
    if (timeLeft <= 5 && timeLeft > 0) {
      s.hunterWarning = timeLeft;
    } else {
      s.hunterWarning = 0;
    }
    // Time's up — spawn hunter behind the player (left side, where the player starts)
    if (timeLeft <= 0) {
      // Spawn at the player-start side, slightly off-screen to the left if possible,
      // otherwise just behind the player's current position.
      const spawnX = Math.max(TILE, Math.min(s.player.x - TILE * 3, s.level.playerStart.x));
      s.hunter = {
        x: spawnX,
        y: Math.max(TILE, s.level.playerStart.y - TILE * 2),
        w: 22, h: 22,
        vx: 0, vy: 0,
        active: true,
        spawnDelay: 0,
        t: 0,
        onGround: false,
        jumpCooldown: 1.5,     // small grace period before the hunter can jump
        spawnSide: 1,          // hunter chases to the right (player started on the left)
      };
      s.hunterWarning = 0;
      cb.onHunterSpawn?.();
      addFlash(s, '#ff0000', 0.4);
      addShake(s, 8);
      audio.sfxExplosion();
    }
  } else if (s.hunter && !s.hunter.active) {
    s.hunterWarning = s.hunter.spawnDelay;
  }

  updatePlayer(s, dt, input);
  updateTraps(s, dt, cb);
  if (s.boss) updateBoss(s, dt, cb);
  if (s.hunter) updateHunter(s, dt, cb);
  checkTrapCollisions(s, cb);
  checkBonusCollection(s, cb);
  updateParticles(s, dt);

  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);
  if (s.flash.t > 0) s.flash.t = Math.max(0, s.flash.t - dt);

  if ((s as any).__view) {
    updateCamera(s, (s as any).__view.w, (s as any).__view.h);
  }

  if (s.completed) {
    cb.onLevelComplete?.(s.levelTime, s.coinsThisLevel, s.deathsThisLevel);
  }
}

export function setViewport(s: EngineState, w: number, h: number) {
  (s as any).__view = { w, h };
  // Immediately snap the camera to the correct position on level load /
  // viewport resize — no smoothing, so the first rendered frame is already
  // centered (avoids the level briefly appearing at the top-left before the
  // smooth camera catches up).
  const target = calcCameraTarget(s, w, h);
  s.camX = target.camX;
  s.camY = target.camY;
}

// ===== Cheat codes =====
export function cheatSkipLevel(s: EngineState, cb: EngineCallbacks) {
  s.completed = true;
  cb.onLevelComplete?.(s.levelTime, s.coinsThisLevel, s.deathsThisLevel);
  audio.sfxCheat();
}
export function cheatGodMode(s: EngineState, duration: number = 10) {
  s.player.invincible = duration;
  s.player.shield = duration;
  audio.sfxCheat();
}
export function cheatAddLives(s: EngineState, _n: number = 3) {
  // Lives removed — give shield instead
  s.player.shield = Math.max(s.player.shield, 10);
  audio.sfxCheat();
}
export function cheatAddCoins(s: EngineState, n: number = 50) {
  s.score += n * 10;
  s.coinsThisLevel += n;
  audio.sfxCheat();
}
