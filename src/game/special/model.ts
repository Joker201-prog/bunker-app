import { KIND_LABEL, KIND_ORDER, SPECIALS } from '../../data/cards';
import { pick } from '../rng';
import type { Card, CardKind, GameState, Player } from '../types';

export type Trait = Exclude<CardKind, 'special'>;
export const traits = KIND_ORDER.filter((k): k is Trait => k !== 'special');
export const live = (s: GameState) => s.players.filter(p => p.alive);
export const person = (s: GameState, id: string) => s.players.find(p => p.id === id)!;
export const hidden = (p: Player, game?: GameState) =>
  traits.filter(k => !p.revealed[k] && !game?.effects?.locked?.some(x => x.id === p.id && x.kind === k));
export const numberOf = (p: Player) => Number(p.cards.special.id?.split('_')[1]);
export const cardOf = (n: number) => SPECIALS[n - 1];

export interface Notice {
  id: string;
  round: number;
  actor: string;
  name: string;
  card: number;
  title: string;
  detail: string;
  target?: string;
  personal?: string;
  kind: 'play' | 'defense' | 'outcome';
}

export interface Choice {
  value: string;
  label: string;
  group?: string;
}
export interface Offer {
  rule: string;
  status: string;
  choices: Choice[];
}
export interface Question {
  id: string;
  title: string;
  prompt: string;
  choices: Choice[];
  waitingFor: string;
  hostCanPass: boolean;
}
export type ConditionAction =
  | { type: 'useSpecial'; gameId: string; round: number; cardId: string; choice: string }
  | { type: 'answerSpecial'; id: string; choice: string }
  | { type: 'passSpecial'; id: string };

export type Purpose =
  | 'interview'
  | 'check'
  | 'truth'
  | 'answer'
  | 'defend'
  | 'trust'
  | 'liar'
  | 'judge'
  | 'exchange'
  | 'reveal'
  | 'ban'
  | 'threat'
  | 'term'
  | 'feature'
  | 'adopt'
  | 'revenge'
  | 'bomb'
  | 'newStart'
  | 'ticket'
  | 'gift'
  | 'supplies'
  | 'rationShare'
  | 'question'
  | 'council'
  | 'finalVote'
  | 'tie'
  | 'forecast';

export interface Task {
  id: string;
  owner: string | null; // null — текущий ведущий, в том числе после его смены
  actor: string;
  card: number;
  purpose: Purpose;
  prompt: string;
  choices: Choice[];
  target?: string;
  until?: number;
}
export interface Effects {
  events: Notice[];
  used: Record<string, 'spent' | 'cancelled' | 'armed'>;
  veto: Record<string, number>;
  mute: Record<string, number>;
  noVote: Record<string, number>;
  skip: Record<string, number>;
  double: string[];
  burden: string[];
  pairs: [string, string][];
  extra: Record<string, Card[]>;
  mark?: string;
  ban?: boolean;
  silenceUntil?: number;
  speech?: string;
  publicBallot?: boolean;
  doubled?: boolean;
  ballot?: string[];
  immune?: string;
  protected?: string;
  repeat?: boolean;
  extraVote?: string;
  deferred?: { id: string; until: number };
  food?: number;
  water?: number;
  lockSeats?: boolean;
  cot?: string;
  split?: string;
  locked?: { id: string; kind: Trait }[];
  baseDiscussion?: number;
  noTopics?: boolean;
  pending?: boolean;
}

/** Эта часть существует только у движка. Клиент получает одну адресованную ему проекцию. */
export interface Secrets {
  tasks: Task[];
  sequence: number;
  notes: Record<string, Record<string, string>>;
  lastVotes: Record<string, string>;
  lost: Record<string, Trait[]>;
  against: Record<string, string[]>;
  pending: Record<string, Trait>;
  answers: Record<string, string>;
  loans: [string, string][];
  forced?: [string, string];
  ally?: [string, string];
  curse?: [string, string];
  bomb?: [string, string];
  traitor?: [string, string];
  wait?: [string, string];
  botAt?: number;
  botsPlayed?: number;
  finalPhase?: 'ticket' | 'vote' | 'admission' | 'policy' | 'complete';
  blockedEntry?: string[];
  councilLeader?: string;
  pauseAt?: number;
  policy?: Record<string, string>;
  candidates?: Record<string, string>;
  reserved?: Record<string, string>;
}
export type Draft = GameState & { effects: Effects; secrets: Secrets };

export function freshEffects(): Effects {
  return {
    events: [],
    used: {},
    veto: {},
    mute: {},
    noVote: {},
    skip: {},
    double: [],
    burden: [],
    pairs: [],
    extra: {},
  };
}

export function freshSecrets(): Secrets {
  return {
    tasks: [],
    sequence: 0,
    notes: {},
    lastVotes: {},
    lost: {},
    against: {},
    pending: {},
    answers: {},
    loans: [],
  };
}

// Пишем в копию только при изменении эффекта. Обычные запросы состояния и тики не клонируют игру.
export function draft(s: GameState): Draft {
  return {
    ...s,
    players: s.players.map(p => ({ ...p, cards: { ...p.cards }, revealed: { ...p.revealed } })),
    effects: s.effects ? JSON.parse(JSON.stringify(s.effects)) : freshEffects(),
    secrets: s.secrets ? JSON.parse(JSON.stringify(s.secrets)) : freshSecrets(),
    chat: s.chat.slice(),
    revealLog: s.revealLog.slice(),
    bunker: s.bunker.slice(),
    votes: { ...s.votes },
    revealedThisRound: { ...s.revealedThisRound },
    elimsPerRound: s.elimsPerRound.slice(),
  };
}

