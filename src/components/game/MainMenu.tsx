'use client';

// ===========================================================================
// TRAP QUEST - Main menu component
// ===========================================================================
import { useState, useEffect } from 'react';
import { audio } from '@/lib/game/audio';
import { loadProgress } from '@/lib/game/storage';

interface Props {
  onPlay: () => void;
  onLevelSelect: () => void;
  onDashboard: () => void;
  onHighscores: () => void;
  onSettings: () => void;
  onHowToPlay: () => void;
  onAchievements: () => void;
  onShop: () => void;
  musicOn: boolean;
  coinBalance: number;
  onResetProgress?: () => void;  // optional — shows "Spielstand löschen" button at bottom of menu
}

export default function MainMenu({
  onPlay, onLevelSelect, onDashboard, onHighscores, onSettings, onHowToPlay, onAchievements,
  onShop, musicOn, coinBalance, onResetProgress,
}: Props) {
  const [progress, setProgress] = useState(1);
  const [showCredits, setShowCredits] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setProgress(loadProgress());
    if (musicOn) audio.startMusic('menu');
  }, [musicOn]);

  const hover = () => audio.sfxHover();
  const click = (fn: () => void) => () => { audio.sfxClick(); fn(); };

  return (
    <div style={containerStyle}>
      {/* Logo / Title */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{
          fontFamily: '"Press Start 2P", "Courier New", monospace',
          fontSize: 'min(48px, 9vw)',
          color: '#ffe066',
          textShadow: '4px 4px 0 #1a0d2e, 8px 8px 0 #aa3344, 0 0 32px rgba(255,224,102,0.6)',
          letterSpacing: 2,
          lineHeight: 1.1,
          animation: 'titlePulse 2.5s ease-in-out infinite',
        }}>
          TRAP QUEST
        </div>
        <div style={{
          fontFamily: '"Courier New", monospace',
          color: '#ff6688',
          fontSize: 'min(14px, 3vw)',
          marginTop: 8,
          letterSpacing: 4,
        }}>
          ★ 99 LEVEL OF PAIN &amp; GLORY ★
        </div>
      </div>

      {/* Decorative pixel character */}
      <div style={{ margin: '12px 0 24px', display: 'flex', justifyContent: 'center' }}>
        <PixelCharacter />
      </div>

      {/* Menu buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 360 }}>
        <MenuButton onClick={click(onPlay)} onMouseEnter={hover} primary>
          ▶ SPIELEN (Level {progress})
        </MenuButton>
        <MenuButton onClick={click(onLevelSelect)} onMouseEnter={hover}>
          🗺 FORTSCHRITT
        </MenuButton>
        <MenuButton onClick={click(onShop)} onMouseEnter={hover}>
          🛒 SKIN SHOP
          <span style={{ color: '#ffcc33', display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
            <svg width="14" height="14" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }}>
              <circle cx="8" cy="8" r="7" fill="#ffcc33" />
              <circle cx="6" cy="6" r="2.5" fill="#ffe680" />
              <rect x="7" y="3" width="2" height="10" fill="#aa7700" />
            </svg>
            {coinBalance}
          </span>
        </MenuButton>
        <MenuButton onClick={click(onDashboard)} onMouseEnter={hover}>
          📊 DASHBOARD
        </MenuButton>
        <MenuButton onClick={click(onHighscores)} onMouseEnter={hover}>
          🏆 TOP 10
        </MenuButton>
        <MenuButton onClick={click(onAchievements)} onMouseEnter={hover}>
          🎖 ERFOLGE
        </MenuButton>
        <MenuButton onClick={click(onHowToPlay)} onMouseEnter={hover}>
          ❓ SO SPIELT MAN
        </MenuButton>
        <MenuButton onClick={click(onSettings)} onMouseEnter={hover}>
          ⚙ EINSTELLUNGEN
        </MenuButton>

        {/* Spielstand löschen — visible directly on the main menu for easy access */}
        {onResetProgress && (
          !confirmReset ? (
            <button
              onClick={click(() => setConfirmReset(true))}
              onMouseEnter={hover}
              className="trap-quest-reset-btn"
              style={{
                marginTop: 8,
                fontFamily: '"Press Start 2P", "Courier New", monospace',
                fontSize: 10,
                padding: '10px 14px',
                background: 'transparent',
                color: '#aa3344',
                border: '2px dashed #661122',
                cursor: 'pointer',
                letterSpacing: 1,
                transition: 'color 0.15s, border-color 0.15s, background 0.15s',
              }}
            >
              🗑 SPIELSTAND LÖSCHEN
            </button>
          ) : (
            <div style={{
              marginTop: 8,
              padding: 12,
              background: 'rgba(170, 51, 68, 0.15)',
              border: '2px solid #ff3366',
              textAlign: 'center',
            }}>
              <div style={{
                color: '#ff9988',
                fontFamily: '"Courier New", monospace',
                fontSize: 11,
                marginBottom: 10,
                lineHeight: 1.5,
              }}>
                ⚠ Wirklich <strong style={{ color: '#ff6688' }}>alle</strong> Fortschritte,
                Erfolge, Highscores, Münzen &amp; Skins löschen?
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={click(() => setConfirmReset(false))}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    background: '#334466', color: '#fff',
                    border: '2px solid #88aacc', cursor: 'pointer',
                    fontFamily: '"Press Start 2P", "Courier New", monospace',
                    fontSize: 9, letterSpacing: 1,
                  }}
                >✕ ABBRECHEN</button>
                <button
                  onClick={() => { audio.sfxExplosion(); setConfirmReset(false); onResetProgress(); }}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    background: '#ff3366', color: '#fff',
                    border: '2px solid #ff9988', cursor: 'pointer',
                    fontFamily: '"Press Start 2P", "Courier New", monospace',
                    fontSize: 9, letterSpacing: 1,
                  }}
                >🗑 JA, LÖSCHEN</button>
              </div>
            </div>
          )
        )}
      </div>

      <div style={{ marginTop: 32, textAlign: 'center', color: '#666', fontFamily: '"Courier New", monospace', fontSize: 11 }}>
        <button
          onClick={() => setShowCredits(!showCredits)}
          style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', textDecoration: 'underline' }}
        >
          {showCredits ? 'verbergen' : 'credits & info'}
        </button>
        {showCredits && (
          <div style={{ marginTop: 12, maxWidth: 600, lineHeight: 1.7 }}>
            <p><strong style={{ color: '#ffe066' }}>TRAP QUEST v1.0</strong> — ein improvisiertes Retro-Spiel inspiriert von Trap Adventure.</p>
            <p>99 procedurally generierte Level, 17 Fallenarten, 9 Power-Ups, Chiptune-Musik, Achievements &amp; mehr.</p>
            <p style={{ color: '#888' }}>Gebaut mit Next.js, TypeScript &amp; der Web Audio API. Kein externes Asset nötig.</p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes titlePulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.03); }
        }
        @keyframes walk {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
        }
        .trap-quest-reset-btn:hover {
          color: #ff6688 !important;
          border-color: #ff6688 !important;
          background: rgba(255, 51, 102, 0.1) !important;
        }
      `}</style>
    </div>
  );
}

function MenuButton({
  children, onClick, onMouseEnter, primary,
}: {
  children: React.ReactNode;
  onClick: () => void;
  onMouseEnter: () => void;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      style={{
        fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: 13,
        padding: '14px 18px',
        background: primary ? 'linear-gradient(90deg, #33aa55 0%, #44cc66 100%)' : '#1a0d2e',
        color: primary ? '#fff' : '#ffe066',
        border: primary ? '3px solid #ffe066' : '3px solid #553366',
        cursor: 'pointer',
        letterSpacing: 1,
        boxShadow: primary ? '0 4px 0 #1a0d2e, 0 0 16px rgba(51,170,85,0.6)' : '0 4px 0 #1a0d2e',
        transition: 'transform 0.08s, box-shadow 0.08s',
        textShadow: '1px 1px 0 #1a0d2e',
      }}
      onMouseDown={(e) => {
        const t = e.currentTarget;
        t.style.transform = 'translateY(2px)';
        t.style.boxShadow = '0 2px 0 #1a0d2e';
      }}
      onMouseUp={(e) => {
        const t = e.currentTarget;
        t.style.transform = '';
        t.style.boxShadow = primary ? '0 4px 0 #1a0d2e, 0 0 16px rgba(51,170,85,0.6)' : '0 4px 0 #1a0d2e';
      }}
      onMouseLeave={(e) => {
        const t = e.currentTarget;
        t.style.transform = '';
        t.style.boxShadow = primary ? '0 4px 0 #1a0d2e, 0 0 16px rgba(51,170,85,0.6)' : '0 4px 0 #1a0d2e';
      }}
    >
      {children}
    </button>
  );
}

function PixelCharacter() {
  // CSS pixel art: a tiny hero character
  return (
    <div style={{
      width: 64, height: 64,
      imageRendering: 'pixelated',
      animation: 'walk 0.6s steps(2) infinite',
    }}>
      <svg viewBox="0 0 16 16" width="64" height="64" style={{ imageRendering: 'pixelated' }}>
        {/* Hat */}
        <rect x="3" y="1" width="10" height="2" fill="#332211" />
        <rect x="2" y="3" width="12" height="1" fill="#332211" />
        {/* Head */}
        <rect x="4" y="4" width="8" height="3" fill="#ffcc99" />
        <rect x="9" y="5" width="1" height="1" fill="#000" />
        {/* Body */}
        <rect x="4" y="7" width="8" height="5" fill="#7CFC00" />
        <rect x="4" y="9" width="8" height="1" fill="#332211" />
        {/* Legs */}
        <rect x="4" y="12" width="3" height="3" fill="#222" />
        <rect x="9" y="12" width="3" height="3" fill="#222" />
        {/* Face accent */}
        <rect x="11" y="5" width="1" height="1" fill="#fff" />
      </svg>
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
