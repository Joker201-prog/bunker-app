import { pick, shuffle } from '../rng';
import { buildFinal } from '../report';
import type { Player } from '../types';
import {
  addExtra,
  announce,
  available,
  choice,
  live,
  named,
  numberOf,
  occupancy,
  own,
  paired,
  person,
  spend,
  task,
  traits,
  yesNo,
  type Draft,
} from './model';
import { bunker, food, recordLoss, redraw } from './cards';

export function returnGroup(g: Draft, id: string) {
  for (const member of paired(g, id)) person(g, member).alive = true;
}

function removeGroup(g: Draft, id: string) {
  for (const member of paired(g, id)) recordLoss(g, person(g, member));
}

function ready(g: Draft, n: number) {
  return g.players.find(p => numberOf(p) === n && available(g, p));
}

export function beginFinal(g: Draft) {
  g.secrets.finalPhase = 'ticket';
  const ticket = ready(g, 75);
  const out = g.players.filter(p => !p.alive);
  if (ticket?.alive && out.length) {
    spend(g, ticket);
    announce(g, ticket.id, 75, 'Один изгнанный вернётся на финальный отбор. Число мест сохранится.');
    task(g, 75, ticket.id, ticket.id, 'ticket', 'Кому дать второй шанс?', out.map(named));
  }
}

function settleSeats(g: Draft) {
  const h = g.secrets;
  const venom = ready(g, 97);
  if (venom && !venom.alive) {
    const votes = h.against[venom.id] ?? [];
    const last = person(g, votes[votes.length - 1]);
    if (last?.alive && occupancy(g) > 1) {
      spend(g, venom);
      h.blockedEntry = paired(g, last.id);
      removeGroup(g, last.id);
      announce(g, venom.id, 97, 'Последний проголосовавший против автора остаётся за дверью.', last.id);
    }
  }
  const tight = ready(g, 82);
  const saboteur = ready(g, 95);
  for (const p of [tight, saboteur]) {
    if (!p || g.seats <= 1 || (p === tight ? g.seats !== occupancy(g) : p.alive)) continue;
    spend(g, p);
    g.seats--;
    announce(g, p.id, numberOf(p), 'Одно место потеряно. Осталось — ' + g.seats + '.');
  }
  const roomy = ready(g, 83);
  if (roomy && !g.effects.lockSeats && occupancy(g) === g.seats + 1) {
    spend(g, roomy);
    g.seats++;
    announce(g, roomy.id, 83, 'Появилось ещё одно место. Теперь их ' + g.seats + '.');
  }
  if (h.wait && occupancy(g) < g.seats) {
    const [a, id] = h.wait;
    if (!person(g, id).alive && !h.blockedEntry?.includes(id)) {
      returnGroup(g, id);
      announce(g, a, 86, 'Свободное место отдано по списку ожидания.', id, 'outcome');
    }
  }
  const spare = ready(g, 87);
  if (spare && !spare.alive && occupancy(g) < g.seats && !h.blockedEntry?.includes(spare.id)) {
    spend(g, spare);
    returnGroup(g, spare.id);
    announce(g, spare.id, 87, 'Игрок вернулся и занял свободную койку.');
  }

  if (occupancy(g) <= g.seats) return;
  h.candidates = {};
  const origin =
    g.effects.events
      .slice()
      .reverse()
      .find(x => [75, 82, 95, 81, 80, 84, 15, 60].includes(x.card)) ??
    g.effects.events[g.effects.events.length - 1];
  if (!origin) return;
  for (const v of live(g)) {
    task(
      g,
      origin.card,
      origin.actor,
      v.id,
      'finalVote',
      'Мест не хватает. Кто останется за дверью?',
      live(g)
        .filter(p => !paired(g, v.id).includes(p.id))
        .map(named),
    );
  }
}

