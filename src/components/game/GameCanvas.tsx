'use client';

// ===========================================================================
// TRAP QUEST - Main game canvas component
// ===========================================================================
import { useEffect, useRef, useCallback, useState } from 'react';
import type { GameSettings, GameStats } from '@/lib/game/types';
import { getLevel, TOTAL_LEVELS, isBossIndex } from '@/lib/game/levels';
import {
  createEngine, update, setViewport,
  cheatSkipLevel, cheatGodMode, cheatAddLives, cheatAddCoins,
  type EngineState, type InputState, type EngineCallbacks,
} from '@/lib/game/engine';
import { render } from '@/lib/game/renderer';
import { audio } from '@/lib/game/audio';
import { DIFFICULTY_MULT, saveProgress } from '@/lib/game/storage';
import { getSkin } from '@/lib/game/skins';

interface Props {
  startLevel: number;          // 0-indexed
  settings: GameSettings;
  stats: GameStats;
  onStatsUpdate: (patch: Partial<GameStats>) => void;
  onAchievement: (id: string) => void;
  onExit: () => void;
  onLevelComplete: (info: LevelCompleteInfo) => void;
  onGameOver: (info: GameOverInfo) => void;
  onVictory: () => void;
  onDropBack: (fromLevel: number, toLevel: number) => void;  // hunter caught player
}

export interface LevelCompleteInfo {
  level: number;
  time: number;
  coins: number;
  deaths: number;
  score: number;
  totalScore: number;
}
export interface GameOverInfo {
  level: number;
  score: number;
  deaths: number;
  totalTime: number;
}

const VIEW_W_DESKTOP = 1280;
const VIEW_H_DESKTOP = 720;
const VIEW_W_MOBILE_PORT = 540;
const VIEW_H_MOBILE_PORT = 720;
const VIEW_W_MOBILE_LAND = 960;
const VIEW_H_MOBILE_LAND = 540;

type LayoutMode = 'desktop' | 'mobile-portrait' | 'mobile-landscape';

interface ViewInfo {
  w: number;
  h: number;
  layout: LayoutMode;
  isTouch: boolean;
}

function detectTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(hover: none) and (pointer: coarse)').matches
  );
}

/**
 * Auto-detect the best canvas layout for the current device & orientation.
 *  - Desktop (wide + mouse):        16:9 at 1280×720 internal
 *  - Mobile portrait:               3:4 at 540×720 internal
 *  - Mobile landscape:              16:9 at 960×540 internal (lighter for GPUs)
 */
