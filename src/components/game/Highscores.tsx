'use client';

// ===========================================================================
// TRAP QUEST - Top 10 Highscores
// ===========================================================================
import { useState, useEffect } from 'react';
import type { HighscoreEntry } from '@/lib/game/types';
import { loadHighscores, clearHighscores } from '@/lib/game/storage';
import { Header } from './Dashboard';

interface Props {
  onBack: () => void;
  refreshKey?: number;
}

const MEDALS = ['🥇', '🥈', '🥉'];

export default function Highscores({ onBack, refreshKey }: Props) {
  const [scores, setScores] = useState<HighscoreEntry[]>([]);

  useEffect(() => {
    setScores(loadHighscores());
  }, [refreshKey]);

  const handleClear = () => {
    if (confirm('Alle Highscores wirklich löschen?')) {
      clearHighscores();
      setScores([]);
    }
  };

  return (
    <div style={containerStyle}>
      <Header
        title="🏆 TOP 10"
        onBack={onBack}
        rightAction={
          scores.length > 0 ? (
            <button onClick={handleClear} style={smallBtnStyle}>🗑</button>
          ) : undefined
        }
      />

      <div style={{ width: '100%', maxWidth: 720 }}>
        {scores.length === 0 ? (
          <div style={{
            background: '#1a0d2e', border: '3px solid #553366',
            padding: 32, textAlign: 'center', fontFamily: '"Courier New", monospace',
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🏆</div>
            <div style={{ color: '#ffe066', fontSize: 14, marginBottom: 8 }}>
              Noch keine Highscores!
            </div>
            <div style={{ color: '#888', fontSize: 12 }}>
              Spiele ein paar Runden und trage dich in die Bestenliste ein.
            </div>
          </div>
        ) : (
          <div style={{
            background: '#1a0d2e', border: '3px solid #ffe066',
            padding: 0, fontFamily: '"Courier New", monospace',
            overflow: 'hidden',
          }}>
            {/* Header row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '40px 1fr 100px 60px 80px',
              padding: '10px 8px',
              background: '#0a0510',
              color: '#ffe066',
              fontSize: 10,
              letterSpacing: 1,
              borderBottom: '2px solid #332244',
              textAlign: 'center',
            }}>
              <div>#</div>
              <div style={{ textAlign: 'left' }}>NAME</div>
              <div>SCORE</div>
              <div>LV</div>
              <div>TODE</div>
            </div>

            {scores.map((s, i) => (
              <div key={i} style={{
                display: 'grid',
                gridTemplateColumns: '40px 1fr 100px 60px 80px',
                padding: '12px 8px',
                background: i % 2 === 0 ? '#1a0d2e' : '#150826',
                color: '#fff',
                fontSize: 12,
                textAlign: 'center',
                alignItems: 'center',
                borderBottom: '1px solid #332244',
              }}>
                <div style={{ fontSize: 16 }}>
                  {i < 3 ? MEDALS[i] : i + 1}
                </div>
                <div style={{
                  textAlign: 'left',
                  color: i === 0 ? '#ffe066' : '#fff',
                  fontWeight: i === 0 ? 'bold' : 'normal',
                  paddingLeft: 4,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {s.name || 'Anonym'}
                </div>
                <div style={{ color: '#33ff66', fontWeight: 'bold' }}>
                  {s.score.toLocaleString('de-DE')}
                </div>
                <div style={{ color: '#66ccff' }}>{s.level}</div>
                <div style={{ color: '#ff6688' }}>{s.deaths}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{
          textAlign: 'center', color: '#666', fontFamily: '"Courier New", monospace',
          fontSize: 11, marginTop: 16, lineHeight: 1.7,
        }}>
          Score-Berechnung: Münzen × 10 + Zeitbonus + No-Death-Bonus + Level-Bonus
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

const smallBtnStyle: React.CSSProperties = {
  fontFamily: '"Courier New", monospace',
  fontSize: 14,
  padding: '4px 10px',
  background: '#aa3344',
  color: '#fff',
  border: '2px solid #ff6688',
  cursor: 'pointer',
};
