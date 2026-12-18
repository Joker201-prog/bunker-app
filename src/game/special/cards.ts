import { BAGGAGE, biologyDeck, CHARACTERS, FACTS, HEALTH, HOBBIES, PHOBIAS, PROFESSIONS } from '../../data/cards';
import { pick } from '../rng';
import type { Card, Player, Tag } from '../types';
import {
  choice,
  done,
  hidden,
  live,
  log,
  named,
  own,
  person,
  task,
  traits,
  type Draft,
  type Trait,
} from './model';

export function redraw(g: Draft, k: Trait): Card {
  const deck =
    k === 'biology'
      ? [...biologyDeck(true), ...biologyDeck(false)]
      : {
          profession: PROFESSIONS,
          health: HEALTH,
          phobia: PHOBIAS,
          character: CHARACTERS,
          hobby: HOBBIES,
          fact: FACTS,
          baggage: BAGGAGE,
        }[k];
  const fresh = deck.filter(c => !g.players.some(p => p.cards[k].id === c.id));
  return pick(fresh.length ? fresh : deck);
}

export function swap(p: Player, q: Player, k: Trait, other: Trait = k) {
  const a = p.cards[k],
    b = q.cards[other];
  p.cards[k] = b;
  q.cards[other] = a;
  // Секретная карта не становится публичной из-за того, что попала в открытый слот.
  const open = p.revealed[k] && q.revealed[other];
  p.revealed[k] = q.revealed[other] = open;
}

export function bunker(g: Draft, title: string, text: string, bonus: number, ...tags: Tag[]) {
  g.bunker.push({ title, text, bonus, tags });
  return text;
}

export function food(g: Draft, amount: number, title: string) {
  const old = g.effects.food ?? 4;
  g.effects.food = Math.max(0, old + amount);
  return bunker(
    g,
    title,
    'Запасы еды — ' + g.effects.food + ' ед. Было ' + old + '.',
    g.effects.food - old,
    ...(amount > 0 ? ['food' as const] : []),
  );
}

export function term(g: Draft, change: number) {
  const months = Math.max(1, g.catastrophe.months + change);
  const message = 'Новый срок пребывания — ' + months + ' мес.';
  g.catastrophe = { ...g.catastrophe, months, monthsReason: message };
  return message;
}

export function recordLoss(g: Draft, p: Player) {
  g.secrets.lost[p.id] = hidden(p);
  g.secrets.against[p.id] = Object.keys(g.votes).filter(id => g.votes[id] === p.id);
  p.alive = false;
  for (const k of traits) p.revealed[k] = true;
  p.revealed.special = true;
}

export function visit(g: Draft, n: number, actor: string, who: Player[], prompt: string) {
  for (const p of who) task(g, n, actor, p.id, 'answer', prompt, done);
}

export function revealTask(g: Draft, n: number, actor: string, p: Player) {
  task(
    g,
    n,
    actor,
    p.id,
    'reveal',
    'Выберите характеристику для всех.',
    hidden(p, g).map(k => own(p, k)),
    p.id,
  );
}

export function silenceEnds(g: Draft, now: number) {
  const until = g.effects.silenceUntil;
  if (!until || now < until) return;
  delete g.effects.silenceUntil;
  const source = g.effects.events.find(x => x.card === 13 && x.kind === 'play');
  if (source)
    visit(
      g,
      13,
      source.actor,
      live(g),
      'Назовите одним словом самого опасного игрока или напишите об этом в чат.',
    );
  log(g, 'Минута тишины закончилась. Теперь по одному слову от каждого.');
}

export function speechTime(g: Draft, seconds: number) {
  g.effects.baseDiscussion ??= g.discussionSeconds;
  const diff = Math.max(1, Math.round(seconds)) - g.discussionSeconds;
  g.discussionSeconds += diff;
  if (g.discussionEndsAt !== null) g.discussionEndsAt += diff * 1000;
}

export function triggerReveal(g: Draft, id: string) {
  const pair = g.secrets.traitor;
  if (!pair || pair[1] !== id) return;
  delete g.secrets.traitor;
  const p = person(g, id);
  const options = hidden(p, g).map(k =>
    choice(
      k,
      {
        profession: 'Профессия',
        biology: 'Биология',
        health: 'Здоровье',
        phobia: 'Фобия',
        character: 'Характер',
        fact: 'Факт',
        hobby: 'Хобби',
        baggage: 'Багаж',
      }[k],
    ),
  );
  task(g, 99, pair[0], null, 'bomb', 'Какую ещё карту откроет ' + p.name + '?', options, id);
}

export function lastShown(g: Draft, p: Player) {
  const k = g.revealLog
    .slice()
    .reverse()
    .find(r => r.playerId === p.id && r.kind !== 'special' && p.revealed[r.kind])?.kind;
  return k ? p.cards[k].title : 'Профессия';
}

export function trustChoices(g: Draft, id: string) {
  return live(g)
    .filter(q => q.id !== id)
    .map(named);
}
