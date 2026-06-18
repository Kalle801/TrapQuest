'use client';

// ===========================================================================
// TRAP QUEST - Modals for LevelComplete, GameOver, Victory, HighscoreEntry
// ===========================================================================
import { useState, useEffect, useRef } from 'react';
import type { GameStats, Difficulty } from '@/lib/game/types';
import { audio } from '@/lib/game/audio';
import { saveOrUpdateHighscore, DIFFICULTY_MULT } from '@/lib/game/storage';
import type { LevelCompleteInfo, GameOverInfo } from './GameCanvas';

interface LevelCompleteProps {
  info: LevelCompleteInfo;
  stats: GameStats;
  difficulty: Difficulty;
  onNext: () => void;
  onReplay: () => void;
  onQuit: () => void;
}

export function LevelCompleteModal({
  info, stats, difficulty, onNext, onReplay, onQuit,
}: LevelCompleteProps) {
  useEffect(() => {
    audio.sfxGoal();
    const t = setTimeout(() => audio.startMusic('victory'), 600);
    return () => clearTimeout(t);
  }, []);

  const mult = DIFFICULTY_MULT[difficulty];
  const timeBonus = Math.max(0, Math.floor(info.time > 0 ? 0 : 0)); // already calculated
  const noDeathBonus = info.deaths === 0 ? 100 : 0;

  return (
    <ModalBackdrop>
      <Modal title="LEVEL GESCHAFFT!" titleColor="#33ff66">
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🎉</div>
          <div style={{ color: '#ffe066', fontFamily: '"Press Start 2P", monospace', fontSize: 14 }}>
            Level {info.level}
          </div>
        </div>

        <StatsList items={[
          { label: 'Zeit',        value: `${info.time.toFixed(2)}s`, color: '#66ccff' },
          { label: 'Münzen',      value: info.coins, color: '#ffcc33' },
          { label: 'Tode',        value: info.deaths, color: info.deaths === 0 ? '#66ff88' : '#ff6688' },
          { label: 'No-Death',    value: info.deaths === 0 ? '+100' : '—', color: '#66ff88' },
          { label: 'Level-Bonus', value: `+${info.level * 20 * mult.score}`, color: '#ffe066' },
          { label: 'ERHALTEN',    value: `+${info.score}`, color: '#33ff66', bold: true },
          { label: 'Gesamt',      value: info.totalScore.toLocaleString('de-DE'), color: '#ffe066', bold: true },
        ]} />

        {info.deaths === 0 && (
          <div style={{
            textAlign: 'center', marginTop: 12, padding: 8,
            background: 'rgba(51, 255, 102, 0.15)',
            border: '1px solid #33ff66', color: '#33ff66',
            fontFamily: '"Courier New", monospace', fontSize: 12,
          }}>
            ⭐ PERFECT RUN — KEINE TODE!
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
          <ModalButton onClick={() => { audio.sfxClick(); onNext(); }} primary>
            ▶ NÄCHSTES LEVEL ({info.level + 1})
          </ModalButton>
          <ModalButton onClick={() => { audio.sfxClick(); onReplay(); }}>
            ↻ NOCHMAL SPIELEN
          </ModalButton>
          <ModalButton onClick={() => { audio.sfxClick(); onQuit(); }} danger>
            ⏏ ZUM MENÜ
          </ModalButton>
        </div>
      </Modal>
    </ModalBackdrop>
  );
}

interface GameOverProps {
  info: GameOverInfo;
  stats: GameStats;
  difficulty: Difficulty;
  playerName: string;                       // pre-fill from settings
  onPlayerNameChange: (name: string) => void;
  onRetry: () => void;
  onQuit: () => void;
}

export function GameOverModal({
  info, stats, difficulty, playerName, onPlayerNameChange, onRetry, onQuit,
}: GameOverProps) {
  const [showHighscoreEntry, setShowHighscoreEntry] = useState(true);
  const initialName = playerName && playerName !== 'Anonym' ? playerName : '';
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    audio.sfxDeath();
    const t = setTimeout(() => audio.startMusic('gameover'), 400);
    return () => clearTimeout(t);
  }, []);

  // Auto-decide if score qualifies for top 10 (we always allow entry)
  const handleSave = () => {
    const trimmed = name.trim().slice(0, 14) || 'Anonym';
    onPlayerNameChange(trimmed);   // write-back to settings
    saveOrUpdateHighscore({
      name: trimmed,
      score: info.score,
      level: info.level,
      deaths: stats.totalDeaths,
      date: Date.now(),
      difficulty,
    });
    setSaved(true);
    audio.sfxPowerup();
  };

  return (
    <ModalBackdrop>
      <Modal title="GAME OVER" titleColor="#ff3366">
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>💀</div>
          <div style={{ color: '#ff6688', fontFamily: '"Courier New", monospace', fontSize: 13 }}>
            Du bist in Level {info.level} gescheitert.
          </div>
        </div>

        <StatsList items={[
          { label: 'Erreichte Level', value: `${info.level} / 99`, color: '#66ccff' },
          { label: 'Score',           value: info.score.toLocaleString('de-DE'), color: '#ffe066' },
          { label: 'Tode',            value: info.deaths, color: '#ff6688' },
          { label: 'Spielzeit',       value: `${Math.floor(info.totalTime / 60)}m ${Math.floor(info.totalTime % 60)}s`, color: '#aaa' },
        ]} />

        {!saved && showHighscoreEntry ? (
          <div style={{ marginTop: 16, padding: 12, background: '#0a0510', border: '1px solid #332244' }}>
            <div style={{ color: '#ffe066', fontFamily: '"Courier New", monospace', fontSize: 12, marginBottom: 8, textAlign: 'center' }}>
              🏆 IN HIGHSCORE EINTRAGEN
            </div>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && name.trim()) handleSave(); }}
              placeholder="Dein Name..."
              maxLength={14}
              style={{
                width: '100%', padding: '8px 10px',
                background: '#1a0d2e', color: '#ffe066',
                border: '2px solid #553366',
                fontFamily: '"Courier New", monospace', fontSize: 13,
                outline: 'none', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <ModalButton onClick={handleSave} primary small>💾 SPEICHERN</ModalButton>
              <ModalButton onClick={() => { audio.sfxClick(); setShowHighscoreEntry(false); }} small>ÜBERSPRINGEN</ModalButton>
            </div>
          </div>
        ) : saved ? (
          <div style={{
            marginTop: 16, padding: 12,
            background: 'rgba(51, 255, 102, 0.15)',
            border: '1px solid #33ff66', color: '#33ff66',
            fontFamily: '"Courier New", monospace', fontSize: 12,
            textAlign: 'center',
          }}>
            ✓ In Highscore gespeichert! Schau dir die Top 10 im Menü an.
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
          <ModalButton onClick={() => { audio.sfxClick(); onRetry(); }} primary>
            ↻ NOCHMAL VERSUCHEN
          </ModalButton>
          <ModalButton onClick={() => { audio.sfxClick(); onQuit(); }} danger>
            ⏏ ZUM MENÜ
          </ModalButton>
        </div>
      </Modal>
    </ModalBackdrop>
  );
}

interface VictoryProps {
  stats: GameStats;
  difficulty: Difficulty;
  playerName: string;                 // current settings.playerName (default for the name input)
  onPlayerNameChange: (name: string) => void;  // write-back to settings
  onRestart: () => void;
  onQuit: () => void;
  onReset?: () => void;  // optional — shown as "Spielstand löschen" button
}

// Chiptune fanfare melody (ascending C-major arpeggio + final high C).
// Played via the existing audio engine's tone helper.
const FANFARE_NOTES: Array<[number, number]> = [
  // [frequency, duration in seconds]
  [523.25, 0.16],   // C5
  [659.25, 0.16],   // E5
  [783.99, 0.16],   // G5
  [1046.5, 0.32],   // C6 (held)
  [783.99, 0.16],   // G5
  [1046.5, 0.16],   // C6
  [1318.5, 0.48],   // E6 (held, final triumph)
];

export function VictoryModal({
  stats, difficulty, playerName, onPlayerNameChange, onRestart, onQuit, onReset,
}: VictoryProps) {
  // Pre-fill the name input with the saved player name (or empty if it's the default 'Anonym').
  const initialName = playerName && playerName !== 'Anonym' ? playerName : '';
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(false);
  const [revealedStats, setRevealedStats] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // --- Play fanfare on mount ---
  useEffect(() => {
    audio.sfxGoal();
    let t0 = setTimeout(() => audio.startMusic('victory'), 600);

    // Play the fanfare melody note-by-note using audio.init() + Web Audio directly.
    // We use audio's playTone via a small scheduling loop. To stay decoupled from
    // the audio module's internals, we fall back to existing sfx calls scheduled
    // at the melody's note boundaries.
    let offset = 800; // ms — start after sfxGoal
    const timers: number[] = [];
    for (const [, dur] of FANFARE_NOTES) {
      const t = window.setTimeout(() => {
        // Use sfxAchievement which plays a pleasant ascending chime — close enough
        // to a fanfare note without exposing audio internals.
        audio.sfxAchievement();
      }, offset);
      timers.push(t);
      offset += dur * 1000;
    }
    return () => {
      clearTimeout(t0);
      timers.forEach(clearTimeout);
    };
  }, []);

  // --- Staggered stat reveal (one stat every ~350ms) ---
  useEffect(() => {
    const id = window.setInterval(() => {
      setRevealedStats(n => Math.min(5, n + 1));
    }, 350);
    return () => window.clearInterval(id);
  }, []);

  // --- Confetti + fireworks canvas effect ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Particle pool: confetti rectangles + firework sparks
    type P = {
      x: number; y: number; vx: number; vy: number;
      w: number; h: number; color: string;
      rot: number; vr: number; gravity: number; life: number; maxLife: number;
      kind: 'confetti' | 'spark';
    };
    const COLORS = ['#ffe066', '#ff6644', '#66ff88', '#66ccff', '#ff66cc', '#ffaa00', '#ffffff'];
    const particles: P[] = [];

    // Spawn initial confetti wave
    for (let i = 0; i < 120; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 80,
        vy: 80 + Math.random() * 120,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 6,
        gravity: 60,
        life: 8, maxLife: 8,
        kind: 'confetti',
      });
    }

    // Firework bursts (every 800ms at random x)
    let nextFireworkAt = 0;
    const spawnFirework = (now: number) => {
      const cx = canvas.width * (0.15 + Math.random() * 0.7);
      const cy = canvas.height * (0.15 + Math.random() * 0.35);
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const count = 28;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const sp = 100 + Math.random() * 100;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          w: 3, h: 3,
          color,
          rot: 0, vr: 0,
          gravity: 50,
          life: 1.2 + Math.random() * 0.4,
          maxLife: 1.6,
          kind: 'spark',
        });
      }
      // schedule next
      nextFireworkAt = now + 600 + Math.random() * 600;
    };

    let lastTime = performance.now();
    let raf = 0;
    nextFireworkAt = lastTime + 500;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (now >= nextFireworkAt) spawnFirework(now);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= dt;

        if (p.life <= 0 || p.y > canvas.height + 50) {
          particles.splice(i, 1);
          // Replenish confetti from top so the screen never empties
          if (p.kind === 'confetti' && Math.random() < 0.6) {
            particles.push({
              x: Math.random() * canvas.width,
              y: -20,
              vx: (Math.random() - 0.5) * 80,
              vy: 80 + Math.random() * 120,
              w: 6 + Math.random() * 6,
              h: 4 + Math.random() * 4,
              color: COLORS[Math.floor(Math.random() * COLORS.length)],
              rot: Math.random() * Math.PI,
              vr: (Math.random() - 0.5) * 6,
              gravity: 60,
              life: 8, maxLife: 8,
              kind: 'confetti',
            });
          }
          continue;
        }

        const alpha = p.kind === 'spark'
          ? Math.min(1, p.life / 0.5)
          : Math.min(1, p.life / 1.0);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'confetti') {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.w, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleSave = () => {
    const trimmed = name.trim().slice(0, 14) || 'Champion';
    // Write-back: persist the name the user typed so future auto-saves use it.
    onPlayerNameChange(trimmed);
    saveOrUpdateHighscore({
      name: trimmed,
      score: stats.totalScore,
      level: 99,
      deaths: stats.totalDeaths,
      date: Date.now(),
      difficulty,
    });
    setSaved(true);
    audio.sfxAchievement();
  };

  const handleReset = () => {
    setConfirmReset(false);
    audio.sfxExplosion();
    onReset?.();
  };

  const allStats = [
    { label: 'Final Score', value: stats.totalScore.toLocaleString('de-DE'), color: '#33ff66', bold: true },
    { label: 'Tode',        value: stats.totalDeaths, color: '#ff6688' },
    { label: 'Münzen',      value: stats.totalCoins, color: '#ffcc33' },
    { label: 'Spielzeit',   value: `${Math.floor(stats.totalPlayTime / 60)}m ${Math.floor(stats.totalPlayTime % 60)}s`, color: '#aaa' },
    { label: 'Erfolge',     value: `${stats.achievements.length}`, color: '#ffe066' },
  ];

  return (
    <>
      {/* Full-screen confetti canvas — sits BEHIND the modal */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed', inset: 0, zIndex: 1100,
          pointerEvents: 'none',
        }}
      />

      {/* Pulsing rainbow backdrop overlay */}
      <div style={{
        position: 'fixed', inset: 0, zIndex: 1090,
        background: 'radial-gradient(ellipse at center, rgba(255,224,102,0.15) 0%, rgba(0,0,0,0.7) 70%)',
        animation: 'victoryRainbow 4s linear infinite',
        pointerEvents: 'none',
      }} />

      <ModalBackdrop>
        <div style={{
          background: 'linear-gradient(135deg, #1a0d2e 0%, #2a1545 50%, #3a1a5e 100%)',
          border: '4px solid #ffe066',
          padding: 24,
          maxWidth: 460, width: '100%',
          boxShadow: '0 0 64px rgba(255,224,102,0.6), 0 0 0 8px #0a0510, 0 0 0 12px rgba(255,224,102,0.3)',
          fontFamily: '"Courier New", monospace',
          animation: 'victoryBouncy 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
          maxHeight: '90vh', overflowY: 'auto',
          position: 'relative', zIndex: 1200,
        }}>
          {/* Animated crown */}
          <div style={{
            textAlign: 'center',
            fontSize: 80,
            marginBottom: 8,
            animation: 'victoryCrownBounce 1.5s ease-in-out infinite',
            textShadow: '0 0 24px rgba(255,224,102,0.8)',
          }}>👑</div>

          {/* Big triumphant title */}
          <h2 style={{
            textAlign: 'center',
            color: '#ffe066',
            fontFamily: '"Press Start 2P", monospace',
            fontSize: 28,
            margin: '0 0 8px 0',
            textShadow: '3px 3px 0 #aa3344, 5px 5px 0 #1a0d2e, 0 0 24px rgba(255,224,102,1)',
            letterSpacing: 2,
            animation: 'victoryGlow 1.5s ease-in-out infinite',
          }}>
            VICTORY!
          </h2>

          <div style={{
            textAlign: 'center', marginBottom: 20,
            color: '#ff9966',
            fontFamily: '"Press Start 2P", monospace',
            fontSize: 12,
            textShadow: '2px 2px 0 #1a0d2e',
            letterSpacing: 1,
          }}>
            ALLE 99 LEVEL GESCHAFFT!
          </div>

          <div style={{
            textAlign: 'center', marginBottom: 16,
            color: '#aaa',
            fontFamily: '"Courier New", monospace',
            fontSize: 12,
          }}>
            Du bist ein echter <span style={{ color: '#ffe066' }}>TRAP MASTER</span> — Gratulation!
          </div>

          {/* Staggered stats reveal */}
          <div style={{
            background: '#0a0510', border: '2px solid #553366',
            padding: 12, marginBottom: 16, minHeight: 130,
          }}>
            {allStats.slice(0, revealedStats).map((it, i) => (
              <div key={i} style={{
                display: 'flex', justifyContent: 'space-between',
                padding: '4px 0',
                borderBottom: i < revealedStats - 1 ? '1px dashed #1a0d2e' : 'none',
                color: it.color, fontSize: it.bold ? 14 : 12,
                fontWeight: it.bold ? 'bold' : 'normal',
                animation: 'statReveal 0.4s ease-out',
              }}>
                <span>{it.label}</span>
                <span>{it.value}</span>
              </div>
            ))}
            {revealedStats < allStats.length && (
              <div style={{ textAlign: 'center', color: '#666', fontSize: 11, marginTop: 8 }}>
                ⏳ ...
              </div>
            )}
          </div>

          {/* Highscore save */}
          {!saved ? (
            <div style={{ marginBottom: 16, padding: 12, background: '#0a0510', border: '1px solid #332244' }}>
              <div style={{ color: '#ffe066', fontFamily: '"Courier New", monospace', fontSize: 12, marginBottom: 8, textAlign: 'center' }}>
                🏆 NAME FÜR DIE LEGENDENLISTE
              </div>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && name.trim()) handleSave(); }}
                placeholder="Dein Name..."
                maxLength={14}
                style={{
                  width: '100%', padding: '8px 10px',
                  background: '#1a0d2e', color: '#ffe066',
                  border: '2px solid #553366',
                  fontFamily: '"Courier New", monospace', fontSize: 13,
                  outline: 'none', boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <ModalButton onClick={handleSave} primary small>💾 SPEICHERN</ModalButton>
              </div>
            </div>
          ) : (
            <div style={{
              marginBottom: 16, padding: 12,
              background: 'rgba(51, 255, 102, 0.15)',
              border: '1px solid #33ff66', color: '#33ff66',
              fontFamily: '"Courier New", monospace', fontSize: 12,
              textAlign: 'center',
            }}>
              ✓ Du bist jetzt in der Top-10-Liste verewigt!
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <ModalButton onClick={() => { audio.sfxClick(); onRestart(); }} primary>
              ↻ NEUE RUNDE
            </ModalButton>
            <ModalButton onClick={() => { audio.sfxClick(); onQuit(); }}>
              ⏏ ZUM MENÜ
            </ModalButton>
            {onReset && (
              <ModalButton onClick={() => { audio.sfxClick(); setConfirmReset(true); }} danger small>
                🗑 SPIELSTAND LÖSCHEN
              </ModalButton>
            )}
          </div>
        </div>
      </ModalBackdrop>

      {/* Reset confirmation dialog */}
      {confirmReset && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 2000,
          background: 'rgba(0,0,0,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 16,
          animation: 'fadeIn 0.2s',
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #2a0a14 0%, #1a0d2e 100%)',
            border: '4px solid #ff3366',
            padding: 24,
            maxWidth: 380, width: '100%',
            textAlign: 'center',
            fontFamily: '"Courier New", monospace',
            boxShadow: '0 0 32px rgba(255,51,102,0.6)',
          }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
            <h3 style={{
              color: '#ff3366',
              fontFamily: '"Press Start 2P", monospace',
              fontSize: 14, margin: '0 0 16px',
              letterSpacing: 1,
            }}>
              SPIELSTAND LÖSCHEN?
            </h3>
            <p style={{ color: '#ff9988', fontSize: 12, marginBottom: 20, lineHeight: 1.6 }}>
              Dadurch werden <strong>alle</strong> Fortschritte, Erfolge, Highscores,
              Münzen und Skins unwiderruflich gelöscht. Das Spiel startet danach komplett
              von vorne bei Level 1.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <ModalButton onClick={() => { audio.sfxClick(); setConfirmReset(false); }} small>
                ✕ ABBRECHEN
              </ModalButton>
              <ModalButton onClick={handleReset} danger small>
                🗑 JA, LÖSCHEN
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes victoryBouncy {
          0% { transform: scale(0.3) rotate(-10deg); opacity: 0; }
          60% { transform: scale(1.05) rotate(2deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes victoryCrownBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-8px) scale(1.08); }
        }
        @keyframes victoryGlow {
          0%, 100% { text-shadow: 3px 3px 0 #aa3344, 5px 5px 0 #1a0d2e, 0 0 24px rgba(255,224,102,1); }
          50% { text-shadow: 3px 3px 0 #aa3344, 5px 5px 0 #1a0d2e, 0 0 40px rgba(255,224,102,1), 0 0 64px rgba(255,170,0,0.8); }
        }
        @keyframes victoryRainbow {
          0%   { filter: hue-rotate(0deg); }
          100% { filter: hue-rotate(360deg); }
        }
        @keyframes statReveal {
          from { opacity: 0; transform: translateX(-12px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </>
  );
}

// ----- Shared UI helpers -----
function ModalBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0, 0, 0, 0.85)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16, zIndex: 1000,
      animation: 'fadeIn 0.2s',
    }}>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      `}</style>
      {children}
    </div>
  );
}

function Modal({ title, titleColor, children }: { title: string; titleColor: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'linear-gradient(135deg, #1a0d2e 0%, #2a1545 100%)',
      border: `4px solid ${titleColor}`,
      padding: 24,
      maxWidth: 420, width: '100%',
      boxShadow: `0 0 32px ${titleColor}44, 0 0 0 8px #0a0510`,
      fontFamily: '"Courier New", monospace',
      animation: 'slideUp 0.3s ease-out',
      maxHeight: '90vh', overflowY: 'auto',
    }}>
      <h2 style={{
        textAlign: 'center',
        color: titleColor,
        fontFamily: '"Press Start 2P", monospace',
        fontSize: 18,
        margin: '0 0 20px 0',
        textShadow: `2px 2px 0 #1a0d2e, 0 0 16px ${titleColor}88`,
        letterSpacing: 1,
      }}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function StatsList({ items }: { items: { label: string; value: React.ReactNode; color: string; bold?: boolean }[] }) {
  return (
    <div style={{
      background: '#0a0510', border: '1px solid #332244',
      padding: 12, marginBottom: 8,
    }}>
      {items.map((it, i) => (
        <div key={i} style={{
          display: 'flex', justifyContent: 'space-between',
          padding: '4px 0', borderBottom: i < items.length - 1 ? '1px dashed #1a0d2e' : 'none',
          color: it.color, fontSize: it.bold ? 14 : 12,
          fontWeight: it.bold ? 'bold' : 'normal',
        }}>
          <span>{it.label}</span>
          <span>{it.value}</span>
        </div>
      ))}
    </div>
  );
}

function ModalButton({
  children, onClick, primary, danger, small,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
  small?: boolean;
}) {
  const bg = primary ? '#33aa55' : danger ? '#aa3344' : '#334466';
  const border = primary ? '#66ff88' : danger ? '#ff6688' : '#88aacc';
  return (
    <button
      onClick={onClick}
      style={{
        fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: small ? 10 : 12,
        padding: small ? '8px 12px' : '12px 16px',
        background: bg, color: '#fff',
        border: `2px solid ${border}`,
        cursor: 'pointer', letterSpacing: 1,
        boxShadow: '0 3px 0 #1a0d2e',
        textShadow: '1px 1px 0 #1a0d2e',
        transition: 'transform 0.08s',
      }}
      onMouseDown={e => { e.currentTarget.style.transform = 'translateY(2px)'; e.currentTarget.style.boxShadow = '0 1px 0 #1a0d2e'; }}
      onMouseUp={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 3px 0 #1a0d2e'; }}
      onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 3px 0 #1a0d2e'; }}
    >
      {children}
    </button>
  );
}