function narrow(g: Draft) {
  const ballots = Object.values(g.secrets.candidates ?? {});
  const groups = shuffle(live(g).filter(p => paired(g, p.id)[0] === p.id));
  const weight = (p: Player) => ballots.filter(id => paired(g, p.id).includes(id)).length;
  const out: string[] = [];
  for (const p of groups.sort((a, b) => weight(b) - weight(a))) {
    if (occupancy(g) <= g.seats) break;
    out.push(...paired(g, p.id).map(id => person(g, id).name));
    removeGroup(g, p.id);
  }
  const event =
    g.effects.events
      .slice()
      .reverse()
      .find(x => [75, 82, 95, 81, 80, 84, 15, 60].includes(x.card)) ??
    g.effects.events[g.effects.events.length - 1];
  if (out.length && event)
    announce(
      g,
      event.actor,
      event.card,
      'По итогам финального отбора за дверью — ' + out.join(', ') + '.',
      undefined,
      'outcome',
    );
}

function balance(g: Draft) {
  const key = g.effects.split;
  const event = g.effects.events.find(e => e.card === 85 && e.kind === 'play');
  if (!key || !event) return;
  const has = (p: Player) =>
    key === 'sex' ? p.cards.biology.title.startsWith('Муж') : p.cards.profession.tags.some(t => t === key);
  const singles = g.players.filter(p => paired(g, p.id).length === 1 && !g.secrets.blockedEntry?.includes(p.id));
  const inside = live(g).filter(has).length;
  const count = live(g).length;
  const swap = inside > count / 2;
  const delta = Math.floor(Math.abs(inside - count / 2));
  const incoming = singles.filter(p => !p.alive && has(p) !== swap).reverse();
  const outgoing = singles
    .filter(p => p.alive && has(p) === swap)
    .sort(
      (a, b) =>
        (g.results[g.results.length - 1]?.tally[b.id] ?? 0) - (g.results[g.results.length - 1]?.tally[a.id] ?? 0),
    );
  if (incoming.length < delta || outgoing.length < delta) {
    announce(g, event.actor, 85, 'Поровну разделить места не удалось. Состав сохранён.', undefined, 'outcome');
    return;
  }
  const changes = [];
  for (let i = 0; i < delta; i++) {
    removeGroup(g, outgoing[i].id);
    returnGroup(g, incoming[i].id);
    changes.push(outgoing[i].name + ' → ' + incoming[i].name);
  }
  announce(
    g,
    event.actor,
    85,
    'Места распределены поровну с учётом нечётного состава. ' + changes.join(', '),
    undefined,
    'outcome',
  );
}

const policies = [choice('food', 'Сберечь продукты'), choice('engineering', 'Укрепить оборудование')];

