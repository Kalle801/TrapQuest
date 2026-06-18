'use client';

// ===========================================================================
// TRAP QUEST - Dashboard with player statistics
// Updated for the new gameplay model: no death system, with hunter/shop stats.
// ===========================================================================
import type { GameStats } from '@/lib/game/types';
import { TOTAL_LEVELS, isBossIndex } from '@/lib/game/levels';
import { getSkin } from '@/lib/game/skins';
import { ACHIEVEMENTS } from '@/lib/game/achievements';

interface Props {
  stats: GameStats;
  onBack: () => void;
}

export default function Dashboard({ stats, onBack }: Props) {
  const completionPct = Math.round((stats.highestLevel - 1) / TOTAL_LEVELS * 100);
  const equippedSkin = getSkin(stats.selectedSkin);
  const totalAchievements = ACHIEVEMENTS.length;
  const hunterCatchRate = stats.hunterEncounters > 0
    ? Math.round((stats.dropBacks / stats.hunterEncounters) * 100)
    : 0;

  return (
    <div style={containerStyle}>
      <Header title="📊 DASHBOARD" onBack={onBack} />

      <div style={{ width: '100%', maxWidth: 720 }}>
        {/* Top stats grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 12, marginBottom: 24,
        }}>
          <StatCard label="HÖCHSTES LEVEL" value={`${stats.highestLevel} / ${TOTAL_LEVELS}`} color="#ffe066" />
          <StatCard label="GESAMT SCORE" value={stats.totalScore.toLocaleString('de-DE')} color="#33ff66" />
          <StatCard label="MÜNZ-GUTHABEN" value={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <svg width="18" height="18" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }}>
                <circle cx="8" cy="8" r="7" fill="#ffcc33" />
                <circle cx="6" cy="6" r="2.5" fill="#ffe680" />
                <rect x="7" y="3" width="2" height="10" fill="#aa7700" />
              </svg>
              {stats.coinBalance}
            </span>
          } color="#ffcc33" />
          <StatCard label="GESPIELT" value={stats.gamesPlayed} color="#66ccff" />
        </div>

        {/* Equipped skin */}
        <div style={{
          background: '#1a0d2e', border: `3px solid ${equippedSkin.color}`,
          padding: 16, marginBottom: 16, fontFamily: '"Courier New", monospace',
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <div style={{
            width: 48, height: 48, background: equippedSkin.color,
            border: `2px solid ${equippedSkin.hatColor}`,
            flexShrink: 0,
          }} />
          <div>
            <div style={{ color: '#888', fontSize: 10, letterSpacing: 1 }}>AKTIVER SKIN</div>
            <div style={{ color: equippedSkin.color, fontSize: 16, fontWeight: 'bold' }}>{equippedSkin.name}</div>
            <div style={{ color: '#aaa', fontSize: 11 }}>{equippedSkin.description}</div>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{
          background: '#1a0d2e', border: '3px solid #553366', padding: 16,
          marginBottom: 16, fontFamily: '"Courier New", monospace',
        }}>
          <div style={{ color: '#ffe066', fontSize: 12, marginBottom: 8, letterSpacing: 1 }}>
            FORTSCHRITT: {completionPct}%
          </div>
          <div style={{ background: '#0a0510', height: 24, border: '1px solid #332244', position: 'relative' }}>
            <div style={{
              width: `${completionPct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #33aa55, #ffe066)',
              transition: 'width 0.5s',
            }} />
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: 12, textShadow: '1px 1px 0 #000',
            }}>
              Level {stats.highestLevel} / {TOTAL_LEVELS}
            </div>
          </div>
        </div>

        {/* Detailed stats — NO DEATH STATS, replaced with hunter/shop stats */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 12, marginBottom: 16,
        }}>
          <DetailRow icon="🔴" label="Jäger-Begegnungen" value={stats.hunterEncounters} />
          <DetailRow icon="🏃" label="Jäger entwischt" value={stats.hunterEscapes} />
          <DetailRow icon="😱" label="Jäger-Schnapper" value={stats.dropBacks} />
          <DetailRow icon="🎯" label="Fang-Quote" value={`${hunterCatchRate}%`} />
          <DetailRow icon="🛒" label="Skins gekauft" value={stats.skinsPurchased} />
          <DetailRow icon="🦘" label="Sprünge" value={stats.totalJumps} />
          <DetailRow icon="💎" label="Edelsteine" value={stats.totalGems} />
          <DetailRow icon="✨" label="Power-Ups" value={stats.totalPowerups} />
          <DetailRow icon="⏱" label="Spielzeit" value={formatTime(stats.totalPlayTime)} />
        </div>

        {/* Achievement count */}
        <div style={{
          background: '#1a0d2e', border: '3px solid #aa6644', padding: 16,
          marginBottom: 16, fontFamily: '"Courier New", monospace',
        }}>
          <div style={{ color: '#ffe066', fontSize: 12, marginBottom: 8, letterSpacing: 1 }}>
            🎖 ERFOLGE: {stats.achievements.length} / {totalAchievements}
          </div>
          <div style={{ background: '#0a0510', height: 16, border: '1px solid #332244' }}>
            <div style={{
              width: `${(stats.achievements.length / totalAchievements) * 100}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #aa6644, #ffe066)',
            }} />
          </div>
        </div>

        {/* Best level times — kept (still relevant) */}
        {Object.keys(stats.levelBestTime).length > 0 && (
          <div style={{
            background: '#1a0d2e', border: '3px solid #33aa55', padding: 16,
            fontFamily: '"Courier New", monospace', marginTop: 16,
          }}>
            <div style={{ color: '#66ff88', fontSize: 12, marginBottom: 12, letterSpacing: 1 }}>
              ⚡ BESTE ZEITEN (Top 5)
            </div>
            {Object.entries(stats.levelBestTime)
              .sort((a, b) => a[1] - b[1])
              .slice(0, 5)
              .map(([level, time]) => (
                <div key={level} style={{
                  display: 'flex', justifyContent: 'space-between',
                  padding: '4px 0', color: '#ccc', fontSize: 12,
                  borderBottom: '1px dashed #332244',
                }}>
                  <span>Level {parseInt(level) + 1}{isBossIndex(parseInt(level)) ? ' 👹' : ''}</span>
                  <span style={{ color: '#66ff88' }}>{time.toFixed(2)}s</span>
                </div>
              ))}
          </div>
        )}

        <div style={{
          marginTop: 16, padding: 12,
          background: '#1a0d2e', border: '1px solid #332244',
          fontFamily: '"Courier New", monospace', fontSize: 11,
          color: '#888', textAlign: 'center', lineHeight: 1.6,
        }}>
          💡 Da du nicht mehr sterben kannst, werden keine Tode mehr gezählt.<br />
          Stattdessen siehst du hier, wie oft der <span style={{ color: '#ff6644' }}>Jäger</span> dich
          geschnappt hat und wie viele <span style={{ color: '#33ff66' }}>Skins</span> du besitzt.
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: React.ReactNode; color: string }) {
  return (
    <div style={{
      background: '#1a0d2e',
      border: `3px solid ${color}`,
      padding: 16,
      textAlign: 'center',
      fontFamily: '"Courier New", monospace',
    }}>
      <div style={{ color, fontSize: 22, fontWeight: 'bold', marginBottom: 4 }}>{value}</div>
      <div style={{ color: '#888', fontSize: 10, letterSpacing: 1 }}>{label}</div>
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: string; label: string; value: React.ReactNode }) {
  return (
    <div style={{
      background: '#1a0d2e',
      border: '1px solid #332244',
      padding: '10px 14px',
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      fontFamily: '"Courier New", monospace', fontSize: 13,
    }}>
      <span style={{ color: '#aaa' }}>{icon} {label}</span>
      <span style={{ color: '#ffe066', fontWeight: 'bold' }}>{value}</span>
    </div>
  );
}

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function Header({ title, onBack, rightAction }: { title: string; onBack: () => void; rightAction?: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      width: '100%', maxWidth: 720, marginBottom: 24, gap: 12,
    }}>
      <button
        onClick={onBack}
        style={{
          fontFamily: '"Press Start 2P", "Courier New", monospace',
          fontSize: 11,
          padding: '8px 12px',
          background: '#334466',
          color: '#fff',
          border: '2px solid #ffe066',
          cursor: 'pointer',
        }}
      >← ZURÜCK</button>
      <h2 style={{
        color: '#ffe066', fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: 18, margin: 0, textShadow: '2px 2px 0 #1a0d2e', textAlign: 'center', flex: 1,
      }}>
        {title}
      </h2>
      <div style={{ width: 80 }}>{rightAction}</div>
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
