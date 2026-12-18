// Выполняет реальные действия через комнаты. Старые проверки базового режима идут отдельно.
const assert = require('node:assert/strict');
const { seeded, setRandom, pick, rng } = require('../.build/game/rng');
const { createRoom, joinRoom, applyRoomAction, roomView, tickRoom } = require('../.build/game/room');
const { currentTurn, revealableKinds } = require('../.build/game/engine');
const { candidate, occupancy, live, person } = require('../.build/game/special/model');
const { eligible } = require('../.build/game/special/ballot');
const { offerFor } = require('../.build/game/special/choices');
const coverage = new Set();
let rooms = 0,
  events = 0,
  reads = 0;
const start = Number(process.argv[3] || 1);
const limit = Number(process.argv[2] || 500);
for (let seed = start; seed < start + limit; seed++) {
  let now = 1000000;
  setRandom(seeded(seed));
  const count = 4 + (seed % 13);
  const hostPlays = seed % 5 !== 0;
  const n = Math.min(count, 1 + (seed % 6));
  let room = createRoom('1234', { id: 'p0', name: 'Ведущий' }, { hostPlays }, now);
  function move(user, action) {
    const result = applyRoomAction(room, user, action, ++now);
    if (!result.ok) throw Error(JSON.stringify([user, action, result.error]));
    room = result.room;
  }
  for (let i = 1; i < n + Number(!hostPlays); i++)
    room = joinRoom(room, { id: 'p' + i, name: 'Игрок' + i }, now).room;
  for (let i = n; i < count; i++) move('p0', { type: 'addBot' });
  move('p0', { type: 'start' });
  try {
    for (let i = 0; i < 500; i++) {
      const g = room.game;
      assert.ok(g.seats > 0 && g.seats <= count);
      assert.ok(live(g).length);
      for (const [a, b] of g.effects?.pairs || []) assert.equal(person(g, a).alive, person(g, b).alive);
      if (g.stage === 'final') break;
      const task = g.secrets?.tasks[0];
      if (task) {
        const id = task.owner ?? g.hostId;
        const view = roomView(room, id, now).game;
        assert.ok(!view.secrets && view.question.choices.length);
        move(id, { type: 'answerSpecial', id: task.id, choice: pick(view.question.choices).value });
        continue;
      }
      if (g.effects?.silenceUntil) {
        room = tickRoom(room, (now = g.effects.silenceUntil + 1));
        continue;
      }
      const willing = live(g).filter(p => p.isHuman && offerFor(g, p.id)?.choices.length);
      if (willing.length && rng.next() < 0.72) {
        const p = pick(willing);
        const offer = roomView(room, p.id, now).game.offer;
        move(p.id, {
          type: 'useSpecial',
          cardId: p.cards.special.id,
          gameId: g.id,
          round: g.round,
          choice: pick(offer.choices).value,
        });
        continue;
      }
      if (g.stage === 'table') {
        const id = currentTurn(g);
        if (!id) {
          move(g.hostId, { type: 'advance' });
          continue;
        }
        const p = person(g, id);
        if (!p.isHuman) room = tickRoom(room, (now += 1200));
        else move(id, { type: 'reveal', kind: pick(revealableKinds(g, p)) });
      } else if (g.stage === 'voting') {
        const voter = live(g).find(p => p.isHuman && !g.votes[p.id] && eligible(g, p.id));
        if (!voter) move(g.hostId, { type: 'advance' });
        else {
          const options = live(g).filter(
            p =>
              candidate(g, voter.id, p.id) && !(g.secrets?.ally?.[0] === voter.id && g.secrets.ally[1] === p.id),
          );
          if (options.length) move(voter.id, { type: 'vote', target: pick(options).id });
          else move(g.hostId, { type: 'advance' });
        }
      } else if (g.secrets?.botAt && (g.secrets.botsPlayed || 0) < 2 && g.round >= 2 && rng.next() < 0.86) {
        room = tickRoom(room, (now = Math.max(now + 10, g.secrets.botAt + 1)));
      } else move(g.hostId, { type: 'advance' });
    }
    const g = room.game;
    assert.equal(g.stage, 'final');
    assert.ok(g.final && Number.isFinite(g.final.score) && g.final.survivors.length);
    assert.equal(g.results.length, 5);
    assert.ok(occupancy(g) <= g.seats);
    const log = g.effects.events;
    for (const event of log) {
      coverage.add(event.card);
      events++;
      assert.ok(event.title && event.detail);
    }
    assert.equal(new Set(log.map(e => e.id)).size, log.length);
    for (const m of room.members.filter(m => !m.isBot)) {
      assert.deepEqual(
        (room.inbox?.[m.id] || []).map(e => e.id),
        log.map(e => e.id),
      );
      if (m.id === 'p0')
        for (const event of log) {
          assert.equal(room.inbox[m.id][0].id, event.id);
          move(m.id, { type: 'readNotice', id: event.id });
          reads++;
        }
    }
    rooms++;
  } catch (error) {
    const g = room.game;
    console.error({
      seed,
      stage: g.stage,
      round: g.round,
      cards: g.effects?.events.map(e => e.card),
      task: g.secrets?.tasks[0]?.purpose,
    });
    throw error;
  }
}
console.log({
  rooms,
  events,
  reads,
  coverage: coverage.size,
  missing: Array.from({ length: 100 }, (_, i) => i + 1).filter(i => !coverage.has(i)),
});
