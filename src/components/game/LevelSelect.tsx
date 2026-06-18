'use client';

// ===========================================================================
// TRAP QUEST - FORTSCHRITT (Progress) view
// Replaces the old Level-Select screen. Since the player can no longer die
// and therefore never has to start over, this screen is purely informational:
// it shows how far the player has come, with no ability to click on a level.
// To start playing, the player uses the "SPIELEN" button on the main menu,
// which always starts them at their current progress level.
// ===========================================================================
import { useEffect, useState } from 'react';
import { TOTAL_LEVELS, isBossIndex } from '@/lib/game/levels';
import { loadProgress } from '@/lib/game/storage';
import type { GameStats } from '@/lib/game/types';
import { audio } from '@/lib/game/audio';
import { Header } from './Dashboard';

interface Props {
  stats: GameStats;
  onPlay: (levelIdx: number) => void;
  onBack: () => void;
}

export default function LevelSelect({ stats, onPlay, onBack }: Props) {
  const [unlocked, setUnlocked] = useState(1);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => { setUnlocked(loadProgress()); }, []);

  // The current level is the one the player is currently on (= unlocked count).
  // Clicking "Aktuelles Level spielen" jumps to that level.
  const currentLevelIdx = unlocked - 1;

  // Note: individual level buttons are NOT clickable. Only the "Spielen" button
  // at the bottom starts the player at their current level.
  const handlePlayCurrent = () => {
    audio.sfxClick();
    onPlay(currentLevelIdx);
  };

  return (
    <div style={containerStyle}>
      <Header title="🗺 FORTSCHRITT" onBack={onBack} />

      <div style={{ width: '100%', maxWidth: 720 }}>
        <div style={{
          color: '#aaa', fontFamily: '"Courier New", monospace', fontSize: 12,
          marginBottom: 16, textAlign: 'center', lineHeight: 1.6,
        }}>
          Du kannst nicht mehr sterben — also musst du auch nicht von vorne anfangen.<br />
          Dein aktueller Fortschritt: <span style={{ color: '#ffe066' }}>Level {unlocked} / {TOTAL_LEVELS}</span>
          <br />
          <span style={{ color: '#666', fontSize: 11 }}>
            (Klicke unten auf „Aktuelles Level spielen”, um genau dort weiterzumachen.)
          </span>
        </div>

        {/* Progress map (read-only — no clicking) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))',
          gap: 6,
        }}>
          {Array.from({ length: TOTAL_LEVELS }, (_, i) => {
            const isCompleted = i + 1 < unlocked;     // strictly below current
            const isCurrent = i + 1 === unlocked;     // current level
            const isLocked = i + 1 > unlocked;
            const isHovered = hovered === i;
            const stage = Math.floor(i / 11);
            const isBoss = isBossIndex(i);
            const bestTime = stats.levelBestTime[i];

            return (
              <div
                key={i}
                onMouseEnter={() => { setHovered(i); if (!isLocked) audio.sfxHover(); }}
                onMouseLeave={() => setHovered(null)}
                style={{
                  aspectRatio: '1 / 1',
                  background: isLocked
                    ? '#0a0510'
                    : isCurrent
                      ? '#3a2a1a'
                      : isBoss
                        ? '#3a0808'
                        : `hsl(${(i * 23) % 360}, 40%, ${20 + stage * 2}%)`,
                  color: isLocked
                    ? '#332244'
                    : isCurrent
                      ? '#ffe066'
                      : isBoss
                        ? '#ff6644'
                        : isCompleted
                          ? '#66ff88'
                          : '#aaa',
                  border: isLocked
                    ? '2px solid #1a0d2e'
                    : isCurrent
                      ? '3px solid #ffe066'
                      : isBoss
                        ? `2px solid ${isHovered ? '#ff3344' : '#aa3344'}`
                        : `2px solid ${isHovered ? '#ffe066' : '#553366'}`,
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: 11,
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  position: 'relative',
                  padding: 0,
                  cursor: 'default',
                  transition: 'transform 0.1s',
                  transform: isHovered && !isLocked ? 'scale(1.08)' : 'scale(1)',
                  opacity: isLocked ? 0.5 : 1,
                }}
              >
                <span>{i + 1}</span>
                {isBoss && !isLocked && (
                  <span style={{
                    position: 'absolute', top: 1, left: 2,
                    fontSize: 9,
                  }}>👹</span>
                )}
                {isCurrent && (
                  <span style={{
                    position: 'absolute', top: -6, left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: 8, color: '#ffe066',
                    background: '#1a0d2e', padding: '1px 4px',
                    border: '1px solid #ffe066',
                    whiteSpace: 'nowrap',
                  }}>HIER</span>
                )}
                {isCompleted && (
                  <span style={{
                    position: 'absolute', top: 2, right: 3,
                    fontSize: 8, color: '#66ff88', fontFamily: '"Courier New", monospace',
                  }}>✓</span>
                )}
                {bestTime !== undefined && (
                  <span style={{
                    position: 'absolute', bottom: 1, left: 3,
                    fontSize: 7, color: '#66ff88', fontFamily: '"Courier New", monospace',
                  }}>★</span>
                )}
                {isLocked && (
                  <span style={{ fontSize: 16 }}>🔒</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Info panel for hovered level */}
        {hovered !== null && (
          <div style={{
            marginTop: 16, padding: 12,
            background: '#1a0d2e', border: `2px solid ${isBossIndex(hovered) ? '#ff3344' : '#ffe066'}`,
            fontFamily: '"Courier New", monospace', fontSize: 12,
            color: '#fff', textAlign: 'center',
          }}>
            <div style={{ color: isBossIndex(hovered) ? '#ff6644' : '#ffe066', marginBottom: 4 }}>
              Level {hovered + 1}
              {isBossIndex(hovered) && ` 👹 BOSS (Tier ${Math.floor((hovered + 1) / 10)})`}
              {hovered + 1 === unlocked && ' — AKTUELL'}
              {hovered + 1 < unlocked && ' — ✓ geschafft'}
              {hovered + 1 > unlocked && ' — gesperrt'}
            </div>
            <div style={{ color: '#aaa' }}>
              Beste Zeit: <span style={{ color: '#66ff88' }}>
                {stats.levelBestTime[hovered] !== undefined
                  ? `${stats.levelBestTime[hovered].toFixed(2)}s`
                  : '—'}
              </span>
            </div>
          </div>
        )}

        {/* Play current level button */}
        <div style={{
          marginTop: 20, display: 'flex', justifyContent: 'center',
        }}>
          <button
            onClick={handlePlayCurrent}
            onMouseEnter={() => audio.sfxHover()}
            style={{
              fontFamily: '"Press Start 2P", "Courier New", monospace',
              fontSize: 13,
              padding: '14px 24px',
              background: 'linear-gradient(90deg, #33aa55 0%, #44cc66 100%)',
              color: '#fff',
              border: '3px solid #ffe066',
              cursor: 'pointer',
              letterSpacing: 1,
              boxShadow: '0 4px 0 #1a0d2e, 0 0 16px rgba(51,170,85,0.6)',
              textShadow: '1px 1px 0 #1a0d2e',
            }}
          >
            ▶ AKTUELLES LEVEL SPIELEN (Level {unlocked})
          </button>
        </div>

        <div style={{
          marginTop: 16, padding: 12,
          background: '#1a0d2e', border: '1px solid #332244',
          fontFamily: '"Courier New", monospace', fontSize: 11,
          color: '#888', textAlign: 'center', lineHeight: 1.6,
        }}>
          💡 Tipp: Jede Stage (11 Level) führt neue Fallen-Arten ein.<br />
          <span style={{ color: '#ff6644' }}>👹 Boss-Level</span> alle 10 Level.
          <span style={{ color: '#66ff88' }}> ✓ </span> = geschafft,
          <span style={{ color: '#ffe066' }}> HIER </span> = aktuelles Level,
          <span style={{ color: '#66ff88' }}> ★ </span> = beste Zeit.
        </div>
      </div>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '24px 16px',
  minHeight: '100vh',
  background: 'radial-gradient(ellipse at center, #1a0d2e 0%, #0a0510 100%)',
  fontFamily: '"Press Start 2P", "Courier New", monospace',
};
