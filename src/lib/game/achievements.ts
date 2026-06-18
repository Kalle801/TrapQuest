// ===========================================================================
// Achievement definitions for Trap Quest
// Updated for the new gameplay model (no death system, hunter mechanic,
// skin shop, boss levels every 10). Death-related achievements have been
// replaced with hunter / shop / skin-related ones.
// ===========================================================================
import type { Achievement } from './types';

export const ACHIEVEMENTS: Achievement[] = [
  // ---- Progress milestones ----
  { id: 'first_level',    name: 'Erster Sieg',        description: 'Schließe ein Level ab.',                              icon: '🏆' },
  { id: 'level_10',       name: 'Anfänger',           description: 'Erreiche Level 10 (erster Boss).',                    icon: '⭐' },
  { id: 'level_25',       name: 'Fortgeschritten',    description: 'Erreiche Level 25.',                                  icon: '🌟' },
  { id: 'level_50',       name: 'Halbzeit-Held',      description: 'Erreiche Level 50 (Boss Tier 5).',                    icon: '🔥' },
  { id: 'level_75',       name: 'Trap Meister',       description: 'Erreiche Level 75.',                                  icon: '⚡' },
  { id: 'level_99',       name: 'LEGENDÄR',           description: 'Schließe alle 99 Level ab.',                          icon: '👑' },

  // ---- Hunter / Jäger related ----
  { id: 'hunter_first',   name: 'Gejagt',             description: 'Der Jäger ist zum ersten Mal erschienen.',            icon: '🔴' },
  { id: 'hunter_escape',  name: 'Entwischt',          description: 'Schließe 3 Level ab, während der Jäger aktiv war.',   icon: '🏃' },
  { id: 'hunter_caught',  name: 'Erwischt!',          description: 'Werde zum ersten Mal vom Jäger geschnappt.',          icon: '😱' },
  { id: 'hunter_survivor',name: 'Überlebenskünstler', description: 'Werde 10 Mal vom Jäger geschnappt und kämpfe weiter.',icon: '💢' },

  // ---- Boss related ----
  { id: 'boss_reached',   name: 'Bossbegegnung',      description: 'Erreiche das erste Boss-Level (Level 10).',           icon: '👹' },
  { id: 'boss_t5',        name: 'Mitte des Schreckens',description: 'Erreiche Level 50 — Boss Tier 5.',                   icon: '👺' },

  // ---- Coin & shop related ----
  { id: 'coin_100',       name: 'Sammler',            description: 'Sammle 100 Münzen insgesamt.',                         icon: '🪙' },
  { id: 'coin_500',       name: 'Goldrausch',         description: 'Sammle 500 Münzen insgesamt.',                         icon: '💰' },
  { id: 'coin_save_300',  name: 'Sparer',             description: 'Habe mindestens 300 Münzen gleichzeitig auf dem Konto.',icon: '🏦' },
  { id: 'gem_50',         name: 'Jäger',              description: 'Sammle 50 Edelsteine.',                                icon: '💎' },

  // ---- Shop & skins ----
  { id: 'shop_first',     name: 'Erster Kauf',        description: 'Kaufe deinen ersten Skin im Shop.',                    icon: '🛒' },
  { id: 'shop_collector', name: 'Sammler',            description: 'Besitze 5 verschiedene Skins.',                        icon: '👔' },
  { id: 'skin_equipped',  name: 'Verkleidet',         description: 'Rüste einen Nicht-Standard-Skin aus.',                 icon: '🎭' },

  // ---- Skill / misc ----
  { id: 'speed_run',      name: 'Schnellläufer',      description: 'Schließe ein Level in unter 10 Sekunden ab.',          icon: '⏱️' },
  { id: 'shield_save',    name: 'Gerettet',           description: 'Überlebe einen Treffer dank Schild.',                  icon: '🛡️' },
  { id: 'powerup_10',     name: 'Power Player',       description: 'Sammle 10 Power-Ups.',                                 icon: '✨' },
  { id: 'play_1h',        name: 'Dabei seit Stunde 1',description: 'Spiele insgesamt 1 Stunde.',                          icon: '🕐' },
  { id: 'magnet_master',  name: 'Magnetiseur',        description: 'Sammle 10 Münzen mit aktivem Magnet.',                 icon: '🧲' },
];

export const HIDDEN_ACHIEVEMENT_IDS = new Set(
  ACHIEVEMENTS.filter(a => a.hidden).map(a => a.id)
);
