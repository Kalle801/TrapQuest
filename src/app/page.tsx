'use client';

// ===========================================================================
// TRAP QUEST - Main page (state machine for all screens)
// ===========================================================================
import { useState, useEffect, useCallback, useRef } from 'react';
import type { GameStats, GameSettings, GamePhase, Difficulty } from '@/lib/game/types';
import {
  loadStats, saveStats, loadSettings, saveSettings,
  saveUnlockedAchievements, loadProgress,
  resetAllProgress, restoreFromSteamCloud,
  saveOrUpdateHighscore,
  DEFAULT_STATS, DEFAULT_SETTINGS,
} from '@/lib/game/storage';
import { audio } from '@/lib/game/audio';
import { TOTAL_LEVELS } from '@/lib/game/levels';
import { ACHIEVEMENTS } from '@/lib/game/achievements';
import { initSteamIntegration, unlockSteamAchievement } from '@/lib/steam/bridge';
import GameCanvas, {
  type LevelCompleteInfo, type GameOverInfo,
} from '@/components/game/GameCanvas';
import MainMenu from '@/components/game/MainMenu';
import Dashboard from '@/components/game/Dashboard';
import Highscores from '@/components/game/Highscores';
import LevelSelect from '@/components/game/LevelSelect';
import SettingsView from '@/components/game/Settings';
import HowToPlay from '@/components/game/HowToPlay';
import AchievementsView from '@/components/game/Achievements';
import Shop from '@/components/game/Shop';
import {
  LevelCompleteModal, GameOverModal, VictoryModal,
} from '@/components/game/Modals';

