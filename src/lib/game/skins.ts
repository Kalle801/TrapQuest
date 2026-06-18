// ===========================================================================
// TRAP QUEST - Player skins (purchasable with coins)
// ===========================================================================
import type { SkinDef } from './types';

export const SKINS: SkinDef[] = [
  {
    id: 'default',
    name: 'Bauer',
    description: 'Standard-Abenteurer. Keine Besonderheiten.',
    price: 0,
    color: '#7CFC00',
    hatColor: '#332211',
  },
  {
    id: 'knight',
    name: 'Ritter',
    description: 'Startet jedes Level mit 4 Sek. Schild.',
    price: 40,
    color: '#c0c0c0',
    hatColor: '#666',
    startShield: 4,
  },
  {
    id: 'magnetist',
    name: 'Magnetiseur',
    description: 'Startet jedes Level mit 6 Sek. Münzmagnet.',
    price: 60,
    color: '#ff66cc',
    hatColor: '#330044',
    startMagnet: 6,
  },
  {
    id: 'phantom',
    name: 'Phantom',
    description: 'Startet jedes Level mit 3 Sek. Zeitlupe.',
    price: 90,
    color: '#9966ff',
    hatColor: '#220044',
    startSlowmo: 3,
  },
  {
    id: 'sprinter',
    name: 'Sprinter',
    description: 'Startet jedes Level mit 5 Sek. Speed-Boost.',
    price: 80,
    color: '#ffaa33',
    hatColor: '#664400',
    startSpeed: 5,
  },
  {
    id: 'jumper',
    name: 'Sprungakrobat',
    description: 'Dauerhafter Doppelsprung — kein Power-Up nötig.',
    price: 120,
    color: '#66ff99',
    hatColor: '#224422',
    permanentDoubleJump: true,
  },
  {
    id: 'hunter Slayer',
    name: 'Jäger-Schreck',
    description: 'Der Jäger erscheint 40 % langsamer.',
    price: 150,
    color: '#4488ff',
    hatColor: '#001133',
    hunterSlow: 0.4,
  },
  {
    id: 'merchant',
    name: 'Kaufmann',
    description: 'Bekommt 50 % mehr Münzen aus jeder Münze.',
    price: 200,
    color: '#ffcc33',
    hatColor: '#553300',
    coinBonus: 0.5,
  },
  {
    id: 'phoenix',
    name: 'Phönix',
    description: 'Wird vom Jäger seltener geschnappt (Start-Schild 6 Sek.).',
    price: 300,
    color: '#ff5522',
    hatColor: '#660000',
    startShield: 6,
    hunterSlow: 0.2,
    coinBonus: 0.25,
  },
];

export function getSkin(id: string): SkinDef {
  return SKINS.find(s => s.id === id) ?? SKINS[0];
}

export const DEFAULT_SKIN_ID = 'default';
