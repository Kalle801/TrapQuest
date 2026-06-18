// ===========================================================================
// TRAP QUEST - Game Type Definitions
// ===========================================================================

// ---- Tile types (level grid) ----
export type TileType =
  | 0 // empty
  | 1 // solid ground/wall
  | 2 // one-way platform (jump through from below)
  | 3 // decoration (non-solid)
  | 4 // goal/exit
  | 5; // checkpoint

// ---- Trap types ----
export type TrapType =
  | 'spike_up'         // static spikes pointing up
  | 'spike_down'       // static spikes pointing down (ceiling)
  | 'spike_hidden'     // hidden spikes that pop up when player is near
  | 'spike_moving_h'   // spikes moving horizontally
  | 'spike_moving_v'   // spikes moving vertically
  | 'saw'              // rotating saw blade (static)
  | 'saw_moving'       // moving saw blade along path
  | 'arrow'            // arrow projectile trap (periodic)
  | 'falling_block'    // block that falls when player is under
  | 'fake_platform'    // platform that disappears shortly after stepping on
  | 'lava'             // instant death liquid
  | 'bouncer'          // bouncing enemy that walks back and forth
  | 'flyer'            // flying enemy that follows player horizontally
  | 'laser'            // periodic laser beam
  | 'crusher'          // crusher that smashes down periodically
  | 'tnt'              // TNT that explodes when stepped on
  | 'ice';             // slippery floor (visual hazard, no death)

// ---- Bonus / collectible types ----
export type BonusType =
  | 'coin'         // +score
  | 'gem'          // +5 score, +time bonus
  | 'heart'        // +1 life
  | 'shield'       // temporary invincibility
  | 'slowmo'       // slows time briefly
  | 'doublejump'   // grants a double jump power
  | 'speed'        // temporary speed boost
  | 'magnet'       // attracts coins temporarily
  | 'key';         // key to unlock door (level-specific)

// ---- Effect / particle types ----
export type ParticleType =
  | 'death'
  | 'coin'
  | 'jump'
  | 'land'
  | 'powerup'
  | 'explosion'
  | 'spark';

// ---- Level entity shapes ----
export interface TrapEntity {
  id: number;
  type: TrapType;
  x: number;      // pixel position (top-left)
  y: number;
  w: number;
  h: number;
  // dynamic state
  vx?: number;
  vy?: number;
  t?: number;     // internal timer
  active?: boolean;
  pathMinX?: number;
  pathMaxX?: number;
  pathMinY?: number;
  pathMaxY?: number;
  dir?: 1 | -1;
  triggered?: boolean;
  data?: Record<string, number>;
}

export interface BonusEntity {
  id: number;
  type: BonusType;
  x: number;
  y: number;
  w: number;
  h: number;
  collected: boolean;
  t?: number;
}

// ---- Boss tier type ----
export type BossTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

// ---- Boss entity (every 10th level: 10, 20, ... 90) ----
export interface BossEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  tier: BossTier;
  t: number;          // general timer
  attackT: number;    // time until next attack
  attackPhase: number; // multi-phase attack state
  onGround: boolean;
  facing: 1 | -1;
  enraged: boolean;   // true when below 30% HP
}

// ---- Hunter entity (Jäger) — spawns when level timer expires ----
export interface HunterEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  active: boolean;     // false while still counting down to spawn
  spawnDelay: number;  // seconds left until spawn (visual countdown)
  t: number;
  onGround: boolean;
  jumpCooldown: number;   // seconds until the hunter may jump again (prevents mirror-jumping)
  spawnSide: 1 | -1;      // direction the hunter is "facing" / chasing (1 = right, -1 = left)
}

export interface LevelData {
  index: number;          // 0-98
  name: string;
  widthTiles: number;
  heightTiles: number;
  tiles: TileType[][];    // [y][x]
  playerStart: { x: number; y: number };
  goal: { x: number; y: number; w: number; h: number };
  traps: TrapEntity[];
  bonuses: BonusEntity[];
  bgHue: number;          // base background hue for visual variety
  timeLimit: number;      // seconds
  difficulty: number;     // 1-10
  hint?: string;
  isBossLevel?: boolean;  // true for levels 10, 20, 30, ..., 90
  bossTier?: BossTier;    // 1..9
}

