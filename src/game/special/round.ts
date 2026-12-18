import { KIND_LABEL } from '../../data/cards';
import { pick } from '../rng';
import type { GameState } from '../types';
import { silenceEnds, swap } from './cards';
import { offerFor } from './choices';
import { announce, choice, draft, hidden, live, log, named, numberOf, person, task, type Draft } from './model';
import { playSpecial } from './play';
import { settle } from './tasks';

export function nextEffects(g: Draft) {
  const e = g.effects,
    h = g.secrets;
  for (const [a, b] of h.loans) {
    swap(person(g, a), person(g, b), 'hobby');
    announce(g, a, 40, 'Хобби вернулись владельцам.', b, 'outcome');
  }
  h.loans = [];
  h.botsPlayed = 0;
  delete h.botAt;
  if (e.baseDiscussion) g.discussionSeconds = e.baseDiscussion;
  delete e.baseDiscussion;
  delete e.ban;
  delete e.mark;
  delete e.noTopics;
  delete e.publicBallot;
  delete e.silenceUntil;
  delete e.locked;
  delete e.speech;
  for (const p of live(g)) {
    if (e.skip[p.id] === g.round) {
      g.revealedThisRound[p.id] = true;
      log(g, p.name + ' пропускает раскрытие из-за особого условия.');
    }
  }
  if (h.curse) {
    const [a, id] = h.curse;
    if (person(g, id).alive) {
      e.noVote[id] = g.round;
      announce(g, a, 100, 'Проклятие раскрыто. В этом раунде игрок не голосует.', id, 'outcome');
    } else announce(g, a, 100, 'Получатель уже за дверью. Проклятие снято.', undefined, 'outcome');
    delete h.curse;
  }
  if (h.bomb) {
    const [a, id] = h.bomb;
    const p = person(g, id);
    const keys = hidden(p);
    if (keys.length) {
      const choices = keys.flatMap((k, i) =>
        keys.slice(i + 1).map(other => choice(k + ':' + other, KIND_LABEL[k] + ' + ' + KIND_LABEL[other])),
      );
      if (!choices.length) choices.push(choice(keys[0], KIND_LABEL[keys[0]]));
      task(g, 94, a, null, 'bomb', 'Что откроет ' + p.name + '?', choices, id);
    } else announce(g, a, 94, 'У цели нет закрытых карт.', undefined, 'outcome');
    delete h.bomb;
  }
}

export function decidePenalty(s: GameState, now: number) {
  if (!s.effects?.noTopics) return;
  const g = draft(s);
  const event = g.effects.events.find(x => x.card === 22 && x.kind === 'play');
  delete g.effects.noTopics;
  if (event)
    task(g, 22, event.actor, null, 'ban', 'Кто нарушил запрет на обсуждение профессий и здоровья?', [
      choice('none', 'Никто'),
      ...live(g).map(named),
    ]);
  g.discussionEndsAt = null;
  return settle(g, now);
}

/** Одна карта за раз, чтобы стол не засыпало уведомлениями в начале обсуждения. */
export function conditionTick(s: GameState, now: number): GameState | undefined {
  const next = s.secrets?.tasks[0];
  if (next) {
    const owner = next.owner ?? s.hostId;
    return !owner || person(s, owner)?.isHuman === false || now >= (next.until ?? 0) ? settle(draft(s), now) : s;
  }
  if (s.effects?.silenceUntil) {
    if (now < s.effects.silenceUntil) return s;
    const g = draft(s);
    silenceEnds(g, now);
    return settle(g, now);
  }
  if (
    s.round < 2 ||
    (s.stage !== 'discussion' && s.stage !== 'result') ||
    (s.secrets?.botsPlayed ?? 0) >= 2 ||
    !s.secrets?.botAt ||
    now < s.secrets.botAt ||
    (s.discussionEndsAt && now >= s.discussionEndsAt)
  )
    return;
  const bots = live(s).filter(p => !p.isHuman && offerFor(s, p.id)?.choices.length);
  if (!bots.length) {
    const g = draft(s);
    delete g.secrets.botAt;
    return g;
  }
  const bot = pick(bots);
  const list = offerFor(s, bot.id)!.choices;
  const chosen = numberOf(bot) === 57 ? list[0] : pick(list);
  const played = playSpecial(
    s,
    bot.id,
    { type: 'useSpecial', gameId: s.id, round: s.round, cardId: bot.cards.special.id!, choice: chosen.value },
    now,
  );
  if (typeof played === 'string') return;
  played.secrets.botAt = now + 8500;
  played.secrets.botsPlayed = (played.secrets.botsPlayed ?? 0) + 1;
  return settle(played, now);
}