function pickViewSize(): ViewInfo {
  if (typeof window === 'undefined') {
    return { w: VIEW_W_DESKTOP, h: VIEW_H_DESKTOP, layout: 'desktop', isTouch: false };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isTouch = detectTouch();
  const portrait = vh > vw;

  if (isTouch && portrait && vw < 900) {
    return { w: VIEW_W_MOBILE_PORT, h: VIEW_H_MOBILE_PORT, layout: 'mobile-portrait', isTouch };
  }
  if (isTouch && !portrait && vh < 600) {
    return { w: VIEW_W_MOBILE_LAND, h: VIEW_H_MOBILE_LAND, layout: 'mobile-landscape', isTouch };
  }
  return { w: VIEW_W_DESKTOP, h: VIEW_H_DESKTOP, layout: 'desktop', isTouch };
}

export default function GameCanvas({
  startLevel, settings, stats, onStatsUpdate, onAchievement, onExit,
  onLevelComplete, onGameOver, onVictory, onDropBack,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineState | null>(null);
  const inputRef = useRef<InputState>({
    left: false, right: false, up: false, down: false,
    jump: false, jumpPressed: false, sprint: false,
  });
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(false);
  const levelStartScoreRef = useRef<number>(0);
  const noDeathStreakRef = useRef<number>(0);
  const totalTimeRef = useRef<number>(0);
  const dropBackHandledRef = useRef<boolean>(false);

  const statsRef = useRef(stats);
  const settingsRef = useRef(settings);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // ----- Restart cooldown (60s) -----
  // The player can only press "Neustart" after 60 seconds have elapsed
  // in the current level. Each restart resets the cooldown.
  // The cooldown start timestamp is set inside loadLevel() so that it
  // resets on every level change AND every manual restart.
  const RESTART_COOLDOWN_SEC = 60;
  const restartReadyAtRef = useRef<number>(performance.now() + RESTART_COOLDOWN_SEC * 1000);
  const [, setRestartTick] = useState(0);       // forces re-render for countdown display

  useEffect(() => {
    const id = window.setInterval(() => setRestartTick(t => t + 1), 500);
    return () => window.clearInterval(id);
  }, []);

  const cbRef = useRef<EngineCallbacks>({});

  // Build the callbacks object that the engine will use.
  useEffect(() => {
    const cb: EngineCallbacks = {
      onDeath: () => {
        // Death system removed — kept for engine API compatibility.
        // Boss "deaths" still go through respawnAtCheckpoint (infinite retries).
      },
      onLevelComplete: (timeSec, coins, deaths) => {
        if (completedRef.current) return;
        completedRef.current = true;
        const eng = engineRef.current!;
        const idx = eng.level.index;
        const mult = DIFFICULTY_MULT[settingsRef.current.difficulty];
        const timeBonus = Math.max(0, Math.floor((eng.level.timeLimit - timeSec) * 5));
        const noDeathBonus = deaths === 0 ? 100 : 0;
        const levelBonus = (idx + 1) * 20 * mult.score;
        const earned = coins * 10 + timeBonus + noDeathBonus + levelBonus;
        const newTotalScore = levelStartScoreRef.current + earned;
        const cur = statsRef.current;

        // Convert coinsThisLevel into spendable coinBalance
        const earnedCoins = eng.coinsThisLevel;
        const skin = getSkin(statsRef.current.selectedSkin);
        const coinMult = 1 + (skin.coinBonus ?? 0);
        const coinsForShop = Math.round(earnedCoins * coinMult);

        // Did the player finish the level while the hunter was active?
        const hunterWasActive = !!(eng.hunter && eng.hunter.active);
        const newHunterEscapes = cur.hunterEscapes + (hunterWasActive ? 1 : 0);
        const newCoinBalance = cur.coinBalance + coinsForShop;

        onStatsUpdate({
          totalScore: newTotalScore,
          totalCoins: cur.totalCoins + earnedCoins,
          coinBalance: newCoinBalance,
          highestLevel: Math.max(cur.highestLevel, idx + 2),
          gamesCompleted: cur.gamesCompleted + (idx === TOTAL_LEVELS - 1 ? 1 : 0),
          levelBestTime: {
            ...cur.levelBestTime,
            [idx]: cur.levelBestTime[idx] !== undefined
              ? Math.min(cur.levelBestTime[idx], timeSec)
              : timeSec,
          },
          hunterEscapes: newHunterEscapes,
        });

        if (timeSec < 10) onAchievement('speed_run');
        if (deaths === 0) {
          noDeathStreakRef.current += 1;
        } else {
          noDeathStreakRef.current = 0;
        }

        if (idx + 1 >= 10) onAchievement('level_10');
        if (idx + 1 >= 25) onAchievement('level_25');
        if (idx + 1 >= 50) onAchievement('level_50');
        if (idx + 1 >= 75) onAchievement('level_75');
        if (idx + 1 >= 99) {
          onAchievement('level_99');
          onAchievement(`complete_${settingsRef.current.difficulty}`);
        }
        onAchievement('first_level');

        // Boss-reached achievements
        if (eng.level.isBossLevel) onAchievement('boss_reached');
        if (idx + 1 >= 50) onAchievement('boss_t5');

        // Hunter-escape achievement
        if (hunterWasActive && newHunterEscapes >= 3) onAchievement('hunter_escape');

        // Coin-save achievement
        if (newCoinBalance >= 300) onAchievement('coin_save_300');

        // Skin-equipping achievement (non-default skin currently equipped)
        if (statsRef.current.selectedSkin && statsRef.current.selectedSkin !== 'default') {
          onAchievement('skin_equipped');
        }

        saveProgress(Math.min(99, idx + 2));

        if (idx + 1 >= TOTAL_LEVELS) {
          onVictory();
        } else {
          onLevelComplete({
            level: idx + 1,
            time: timeSec,
            coins,
            deaths,
            score: earned,
            totalScore: newTotalScore,
          });
        }
      },
      onCollect: (type) => {
        const cur = statsRef.current;
        if (type === 'coin') {
          if (cur.totalCoins + 1 >= 100) onAchievement('coin_100');
          if (cur.totalCoins + 1 >= 500) onAchievement('coin_500');
        } else if (type === 'gem') {
          if (cur.totalGems + 1 >= 50) onAchievement('gem_50');
        }
      },
      onPowerup: (type) => {
        const cur = statsRef.current;
        if (type === 'shield_save') {
          onAchievement('shield_save');
          return;
        }
        if (cur.totalPowerups + 1 >= 10) onAchievement('powerup_10');
      },
      onHunterSpawn: () => {
        // Track hunter encounters
        const cur = statsRef.current;
        onStatsUpdate({ hunterEncounters: cur.hunterEncounters + 1 });
        onAchievement('hunter_first');
      },
      onHunterCatch: () => {
        // Track drop-backs and trigger achievements.
        // Note: dropBackPending is polled in the main loop and the level reload happens there.
        const cur = statsRef.current;
        const newDropBacks = cur.dropBacks + 1;
        onStatsUpdate({ dropBacks: newDropBacks });
        onAchievement('hunter_caught');
        if (newDropBacks >= 10) onAchievement('hunter_survivor');
      },
    };
    cbRef.current = cb;
  }, [stats, onStatsUpdate, onAchievement, onLevelComplete, onGameOver, onVictory, onDropBack]);

  const [paused, setPaused] = useState(false);
  const [showHint, setShowHint] = useState<string | null>(null);
  const [levelName, setLevelName] = useState<string>('');
  const [levelIdx, setLevelIdx] = useState<number>(startLevel);
  const [view, setView] = useState<ViewInfo>(() => pickViewSize());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dropBackFlash, setDropBackFlash] = useState<string | null>(null);

  // ---------- Fullscreen handling ----------
  const toggleFullscreen = useCallback(async () => {
    try {
      const root = document.querySelector('.trap-quest-game') as HTMLElement | null;
      const target = root ?? document.documentElement;
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Some browsers (iOS Safari) don't support Fullscreen API — ignore.
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ---------- Load level ----------
  const loadLevel = useCallback((idx: number) => {
    const lvl = getLevel(idx);
    const skinId = statsRef.current.selectedSkin || 'default';
    const eng = createEngine(lvl, settingsRef.current.difficulty, {}, skinId);
    setViewport(eng, view.w, view.h);
    engineRef.current = eng;
    levelStartScoreRef.current = statsRef.current.totalScore;
    completedRef.current = false;
    dropBackHandledRef.current = false;
    setLevelName(lvl.name);
    setLevelIdx(idx);
    setShowHint(lvl.hint ?? null);
    // Reset the 60s restart cooldown for the new level
    restartReadyAtRef.current = performance.now() + RESTART_COOLDOWN_SEC * 1000;
    if (settingsRef.current.musicOn) audio.startMusic('game');
    if (lvl.hint) {
      window.setTimeout(() => setShowHint(null), 7000);
    }
  }, [view.w, view.h]);

  const loadLevelRef = useRef(loadLevel);
  useEffect(() => { loadLevelRef.current = loadLevel; }, [loadLevel]);

  // Track viewport changes — auto-adapt canvas to device + orientation
  useEffect(() => {
    const onResize = () => {
      const next = pickViewSize();
      setView(prev => {
        if (prev.w === next.w && prev.h === next.h && prev.layout === next.layout) return prev;
        return next;
      });
    };
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // When view size changes, update the engine viewport
  useEffect(() => {
    const eng = engineRef.current;
    if (eng) setViewport(eng, view.w, view.h);
  }, [view]);

  // ---------- Init audio & load initial level ----------
  useEffect(() => {
    audio.init();
    audio.setMusicVolume(settings.musicVolume);
    audio.setSfxVolume(settings.sfxVolume);
    audio.setMusicOn(settings.musicOn);
    audio.setSfxOn(settings.sfxOn);
    loadLevel(startLevel);
    return () => { audio.stopMusic(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Game loop ----------
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const loop = (now: number) => {
      const eng = engineRef.current;
      if (!eng) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.033, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      if (!pausedRef.current && !completedRef.current) {
        totalTimeRef.current += dt;
        const inp = inputRef.current;
        update(eng, dt, inp, cbRef.current);
        inp.jumpPressed = false;
      }

      // Poll dropBackPending — hunter caught player
      if (eng.dropBackPending && !dropBackHandledRef.current) {
        dropBackHandledRef.current = true;
        const fromIdx = eng.level.index;
        const toIdx = Math.max(0, fromIdx - 1);
        // Show drop-back flash event
        setDropBackFlash(`JÄGER HAT DICH! — Ein Level zurück (${fromIdx + 1} → ${toIdx + 1})`);
        // After short delay, load the previous level
        window.setTimeout(() => {
          setDropBackFlash(null);
          if (toIdx === fromIdx) {
            // Already at level 1 — just reload current
            loadLevelRef.current(fromIdx);
          } else {
            loadLevelRef.current(toIdx);
            onDropBack(fromIdx + 1, toIdx + 1);
          }
        }, 1600);
      }

      // Render
      const v = viewRef.current;
      if (canvas.width !== v.w || canvas.height !== v.h) {
        canvas.width = v.w;
        canvas.height = v.h;
        ctx.imageSmoothingEnabled = false;
        setViewport(eng, v.w, v.h);
      }
      const timeLeft = Math.max(0, eng.level.timeLimit - eng.levelTime);
      render(ctx, eng, v.w, v.h, settingsRef.current.playerColor, timeLeft, settingsRef.current.showHitboxes);

      rafRef.current = requestAnimationFrame(loop);
    };

    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onDropBack]);

  // ---------- Keyboard input ----------
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const input = inputRef.current;
      let handled = true;
      switch (k) {
        case 'arrowleft':
        case 'a':
          input.left = true; break;
        case 'arrowright':
        case 'd':
          input.right = true; break;
        case 'arrowup':
        case 'w':
          input.up = true;
          if (!input.jump) input.jumpPressed = true;
          input.jump = true;
          break;
        case 'arrowdown':
        case 's':
          input.down = true; break;
        case ' ':
          if (!input.jump) input.jumpPressed = true;
          input.jump = true;
          break;
        case 'shift':
          input.sprint = true; break;
        case 'escape':
        case 'p':
          togglePause(); break;
        case 'f':
          if (!e.ctrlKey && !e.metaKey) toggleFullscreen();
          break;
        case '0':
          if (e.ctrlKey && e.shiftKey && engineRef.current) {
            cheatSkipLevel(engineRef.current, cbRef.current);
          }
          break;
        case 'g':
          if (e.ctrlKey && e.shiftKey && engineRef.current) {
            cheatGodMode(engineRef.current, 30);
          }
          break;
        case 'l':
          if (e.ctrlKey && e.shiftKey && engineRef.current) {
            cheatAddLives(engineRef.current, 5);
          }
          break;
        case 'c':
          if (e.ctrlKey && e.shiftKey && engineRef.current) {
            cheatAddCoins(engineRef.current, 100);
          }
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };
    const keyup = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const input = inputRef.current;
      switch (k) {
        case 'arrowleft':
        case 'a':
          input.left = false; break;
        case 'arrowright':
        case 'd':
          input.right = false; break;
        case 'arrowup':
        case 'w':
          input.up = false;
          input.jump = false; break;
        case ' ':
          input.jump = false; break;
        case 'arrowdown':
        case 's':
          input.down = false; break;
        case 'shift':
          input.sprint = false; break;
      }
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function togglePause() {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    if (pausedRef.current) {
      audio.stopMusic();
    } else if (settingsRef.current.musicOn) {
      audio.startMusic('game');
    }
  }

  function handleResume() {
    pausedRef.current = false;
    setPaused(false);
    if (settingsRef.current.musicOn) audio.startMusic('game');
  }

  function handleRestart() {
    pausedRef.current = false;
    setPaused(false);
    // loadLevel() resets the 60s cooldown internally,
    // so the next restart won't be available for another 60s.
    if (engineRef.current) loadLevelRef.current(engineRef.current.level.index);
  }

  // True when the 60s cooldown has elapsed since level start / last restart
  const restartReady = performance.now() >= restartReadyAtRef.current;
  const restartSecondsLeft = Math.max(
    0,
    Math.ceil((restartReadyAtRef.current - performance.now()) / 1000),
  );

  function handleQuit() {
    audio.stopMusic();
    onExit();
  }

  // Touch / mobile controls
  const handleTouchStart = (key: 'left' | 'right' | 'jump') => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const input = inputRef.current;
    if (key === 'jump') {
      if (!input.jump) input.jumpPressed = true;
      input.jump = true;
    } else {
      input[key] = true;
    }
  };
  const handleTouchEnd = (key: 'left' | 'right' | 'jump') => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const input = inputRef.current;
    if (key === 'jump') input.jump = false;
    else input[key] = false;
  };

  // Compute layout-dependent styles.
  // The game canvas is CENTERED both horizontally AND vertically in the viewport.
  const isLand = view.layout !== 'mobile-portrait';
  const aspectCss = isLand ? '16 / 9' : '3 / 4';

  // Calculate the wrapper's max width so the canvas (with the chosen aspect) fits
  // within the available viewport height (after subtracting toolbar + touch controls + padding).
  const toolbarH = isFullscreen ? 0 : 44;
  const touchH = view.isTouch && !isFullscreen
    ? (view.layout === 'mobile-landscape' ? 0 : 88)
    : 0;
  const availH = (typeof window !== 'undefined' ? window.innerHeight : 720) - toolbarH - touchH - 24;
  const maxWidthByHeight = isLand ? availH * (16 / 9) : availH * (3 / 4);
  const wrapperMaxWidth = isFullscreen
    ? '100vw'
    : `min(96vw, ${Math.floor(maxWidthByHeight)}px)`;

  // Determine if next level is a boss level (for boss hint display)
  const nextIsBoss = isBossIndex(levelIdx + 1);

  return (
    <div className="trap-quest-game" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',   // CENTER vertically — main fix for "game at top edge"
      gap: 6,
      padding: isFullscreen ? 0 : 8,
      width: '100%',
      minHeight: '100vh',
      boxSizing: 'border-box',
      background: isFullscreen ? '#000' : undefined,
    }}>
      {/* ---- Top toolbar (always visible, on every device) ---- */}
      {!isFullscreen && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', maxWidth: wrapperMaxWidth,
          gap: 8, padding: '4px 0',
          flexShrink: 0,
        }}>
          <div style={{
            color: '#ffe066',
            fontFamily: '"Press Start 2P", "Courier New", monospace',
            fontSize: 11,
            textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap',
            flex: '1 1 auto',
          }}>
            LEVEL {String(levelIdx + 1).padStart(2, '0')} / 99 — {levelName}
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              onClick={handleRestart}
              disabled={!restartReady}
              style={{
                ...toolbarBtnStyle,
                width: 'auto',
                minWidth: 64,
                padding: '0 8px',
                fontSize: 11,
                fontFamily: '"Press Start 2P", "Courier New", monospace',
                letterSpacing: 1,
                background: restartReady ? '#2a4d20' : '#1a0d2e',
                color: restartReady ? '#aaffaa' : '#776655',
                borderColor: restartReady ? '#aaffaa' : '#553322',
                cursor: restartReady ? 'pointer' : 'not-allowed',
                opacity: restartReady ? 1 : 0.85,
              }}
              aria-label="Neustart"
              title={restartReady ? 'Neustart (erst nach 60s verfügbar)' : `Neustart in ${restartSecondsLeft}s`}
            >
              {restartReady ? '↻ NEUSTART' : `↻ ${restartSecondsLeft}s`}
            </button>
            <button onClick={togglePause} style={toolbarBtnStyle} aria-label="Pause" title="Pause (P)">⏸</button>
            <button onClick={handleQuit} style={{ ...toolbarBtnStyle, background: '#4a2030' }} aria-label="Menü" title="Zum Menü">⏏</button>
            <button onClick={toggleFullscreen} style={toolbarBtnStyle} aria-label="Vollbild" title="Vollbild (F)">⛶</button>
          </div>
        </div>
      )}

      {/* ---- Canvas wrapper ---- */}
      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: wrapperMaxWidth,
        aspectRatio: aspectCss,
        maxHeight: isFullscreen ? '100vh' : (isLand ? 'calc(100vh - 60px)' : 'calc(100vh - 150px)'),
        flexShrink: 1,
      }}>
        <canvas
          ref={canvasRef}
          width={view.w}
          height={view.h}
          style={{
            width: '100%',
            height: '100%',
            imageRendering: 'pixelated',
            border: isFullscreen ? 'none' : '4px solid #ffe066',
            boxShadow: isFullscreen ? 'none' : '0 0 0 4px #1a0d2e, 0 0 24px rgba(255,224,102,0.4)',
            background: '#000',
            display: 'block',
          }}
        />

        {/* Fullscreen exit button */}
        {isFullscreen && (
          <button
            onClick={toggleFullscreen}
            style={{
              position: 'absolute', top: 8, right: 8,
              ...toolbarBtnStyle, background: 'rgba(0,0,0,0.6)',
              zIndex: 20,
            }}
            aria-label="Vollbild beenden"
            title="Vollbild beenden (Esc)"
          >⛶</button>
        )}

        {/* Hint bubble */}
        {showHint && (
          <div style={{
            position: 'absolute', top: '10%', left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.85)',
            border: '2px solid #ffe066',
            color: '#ffe066',
            padding: '8px 16px',
            fontFamily: '"Courier New", monospace',
            fontSize: 13,
            borderRadius: 4,
            textAlign: 'center',
            maxWidth: '90%',
            pointerEvents: 'none',
            zIndex: 5,
          }}>
            {showHint.startsWith('BOSS') || showHint.startsWith('ACHTUNG') ? '⚠️' : '💡'} {showHint}
          </div>
        )}

        {/* Next-level boss hint */}
        {nextIsBoss && !paused && !showHint && (
          <div style={{
            position: 'absolute', top: 8, left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(80, 0, 0, 0.8)',
            border: '2px solid #ff3344',
            color: '#ff6644',
            padding: '4px 12px',
            fontFamily: '"Courier New", monospace',
            fontSize: 11,
            borderRadius: 4,
            pointerEvents: 'none',
            zIndex: 4,
            whiteSpace: 'nowrap',
          }}>
            ⚠ NÄCHSTES LEVEL: BOSS!
          </div>
        )}

        {/* Drop-back flash event (hunter caught player) */}
        {dropBackFlash && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(80, 0, 0, 0.75)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 15,
            animation: 'flashRed 0.4s ease-out',
          }}>
            <div style={{
              color: '#ff3344',
              fontFamily: '"Press Start 2P", "Courier New", monospace',
              fontSize: 'min(20px, 4vw)',
              textAlign: 'center',
              textShadow: '3px 3px 0 #000',
              padding: '0 20px',
            }}>
              {dropBackFlash}
            </div>
            <style>{`
              @keyframes flashRed {
                0% { background: rgba(255,0,0,0.95); }
                100% { background: rgba(80,0,0,0.75); }
              }
            `}</style>
          </div>
        )}

        {/* Pause overlay */}
        {paused && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(0,0,0,0.88)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: 16, zIndex: 10,
          }}>
            <h2 style={{
              color: '#ffe066', fontFamily: '"Press Start 2P", "Courier New", monospace',
              fontSize: 'min(32px, 4vw)', margin: 0, textShadow: '3px 3px 0 #1a0d2e',
            }}>
              PAUSE
            </h2>
            <button onClick={handleResume} style={pauseBtnStyle}>▶ WEITER</button>
            <button
              onClick={handleRestart}
              disabled={!restartReady}
              style={{
                ...pauseBtnStyle,
                background: restartReady ? '#334466' : '#1a1a22',
                color: restartReady ? '#fff' : '#666677',
                borderColor: restartReady ? '#ffe066' : '#444455',
                cursor: restartReady ? 'pointer' : 'not-allowed',
              }}
            >
              {restartReady ? '↻ NEUSTART' : `↻ NEUSTART (${restartSecondsLeft}s)`}
            </button>
            <button onClick={handleQuit} style={{ ...pauseBtnStyle, background: '#aa3344', color: '#fff' }}>
              ⏏ MENÜ
            </button>
            <div style={{ color: '#aaa', fontFamily: '"Courier New", monospace', fontSize: 11, textAlign: 'center', marginTop: 8 }}>
              <div>Steuerung: ← → bewegen, ↑ / Leertaste Springen</div>
              <div>Shift = Rennen, P / Esc = Pause, F = Vollbild</div>
              <div style={{ marginTop: 6, color: '#ff9988' }}>
                ⚠ Läuft die Zeit ab, erscheint der JÄGER und jagt dich!
              </div>
              <div style={{ color: '#ff9988' }}>
                Wird er dich schnappen, fallst du 1 Level zurück.
              </div>
              <div style={{ marginTop: 4, color: '#666' }}>
                Cheats: Strg+Shift+0 (Skip), +G (Gott), +L (Schild), +C (Coins)
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ---- Touch controls (only on touch devices) ---- */}
      {view.isTouch && !isFullscreen && (
        <div
          className="touch-controls"
          style={{
            position: view.layout === 'mobile-landscape' ? 'absolute' : 'static',
            bottom: view.layout === 'mobile-landscape' ? 8 : undefined,
            left: view.layout === 'mobile-landscape' ? 8 : undefined,
            right: view.layout === 'mobile-landscape' ? 8 : undefined,
            display: 'flex', justifyContent: 'space-between',
            width: '100%', maxWidth: wrapperMaxWidth,
            gap: 8, marginTop: 4,
            pointerEvents: 'none',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
            <button
              onTouchStart={handleTouchStart('left')}
              onTouchEnd={handleTouchEnd('left')}
              onMouseDown={handleTouchStart('left')}
              onMouseUp={handleTouchEnd('left')}
              onMouseLeave={handleTouchEnd('left')}
              style={touchBtnStyle}
              aria-label="Links"
            >◀</button>
            <button
              onTouchStart={handleTouchStart('right')}
              onTouchEnd={handleTouchEnd('right')}
              onMouseDown={handleTouchStart('right')}
              onMouseUp={handleTouchEnd('right')}
              onMouseLeave={handleTouchEnd('right')}
              style={touchBtnStyle}
              aria-label="Rechts"
            >▶</button>
          </div>
          <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
            <button
              onTouchStart={handleTouchStart('jump')}
              onTouchEnd={handleTouchEnd('jump')}
              onMouseDown={handleTouchStart('jump')}
              onMouseUp={handleTouchEnd('jump')}
              onMouseLeave={handleTouchEnd('jump')}
              style={{ ...touchBtnStyle, background: '#33aa55', color: '#fff' }}
              aria-label="Springen"
            >↑</button>
          </div>
        </div>
      )}
    </div>
  );
}

const toolbarBtnStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  minWidth: 36,
  padding: 0,
  fontSize: 18,
  background: '#1a0d2e',
  color: '#ffe066',
  border: '2px solid #ffe066',
  borderRadius: 6,
  cursor: 'pointer',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};

const pauseBtnStyle: React.CSSProperties = {
  fontFamily: '"Press Start 2P", "Courier New", monospace',
  fontSize: 14,
  padding: '10px 20px',
  background: '#334466',
  color: '#fff',
  border: '3px solid #ffe066',
  cursor: 'pointer',
  letterSpacing: 1,
  minWidth: 180,
};

const touchBtnStyle: React.CSSProperties = {
  width: 72,
  height: 72,
  fontSize: 26,
  background: '#1a0d2e',
  color: '#ffe066',
  border: '3px solid #ffe066',
  borderRadius: 8,
  cursor: 'pointer',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  touchAction: 'manipulation',
};
