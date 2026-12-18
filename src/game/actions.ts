/**
 * Действия игроков и ведущего. Один и тот же код выполняется на сервере
 * (сетевая игра) и на телефоне (одиночная игра с ботами), поэтому правила
 * не расходятся.
 */
import { KIND_ORDER } from '../data/cards';
import {
  addChat,
  allHumansVoted,
  botMessage,
  botTurn,
  castVote,
  currentTurn,
  nextRound,
  playerById,
  resolveRound,
  revealCard,
  skipTurn,
  startDiscussion,
  startTimer,
  startVoting,
} from './engine';
import { eligible } from './special/ballot';
import { offerFor, questionFor } from './special/choices';
import { candidate, eventFor, silence, type ConditionAction } from './special/model';
import { playSpecial } from './special/play';
import { conditionTick } from './special/round';
import { answer, settle } from './special/tasks';
import { rng } from './rng';
import type { Card, CardKind, GameState } from './types';

export type Action =
  | ConditionAction
  | { type: 'reveal'; kind: CardKind }
  | { type: 'chat'; text: string }
  | { type: 'vote'; target: string }
  /** Ведущий: перейти к следующему этапу (стол → обсуждение → голосование → итоги → следующий раунд). */
  | { type: 'advance' }
  /** Ведущий: запустить таймер обсуждения или голосования. */
  | { type: 'startTimer' }
  /** Ведущий: добавить время к обсуждению или голосованию. */
  | { type: 'extend'; seconds: number }
  /** Ведущий: пропустить ход игрока за столом (ему откроется первая доступная карта). */
  | { type: 'skipTurn' };

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

const MAX_EXTEND_SECONDS = 120;

export function applyAction(s: GameState, actorId: string, a: Action, now: number = Date.now()): ActionResult {
  const isHost = s.hostId === actorId;
  const me = s.players.find((p) => p.id === actorId);
  const fail = (error: string): ActionResult => ({ ok: false, error });

  if (a.type === 'answerSpecial' || a.type === 'passSpecial') {
    const next = answer(s,actorId,a,now);
    return typeof next === 'string' ? fail(next) : { ok:true, state:next };
  }
  if (s.effects?.pending && a.type !== 'chat') return fail('Сначала завершите решение по особому условию.');
  if (s.effects?.silenceUntil && a.type !== 'chat') return fail('Дождитесь окончания минуты тишины.');
  switch (a.type) {
    case 'useSpecial': {
      const next = playSpecial(s,actorId,a,now);
      return typeof next === 'string' ? fail(next) : { ok:true, state:settle(next,now) };
    }
    case 'reveal': {
      if (!me) return fail('Вы не участвуете в партии');
      if (!me.alive) return fail('Вы выбыли');
      if (s.stage !== 'table') return fail('Карты раскрывают за столом');
      if (!KIND_ORDER.includes(a.kind)) return fail('Неизвестная карта');
      const turn = currentTurn(s);
      if (turn !== actorId) {
        return fail(turn ? `Сейчас ход: ${playerById(s, turn).name}` : 'В этом раунде все уже раскрыли карты');
      }
      const next = revealCard(s, actorId, a.kind, false, now);
      if (next === s) return fail('Эту карту сейчас раскрыть нельзя');
      return { ok: true, state: next };
    }
    case 'chat': {
      const text = String(a.text ?? '').trim();
      if (!text) return fail('Пустое сообщение');
      const blocked = silence(s,actorId,now);
      if (blocked) return fail(blocked);
      if (!isHost && (!me || !me.alive)) return fail('Выбывшие игроки не участвуют в обсуждении');
      return { ok: true, state: addChat(s, actorId, text) };
    }
    case 'vote': {
      if (!me || !me.alive) return fail('Голосуют только игроки в игре');
      if (s.stage !== 'voting') return fail('Сейчас не время голосовать');
      if (a.target === actorId) return fail('Нельзя голосовать против себя');
      const target = s.players.find((p) => p.id === a.target);
      if (!target || !target.alive) return fail('Такого игрока нет у двери');
      if (!eligible(s,actorId)) return fail('Сейчас у вас нет права голоса.');
      if (!candidate(s,actorId,a.target)) return fail('Этого кандидата нельзя выбрать.');
      if (s.secrets?.ally?.[0] === actorId && s.secrets.ally[1] === a.target) return fail('Выберите другого игрока, чтобы союзник поддержал вас.');
      let next = castVote(s, actorId, a.target);
      // Когда проголосовали все люди, голоса подсчитываются сами.
      if (allHumansVoted(next)) next = resolveRound(next,now);
      return { ok: true, state: next };
    }
    case 'advance': {
      if (!isHost) return fail('Это делает ведущий');
      return { ok: true, state: advance(s, now) };
    }
    case 'startTimer': {
      if (!isHost) return fail('Таймер запускает ведущий');
      const next = startTimer(s, now);
      if (next === s) return fail(s.stage === 'discussion' || s.stage === 'voting' ? 'Таймер уже идёт' : 'Сейчас таймер не нужен');
      return { ok: true, state: next };
    }
    case 'extend': {
      if (!isHost) return fail('Это делает ведущий');
      const add = Math.max(10, Math.min(MAX_EXTEND_SECONDS, Math.floor(a.seconds || 30)));
      if (s.stage === 'discussion' && s.discussionEndsAt) {
        return { ok: true, state: { ...s, discussionEndsAt: Math.max(s.discussionEndsAt, now) + add * 1000 } };
      }
      if (s.stage === 'voting' && s.votingEndsAt) {
        return { ok: true, state: { ...s, votingEndsAt: Math.max(s.votingEndsAt, now) + add * 1000 } };
      }
      return fail('Сначала запустите таймер');
    }
    case 'skipTurn': {
      if (!isHost) return fail('Это делает ведущий');
      const turn = currentTurn(s);
      if (!turn) return fail('Все уже раскрыли карты');
      return { ok: true, state: skipTurn(s,now) };
    }
  }
  return fail('Неизвестное действие');
}

