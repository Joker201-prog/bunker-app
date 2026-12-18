import { pick, rng } from '../rng';
import type { GameState, Player, RoundResult } from '../types';
import { recordLoss } from './cards';
import {
  announce,
  available,
  canVote,
  candidate,
  choice,
  draft,
  exposeRandom,
  live,
  log,
  named,
  numberOf,
  occupancy,
  paired,
  person,
  plan,
  protectedGroup,
  spend,
  task,
  type Draft,
} from './model';

export function voteCount(s: GameState) {
  return s.effects?.extraVote ? 1 : (s.elimsPerRound[s.round - 1] ?? 0);
}

export function eligible(s: GameState, id: string) {
  return canVote(s, id) && live(s).some(q => candidate(s, id, q.id));
}

function prepareVotes(g: Draft) {
  const { forced, ally } = g.secrets;
  if (ally && canVote(g, ally[1]) && candidate(g, ally[1], g.votes[ally[0]])) g.votes[ally[1]] = g.votes[ally[0]];
  if (forced && canVote(g, forced[0]) && candidate(g, forced[0], forced[1])) g.votes[forced[0]] = forced[1];
  for (const [voter, target] of Object.entries(g.votes)) {
    if (!canVote(g, voter) || !candidate(g, voter, target)) delete g.votes[voter];
  }
  const cancel = live(g).find(p => numberOf(p) === 59 && g.effects.used[p.id] === 'armed');
  if (cancel) {
    const voters = Object.keys(g.votes).filter(v => g.votes[v] === cancel.id);
    if (voters.length) delete g.votes[pick(voters)];
    spend(g, cancel);
    announce(
      g,
      cancel.id,
      59,
      voters.length ? 'Один голос отменён до подсчёта.' : 'Голосов против не было.',
      undefined,
      'outcome',
    );
  }
}

function count(g: Draft) {
  const e = g.effects;
  const tally: Record<string, number> = {};
  for (const p of live(g)) tally[p.id] = 0;
  for (const [voter, target] of Object.entries(g.votes)) {
    const weight = (e.double.includes(voter) ? 2 : 1) * (e.doubled ? 2 : 1) * (e.mark === target ? 2 : 1);
    tally[target] += weight;
  }
  return tally;
}

type Rank = { p: Player; votes: number; burden: boolean; tie: number };
function order(g: Draft, tally: Record<string, number>): Rank[] {
  const e = g.effects;
  return live(g)
    .filter(p => paired(g, p.id)[0] === p.id)
    .map(p => {
      const ids = paired(g, p.id);
      return {
        p,
        votes: ids.reduce((sum, id) => sum + tally[id], 0),
        burden: ids.some(id => e.burden.includes(id)),
        tie: rng.next(),
      };
    })
    .filter(({ p }) => {
      const ids = paired(g, p.id);
      return (!e.ballot || ids.some(id => e.ballot!.includes(id))) && !protectedGroup(g, p.id);
    })
    .sort((a, b) => b.votes - a.votes || Number(b.burden) - Number(a.burden) || a.tie - b.tie);
}

function runoff(g: Draft, p: Player, detail: string, ballot?: string[]) {
  spend(g, p);
  announce(g, p.id, numberOf(p), detail, undefined, 'outcome');
  g.effects.repeat = true;
  g.effects.ballot = ballot;
  g.votes = {};
  g.votingEndsAt = null;
  // Усиление действует ровно на один подсчёт, даже когда назначен второй тур.
  g.effects.double = [];
  delete g.effects.doubled;
  delete g.secrets.forced;
  delete g.secrets.ally;
  return g;
}

function onLoss(g: Draft, p: Player) {
  const e = g.effects;
  const id = p.id;
  const n = numberOf(p);
  const against = g.secrets.against[id].map(v => person(g, v)).filter(v => v.alive);
  if (e.cot === id) {
    delete e.cot;
    g.seats = Math.max(1, g.seats - 1);
    announce(g, id, 81, 'Раскладушку убрали. Осталось мест — ' + g.seats + '.', undefined, 'outcome');
  }
  if (!available(g, p)) return;
  if (n === 43) {
    const choices = live(g).flatMap(q =>
      g.secrets.lost[id].map(k => choice(q.id + ':' + k, p.cards[k].title, q.name)),
    );
    if (choices.length) {
      spend(g, p);
      announce(g, id, n, 'Изгнанный выбирает, кому передать одну из закрытых карт.');
      task(g, n, id, id, 'adopt', 'Выберите получателя и карту. Подарок будет открыт всем.', choices);
    }
  }
  if (n === 91) {
    const first = person(g, g.secrets.against[id][0]);
    if (first) {
      spend(g, p);
      announce(g, id, n, exposeRandom(g, first, 2), first.id);
    }
  }
  if (n === 92 && against.length) {
    spend(g, p);
    announce(g, id, n, 'Один из проголосовавших против автора лишится права на особые условия.');
    task(g, n, id, id, 'revenge', 'Кому запретить особые условия до конца партии?', against.map(named));
  }
}

function afterCount(g: Draft, eliminated: string[]) {
  for (const id of eliminated) onLoss(g, person(g, id));
  for (const p of live(g)) {
    if (!available(g, p)) continue;
    const n = numberOf(p);
    if (n === 67 && eliminated.includes(g.votes[p.id]) && g.round < g.totalRounds) {
      spend(g, p);
      g.effects.double.push(p.id);
      announce(g, p.id, n, 'Голос против выбывшего усилил следующий голос.');
    }
    const voters = Object.keys(g.votes).filter(id => g.votes[id] === p.id);
    if (n === 98 && voters.length > (live(g).length + eliminated.length) / 2) {
      spend(g, p);
      announce(g, p.id, n, voters.map(v => exposeRandom(g, person(g, v))).join('\n'));
    }
  }
}

