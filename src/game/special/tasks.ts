import { pick } from '../rng';
import type { GameState, Tag } from '../types';
import { bunker, food, redraw, term, visit } from './cards';
import { decidePolicy, progressFinal, returnGroup } from './finish';
import {
  addExtra,
  announce,
  draft,
  expose,
  exposeRandom,
  live,
  log,
  person,
  task,
  done,
  type ConditionAction,
  type Draft,
  type Task,
  type Trait,
} from './model';

function resolve(g: Draft, q: Task, value: string) {
  const { actor: a, card: n, target: t } = q;
  const p = person(g, a);
  const x = person(g, q.owner ?? g.hostId!);
  const target = person(g, t!);
  const e = g.effects,
    h = g.secrets;
  const say = (text: string, id?: string, personal?: string) =>
    announce(g, a, n, text, id, 'outcome', personal ? { [a]: personal } : undefined);
  const label = q.choices.find(item => item.value === value)!.label;
  switch (q.purpose) {
    case 'answer':
      if (n === 4) delete e.speech;
      if (q.owner) log(g, x.name + ' · ' + (x.isHuman ? 'Ответ дан.' : botAnswer(g, q)));
      break;
    case 'interview':
      say(value === 'no' ? 'Уклончивый ответ. ' + exposeRandom(g, target) : 'Ведущий принял ответ.', target.id);
      break;
    case 'check':
    case 'judge':
      if (value === 'no') e.noVote[target.id] = g.round;
      say(value === 'no' ? 'В этом раунде игрок не голосует.' : 'Ведущий подтвердил сказанное.', target.id);
      break;
    case 'truth':
      say('Ответ ведущего передан лично.', undefined, target.name + ' — ' + label.toLowerCase() + '.');
      break;
    case 'exchange': {
      const first = expose(g, p, h.pending[a]);
      delete h.pending[a];
      if (value === 'refuse') {
        e.noVote[x.id] = g.round;
        say(first + '. ' + x.name + ' отказался от обмена и лишился голоса.');
      } else say(first + '. ' + expose(g, x, value as Trait));
      break;
    }
    case 'reveal':
      log(g, 'Дополнительное раскрытие. ' + expose(g, x, value as Trait));
      if (!h.tasks.some(r => r.purpose === 'reveal'))
        say('Все дополнительные карты открыты. Результат сохранён в досье.');
      break;
    case 'defend':
      e.immune = value;
      say('До конца голосования игрок защищён от изгнания.', value);
      break;
    case 'trust':
      log(g, x.name + ' доверяет игроку ' + person(g, value).name + '.');
      h.answers[x.id] = value;
      if (!h.tasks.some(r => r.purpose === 'trust')) {
        say(
          Object.entries(h.answers)
            .map(([a, b]) => person(g, a).name + ' → ' + person(g, b).name)
            .join('\n'),
        );
        h.answers = {};
      }
      break;
    case 'liar':
    case 'ban':
      if (value !== 'none') {
        if (n === 18) e.skip[value] = g.round + 1;
        else e.mute[value] = g.round + 1;
        say(
          n === 18 ? 'Следующее раскрытие пропущено.' : 'В следующем раунде игрок не участвует в обсуждении.',
          value,
        );
      } else say('Ведущий не назначил штраф.');
      break;
    case 'term':
      say(term(g, Number(value)));
      break;
    case 'threat': {
      const c = g.catastrophe;
      const needs = [...new Set([...c.needs, value as Tag])];
      g.catastrophe = {
        ...c,
        needs,
        problems: [...c.problems, label],
        text: c.text + ' Новая угроза — ' + label.toLowerCase() + '.',
      };
      say('Новая угроза — ' + label + '. Объясните, как вы поможете группе.');
      visit(g, n, a, live(g), 'Объясните свою пользу при новой угрозе.');
      break;
    }
    case 'feature':
      say(
        bunker(
          g,
          label,
          'В бункере обнаружено новое оборудование — ' + label.toLowerCase() + '.',
          2,
          value as Tag,
        ),
      );
      break;
    case 'adopt':
    case 'gift': {
      const [to, key] = value.split(':');
      const card = p.cards[key as Trait];
      addExtra(g, person(g, to), card);
      if (q.purpose === 'gift')
        p.cards[key as Trait] = { kind: key as Trait, title: 'Передано', value: 0, tags: [] };
      say('Передана карта «' + card.title + '».', to);
      break;
    }
    case 'revenge':
      e.veto[value] = g.totalRounds + 1;
      say('Особые условия запрещены до конца игры.', value);
      break;
    case 'bomb':
      say(
        value
          .split(':')
          .map(k => expose(g, target, k as Trait))
          .join('\n'),
        target.id,
      );
      break;
    case 'rationShare':
      if (value === 'yes') say(food(g, 1, 'Общий паёк'));
      else {
        addExtra(g, p, { kind: 'baggage', title: 'Личный паёк', value: 1, tags: [] });
        say('Автор оставил паёк себе.');
      }
      break;
    case 'newStart':
      p.cards[value as Trait] = redraw(g, value as Trait);
      say('Игрок заменил одну характеристику.', undefined, 'Новая карта — ' + p.cards[value as Trait].title);
      break;
    case 'ticket':
      returnGroup(g, value);
      say('Игрок вернулся на финальный отбор.', value);
      break;
    case 'question': {
      const c = g.catastrophe;
      const answer = value === 'outside' ? c.outside : value === 'survivors' ? c.survivors : c.monthsReason;
      task(g, n, a, null, 'forecast', label + ' Ответ по сводке — ' + answer, done, value);
      break;
    }
    case 'forecast':
      say('Ведущий передал личную сводку.', undefined, q.prompt);
      break;
    case 'supplies':
      say(value === 'yes' ? food(g, 1, 'Тайный запас') : 'Запас запечатан по решению ведущего.');
      break;
    case 'council':
      g.secrets.policy![x.id] = value;
      break;
    case 'finalVote':
      g.secrets.candidates![x.id] = value;
      break;
    case 'tie':
      decidePolicy(g, value);
      break;
  }
}