export function log(g: Draft, text: string) {
  g.chat.push({ id: g.nextMessageId++, authorId: null, text });
}

export function announce(
  g: Draft,
  actor: string,
  card: number,
  detail: string,
  target?: string,
  kind: Notice['kind'] = 'play',
  privateNotes?: Record<string, string>,
) {
  const author = person(g, actor);
  const event: Notice = {
    id: g.id + '.' + (g.effects.events.length + 1),
    round: g.round,
    actor,
    name: author?.name ?? 'Ведущий',
    card,
    title: cardOf(card).title,
    detail,
    kind,
    ...(target ? { target: person(g, target)?.name } : {}),
  };
  g.effects.events.push(event);
  if (privateNotes) g.secrets.notes[event.id] = privateNotes;
  log(g, event.name + ' · ' + event.title + (event.target ? ' → ' + event.target : '') + '. ' + detail);
}

export function eventFor(s: GameState, event: Notice, viewer: string): Notice {
  const note = s.secrets?.notes[event.id]?.[viewer];
  return note ? { ...event, personal: note } : event;
}

export function spend(g: Draft, p: Player, state: Effects['used'][string] = 'spent') {
  g.effects.used[p.id] = state;
  if (!p.revealed.special) {
    p.revealed.special = true;
    g.revealLog.push({ round: g.round, playerId: p.id, kind: 'special', condition: true });
  }
}

export function available(g: GameState, p: Player) {
  const e = g.effects;
  return !e?.used[p.id] && !e?.ban && (e?.veto[p.id] ?? 0) < g.round;
}

export function expose(g: Draft, p: Player, kind: Trait): string {
  if (p.revealed[kind]) return p.cards[kind].title;
  if (!hidden(p, g).includes(kind)) return 'Карта закрыта до конца раунда.';
  p.revealed[kind] = true;
  g.revealLog.push({ round: g.round, playerId: p.id, kind, condition: true });
  const line = p.name + ' · ' + KIND_LABEL[kind] + ' — ' + p.cards[kind].title;
  log(g, line);
  return line;
}

export function exposeRandom(g: Draft, p: Player, count = 1) {
  const shown: string[] = [];
  while (count-- > 0 && hidden(p, g).length) shown.push(expose(g, p, pick(hidden(p, g))));
  return shown.join('. ') || 'Закрытых характеристик не осталось.';
}

export function addExtra(g: Draft, p: Player, card: Card) {
  (g.effects.extra[p.id] ??= []).push(card);
}

export function silence(s: GameState, id: string, now: number) {
  if ((s.effects?.silenceUntil ?? 0) > now)
    return 'Минута тишины. Осталось ' + Math.ceil((s.effects!.silenceUntil! - now) / 1000) + ' с.';
  if (s.effects?.mute[id] === s.round) return 'В этом раунде у вас режим молчания.';
  if (s.effects?.speech && s.effects.speech !== id)
    return 'Сейчас выступает ' + person(s, s.effects.speech).name + '.';
  return '';
}

export function canVote(s: GameState, id: string) {
  const e = s.effects;
  return (
    !!person(s, id)?.alive &&
    e?.noVote[id] !== s.round &&
    e?.extraVote !== id &&
    !(e?.deferred?.id === id && e.deferred.until === s.round)
  );
}

export function protectedGroup(s: GameState, id: string) {
  const e = s.effects;
  return paired(s, id).some(x => x === e?.immune || x === e?.protected || x === e?.deferred?.id);
}

export function candidate(s: GameState, voter: string, id: string) {
  const e = s.effects;
  return (
    voter !== id &&
    !!person(s, id)?.alive &&
    (!e?.ballot || e.ballot.includes(id)) &&
    !protectedGroup(s, id) &&
    !paired(s, id).includes(voter)
  );
}

export function paired(s: GameState, id: string) {
  return s.effects?.pairs.find(pair => pair.includes(id)) ?? [id];
}

export function occupancy(s: GameState) {
  return (
    live(s).length - (s.effects?.pairs.filter(([a, b]) => person(s, a).alive && person(s, b).alive).length ?? 0)
  );
}

export function plan(g: Draft, first = g.round) {
  const rounds = g.totalRounds - first + 1;
  if (rounds <= 0) return;
  // Решение об изгнании уже принято. Не занимаем ещё одно место в плане голосований.
  const excess = Math.max(0, occupancy(g) - Number(!!g.effects.deferred) - g.seats);
  for (let i = first - 1; i < g.totalRounds; i++) {
    g.elimsPerRound[i] = Math.floor(excess / rounds) + Number(i >= g.totalRounds - (excess % rounds));
  }
}

export function task(
  g: Draft,
  card: number,
  actor: string,
  owner: string | null,
  purpose: Purpose,
  prompt: string,
  choices: Choice[],
  target?: string,
) {
  if (!choices.length) return;
  g.secrets.tasks.push({
    id: g.id + ':q' + ++g.secrets.sequence,
    card,
    actor,
    owner,
    purpose,
    prompt,
    choices,
    target,
  });
  g.effects.pending = true;
}

export const choice = (value: string, label: string, group?: string): Choice => ({
  value,
  label,
  ...(group ? { group } : {}),
});
export const named = (p: Player) => choice(p.id, p.name);
export const trait = (k: Trait) => choice(k, KIND_LABEL[k]);
export const own = (p: Player, k: Trait) => choice(k, KIND_LABEL[k] + ' · ' + p.cards[k].title);
export const yesNo = (yes: string, no: string) => [choice('yes', yes), choice('no', no)];
export const done = [choice('ok', 'Готово')];
