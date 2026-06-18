'use client';

// ===========================================================================
// TRAP QUEST - Achievements view
// ===========================================================================
import type { GameStats } from '@/lib/game/types';
import { ACHIEVEMENTS } from '@/lib/game/achievements';
import { Header } from './Dashboard';

interface Props {
  stats: GameStats;
  onBack: () => void;
}

export default function Achievements({ stats, onBack }: Props) {
  const unlocked = new Set(stats.achievements);
  const total = ACHIEVEMENTS.length;
  const got = ACHIEVEMENTS.filter(a => unlocked.has(a.id)).length;

  return (
    <div style={containerStyle}>
      <Header title="🎖 ERFOLGE" onBack={onBack} />

      <div style={{ width: '100%', maxWidth: 720 }}>
        <div style={{
          background: '#1a0d2e', border: '2px solid #aa6644', padding: 12,
          marginBottom: 16, textAlign: 'center',
          fontFamily: '"Courier New", monospace', color: '#ffe066',
        }}>
          <span style={{ fontSize: 16 }}>{got} / {total}</span>
          <span style={{ fontSize: 11, color: '#888', marginLeft: 8 }}>
            freigeschaltet
          </span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: 10,
        }}>
          {ACHIEVEMENTS.map(a => {
            const isUnlocked = unlocked.has(a.id);
            return (
              <div key={a.id} style={{
                background: isUnlocked ? '#2a1a4e' : '#0e0518',
                border: `2px solid ${isUnlocked ? '#ffe066' : '#332244'}`,
                padding: 12,
                fontFamily: '"Courier New", monospace',
                opacity: isUnlocked ? 1 : 0.6,
                transition: 'all 0.2s',
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6,
                }}>
                  <span style={{
                    fontSize: 24,
                    filter: isUnlocked ? 'none' : 'grayscale(1) brightness(0.5)',
                  }}>{a.icon}</span>
                  <div style={{
                    color: isUnlocked ? '#ffe066' : '#666',
                    fontSize: 12, fontWeight: 'bold', letterSpacing: 1,
                  }}>{a.name}</div>
                </div>
                <div style={{
                  color: isUnlocked ? '#aaa' : '#444',
                  fontSize: 11, lineHeight: 1.5,
                }}>
                  {a.description}
                </div>
                {!isUnlocked && (
                  <div style={{ marginTop: 6, color: '#444', fontSize: 10, textAlign: 'right' }}>
                    🔒 GESPERRT
                  </div>
                )}
              </div>
            );
          })}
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
