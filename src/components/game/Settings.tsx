'use client';

// ===========================================================================
// TRAP QUEST - Settings dialog
// ===========================================================================
import { useState, useEffect } from 'react';
import type { GameSettings } from '@/lib/game/types';
import { audio } from '@/lib/game/audio';
import { Header } from './Dashboard';

interface Props {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
  onBack: () => void;
  onResetProgress?: () => void;  // optional — shows "Spielstand löschen" section
}

const PLAYER_COLORS = [
  { name: 'Grün',   hex: '#7CFC00' },
  { name: 'Rot',    hex: '#ff5555' },
  { name: 'Blau',   hex: '#55aaff' },
  { name: 'Gelb',   hex: '#ffdd33' },
  { name: 'Pink',   hex: '#ff66cc' },
  { name: 'Cyan',   hex: '#33ffee' },
  { name: 'Orange', hex: '#ff8833' },
  { name: 'Lila',   hex: '#9966ff' },
];

export default function Settings({ settings, onChange, onBack, onResetProgress }: Props) {
  const [local, setLocal] = useState<GameSettings>(settings);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    audio.setMusicVolume(local.musicVolume);
    audio.setSfxVolume(local.sfxVolume);
    audio.setMusicOn(local.musicOn);
    audio.setSfxOn(local.sfxOn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local.musicVolume, local.sfxVolume, local.musicOn, local.sfxOn]);

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...local, ...patch };
    setLocal(next);
    onChange(next);
  };

  return (
    <div style={containerStyle}>
      <Header title="⚙ EINSTELLUNGEN" onBack={onBack} />

      <div style={{ width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Audio */}
        <Section title="AUDIO">
          <Toggle
            label="♪ Musik"
            value={local.musicOn}
            onChange={v => update({ musicOn: v })}
          />
          <Slider
            label="Lautstärke Musik"
            value={local.musicVolume}
            onChange={v => update({ musicVolume: v })}
            disabled={!local.musicOn}
          />
          <Toggle
            label="🔊 Soundeffekte"
            value={local.sfxOn}
            onChange={v => update({ sfxOn: v })}
          />
          <Slider
            label="Lautstärke SFX"
            value={local.sfxVolume}
            onChange={v => update({ sfxVolume: v })}
            disabled={!local.sfxOn}
          />
          <button
            onClick={() => { audio.init(); audio.sfxCoin(); }}
            style={{
              padding: '8px 12px', background: '#334466', color: '#fff',
              border: '2px solid #ffe066', cursor: 'pointer',
              fontFamily: '"Courier New", monospace', fontSize: 11, marginTop: 4,
            }}
          >🔊 Test-Sound</button>
        </Section>

        {/* Visuals */}
        <Section title="VISUELLES">
          <Toggle
            label="✨ Partikel-Effekte"
            value={local.particles}
            onChange={v => update({ particles: v })}
          />
          <Toggle
            label="📳 Bildschirm-Wackeln"
            value={local.screenShake}
            onChange={v => update({ screenShake: v })}
          />
          <Toggle
            label="🔲 Hitboxen anzeigen (Debug)"
            value={local.showHitboxes}
            onChange={v => update({ showHitboxes: v })}
          />
        </Section>

        {/* Player name (used as default name when saving highscores) */}
        <Section title="SPIELER-NAME">
          <div style={{
            fontFamily: '"Courier New", monospace', fontSize: 11, color: '#888',
            marginBottom: 8, lineHeight: 1.5,
          }}>
            Dieser Name wird automatisch in die Top-10-Liste eingetragen, sobald du ein Level
            abschließt. Max. 14 Zeichen.
          </div>
          <input
            type="text"
            value={local.playerName === 'Anonym' ? '' : local.playerName}
            onChange={e => {
              const v = e.target.value.slice(0, 14);
              update({ playerName: v });
            }}
            onBlur={() => {
              // Persist a non-empty default so we never save empty names.
              if (!local.playerName.trim()) update({ playerName: 'Anonym' });
            }}
            placeholder="Anonym"
            maxLength={14}
            style={{
              width: '100%', padding: '10px 12px',
              background: '#0a0510', color: '#ffe066',
              border: '2px solid #553366',
              fontFamily: '"Courier New", monospace', fontSize: 14,
              outline: 'none', boxSizing: 'border-box',
            }}
          />
        </Section>

        {/* Player color */}
        <Section title="SPIELER-FARBE">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {PLAYER_COLORS.map(c => (
              <button
                key={c.hex}
                onClick={() => { audio.sfxClick(); update({ playerColor: c.hex }); }}
                style={{
                  padding: 10,
                  background: local.playerColor === c.hex ? '#3a2a5e' : '#1a0d2e',
                  border: local.playerColor === c.hex
                    ? `3px solid ${c.hex}`
                    : '2px solid #332244',
                  cursor: 'pointer',
                  fontFamily: '"Courier New", monospace',
                  fontSize: 11,
                  color: '#fff',
                }}
              >
                <div style={{
                  width: 20, height: 20,
                  background: c.hex, margin: '0 auto 6px',
                  border: '1px solid #000',
                }} />
                {c.name}
              </button>
            ))}
          </div>
        </Section>

        {/* Reset progress (only rendered if onResetProgress is provided) */}
        {onResetProgress && (
          <Section title="SPIELSTAND">
            <div style={{
              padding: 12,
              background: 'rgba(170, 51, 68, 0.15)',
              border: '1px solid #aa3344',
              fontSize: 11, color: '#ff9988',
              fontFamily: '"Courier New", monospace',
              lineHeight: 1.6,
              marginBottom: 8,
            }}>
              ⚠ <strong style={{ color: '#ff6688' }}>Achtung:</strong> Löscht <strong>alle</strong> Fortschritte,
              Erfolge, Highscores, Münzen und Skins unwiderruflich. Das Spiel startet danach komplett
              von vorne bei Level 1.
            </div>
            {!confirmReset ? (
              <button
                onClick={() => { audio.sfxClick(); setConfirmReset(true); }}
                style={{
                  padding: '10px 14px',
                  background: '#aa3344', color: '#fff',
                  border: '2px solid #ff6688', cursor: 'pointer',
                  fontFamily: '"Press Start 2P", "Courier New", monospace',
                  fontSize: 10, letterSpacing: 1,
                }}
              >
                🗑 SPIELSTAND LÖSCHEN
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={() => { audio.sfxClick(); setConfirmReset(false); }}
                  style={{
                    padding: '8px 12px',
                    background: '#334466', color: '#fff',
                    border: '2px solid #88aacc', cursor: 'pointer',
                    fontFamily: '"Press Start 2P", "Courier New", monospace',
                    fontSize: 10, letterSpacing: 1,
                  }}
                >
                  ✕ ABBRECHEN
                </button>
                <button
                  onClick={() => {
                    audio.sfxExplosion();
                    setConfirmReset(false);
                    onResetProgress();
                  }}
                  style={{
                    padding: '8px 12px',
                    background: '#ff3366', color: '#fff',
                    border: '2px solid #ff9988', cursor: 'pointer',
                    fontFamily: '"Press Start 2P", "Courier New", monospace',
                    fontSize: 10, letterSpacing: 1,
                  }}
                >
                  🗑 JA, WIRKLICH LÖSCHEN
                </button>
              </div>
            )}
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: '#1a0d2e', border: '2px solid #553366', padding: 16,
    }}>
      <div style={{
        color: '#ffe066', fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: 11, marginBottom: 12, letterSpacing: 1,
      }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {children}
      </div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '6px 0',
      fontFamily: '"Courier New", monospace', fontSize: 13, color: '#ccc',
    }}>
      <span>{label}</span>
      <button
        onClick={() => { audio.sfxClick(); onChange(!value); }}
        style={{
          width: 56, height: 26,
          background: value ? '#33aa55' : '#553366',
          border: `2px solid ${value ? '#66ff88' : '#8866aa'}`,
          cursor: 'pointer',
          position: 'relative',
          borderRadius: 4,
        }}
      >
        <div style={{
          position: 'absolute', top: 2, left: value ? 30 : 2,
          width: 18, height: 18,
          background: '#fff',
          transition: 'left 0.15s',
          borderRadius: 2,
        }} />
      </button>
    </div>
  );
}

function Slider({
  label, value, onChange, disabled,
}: { label: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div style={{
      padding: '6px 0',
      fontFamily: '"Courier New", monospace', fontSize: 13, color: '#ccc',
      opacity: disabled ? 0.4 : 1,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span>{label}</span>
        <span style={{ color: '#ffe066' }}>{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={0} max={1} step={0.05}
        value={value}
        disabled={disabled}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: '100%', accentColor: '#ffe066' }}
      />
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