function botAnswer(g: Draft, q: Task) {
  const bot = person(g, q.owner!);
  const job = bot.revealed.profession ? bot.cards.profession.title : 'навыки';
  if (q.card === 15) return 'Я не уверен, что «' + job + '» поможет при этой катастрофе.';
  if (q.card === 13) return pick(['Риск.', 'Страх.', 'Ложь.', 'Недоверие.']);
  if (q.card === 34) return 'Я готов экономить еду и брать дополнительные смены.';
  if (q.card === 1 || q.card === 96) return 'Моя профессия — ' + job + '.';
  return 'Мой вклад в общее дело — ' + job + '.';
}

export function fallback(q: Task, bot: boolean) {
  if (bot) return pick(q.choices).value;
  if (q.purpose === 'exchange') return 'refuse';
  const safe = q.choices.find(x => x.value === 'none' || x.value === 'yes');
  return (safe ?? q.choices[0]).value;
}

/** Обрабатываем решения ботов сразу. Человек не может навсегда остановить комнату уходом. */
export function settle(g: Draft, now: number) {
  const h = g.secrets;
  for (let step = 0; step < 150; step++) {
    const next = h.tasks[0];
    if (!next) {
      if (h.finalPhase) {
        progressFinal(g);
        continue;
      }
      break;
    }
    const owner = next.owner ?? g.hostId;
    const bot = !owner || person(g, owner)?.isHuman === false;
    if (!bot) {
      next.until ??= now + 90000;
      if (now < next.until) break;
    }
    h.tasks.shift();
    resolve(g, next, fallback(next, bot));
  }
  g.effects.pending = h.tasks.length > 0;
  if (g.effects.pending) h.pauseAt ??= now;
  else if (h.pauseAt !== undefined) {
    const duration = Math.max(0, now - h.pauseAt);
    if (g.discussionEndsAt) g.discussionEndsAt += duration;
    if (g.votingEndsAt) g.votingEndsAt += duration;
    delete h.pauseAt;
  }
  if (g.stage === 'table') {
    // Дополнительное раскрытие могло исчерпать последние доступные карты.
    while (g.turnIndex < g.turnOrder.length) {
      const p = person(g, g.turnOrder[g.turnIndex]);
      if (
        p.alive &&
        !g.revealedThisRound[p.id] &&
        Object.keys(p.revealed).some(
          k => !p.revealed[k as keyof PlayerCards] && !g.effects.locked?.some(x => x.id === p.id && x.kind === k),
        )
      )
        break;
      g.turnIndex++;
    }
  }
  return g;
}
type PlayerCards = GameState['players'][number]['cards'];

export function answer(
  s: GameState,
  actor: string,
  move: Exclude<ConditionAction, { type: 'useSpecial' }>,
  now: number,
) {
  const q = s.secrets?.tasks[0];
  if (!q || q.id !== move.id) return 'Это решение уже принято.';
  const pass = move.type === 'passSpecial';
  if (pass ? actor !== s.hostId || actor === (q.owner ?? s.hostId) : actor !== (q.owner ?? s.hostId))
    return 'Решение принимает другой участник.';
  const value = pass ? fallback(q, false) : move.choice;
  if (!q.choices.some(c => c.value === value)) return 'Недоступный вариант.';
  const g = draft(s);
  g.secrets.tasks.shift();
  if (pass) log(g, 'Ведущий пропустил ожидание. Выбран резервный вариант.');
  resolve(g, q, value);
  return settle(g, now);
}
