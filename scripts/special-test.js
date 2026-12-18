// node_modules/.bin/tsc -p tsconfig.engine.json --types node && node scripts/special-test.js
const assert = require('node:assert/strict');
const A = require('../.build/game/actions');
const E = require('../.build/game/engine');
const { setRandom, seeded } = require('../.build/game/rng');
const { SPECIALS } = require('../.build/data/cards');
const { draft, person, occupancy, hidden, candidate } = require('../.build/game/special/model');
const { eligible } = require('../.build/game/special/ballot');

setRandom(seeded(97));
let now = 1000;
const coverage = new Set();
const players = Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, name: 'Игрок ' + i, isHuman: true }));
function game(cards, stage = 'discussion') {
  const s = draft(E.createGame(players, { hostId: 'host' }, now));
  s.round = 4;
  s.stage = stage;
  s.players.forEach((p, i) => {
    p.revealed.profession = true;
    p.cards.special = SPECIALS[(cards[i] ?? 11) - 1];
  });
  return s;
}
function action(g, id, a) {
  const r = A.applyAction(g, id, a, ++now);
  assert.ok(r.ok, JSON.stringify([id, a, r.error]));
  return r.state;
}
function use(g, i, choice) {
  const p = g.players[i];
  const option = A.viewFor(g, p.id).offer;
  const input = {
    type: 'useSpecial',
    gameId: g.id,
    round: g.round,
    cardId: p.cards.special.id,
    choice: choice ?? option.choices[0]?.value,
  };
  const before = JSON.stringify(g);
  const next = action(g, p.id, input);
  assert.equal(JSON.stringify(g), before, 'изменилось старое состояние');
  assert.equal(A.applyAction(next, p.id, input, now).ok, false, 'повторный розыгрыш');
  note(next);
  return next;
}
function note(g) {
  for (const e of g.effects.events) {
    assert.ok(e.title && e.detail);
    coverage.add(e.card);
  }
  return g;
}
function drain(g, choose) {
  for (let count = 0; g.secrets.tasks.length; count++) {
    assert.ok(count < 100);
    const q = g.secrets.tasks[0],
      owner = q.owner ?? g.hostId;
    const a = { type: 'answerSpecial', id: q.id, choice: choose?.(q) ?? q.choices[0].value };
    assert.equal(A.applyAction(g, 'nobody', a, now).ok, false);
    assert.equal(A.viewFor(g, 'nobody').question.choices.length, 0);
    g = action(g, owner, a);
    assert.equal(A.applyAction(g, owner, a, now).ok, false);
  }
  return note(g);
}
function ballot(g, votes) {
  return note(E.resolveRound({ ...g, stage: 'voting', votes }, ++now));
}
function final(g) {
  return drain(E.nextRound({ ...g, round: 5, stage: 'result' }, ++now));
}
function result(g) {
  return g.results[g.results.length - 1];
}
function loss(cards) {
  return drain(ballot(game(cards), { p0: 'p4', p1: 'p0', p2: 'p0', p3: 'p0', p4: 'p0', p5: 'p0' }));
}

assert.equal(SPECIALS.length, 100);
for (const [index, c] of SPECIALS.entries()) assert.equal(c.id, 'special_' + String(index + 1).padStart(3, '0'));