export function resolveBallot(s: GameState, now: number) {
  const g = draft(s);
  const e = g.effects;
  const h = g.secrets;
  const need = Math.min(voteCount(g), Math.max(0, occupancy(g) - Number(!!e.deferred) - 1));
  const playing = live(g);
  if (need) prepareVotes(g);
  const tally = count(g);
  let ranked = order(g, tally);
  const doomed = () => ranked.slice(0, need).flatMap(x => paired(g, x.p.id));
  const move = playing.find(p => numberOf(p) === 58 && e.used[p.id] === 'armed');
  if (need && move && h.reserved?.[move.id]) {
    const target = h.reserved[move.id];
    const transfer = doomed().includes(move.id) && tally[move.id] > 0 && person(g, target).alive;
    if (transfer) {
      tally[move.id]--;
      tally[target]++;
      ranked = order(g, tally);
    }
    spend(g, move);
    announce(g, move.id, 58, transfer ? 'Один голос перенесён.' : 'Перенос не понадобился.', target, 'outcome');
  }
  if (need && !e.repeat && !e.extraVote) {
    const recount = playing.find(p => numberOf(p) === 60 && available(g, p) && doomed().includes(p.id));
    if (recount && ranked.length > need) {
      e.protected = recount.id;
      e.noVote[recount.id] = g.round + 1;
      return runoff(
        g,
        recount,
        'Переголосование. На этот раз автор защищён. Следующий раунд он пропустит при голосовании.',
      );
    }
    const second =
      ranked[1] &&
      paired(g, ranked[1].p.id)
        .map(id => person(g, id))
        .find(p => numberOf(p) === 64 && e.used[p.id] === 'armed');
    if (second && ranked[1].votes > 0) {
      const duel = ranked.slice(0, 2).flatMap(x => paired(g, x.p.id));
      return runoff(
        g,
        second,
        'Второй тур между лидерами — ' + duel.map(id => person(g, id).name).join(', ') + '.',
        duel,
      );
    }
    const stake = playing.find(p => numberOf(p) === 23 && e.used[p.id] === 'spent');
    const sum = Object.values(tally).reduce((x, y) => x + y, 0);
    if (stake && e.doubled && (ranked[0]?.votes ?? 0) <= sum / 2)
      return runoff(g, stake, 'Никто не получил больше половины голосов. Повторите голосование.');
  }
  for (const p of playing)
    if (numberOf(p) === 64 && e.used[p.id] === 'armed') {
      spend(g, p);
      announce(g, p.id, 64, 'Условие для дуэли не выполнено.', undefined, 'outcome');
    }

  const eliminated: string[] = [];
  const shieldBlocked: string[] = [];
  let boundary: Rank | undefined;
  let removed = 0;
  for (const r of ranked) {
    if (removed >= need || occupancy(g) <= 1) break;
    const ids = paired(g, r.p.id);
    const insured = ids
      .map(id => person(g, id))
      .find(p => numberOf(p) === 54 && available(g, p) && g.round < g.totalRounds);
    if (insured) {
      spend(g, insured);
      e.deferred = { id: insured.id, until: g.round + 1 };
      removed++;
      boundary = r;
      shieldBlocked.push(insured.id);
      announce(g, insured.id, 54, 'Ещё один круг в игре. В следующем раунде нет права голоса.');
      continue;
    }
    boundary = r;
    for (const id of ids) {
      recordLoss(g, person(g, id));
      eliminated.push(id);
    }
    removed++;
  }
  if (!e.extraVote && e.deferred && e.deferred.until === g.round) {
    const owner = e.deferred.id;
    const group = paired(g, owner);
    for (const id of group) {
      recordLoss(g, person(g, id));
      eliminated.push(id);
    }
    announce(
      g,
      owner,
      54,
      'Дополнительный раунд завершён. За дверью — ' + group.map(id => person(g, id).name).join(', ') + '.',
      undefined,
      'outcome',
    );
    delete e.deferred;
  }
  const tieBroken =
    !!boundary &&
    boundary.votes > 0 &&
    ranked.some(
      r =>
        r.votes === boundary!.votes &&
        r.burden === boundary!.burden &&
        r.p.alive &&
        !paired(g, r.p.id).some(id => shieldBlocked.includes(id)),
    );
  const result: RoundResult = { round: g.round, tally, eliminated, shieldBlocked, tieBroken, hadBallot: need > 0 };
  if (e.publicBallot && need) {
    result.openVotes = { ...g.votes };
    log(
      g,
      'Открытое голосование. ' +
        Object.entries(g.votes)
          .map(([v, t]) => person(g, v).name + ' → ' + person(g, t).name)
          .join(', '),
    );
  }
  h.lastVotes = { ...g.votes };
  if (need) {
    e.double = [];
    delete h.forced;
    delete h.ally;
    delete e.doubled;
    delete e.ballot;
    delete e.immune;
    delete e.protected;
    delete e.repeat;
    afterCount(g, eliminated);
  }
  g.votingEndsAt = null;
  if (e.extraVote) {
    announce(
      g,
      e.extraVote,
      88,
      'Внеочередной отбор завершён. Выбыли — ' +
        (eliminated.map(id => person(g, id).name).join(', ') || 'никто') +
        '.',
      undefined,
      'outcome',
    );
    delete e.extraVote;
    g.stage = 'discussion';
    g.nextBotChatAt = now + 3000;
    g.votes = {};
    plan(g);
    return g;
  }
  g.stage = 'result';
  g.results = [...g.results, result];
  plan(g, g.round + 1);
  return g;
}
