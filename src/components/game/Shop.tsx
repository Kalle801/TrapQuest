'use client';

// ===========================================================================
// TRAP QUEST - Skin shop component
// Players spend collected coins on character skins with special abilities.
// ===========================================================================
import { useState } from 'react';
import type { GameStats } from '@/lib/game/types';
import { SKINS } from '@/lib/game/skins';
import { purchaseSkin, equipSkin } from '@/lib/game/storage';
import { audio } from '@/lib/game/audio';

interface Props {
  stats: GameStats;
  onStatsUpdate: (patch: Partial<GameStats>) => void;
  onAchievement: (id: string) => void;
  onBack: () => void;
}

export default function Shop({ stats, onStatsUpdate, onAchievement, onBack }: Props) {
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const flashMessage = (text: string, ok: boolean) => {
    setMessage({ text, ok });
    setTimeout(() => setMessage(null), 2200);
  };

  const handleSkinAction = (skinId: string) => {
    const skin = SKINS.find(s => s.id === skinId);
    if (!skin) return;
    audio.sfxClick();

    if (stats.unlockedSkins.includes(skinId)) {
      // Equip
      equipSkin(stats, skinId);
      onStatsUpdate({ selectedSkin: skinId });
      audio.sfxPowerup();
      flashMessage(`'${skin.name}' ausgerüstet!`, true);
      // Skin-equipping achievement (only for non-default skins)
      if (skinId !== 'default') onAchievement('skin_equipped');
    } else {
      // Try to purchase
      if (stats.coinBalance < skin.price) {
        audio.sfxDeath();
        flashMessage(`Nicht genug Münzen — dir fehlen ${skin.price - stats.coinBalance} ¢`, false);
        return;
      }
      const result = purchaseSkin(stats, skinId);
      if (result.success) {
        const newSkinsPurchased = stats.skinsPurchased + 1;
        onStatsUpdate({
          coinBalance: result.newStats.coinBalance,
          unlockedSkins: result.newStats.unlockedSkins,
          selectedSkin: skinId,
          skinsPurchased: newSkinsPurchased,
        });
        audio.sfxAchievement();
        flashMessage(`'${skin.name}' gekauft & ausgerüstet!`, true);
        // Trigger shop-related achievements
        onAchievement('shop_first');
        if (result.newStats.unlockedSkins.length >= 6) {
          // 5 non-default skins + default
          onAchievement('shop_collector');
        }
        onAchievement('skin_equipped');
      } else {
        flashMessage(result.reason ?? 'Kauf fehlgeschlagen', false);
      }
    }
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '24px 16px', minHeight: '100vh',
      background: 'radial-gradient(ellipse at center, #1a0d2e 0%, #0a0510 100%)',
      fontFamily: '"Courier New", monospace', color: '#fff',
    }}>
      <h1 style={{
        color: '#ffe066', fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: 'min(32px, 6vw)', margin: '0 0 12px 0',
        textShadow: '3px 3px 0 #1a0d2e, 0 0 24px rgba(255,224,102,0.5)',
        letterSpacing: 2,
      }}>
        SKIN SHOP
      </h1>

      <div style={{
        background: '#0a0510', border: '2px solid #ffcc33', padding: '8px 18px',
        marginBottom: 18, fontFamily: '"Courier New", monospace', color: '#ffcc33',
        fontSize: 18, boxShadow: '0 0 16px rgba(255,204,51,0.3)',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        {/* Drawn coin icon instead of emoji (more reliable cross-platform) */}
        <svg width="22" height="22" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }}>
          <circle cx="8" cy="8" r="7" fill="#ffcc33" />
          <circle cx="6" cy="6" r="2.5" fill="#ffe680" />
          <rect x="7" y="3" width="2" height="10" fill="#aa7700" />
        </svg>
        Dein Guthaben: <strong style={{ fontSize: 22 }}>{stats.coinBalance}</strong>
      </div>

      {message && (
        <div style={{
          position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)',
          background: message.ok ? 'rgba(51, 255, 102, 0.15)' : 'rgba(255, 51, 102, 0.15)',
          border: `2px solid ${message.ok ? '#33ff66' : '#ff3366'}`,
          color: message.ok ? '#33ff66' : '#ff6688',
          padding: '10px 18px', fontFamily: '"Courier New", monospace',
          fontSize: 13, zIndex: 100,
        }}>
          {message.text}
        </div>
      )}

      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: 14, maxWidth: 960, width: '100%',
      }}>
        {SKINS.map(skin => {
          const owned = stats.unlockedSkins.includes(skin.id);
          const equipped = stats.selectedSkin === skin.id;
          const canAfford = stats.coinBalance >= skin.price;
          return (
            <div key={skin.id} style={{
              background: equipped
                ? 'linear-gradient(135deg, #2a3a1a 0%, #1a2a0a 100%)'
                : 'linear-gradient(135deg, #1a0d2e 0%, #0a0510 100%)',
              border: `3px solid ${equipped ? '#33ff66' : owned ? '#553366' : '#332244'}`,
              padding: 14, borderRadius: 8, position: 'relative',
              boxShadow: equipped ? '0 0 16px rgba(51,255,102,0.3)' : 'none',
            }}>
              {/* Equipped badge */}
              {equipped && (
                <div style={{
                  position: 'absolute', top: -10, right: 8,
                  background: '#33ff66', color: '#000', fontSize: 10, fontWeight: 'bold',
                  padding: '2px 8px', borderRadius: 4, fontFamily: '"Press Start 2P", monospace',
                }}>
                  AKTIV
                </div>
              )}
              {/* Pixel preview */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                <SkinPreview color={skin.color} hatColor={skin.hatColor} />
              </div>
              {/* Name */}
              <div style={{
                color: skin.color, fontFamily: '"Press Start 2P", "Courier New", monospace',
                fontSize: 13, textAlign: 'center', marginBottom: 6,
                textShadow: '1px 1px 0 #000',
              }}>
                {skin.name}
              </div>
              {/* Description */}
              <div style={{
                color: '#aaa', fontSize: 11, textAlign: 'center', marginBottom: 10,
                minHeight: 32, lineHeight: 1.4,
              }}>
                {skin.description}
              </div>
              {/* Price / button — using inline SVG coin icon instead of emoji */}
              <button
                onClick={() => handleSkinAction(skin.id)}
                onMouseEnter={() => audio.sfxHover()}
                style={{
                  width: '100%', padding: '8px 0',
                  fontFamily: '"Press Start 2P", "Courier New", monospace', fontSize: 11,
                  background: equipped ? '#334422' : owned ? '#334466' : canAfford ? '#33aa55' : '#553344',
                  color: '#fff',
                  border: `2px solid ${equipped ? '#33ff66' : owned ? '#88aacc' : canAfford ? '#66ff88' : '#aa6688'}`,
                  cursor: 'pointer', letterSpacing: 1,
                  boxShadow: '0 3px 0 #1a0d2e',
                  textShadow: '1px 1px 0 #1a0d2e',
                  transition: 'transform 0.08s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
                onMouseDown={e => { e.currentTarget.style.transform = 'translateY(2px)'; e.currentTarget.style.boxShadow = '0 1px 0 #1a0d2e'; }}
                onMouseUp={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 3px 0 #1a0d2e'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 3px 0 #1a0d2e'; }}
              >
                {equipped ? '✓ AUSGERÜSTET'
                  : owned ? 'AUSRÜSTEN'
                  : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }}>
                        <circle cx="8" cy="8" r="7" fill="#ffcc33" />
                        <circle cx="6" cy="6" r="2.5" fill="#ffe680" />
                        <rect x="7" y="3" width="2" height="10" fill="#aa7700" />
                      </svg>
                      {canAfford ? `${skin.price} KAUFEN` : `${skin.price} (zu teuer)`}
                    </>
                  )}
              </button>
            </div>
          );
        })}
      </div>

      <button
        onClick={() => { audio.sfxClick(); onBack(); }}
        style={{
          marginTop: 28, padding: '12px 24px',
          fontFamily: '"Press Start 2P", "Courier New", monospace', fontSize: 12,
          background: '#aa3344', color: '#fff',
          border: '3px solid #ff6688', cursor: 'pointer', letterSpacing: 1,
          boxShadow: '0 4px 0 #1a0d2e', textShadow: '1px 1px 0 #1a0d2e',
        }}
      >
        ⏏ ZURÜCK ZUM MENÜ
      </button>

      <div style={{
        marginTop: 18, color: '#666', fontSize: 11, textAlign: 'center',
        maxWidth: 600, lineHeight: 1.6,
      }}>
        Sammle Münzen in den Levels, um Skins freizuschalten.
        Jeder Skin gibt dem Spieler besondere Fähigkeiten.
        Wenn der Jäger dich schnappt, springst du automatisch ein Level zurück —
        ein Skin mit Start-Schild kann dich davor schützen!
      </div>
    </div>
  );
}

function SkinPreview({ color, hatColor }: { color: string; hatColor: string }) {
  return (
    <svg viewBox="0 0 16 16" width="48" height="48" style={{ imageRendering: 'pixelated' }}>
      {/* Hat */}
      <rect x="3" y="1" width="10" height="2" fill={hatColor} />
      <rect x="2" y="3" width="12" height="1" fill={hatColor} />
      {/* Head */}
      <rect x="4" y="4" width="8" height="3" fill="#ffcc99" />
      <rect x="9" y="5" width="1" height="1" fill="#000" />
      {/* Body */}
      <rect x="4" y="7" width="8" height="5" fill={color} />
      <rect x="4" y="9" width="8" height="1" fill={hatColor} />
      {/* Legs */}
      <rect x="4" y="12" width="3" height="3" fill="#222" />
      <rect x="9" y="12" width="3" height="3" fill="#222" />
      {/* Face accent */}
      <rect x="11" y="5" width="1" height="1" fill="#fff" />
    </svg>
  );
}
