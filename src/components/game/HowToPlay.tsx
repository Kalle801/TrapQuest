'use client';

// ===========================================================================
// TRAP QUEST - How to play
// ===========================================================================
import { Header } from './Dashboard';

interface Props {
  onBack: () => void;
}

export default function HowToPlay({ onBack }: Props) {
  return (
    <div style={containerStyle}>
      <Header title="❓ SO SPIELT MAN" onBack={onBack} />

      <div style={{ width: '100%', maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 16 }}>

        <Section title="🎮 STEUERUNG">
          <Row icon="← →" label="Bewegen" keys="Pfeiltasten / A,D" />
          <Row icon="↑ / ␣" label="Springen" keys="Pfeil hoch / W / Leertaste" />
          <Row icon="⇧" label="Rennen" keys="Shift (hält Spieler beschleunigt)" />
          <Row icon="⏸" label="Pause" keys="P oder Esc" />
          <Row icon="📱" label="Touch" keys="Touch-Buttons unten bei mobilen Geräten" />
        </Section>

        <Section title="🎯 ZIEL">
          <p style={pStyle}>
            Erreiche in jedem der 99 Level das leuchtende Portal am Ende. Auf dem Weg lauern sichtbare
            und versteckte Fallen — ein Treffer kostet dich einen Neustart im aktuellen Level, aber
            du hast <strong style={{ color: '#33ff66' }}>unendlich viele Versuche</strong>.
          </p>
          <p style={pStyle}>
            Sammle Münzen und Edelsteine für mehr Score. Power-Ups wie Schild, Zeitlupe, Doppel-Sprung,
            Tempo-Boost und Magnet helfen dir. Gesammelte Münzen landen als <strong style={{ color: '#ffcc33' }}>Guthaben</strong> in deinem Konto —
            gib sie im Skin-Shop aus!
          </p>
        </Section>

        <Section title="🔴 DER JÄGER (ZEIT-OUT)">
          <p style={pStyle}>
            Jedes Level hat ein Zeitlimit. Wenn die Zeit abläuft, erscheint der
            <strong style={{ color: '#ff3344' }}> Jäger</strong> — ein unheimlicher Sensemann,
            der dich verfolgt. Er ist langsamer als du, also kannst du ihm davonrennen und trotzdem
            das Ziel erreichen!
          </p>
          <p style={pStyle}>
            <strong style={{ color: '#ff3344' }}>Achtung:</strong> In den letzten 5 Sekunden
            vor Ablauf erscheint die Warnung "⚠ JÄGER ERSCHEINT IN X SEKUNDEN!". Schnappst du
            dich nicht, jagt er dich durchs ganze Level.
          </p>
          <p style={pStyle}>
            <strong style={{ color: '#ff3344' }}>Wird der Jäger dich schnappen</strong>, fallst
            du automatisch <strong>1 Level zurück</strong>. Mit einem Start-Schild-Skin kannst
            du den ersten Treffer abwehren!
          </p>
        </Section>

        <Section title="👹 BOSS-LEVEL">
          <p style={pStyle}>
            Alle 10 Level (Level 10, 20, 30, ... 90) erwartet dich ein Boss. Es gibt 9 Boss-Tiers
            mit eskalierenden Gemeinheiten:
          </p>
          <ul style={{ ...ulStyle, paddingLeft: 18 }}>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 1 (Lv 10):</strong> Basis-Projektil-Salve (1 Schuss, langsam).</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 2 (Lv 20):</strong> + schnellere Angriffs-Frequenz.</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 3 (Lv 30):</strong> + beschwört Slime-Minions (max. 3 gleichzeitig, verschwinden nach 8s).</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 4 (Lv 40):</strong> + Laser-Strahl auf deiner Höhe (mit 1s Vorwarnung).</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 5 (Lv 50):</strong> + schneller, wütend unter 30% HP.</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 6 (Lv 60):</strong> + 3 Projektile pro Salve.</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 7 (Lv 70):</strong> + Stampf-Schockwellen.</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 8 (Lv 80):</strong> + 3 Projektile mit breiterer Streuung.</li>
            <li style={liStyle}><strong style={{ color: '#ff6644' }}>Tier 9 (Lv 90):</strong> Finale — 4 Projektile, alles zusammen.</li>
          </ul>
          <p style={pStyle}>
            <strong style={{ color: '#ffe066' }}>Wichtig:</strong> Der Jäger hat nichts mit dem Boss zu tun — er
            erscheint nur, wenn die Zeit abläuft. Im Boss-Level musst du also nur den Boss bekämpfen,
            nicht gegen die Zeit.
          </p>
          <p style={pStyle}>
            <strong style={{ color: '#ffe066' }}>Tipp:</strong> Du musst den Boss nicht besiegen
            — erreiche einfach das Portal. Aber: Spring auf den Boss von oben, um ihm Schaden
            zuzufügen und ihn loszuwerden!
          </p>
          <p style={pStyle}>
            Vor jedem Boss-Level siehst du oben die Warnung <strong style={{ color: '#ff3344' }}>⚠ NÄCHSTES LEVEL: BOSS!</strong>
          </p>
        </Section>

        <Section title="🛒 SKINS & SHOP">
          <p style={pStyle}>
            Im Skin-Shop (Hauptmenü) kannst du mit gesammelten Münzen verschiedene Charakter-Skins
            kaufen. Jeder Skin hat besondere Fähigkeiten:
          </p>
          <ul style={{ ...ulStyle, paddingLeft: 18 }}>
            <li style={liStyle}><strong style={{ color: '#c0c0c0' }}>Ritter:</strong> Startet jedes Level mit Schild.</li>
            <li style={liStyle}><strong style={{ color: '#ff66cc' }}>Magnetiseur:</strong> Startet mit Münz-Magnet.</li>
            <li style={liStyle}><strong style={{ color: '#9966ff' }}>Phantom:</strong> Startet mit Zeitlupe.</li>
            <li style={liStyle}><strong style={{ color: '#ffaa33' }}>Sprinter:</strong> Startet mit Tempo-Boost.</li>
            <li style={liStyle}><strong style={{ color: '#66ff99' }}>Sprungakrobat:</strong> Dauerhafter Doppelsprung.</li>
            <li style={liStyle}><strong style={{ color: '#4488ff' }}>Jäger-Schreck:</strong> Der Jäger ist 40% langsamer.</li>
            <li style={liStyle}><strong style={{ color: '#ffcc33' }}>Kaufmann:</strong> 50% mehr Münzen.</li>
            <li style={liStyle}><strong style={{ color: '#ff5522' }}>Phönix:</strong> Schild + langsamerer Jäger + Münz-Bonus.</li>
          </ul>
        </Section>

        <Section title="💀 FALLEN-ARTEN">
          <TrapInfo icon="▲" color="#dddddd" name="Stacheln" desc="Statische Stacheln am Boden oder an der Decke. Drüber springen!" />
          <TrapInfo icon="▲" color="#ff5566" name="Versteckte Stacheln" desc="Sehen aus wie der Boden, fahren aber hoch wenn du dich näherst. Vorsicht bei ungeraden Bodenmustern!" />
          <TrapInfo icon="↔" color="#ff5566" name="Bewegliche Stacheln" desc="Patrouillieren horizontal oder vertikal. Timing ist alles." />
          <TrapInfo icon="⚙" color="#cccccc" name="Sägen" desc="Rotierende Sägeblätter, statisch oder auf Schienen." />
          <TrapInfo icon="➴" color="#ffcc66" name="Pfeil-Fallen" desc="Schießen regelmäßig Pfeile von oben. Vorbei rennen zwischen den Schüssen!" />
          <TrapInfo icon="▼" color="#553333" name="Fallende Blöcke" desc="Stürzen ein, wenn du darunterläufst. Pass auf die rote Warnung!" />
          <TrapInfo icon="▣" color="#aa8855" name="Fake-Platformen" desc="Sehen normal aus, verschwinden aber kurz nachdem du drauf trittst." />
          <TrapInfo icon="♨" color="#ff5500" name="Lava" desc="Sofort Tod. Mit Anlauf überspringen." />
          <TrapInfo icon="●" color="#9933cc" name="Slime" desc="Läuft hin und her. Spring drauf oder weiche aus." />
          <TrapInfo icon="蝙蝠" color="#330044" name="Flieger" desc="Fliegt dir hinterher. Schnell vorbeilaufen!" />
          <TrapInfo icon="▭" color="#ff0066" name="Laser" desc="Feuert periodisch horizontal. Vorbeigehen während der Pause." />
          <TrapInfo icon="▼" color="#444444" name="Crusher" desc="Schlägt periodisch von oben ein. Steh nicht darunter!" />
          <TrapInfo icon="TNT" color="#aa2200" name="TNT" desc="Explodiert kurz nach Berührung. Renne schnell weg!" />
          <TrapInfo icon="❄" color="#aaddff" name="Eis" desc="Rutschig — kein direkter Tod, aber du verlierst die Kontrolle." />
        </Section>

        <Section title="✨ POWER-UPS">
          <PowerupInfo icon="🪙" color="#ffcc33" name="Münze" desc="+10 Score & 1 Münze Guthaben" />
          <PowerupInfo icon="💎" color="#33ffcc" name="Edelstein" desc="+50 Score" />
          <PowerupInfo icon="❤" color="#ff3366" name="Herz" desc="Heilt (kosmetisch)" />
          <PowerupInfo icon="🛡" color="#00aaff" name="Schild" desc="8s Unverwundbarkeit — überlebt 1 Treffer" />
          <PowerupInfo icon="◐" color="#9966ff" name="Zeitlupe" desc="4s Zeitlupe — Alles bewegt sich langsamer" />
          <PowerupInfo icon="⇧⇧" color="#66ff99" name="Doppel-Sprung" desc="Erlaubt 2 Sprünge in der Luft (für dieses Level)" />
          <PowerupInfo icon="⚡" color="#ffaa33" name="Tempo-Boost" desc="6s schnellere Bewegung" />
          <PowerupInfo icon="🧲" color="#ff66ff" name="Magnet" desc="8s — zieht Münze und Edelsteine an" />
        </Section>

        <Section title="💡 TIPPS">
          <ul style={{ ...ulStyle, paddingLeft: 18 }}>
            <li style={liStyle}><strong>Sofort-Stopp:</strong> Lässt du die Richtungstaste los, bleibt der Spieler sofort stehen (nicht auf Eis!).</li>
            <li style={liStyle}>Halte die Sprungtaste für höhere Sprünge.</li>
            <li style={liStyle}>Coyote-Time: Du kannst noch kurz springen, nachdem du von einer Plattform gefallen bist.</li>
            <li style={liStyle}>Jump-Buffer: Springt automatisch, wenn du die Taste kurz vor der Landung drückst.</li>
            <li style={liStyle}>Immer die Warnung vor Crushers und Fallenden Blöcken beachten!</li>
            <li style={liStyle}>Vor Boss-Leveln wird eine rote Warnung eingeblendet — bereite dich vor!</li>
          </ul>
        </Section>

        <Section title="🎁 EXTRAS">
          <ul style={{ ...ulStyle, paddingLeft: 18 }}>
            <li style={liStyle}><strong style={{ color: '#ffe066' }}>Cheat-Codes</strong> (im Spiel): Strg+Shift+0 = Level überspringen, +G = Gott-Modus, +L = Schild, +C = +1000 Score</li>
            <li style={liStyle}><strong style={{ color: '#ffe066' }}>Achievements</strong>: über 20 freischaltbare Erfolge — Jäger-, Shop- und Boss-bezogen. Schau im Hauptmenü unter "Erfolge".</li>
            <li style={liStyle}><strong style={{ color: '#ffe066' }}>Fortschritt</strong>: Da du nicht mehr stirbst, startest du immer an deinem aktuellen Level — der "Fortschritt"-Bildschirm zeigt dir, wie weit du gekommen bist.</li>
            <li style={liStyle}><strong style={{ color: '#ffe066' }}>Skins</strong>: Kaufe im Skin-Shop neue Charaktere mit besonderen Fähigkeiten.</li>
          </ul>
        </Section>

      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: '#1a0d2e', border: '2px solid #553366', padding: 16,
      fontFamily: '"Courier New", monospace',
    }}>
      <div style={{
        color: '#ffe066', fontFamily: '"Press Start 2P", "Courier New", monospace',
        fontSize: 11, marginBottom: 12, letterSpacing: 1,
      }}>{title}</div>
      {children}
    </div>
  );
}