/** Следующий этап по кнопке ведущего. */
export function advance(s: GameState, now: number = Date.now()): GameState {
  switch (s.stage) {
    case 'table':
      return startDiscussion(s, now);
    case 'discussion':
      return startVoting(s,now);
    case 'voting':
      return resolveRound(s,now);
    case 'result':
      return nextRound(s, now);
    default:
      return s;
  }
}

/**
 * Ход времени: конец обсуждения по таймеру и реплики ботов.
 * Возвращает то же состояние, если ничего не изменилось.
 */
export function tick(s: GameState, now: number = Date.now()): GameState {
  const effect = conditionTick(s,now);
  if (effect) return effect;
  if (s.stage === 'table') return botTurn(s, now);
  if (s.stage === 'voting') {
    return s.votingEndsAt !== null && now >= s.votingEndsAt ? resolveRound(s,now) : s;
  }
  if (s.stage !== 'discussion') return s;
  if (s.discussionEndsAt !== null && now >= s.discussionEndsAt) return startVoting(s,now);
  if (s.nextBotChatAt !== null && now >= s.nextBotChatAt) {
    const said = botMessage(s,now);
    return { ...said, nextBotChatAt: now + 3500 + Math.floor(rng.next() * 2500) };
  }
  return s;
}

/** Секунды до конца обсуждения или голосования; null — таймер не запущен. */
export function secondsLeft(s: GameState, now: number = Date.now()): number | null {
  const end = s.stage === 'discussion' ? s.discussionEndsAt : s.stage === 'voting' ? s.votingEndsAt : null;
  if (end === null || s.effects?.pending || s.effects?.silenceUntil) return null;
  return Math.max(0, Math.ceil((end - now) / 1000));
}

const HIDDEN_CARD = (kind: CardKind): Card => ({ kind, title: '', value: 0, tags: [] });

/**
 * Что видит конкретный участник: чужие нераскрытые карты стёрты,
 * чужие голоса до подсчёта скрыты (видно только, кто уже проголосовал).
 */
export function viewFor(s: GameState, viewerId: string | null): GameState {
  const players = s.players.map((p) => {
    if (p.id === viewerId || !p.alive) return p;
    const cards = { ...p.cards };
    for (const k of KIND_ORDER) if (!p.revealed[k]) cards[k] = HIDDEN_CARD(k);
    return { ...p, cards };
  });
  const votes: Record<string, string> = {};
  for (const [voter, target] of Object.entries(s.votes)) votes[voter] = voter === viewerId ? target : '?';
  // Ни очередь заданий, ни секреты других игроков в JSON вообще не попадают.
  const { secrets: _private, effects, ...visible } = s;
  const viewer = viewerId ?? '';
  return {
    ...visible, players, votes,
    effects: effects && {
      ...effects,
      events: effects.events.map(event => eventFor(s,event,viewer)),
      extra: effects.extra[viewer] ? { [viewer]: effects.extra[viewer] } : {},
    },
    offer: offerFor(s,viewer), question: questionFor(s,viewer),
  };
}