export default function Home() {
  const [phase, setPhase] = useState<GamePhase>('menu');
  // Start with defaults (SSR-safe); hydrate from localStorage in useEffect.
  const [stats, setStats] = useState<GameStats>(DEFAULT_STATS);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [startLevel, setStartLevel] = useState(0);
  const [levelCompleteInfo, setLevelCompleteInfo] = useState<LevelCompleteInfo | null>(null);
  const [gameOverInfo, setGameOverInfo] = useState<GameOverInfo | null>(null);
  const [showVictory, setShowVictory] = useState(false);
  const [toast, setToast] = useState<{ msg: string; icon: string } | null>(null);
  const [highscoreRefresh, setHighscoreRefresh] = useState(0);

  // Hydrate from localStorage on mount (client-only)
  useEffect(() => {
    (async () => {
      // 1) Init Steam (primes availability caches, logs status — no-op in browser)
      await initSteamIntegration();
      // 2) Pull latest save data from Steam Cloud BEFORE loading local stats.
      //    If cloud has newer data, it overwrites localStorage; otherwise no-op.
      await restoreFromSteamCloud();
      // 3) Now load localStorage (which may have been just updated from cloud)
      setStats(loadStats());
      setSettings(loadSettings());
    })();
  }, []);

  // Keep stats/settings persisted
  useEffect(() => { saveStats(stats); }, [stats]);
  useEffect(() => { saveSettings(settings); }, [settings]);

  // Toast auto-hide
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // Stats update helper (merge)
  const onStatsUpdate = useCallback((patch: Partial<GameStats>) => {
    setStats(prev => ({ ...prev, ...patch }));
  }, []);

  // Settings update helper (merge) — used by modals to write back the player name
  const onSettingsUpdate = useCallback((patch: Partial<GameSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  // Achievement unlock helper
  const onAchievement = useCallback((id: string) => {
    setStats(prev => {
      if (prev.achievements.includes(id)) return prev;
      const ach = ACHIEVEMENTS.find(a => a.id === id);
      if (ach) {
        setToast({ msg: `Erfolg: ${ach.name}`, icon: ach.icon });
        audio.sfxAchievement();
      }
      const next = { ...prev, achievements: [...prev.achievements, id] };
      saveUnlockedAchievements(next.achievements);
      // Also unlock on Steam (no-op outside Tauri/Steam).
      void unlockSteamAchievement(id);
      return next;
    });
  }, []);

  // Periodically update play time while in game
  const playTimeRef = useRef<number>(0);
  useEffect(() => {
    if (phase !== 'play') return;
    const interval = setInterval(() => {
      playTimeRef.current += 1;
      setStats(prev => ({ ...prev, totalPlayTime: prev.totalPlayTime + 1 }));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // Game phase transitions
  const handlePlay = () => {
    setStartLevel(loadProgress() - 1);
    setStats(prev => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    setPhase('play');
  };

  const handlePlayLevel = (idx: number) => {
    setStartLevel(idx);
    setStats(prev => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    setPhase('play');
  };

  const handleLevelComplete = (info: LevelCompleteInfo) => {
    setLevelCompleteInfo(info);
    setPhase('levelComplete');

    // Auto-save (or update) the player's highscore entry on every level
    // completion. We dedupe by player name — if the new score is higher than
    // the existing entry for this name, we replace it; otherwise we keep the
    // existing best. This way the Top 10 list always reflects the player's
    // current best score after each level.
    const name = (settings.playerName || '').trim().slice(0, 14) || 'Anonym';
    saveOrUpdateHighscore({
      name,
      score: info.totalScore,
      level: info.level,
      deaths: stats.totalDeaths,
      date: Date.now(),
      difficulty: settings.difficulty,
    });
    // Bump refreshKey so the Highscores view reloads from storage next time
    // it mounts.
    setHighscoreRefresh(v => v + 1);
  };

  const handleNextLevel = () => {
    if (!levelCompleteInfo) return;
    const next = Math.min(TOTAL_LEVELS - 1, levelCompleteInfo.level);
    setStartLevel(next);
    setLevelCompleteInfo(null);
    setPhase('play');
  };

  const handleReplayLevel = () => {
    if (!levelCompleteInfo) return;
    setStartLevel(levelCompleteInfo.level - 1);
    setLevelCompleteInfo(null);
    setPhase('play');
  };

  const handleGameOver = (info: GameOverInfo) => {
    setGameOverInfo(info);
    setHighscoreRefresh(v => v + 1);
    setPhase('gameOver');
  };

  const handleRetry = () => {
    setStartLevel(0);
    setStats(prev => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    setGameOverInfo(null);
    setPhase('play');
  };

  const handleVictory = () => {
    setShowVictory(true);
    setHighscoreRefresh(v => v + 1);

    // On Level 99 completion, onLevelComplete is NOT called (the engine goes
    // straight to onVictory). Save the final cumulative score here too so
    // the Top 10 reflects the victory score.
    const name = (settings.playerName || '').trim().slice(0, 14) || 'Champion';
    saveOrUpdateHighscore({
      name,
      score: stats.totalScore,
      level: 99,
      deaths: stats.totalDeaths,
      date: Date.now(),
      difficulty: settings.difficulty,
    });
  };

  const handleVictoryRestart = () => {
    setShowVictory(false);
    setStartLevel(0);
    setStats(prev => ({ ...prev, gamesPlayed: prev.gamesPlayed + 1 }));
    setPhase('play');
  };

  const handleQuitToMenu = () => {
    audio.startMusic('menu');
    setLevelCompleteInfo(null);
    setGameOverInfo(null);
    setShowVictory(false);
    setPhase('menu');
  };

  // Full reset — wipes localStorage and reinitialises all state to defaults.
  // Used by the victory screen's "Spielstand löschen" button and by the
  // Settings view's reset button.
  const handleResetProgress = () => {
    resetAllProgress();
    setStats({ ...DEFAULT_STATS });
    setSettings({ ...DEFAULT_SETTINGS });
    setStartLevel(0);
    setLevelCompleteInfo(null);
    setGameOverInfo(null);
    setShowVictory(false);
    audio.stopMusic();
    // Brief delay so the explosion sfx plays before menu music restarts
    setTimeout(() => {
      audio.startMusic('menu');
      setPhase('menu');
    }, 400);
  };

  // Drop-back handler — hunter caught player, drop 1 level back
  const handleDropBack = useCallback((fromLevel: number, toLevel: number) => {
    setToast({
      msg: `Jäger hat dich! ${fromLevel} → ${toLevel}`,
      icon: '🔴',
    });
  }, []);

  // ---- Render ----
  if (phase === 'play') {
    return (
      <>
        <GameCanvas
          key={startLevel}   // forces remount when startLevel changes (e.g. on victory restart)
          startLevel={startLevel}
          settings={settings}
          stats={stats}
          onStatsUpdate={onStatsUpdate}
          onAchievement={onAchievement}
          onExit={handleQuitToMenu}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
          onVictory={handleVictory}
          onDropBack={handleDropBack}
        />
        {showVictory && (
          <VictoryModal
            stats={stats}
            difficulty={settings.difficulty}
            playerName={settings.playerName}
            onPlayerNameChange={(n) => onSettingsUpdate({ playerName: n })}
            onRestart={handleVictoryRestart}
            onQuit={handleQuitToMenu}
            onReset={handleResetProgress}
          />
        )}
        <Toast toast={toast} />
      </>
    );
  }

  return (
    <>
      {phase === 'menu' && (
        <MainMenu
          onPlay={handlePlay}
          onLevelSelect={() => setPhase('levelSelect')}
          onDashboard={() => setPhase('dashboard')}
          onHighscores={() => setPhase('highscores')}
          onSettings={() => setPhase('settings')}
          onHowToPlay={() => setPhase('howToPlay')}
          onAchievements={() => setPhase('achievements')}
          onShop={() => setPhase('shop')}
          musicOn={settings.musicOn}
          coinBalance={stats.coinBalance}
          onResetProgress={handleResetProgress}
        />
      )}
      {phase === 'levelSelect' && (
        <LevelSelect
          stats={stats}
          onPlay={handlePlayLevel}
          onBack={() => setPhase('menu')}
        />
      )}
      {phase === 'shop' && (
        <Shop
          stats={stats}
          onStatsUpdate={onStatsUpdate}
          onAchievement={onAchievement}
          onBack={() => setPhase('menu')}
        />
      )}
      {phase === 'dashboard' && (
        <Dashboard stats={stats} onBack={() => setPhase('menu')} />
      )}
      {phase === 'highscores' && (
        <Highscores
          onBack={() => setPhase('menu')}
          refreshKey={highscoreRefresh}
        />
      )}
      {phase === 'settings' && (
        <SettingsView
          settings={settings}
          onChange={setSettings}
          onBack={() => setPhase('menu')}
          onResetProgress={handleResetProgress}
        />
      )}
      {phase === 'howToPlay' && (
        <HowToPlay onBack={() => setPhase('menu')} />
      )}
      {phase === 'achievements' && (
        <AchievementsView stats={stats} onBack={() => setPhase('menu')} />
      )}

      {/* Modals */}
      {phase === 'levelComplete' && levelCompleteInfo && (
        <LevelCompleteModal
          info={levelCompleteInfo}
          stats={stats}
          difficulty={settings.difficulty}
          onNext={handleNextLevel}
          onReplay={handleReplayLevel}
          onQuit={handleQuitToMenu}
        />
      )}
      {phase === 'gameOver' && gameOverInfo && (
        <GameOverModal
          info={gameOverInfo}
          stats={stats}
          difficulty={settings.difficulty}
          playerName={settings.playerName}
          onPlayerNameChange={(n) => onSettingsUpdate({ playerName: n })}
          onRetry={handleRetry}
          onQuit={handleQuitToMenu}
        />
      )}
      {showVictory && (
        <VictoryModal
          stats={stats}
          difficulty={settings.difficulty}
          playerName={settings.playerName}
          onPlayerNameChange={(n) => onSettingsUpdate({ playerName: n })}
          onRestart={handleVictoryRestart}
          onQuit={handleQuitToMenu}
          onReset={handleResetProgress}
        />
      )}

      <Toast toast={toast} />
    </>
  );
}

function Toast({ toast }: { toast: { msg: string; icon: string } | null }) {
  if (!toast) return null;
  return (
    <div style={{
      position: 'fixed',
      top: 16, left: '50%',
      transform: 'translateX(-50%)',
      background: 'linear-gradient(90deg, #1a0d2e 0%, #2a1545 100%)',
      border: '2px solid #ffe066',
      color: '#ffe066',
      padding: '10px 18px',
      fontFamily: '"Courier New", monospace',
      fontSize: 13,
      boxShadow: '0 4px 12px rgba(0,0,0,0.6), 0 0 16px rgba(255,224,102,0.3)',
      zIndex: 2000,
      animation: 'toastIn 0.3s ease-out',
      display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <span style={{ fontSize: 20 }}>{toast.icon}</span>
      <span>{toast.msg}</span>
      <style>{`
        @keyframes toastIn { from { opacity: 0; transform: translate(-50%, -10px); } to { opacity: 1; transform: translate(-50%, 0); } }
      `}</style>
    </div>
  );
}
