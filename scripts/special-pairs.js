// Повторяем парные сценарии в обоих порядках. Применяются только варианты, видимые через API.
const assert = require('node:assert/strict');
const A = require('../.build/game/actions');
const E = require('../.build/game/engine');
const { setRandom, seeded, pick } = require('../.build/game/rng');
const { SPECIALS } = require('../.build/data/cards');
const { draft, occupancy } = require('../.build/game/special/model');
const { offerFor } = require('../.build/game/special/choices');
const players = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, name: 'Участник ' + i, isHuman: true }));
let clock = 100000,
  attempts = 0,
  defenses = 0,
  two = 0,
  cases = 0;
function action(g, id, a) {
  const r = A.applyAction(g, id, a, (clock += 100));
  assert.ok(r.ok, JSON.stringify([a, r.error]));
  assert.ok(!('secrets' in A.viewFor(r.state, 'p4')));
  assert.ok(r.state.seats > 0);
  return r.state;
}
function settle(g) {
  for (let i = 0; i < 50; i++) {
    if (g.effects.silenceUntil) g = A.tick(g, (clock = g.effects.silenceUntil + 10));
    const q = g.secrets.tasks[0];
    if (!q) break;
    g = action(g, q.owner ?? g.hostId, { type: 'answerSpecial', id: q.id, choice: pick(q.choices).value });
  }
  assert.ok(!g.effects.pending);
  return g;
}
function tryCard(g, i) {
  const p = g.players[i],
    target = g.players[1 - i];
  const c = offerFor(g, p.id).choices;
  if (!c.length) return g;
  const vs = c.filter(x => x.value === target.id || x.value.startsWith(target.id + ':'));
  const choice = pick(vs.length ? vs : c).value;
  const move = { type: 'useSpecial', gameId: g.id, round: g.round, cardId: p.cards.special.id, choice };
  const next = action(g, p.id, move);
  assert.ok(!A.applyAction(next, p.id, move, clock).ok);
  attempts++;
  return settle(next);
}
for (let a = 1; a <= 100; a++)
  for (let b = 1; b <= 100; b++) {
    if (a === b) continue;
    setRandom(seeded(a * 100 + b));
    let g = draft(E.createGame(players, { hostId: 'p3' }, clock));
    g.players.forEach((p, i) => {
      p.cards.special = SPECIALS[(i === 0 ? a : i === 1 ? b : 11) - 1];
      p.revealed.profession = true;
    });
    g.round = 4;
    g.stage = 'discussion';
    try {
      for (let i = 0; i < 30 && g.stage !== 'final'; i++) {
        g = tryCard(g, 0);
        g = tryCard(g, 1);
        if (g.stage === 'voting') {
          g = { ...g, votes: { p0: 'p1', p1: 'p0', p2: 'p0', p3: 'p1', p4: 'p1', p5: 'p0' } };
        }
        g = settle(action(g, 'p3', { type: 'advance' }));
      }
      assert.ok(g.final && g.final.survivors.length && occupancy(g) <= g.seats);
      const spent = g.effects.used;
      if (spent.p0 && spent.p1) two++;
      defenses += g.effects.events.filter(e => e.kind === 'defense').length;
      cases++;
    } catch (err) {
      console.error({ a, b, stage: g.stage, round: g.round, played: g.effects.events.map(e => e.card) });
      throw err;
    }
  }
console.log({ cases, attempts, two, defenses });