function admit(g: Draft, p: Player) {
  if (!available(g, p)) return;
  const id = p.id,
    n = numberOf(p);
  const say = (text: string, note?: string) => {
    spend(g, p);
    announce(g, id, n, text, undefined, 'play', note ? { [id]: note } : undefined);
  };
  switch (n) {
    case 31:
      say(food(g, -1, 'Испорченные консервы'));
      break;
    case 32:
      say(bunker(g, 'Запасной генератор', 'Электричества хватит на весь срок.', 2, 'energy'));
      break;
    case 68:
      say('У игрока есть личный паёк.');
      task(g, n, id, id, 'rationShare', 'Что сделать с пайком?', yesNo('Разделить со всеми', 'Оставить себе'));
      break;
    case 69: {
      const card = redraw(g, 'baggage');
      addExtra(g, p, card);
      say('В чемодане нашлась дополнительная вещь.', card.title);
      break;
    }
    case 70:
      say('Одна характеристика заменится новой.');
      task(
        g,
        n,
        id,
        id,
        'newStart',
        'Какую карту заменить?',
        traits.map(k => own(p, k)),
      );
      break;
    case 71:
      say(
        'Находка передана лично владельцу ключа.',
        pick([
          'Записка из диспетчерской. ' + g.catastrophe.outside,
          'Записка с поверхности. ' + g.catastrophe.survivors,
          'Из архива станции. ' + g.catastrophe.monthsReason,
        ]),
      );
      break;
    case 72:
      say('При выборе плана выживания голос автора считается за два.');
      break;
    case 73:
      say('При равенстве голосов последнее слово за автором.');
      break;
    case 74: {
      const last = g.results
        .flatMap(r => r.eliminated)
        .reverse()
        .find(x => !person(g, x).alive && g.secrets.lost[x]?.length);
      if (last) {
        const card = person(g, last).cards[pick(g.secrets.lost[last])];
        addExtra(g, p, card);
        say('Получено наследство игрока ' + person(g, last).name + '.', card.title);
      }
      break;
    }
    case 76:
      say('Автор может задать один вопрос о внешнем мире.');
      task(g, n, id, id, 'question', 'Что узнать у ведущего?', [
        choice('outside', 'Что происходит снаружи?'),
        choice('survivors', 'Кто выжил?'),
        choice('term', 'Почему придётся оставаться здесь?'),
      ]);
      break;
    case 77: {
      const reward = redraw(g, pick(traits));
      addExtra(g, p, reward);
      say('Награда получена. Взамен нужно отдать одну характеристику.', reward.title);
      task(
        g,
        n,
        id,
        id,
        'gift',
        'Кому отдать одну из своих карт?',
        live(g)
          .filter(t => t !== p)
          .flatMap(t => traits.map(k => choice(t.id + ':' + k, own(p, k).label, t.name))),
      );
      break;
    }
    case 78:
      say('Ведущий решит судьбу запаса.');
      task(g, n, id, null, 'supplies', 'Добавить единицу еды?', yesNo('Открыть запас', 'Оставить запечатанным'));
      break;
  }
}

export function decidePolicy(g: Draft, winner: string) {
  const event = g.effects.events.find(x => x.card === 72 || x.card === 73)!;
  const text =
    winner === 'food'
      ? food(g, 1, 'Экономный план')
      : bunker(g, 'Инженерный план', 'Обитатели укрепили оборудование.', 1, 'engineering');
  announce(g, event.actor, event.card, 'Решение совета. ' + text, undefined, 'outcome');
}

/** Конечный автомат финала. До закрытия выбора не формируем устаревший отчёт. */
export function progressFinal(g: Draft) {
  const h = g.secrets;
  if (h.finalPhase === 'ticket') {
    h.finalPhase = 'vote';
    settleSeats(g);
  } else if (h.finalPhase === 'vote') {
    h.finalPhase = 'admission';
    narrow(g);
    balance(g);
    for (const p of live(g)) admit(g, p);
  } else if (h.finalPhase === 'admission') {
    h.finalPhase = 'policy';
    const leader = g.effects.events.find(e => e.card === 73);
    const origin = leader ?? g.effects.events.find(e => e.card === 72);
    if (origin) {
      h.policy = {};
      h.councilLeader = leader?.actor;
      for (const voter of live(g))
        task(g, origin.card, origin.actor, voter.id, 'council', 'Какой план выживания выбрать?', policies);
    }
  } else if (h.finalPhase === 'policy') {
    h.finalPhase = 'complete';
    if (h.policy) {
      let score = 0;
      for (const [voter, plan] of Object.entries(h.policy)) {
        const weight = numberOf(person(g, voter)) === 72 && g.effects.used[voter] === 'spent' ? 2 : 1;
        score += weight * (plan === 'food' ? 1 : -1);
      }
      if (!score && h.councilLeader)
        task(g, 73, h.councilLeader, h.councilLeader, 'tie', 'Ничья. За вами последнее слово.', policies);
      else decidePolicy(g, score ? (score > 0 ? 'food' : 'engineering') : pick(policies).value);
    }
  } else if (h.finalPhase === 'complete') {
    delete h.finalPhase;
    g.stage = 'final';
    g.final = buildFinal(g);
  }
}