function Row({ icon, label, keys }: { icon: string; label: string; keys: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '6px 0', borderBottom: '1px dashed #332244',
      color: '#ccc', fontSize: 13,
    }}>
      <div style={{
        width: 40, textAlign: 'center', color: '#ffe066',
        fontFamily: '"Press Start 2P", monospace', fontSize: 11,
      }}>{icon}</div>
      <div style={{ flex: 1 }}>{label}</div>
      <div style={{ color: '#888', fontSize: 11 }}>{keys}</div>
    </div>
  );
}

function TrapInfo({ icon, color, name, desc }: { icon: string; color: string; name: string; desc: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 12,
      padding: '8px 0', borderBottom: '1px dashed #332244',
    }}>
      <div style={{
        width: 32, height: 32, flexShrink: 0,
        background: color, color: '#000',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Press Start 2P", monospace', fontSize: 11,
      }}>{icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ color, fontSize: 12, fontWeight: 'bold', marginBottom: 2 }}>{name}</div>
        <div style={{ color: '#aaa', fontSize: 11 }}>{desc}</div>
      </div>
    </div>
  );
}

function PowerupInfo({ icon, color, name, desc }: { icon: string; color: string; name: string; desc: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '6px 0', borderBottom: '1px dashed #332244',
    }}>
      <div style={{ fontSize: 20, width: 32, textAlign: 'center' }}>{icon}</div>
      <div style={{ flex: 1, color, fontSize: 12, fontWeight: 'bold' }}>{name}</div>
      <div style={{ color: '#aaa', fontSize: 11 }}>{desc}</div>
    </div>
  );
}

const pStyle: React.CSSProperties = {
  color: '#ccc', fontSize: 13, lineHeight: 1.6, margin: '4px 0',
};
const ulStyle: React.CSSProperties = {
  color: '#ccc', fontSize: 13, lineHeight: 1.8,
};
const liStyle: React.CSSProperties = { marginBottom: 4 };

const containerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '24px 16px',
  minHeight: '100vh',
  background: 'radial-gradient(ellipse at center, #1a0d2e 0%, #0a0510 100%)',
  fontFamily: '"Press Start 2P", "Courier New", monospace',
};