// Ни раскрытие особого условия, ни просмотр карты не расходуют её и не удваивают голос.
{
  let g = game([57, 8, 59, 61]);
  g.players[0].revealed.special = true;
  assert.equal(result(ballot(g, { p0: 'p4' })).tally.p4, 1);
  const a = { type: 'useSpecial', gameId: g.id, round: g.round, cardId: 'special_057', choice: 'play' };
  for (const bad of [{ gameId: 'old' }, { round: 3 }, { choice: 'forged' }, { cardId: 'special_058' }])
    assert.equal(A.applyAction(g, 'p0', { ...a, ...bad }).ok, false);
  assert.equal(A.applyAction(g, 'host', a).ok, false);
  assert.equal(A.applyAction({ ...g, round: 1 }, 'p0', { ...a, round: 1 }).ok, false);
  g = use(g, 0);
  g = use(g, 1, 'p2');
  g = use(g, 2);
  g = use(g, 3, 'p4');
  assert.ok(!eligible(g, 'p3'));
  assert.equal(A.applyAction({ ...g, stage: 'voting' }, 'p3', { type: 'vote', target: 'p0' }).ok, false);
  g = ballot(g, { p0: 'p2', p1: 'p5', p2: 'p5', p4: 'p5' });
  assert.equal(result(g).tally.p2, 0);
  assert.equal(result(g).tally.p5, 4);
  assert.equal(result(ballot(E.nextRound(g), { p0: 'p1' })).tally.p1, 1);
}
{
  let g = use(game([57, 8, 23]), 0);
  g = use(g, 1, 'p5');
  g = use(g, 2);
  assert.equal(result(ballot(g, { p0: 'p5', p1: 'p4' })).tally.p5, 8);
  const retry = ballot(g, { p1: 'p4', p2: 'p3', p3: 'p2' });
  assert.equal(retry.stage, 'voting');
  assert.deepEqual(retry.votes, {});
  assert.equal(result(ballot(retry, { p0: 'p4' })).tally.p4, 1);
}
{
  let g = use(game([98, 8, 57, 61]), 1, 'p5');
  g = use(g, 2);
  g = use(g, 3, 'p1');
  g = ballot(g, { p1: 'p5', p2: 'p5', p4: 'p0', p5: 'p0' });
  assert.equal(result(g).tally.p5, 8);
  const s = game([98, 8, 57, 23]);
  const huge = use(use(use(s, 1, 'p5'), 2), 3);
  // «Метка», «Дополнительный голос» и «Двойная ставка» перевешивают 4 голоса из 6.
  const out = ballot(huge, { p0: 'p5', p2: 'p5', p1: 'p0', p3: 'p0', p4: 'p0', p5: 'p0' });
  assert.equal(result(out).tally.p5, 12);
  assert.equal(result(out).tally.p0, 8);
  assert.ok(out.players[0].alive);
  for (const id of ['p1', 'p3', 'p4']) assert.equal(hidden(person(out, id)).length, 6);
  assert.equal(out.effects.used.p0, 'spent');
}
{
  const g = game([3, 47, 46, 55, 50, 90]);
  const reflected = use(g, 0, 'p1:health');
  assert.equal(reflected.players[0].revealed.health, true);
  assert.equal(reflected.players[1].revealed.health, false);
  assert.deepEqual(
    reflected.effects.events.map(x => x.card),
    [3, 47],
  );
  for (const i of [2, 3]) assert.equal(use(g, 0, 'p' + i + ':fact').players[i].revealed.fact, false);
  const swap = game([35, 50, 90]);
  const blocked = use(swap, 0, 'p1');
  assert.equal(blocked.effects.skip.p0, 5);
  assert.equal(blocked.players[0].cards.profession, swap.players[0].cards.profession);
  assert.equal(use(swap, 0, 'p2').players[2].cards.profession, swap.players[2].cards.profession);
  const counter = use(use(game([48, 80]), 0), 1);
  assert.equal(counter.seats, 3);
  assert.equal(counter.effects.veto.p1, 4);
  assert.equal(use(game([49, 57]), 0).effects.ban, true);
}
{
  // В этом же раунде ни принудительный показ, ни массовое раскрытие
  // не должны нарушать тайну «Зеркального обмена».
  const sealed = use(game([42, 14, 16, 3, 9]), 0, 'p1:health');
  assert.ok(!A.viewFor(sealed, 'p3').offer.choices.some(c => c.value === 'p1:health'));
  const choice = use(sealed, 1);
  assert.ok(
    choice.secrets.tasks
      .filter(q => ['p0', 'p1'].includes(q.owner))
      .every(q => q.choices.every(c => c.value !== 'health')),
  );
  const opened = use(drain(choice), 2);
  for (const p of opened.players.slice(0, 2)) {
    assert.ok(!p.revealed.health);
    assert.equal(A.viewFor(opened, 'p4').players.find(x => x.id === p.id).cards.health.title, '');
  }
  const unlocked = E.nextRound({ ...opened, stage: 'result' }, ++now);
  assert.ok(A.viewFor(unlocked, 'p3').offer.choices.some(c => c.value === 'p1:health'));
}
{
  const s = game([36, 42, 94, 100, 99, 63]);
  const before = s.players[1].cards.health.title;
  let g = use(s, 0, 'p1');
  assert.equal(g.players[0].cards.health.title, before);
  for (const id of ['p0', 'p1', 'p2', 'host']) {
    const v = A.viewFor(g, id);
    assert.ok(!('secrets' in v));
    assert.equal(!!v.effects.events[0].personal, id !== 'p2');
    if (id === 'p2') assert.ok(!JSON.stringify(v).includes(before));
  }
  g = use(g, 1, 'p2:baggage');
  assert.ok(!E.revealableKinds(g, g.players[2]).includes('baggage'));
  g = use(g, 2, 'p1');
  g = use(g, 3, 'p0');
  g = use(g, 4, 'p2');
  g = use(g, 5, 'p1');
  assert.equal(A.viewFor(g, 'p0').effects.events[2].target, undefined);
  assert.equal(A.viewFor(g, 'p0').effects.events[2].personal, undefined);
  g = drain(E.nextRound({ ...g, stage: 'result' }, ++now));
  assert.equal(hidden(g.players[1]).length, 5);
  assert.equal(g.effects.noVote.p0, 5);
  g = drain(E.startDiscussion(g, ++now));
  assert.ok(!g.secrets.traitor);
}
{
  let g = use(game([2, 4, 7]), 0, 'p1');
  assert.ok(!A.applyAction(g, 'p1', { type: 'chat', text: 'запрещено' }).ok);
  g = use(g, 1, 'p2');
  assert.equal(g.discussionSeconds, 120);
  assert.equal(A.applyAction(g, 'p3', { type: 'chat', text: 'перебиваю' }).ok, false);
  g = drain(g);
  g = drain(use(g, 2, 'p0'));
  assert.equal(g.discussionSeconds, 180);
  const timed = use(E.startTimer(game([13]), now), 0);
  assert.deepEqual(A.viewFor(timed, 'p1').offer.choices, []);
  assert.equal(A.applyAction(timed, 'host', { type: 'advance' }, now).ok, false);
  assert.equal(A.tick(timed, now + 10), timed);
  const finished = drain(A.tick(timed, (now += 61000)));
  assert.ok(!finished.effects.silenceUntil);
}
{
  const world = game([79, 80, 81, 89, 84, 88]);
  let g = use(use(use(use(world, 0), 1), 2), 3);
  assert.equal(g.seats, 4);
  g = use(g, 4, 'p1');
  assert.equal(occupancy(g), 5);
  g = use(g, 5);
  assert.equal(g.stage, 'voting');
  assert.equal(eligible(g, 'p5'), false);
  g = ballot(g, { p0: 'p1', p2: 'p4', p3: 'p1' });
  assert.equal(g.stage, 'discussion');
  assert.ok(!person(g, 'p1').alive && !person(g, 'p4').alive);
}
{
  let g = use(use(game([62, 63, 21, 20]), 0, 'p1:p5'), 1, 'p2');
  g = use(g, 2);
  const r = ballot(g, { p1: 'p4', p2: 'p0' });
  assert.equal(r.votes.p1, 'p5');
  assert.ok(result(r).openVotes);
  assert.ok(!result(ballot(use(g, 3), { p1: 'p4' })).openVotes);
  const duel = use(game([64]), 0);
  const r2 = ballot(duel, { p1: 'p0', p2: 'p0', p0: 'p4', p3: 'p4', p5: 'p4' });
  assert.equal(r2.stage, 'voting');
  assert.ok(r2.effects.ballot.includes('p0'));
  assert.equal(
    use(
      {
        ...r2,
        players: r2.players.map(p => (p.id === 'p2' ? { ...p, cards: { ...p.cards, special: SPECIALS[65] } } : p)),
      },
      2,
      'p1',
    ).effects.ballot.length,
    3,
  );
  const again = ballot(game([60, 66]), { p1: 'p0', p2: 'p0' });
  assert.deepEqual(A.viewFor(again, 'p1').offer.choices, []);
  assert.equal(again.effects.protected, 'p0');
  assert.equal(A.applyAction(again, 'p1', { type: 'vote', target: 'p0' }).ok, false);
  for (const pair of [false, true]) {
    const start = game([54, 84]);
    const delayed = ballot(pair ? use(start, 1, 'p0') : start, { p1: 'p0', p2: 'p0', p3: 'p0' });
    assert.deepEqual(result(delayed).shieldBlocked, ['p0']);
    assert.deepEqual(result(delayed).eliminated, []);
    const later = E.nextRound(delayed, ++now);
    assert.ok(!eligible(later, 'p0'));
    assert.ok(!candidate(later, 'p2', 'p0'));
    if (pair) assert.ok(!candidate(later, 'p2', 'p1'));
    const end = ballot(later, { p1: 'p4', p2: 'p3', p3: 'p4', p4: 'p3', p5: 'p4' });
    assert.equal(occupancy(end), end.seats);
    assert.ok(!end.players[0].alive);
    if (pair) assert.ok(!end.players[1].alive);
    assert.equal(end.effects.events.filter(x => x.card === 54).length, 2);
  }
  const transfer = ballot(use(game([58]), 0, 'p4'), { p1: 'p0', p2: 'p0', p3: 'p4' });
  assert.equal(result(transfer).tally.p4, 2);
}
{
  for (const n of [43, 91, 92, 95, 97]) {
    const g = loss([n, 67, 44, 12, 86]);
    assert.ok(g.effects.double.includes('p1'));
    if (n === 95 || n === 97) final(g);
    if (n === 43) assert.ok(g.effects.extra.p1);
    if (n === 92) assert.equal(g.effects.veto.p1, 6);
    use(g, 2);
    use(g, 4);
  }
  const g = ballot(game([11, 12]), { p0: 'p1', p1: 'p4', p2: 'p4', p3: 'p4' });
  use(g, 1);
}
{
  const g = game([22, 18, 1, 6, 93]);
  const muted = drain(E.startVoting(use(g, 0)), q => q.choices[1].value);
  assert.equal(muted.effects.mute.p0, 5);
  assert.equal(drain(use(g, 1), q => (q.purpose === 'liar' ? 'p0' : 'ok')).effects.skip.p0, 5);
  for (const i of [2, 3, 4]) {
    const x = drain(use(g, i), q => q.choices[q.choices.length - 1].value);
    if (i === 2) assert.equal(hidden(x.players[0]).length, 6);
    else assert.equal(x.effects.noVote.p0, 4);
  }
}
for (const n of [31, 32, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 82, 83, 87]) {
  const g = loss([11, n]);
  g.seats = n === 83 ? 4 : n === 87 ? 6 : 5;
  if (n === 87) {
    g.players[0].cards.special = SPECIALS[86];
    g.players[1].cards.special = SPECIALS[10];
  }
  const f = final(g);
  assert.ok(f.final && f.effects.events.some(ev => ev.card === n), 'финал ' + n);
  assert.ok(occupancy(f) <= f.seats);
}
for (let n = 1; n <= 100; n++) {
  if (coverage.has(n)) continue;
  let g = game([n], n === 65 ? 'voting' : 'discussion');
  if (n === 57) g = game([57]);
  const opts = A.viewFor(g, 'p0').offer.choices;
  if (opts.length) {
    const after = drain(use(g, 0));
    assert.ok(after.effects.used.p0);
  }
}
assert.deepEqual(
  SPECIALS.map((_, i) => i + 1).filter(n => !coverage.has(n)),
  [],
);
// Выбор другого игрока, запасной ответ ведущего и пауза общего таймера.
{
  const base = E.startTimer(game([9]), ++now);
  const pending = use(base, 0, 'p1:fact');
  const q = pending.secrets.tasks[0];
  assert.equal(A.secondsLeft(pending, now), null);
  assert.equal(A.viewFor(pending, 'host').question.hostCanPass, true);
  assert.equal(A.applyAction(pending, 'p2', { type: 'passSpecial', id: q.id }, now).ok, false);
  assert.equal(A.applyAction(pending, 'p1', { type: 'passSpecial', id: q.id }, now).ok, false);
  assert.equal(A.tick(pending, q.until - 1), pending);
  const passed = action(pending, 'host', { type: 'passSpecial', id: q.id });
  assert.equal(passed.effects.noVote.p1, passed.round);
  const timed = A.tick(pending, q.until);
  assert.equal(timed.effects.pending, false);
  assert.equal(timed.discussionEndsAt, base.discussionEndsAt + 90000);
  assert.equal(timed.effects.noVote.p1, timed.round);
  assert.equal(
    A.applyAction(timed, 'p1', { type: 'answerSpecial', id: q.id, choice: 'health' }, q.until + 1).ok,
    false,
  );
}
// Игрок отключился до второй сводки. Ни смена ведущего, ни новая партия не должны её стереть.
{
  const R = require('../.build/game/room');
  let room = R.createRoom('1234', { id: 'host', name: 'Связист' }, { hostPlays: false }, ++now);
  for (const p of players) room = R.joinRoom(room, p, ++now).room;
  const move = (id, a) => {
    const res = R.applyRoomAction(room, id, a, ++now);
    assert.ok(res.ok, res.error);
    room = res.room;
  };
  const view = id => R.roomView(room, id, now);
  const ack = id => ({ type: 'readNotice', id });
  move('host', { type: 'start' });
  room.game = game([3, 47, 57]);
  move('p0', { type: 'useSpecial', cardId: 'special_003', round: 4, gameId: room.game.id, choice: 'p1:health' });
  const [first, second] = room.game.effects.events;
  assert.equal(view('host').unread, 2);
  assert.equal(R.applyRoomAction(room, 'p2', ack(second.id), ++now).ok, false);
  move('p2', ack(first.id));
  assert.equal(R.applyRoomAction(room, 'p2', ack(first.id), ++now).ok, false);
  assert.equal(view('host').notice.id, first.id);
  move('host', { type: 'transferHost', id: 'p2' });
  move('p2', { type: 'toLobby' });
  assert.equal(view('p2').notice.id, second.id);
  move('p2', { type: 'start' });
  assert.notEqual(room.game.id, first.id.split('.')[0]);
  assert.equal(view('p2').notice.id, second.id);
  move('p2', ack(second.id));
  assert.equal(view('p2').unread, 0);
  assert.equal(view('p1').unread, 2);
}
console.log('Все 100 условий, выбор, маскировка, повторный ввод и взаимодействия — OK');
