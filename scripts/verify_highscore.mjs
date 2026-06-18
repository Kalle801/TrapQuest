// Smoke test the saveOrUpdateHighscore logic in isolation.
// Simulates localStorage and calls the function with a few scenarios
// to verify the dedupe-by-name and "replace only if higher" logic works.

// --- Polyfill a minimal localStorage + window for Node ---
const _store = new Map();
globalThis.localStorage = {
  getItem: (k) => (_store.has(k) ? _store.get(k) : null),
  setItem: (k, v) => { _store.set(k, String(v)); },
  removeItem: (k) => { _store.delete(k); },
};
globalThis.window = {};   // so the `typeof window === 'undefined'` guard passes

// --- Inline the function under test (copied from src/lib/game/storage.ts) ---
const KEY_SCORES = 'trapquest_highscores_v1';

function safeSet(key, value) {
  try { globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function saveOrUpdateHighscore(entry) {
  if (typeof window === 'undefined') return [];
  let all = [];
  try {
    const raw = globalThis.localStorage.getItem(KEY_SCORES);
    if (raw) all = JSON.parse(raw);
  } catch {}

  const name = (entry.name || 'Anonym').trim() || 'Anonym';
  const existingIdx = all.findIndex(
    e => (e.name || '').trim().toLowerCase() === name.toLowerCase()
  );

  if (existingIdx === -1) {
    all.push({ ...entry, name });
  } else if (entry.score > (all[existingIdx].score || 0)) {
    all[existingIdx] = { ...entry, name };
  }

  all.sort((a, b) => b.score - a.score);
  const top = all.slice(0, 10);
  safeSet(KEY_SCORES, top);
  return top;
}

function loadAll() {
  try {
    const raw = globalThis.localStorage.getItem(KEY_SCORES);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

// --- Scenarios ---
console.log('--- Scenario 1: First save (empty list) ---');
saveOrUpdateHighscore({ name: 'Mario', score: 100, level: 5, deaths: 0, date: 1, difficulty: 'normal' });
console.log(loadAll());

console.log('\n--- Scenario 2: Same name, higher score → replace ---');
saveOrUpdateHighscore({ name: 'Mario', score: 500, level: 10, deaths: 1, date: 2, difficulty: 'normal' });
console.log(loadAll());

console.log('\n--- Scenario 3: Same name, lower score → keep existing ---');
saveOrUpdateHighscore({ name: 'Mario', score: 200, level: 7, deaths: 0, date: 3, difficulty: 'normal' });
console.log(loadAll());

console.log('\n--- Scenario 4: Different name → new entry ---');
saveOrUpdateHighscore({ name: 'Luigi', score: 800, level: 15, deaths: 2, date: 4, difficulty: 'hard' });
console.log(loadAll());

console.log('\n--- Scenario 5: Name with different case → updates same entry ---');
saveOrUpdateHighscore({ name: 'MARIO', score: 900, level: 20, deaths: 0, date: 5, difficulty: 'insane' });
console.log(loadAll());

console.log('\n--- Scenario 6: Empty name → defaults to "Anonym" ---');
saveOrUpdateHighscore({ name: '   ', score: 50, level: 2, deaths: 0, date: 6, difficulty: 'easy' });
console.log(loadAll());

console.log('\n--- Scenario 7: Add 10 more players to verify top-10 slicing ---');
for (let i = 0; i < 12; i++) {
  saveOrUpdateHighscore({ name: `P${i}`, score: 1000 - i * 50, level: 30, deaths: 0, date: 7 + i, difficulty: 'normal' });
}
const finalList = loadAll();
console.log('Count:', finalList.length, '(should be <= 10)');
console.log('Top:', finalList.map(e => `${e.name}=${e.score}`).join(', '));