// ---- Player state ----
export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  jumps: number;          // remaining jumps (1 = single, 2 = with double-jump power)
  maxJumps: number;
  alive: boolean;
  deathT: number;         // death animation timer
  invincible: number;     // invincibility frames (seconds)
  shield: number;         // shield seconds remaining
  slowmo: number;         // slowmo seconds remaining
  speedBoost: number;     // speed boost seconds remaining
  magnet: number;         // magnet seconds remaining
  coyote: number;         // coyote time
  jumpBuffer: number;     // jump buffer time
  spawnX: number;
  spawnY: number;
  skinId: string;         // currently equipped skin
}

// ---- Skin definitions ----
export interface SkinDef {
  id: string;
  name: string;
  description: string;
  price: number;          // in coins
  color: string;          // body color
  hatColor: string;       // hat/hair color
  // Special abilities (each is a flag)
  startShield?: number;       // seconds of shield at level start
  startSlowmo?: number;       // seconds of slowmo at level start
  startMagnet?: number;       // seconds of magnet at level start
  startSpeed?: number;        // seconds of speed boost at level start
  permanentDoubleJump?: boolean;  // always has double jump
  hunterSlow?: number;        // hunter is X% slower (0..1, 0.5 = half speed)
  extraHp?: number;           // boss levels: extra hit points before drop-back
  coinBonus?: number;         // coins collected are multiplied by (1 + bonus)
}

// ---- Game statistics ----
export interface GameStats {
  totalDeaths: number;          // legacy — kept for backward compat, no longer incremented
  totalJumps: number;
  totalCoins: number;            // lifetime coins collected (for achievements)
  totalGems: number;
  totalPowerups: number;
  highestLevel: number;          // 1-99 reached
  totalPlayTime: number;         // seconds
  gamesPlayed: number;
  gamesCompleted: number;
  totalScore: number;
  achievements: string[];        // unlocked achievement ids
  levelDeaths: Record<number, number>; // legacy, no longer incremented
  levelBestTime: Record<number, number>; // levelIndex -> best time (sec)
  coinBalance: number;           // spendable coins (shop currency)
  unlockedSkins: string[];       // ids of purchased skins
  selectedSkin: string;          // currently equipped skin id
  // New hunter/shop-related stats
  hunterEncounters: number;      // # of times the hunter has spawned
  hunterEscapes: number;         // # of levels finished while hunter was active
  dropBacks: number;             // # of times hunter caught the player (1 level back)
  skinsPurchased: number;        // # of skins purchased (not counting default)
}

// ---- Highscore entry ----
export interface HighscoreEntry {
  name: string;
  score: number;
  level: number;       // highest level reached
  deaths: number;
  date: number;        // timestamp
  difficulty: Difficulty;
}

// ---- Difficulty ----
export type Difficulty = 'easy' | 'normal' | 'hard' | 'insane';

// ---- Settings ----
export interface GameSettings {
  musicVolume: number;     // 0..1
  sfxVolume: number;       // 0..1
  musicOn: boolean;
  sfxOn: boolean;
  particles: boolean;
  screenShake: boolean;
  difficulty: Difficulty;
  playerColor: string;
  showHitboxes: boolean;
  playerName: string;      // used as the default name when saving highscores
}

// ---- Achievement ----
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  hidden?: boolean;
}

// ---- Particle ----
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type: ParticleType;
  gravity?: number;
}

// ---- Game phase (UI state machine) ----
export type GamePhase =
  | 'menu'
  | 'play'
  | 'paused'
  | 'levelComplete'
  | 'gameOver'
  | 'victory'
  | 'dashboard'
  | 'highscores'
  | 'levelSelect'
  | 'settings'
  | 'howToPlay'
  | 'achievements'
  | 'shop';

// ---- Direction ----
export type Dir = 'left' | 'right' | 'up' | 'down';
