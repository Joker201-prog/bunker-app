import { KIND_LABEL } from '../../data/cards';
import { pick } from '../rng';
import type { GameState, Player, Tag } from '../types';
import { offerFor, swapKind, transferable } from './choices';
import {
  addExtra,
  announce,
  available,
  choice,
  draft,
  done,
  expose,
  hidden,
  live,
  named,
  numberOf,
  own,
  person,
  plan,
  spend,
  task,
  traits,
  yesNo,
  type ConditionAction,
  type Draft,
  type Trait,
} from './model';
import { bunker, food, lastShown, redraw, revealTask, speechTime, swap, term, trustChoices, visit } from './cards';

const pressure = [1, 2, 3, 5, 6, 8, 9, 10, 52, 53, 56, 62, 93, 94, 96, 99, 100];
const steals = [35, 36, 37, 38, 39, 40, 41, 42];
const secret = [5, 63, 94, 99, 100];

function counter(g: Draft, p: Player, n: number, target?: Player) {
  const trap = live(g).find(q => q !== p && numberOf(q) === 48 && g.effects.used[q.id] === 'armed');
  if (trap) return trap;
  const targets = n === 41 ? live(g).filter(q => q !== p) : target ? [target] : [];
  return targets.find(q => {
    if (!q.alive || !available(g, q)) return false;
    const defense = numberOf(q);
    return (
      [46, 47].includes(defense) ||
      (defense === 55 && pressure.includes(n)) ||
      (steals.includes(n) && [50, 90].includes(defense))
    );
  });
}

function defend(g: Draft, p: Player, q: Player, n: number, move: string, now: number) {
  const f = g.effects;
  const defense = numberOf(q);
  spend(g, q);
  const stealth = secret.includes(n);
  announce(g, p.id, n, 'Действие прервано защитой.', stealth ? undefined : q.id);
  let msg = 'Действие заблокировано. Карта защиты израсходована.';
  if (defense === 48) {
    f.veto[p.id] = g.round;
    msg = 'Действие отменено. До конца раунда инициатору запрещены карты.';
  } else if (defense === 50) {
    f.skip[p.id] = g.round + 1;
    msg = 'Обмен отменён. Инициатор пропустит следующее раскрытие.';
  } else if (defense === 90) {
    const k = swapKind[n] ?? ((n === 41 ? move : move.split(':')[1]) as Trait);
    const other = traits.filter(t => k !== t && transferable(g, p, t));
    if (other.length) swap(p, p, k, pick(other));
    msg = 'Карта владельца на месте. У инициатора перемешаны две свои карты.';
  } else if (defense === 47) {
    // Отражение не запускает бесконечную цепочку реакций.
    const part = move.split(':')[1];
    let key = p.id + (part ? ':' + part : '');
    if (n === 3 && !hidden(p, g).includes(part as Trait)) {
      const replacement = hidden(p, g)[0];
      if (!replacement) {
        announce(g, q.id, defense, 'Действие отражено. У инициатора нет закрытых карт.', p.id, 'defense');
        return;
      }
      key = p.id + ':' + replacement;
    }
    if (n === 62 && part === p.id) key = p.id + ':' + q.id;
    if (n === 41) {
      msg = 'Круговой обмен отменён. Инициатор передал карту владельцу зеркала.';
      swap(p, q, move as Trait);
    } else {
      perform(g, q, n, key, now, true);
      return;
    }
  }
  announce(g, q.id, defense, msg, p.id, 'defense');
}

function perform(g: Draft, p: Player, n: number, value: string, now: number, reflected = false) {
  const [id, sub] = value.split(':');
  const q = person(g, id);
  const k = sub as Trait;
  const a = p.id,
    e = g.effects,
    h = g.secrets;
  const all = live(g);
  const say = (text: string, notes?: Record<string, string>) =>
    reflected
      ? announce(g, a, 47, 'Действие возвращено инициатору. ' + text, q?.id, 'defense', notes)
      : announce(g, a, n, text, secret.includes(n) ? undefined : q?.id, 'play', notes);
  const host = (text: string) => (g.hostId ? { [g.hostId]: text } : {});
  const between = (text: string) => ({ ...host(text), [a]: text });
  const armed = () => {
    e.used[a] = 'armed';
  };
  switch (n) {
    case 1:
      say('Ответьте на вопрос о здоровье или профессии. За уклончивый ответ придётся открыть карту.');
      task(g, n, a, id, 'answer', 'Ответьте на один вопрос вслух или в чате.', done);
      task(g, n, a, null, 'interview', 'Как ответил игрок ' + q.name + '?', yesNo('По существу', 'Уклончиво'), id);
      break;
    case 2:
      e.mute[id] = g.round;
      say('До конца раунда можно пользоваться только жестами. Чат недоступен.');
      break;
    case 3:
      say(expose(g, q, k));
      break;
    case 4:
      speechTime(g, g.discussionSeconds * 2);
      e.speech = id;
      say('Слово получает ' + q.name + '. Время обсуждения удвоено. Остальные ждут конца выступления.');
      task(g, n, a, id, 'answer', 'Выступите и передайте слово группе.', [choice('ok', 'Закончить выступление')]);
      break;
    case 5:
      say('Ведущему передан закрытый запрос на проверку.', between('Проверяем игрока ' + q.name + '.'));
      task(
        g,
        n,
        a,
        null,
        'truth',
        'Последняя карта игрока ' + q.name + ' — «' + lastShown(g, q) + '». Его слова совпали с картой?',
        yesNo('Сказал правду', 'Сказал неправду'),
        id,
      );
      break;
    case 6:
      say('Повторное раскрытие — «' + lastShown(g, q) + '». Нужна сверка с ведущим.');
      task(
        g,
        n,
        a,
        null,
        'check',
        'Совпадает ли сказанное с картой «' + lastShown(g, q) + '»?',
        yesNo('Совпадает', 'Лишить голоса'),
        id,
      );
      break;
    case 7:
      speechTime(g, g.discussionSeconds + 60);
      say('К обсуждению добавлена минута. ' + p.name + ' выступает в поддержку.');
      visit(g, n, a, [p], 'Выступите в защиту игрока ' + q.name + '.');
      break;
    case 8:
      e.mark = id;
      say('Каждый голос против этого игрока весит вдвое больше до конца раунда.');
      break;
    case 9:
      h.pending[a] = k;
      say('Два игрока одновременно раскроют по карте. Отказ отнимет право голоса.');
      task(g, n, a, id, 'exchange', 'Какую карту вы готовы открыть?', [
        ...hidden(q, g)
          .filter(t => transferable(g, q, t))
          .map(t => own(q, t)),
        choice('refuse', 'Отказаться и потерять голос'),
      ]);
      break;
    case 10:
      e.burden.push(id);
      say('При равенстве голосов этот игрок выбывает первым до конца партии.');
      break;
    case 11:
      say('В ответ на просьбу о совете разрешён один блеф. Ведущий не оспаривает эту реплику.');
      visit(g, n, a, [p], 'Выскажите мнение вслух или в чате.');
      break;
    case 12:
      say(expose(g, q, k));
      break;
    case 13:
      e.silenceUntil = now + 60000;
      if (g.discussionEndsAt) g.discussionEndsAt += 60000;
      say('Минута тишины. Затем каждый назовёт одно слово о самом опасном игроке.');
      break;
    case 14:
      say('Каждый открывает ещё одну характеристику. Автор выбирает последним.');
      for (const x of [...all.filter(x => x !== p), p]) revealTask(g, n, a, x);
      break;
    case 15:
      say('Почему вас не стоит брать в бункер? За лучший ответ ведущий выдаст иммунитет.');
      visit(g, n, a, all, 'Назовите причину не брать вас в бункер.');
      task(g, n, a, null, 'defend', 'Кто дал лучший ответ?', all.map(named));
      break;
    case 16: {
      const opened = all.flatMap(x => {
        const list = hidden(x, g);
        return list.length ? [expose(g, x, list[1] || list[0])] : [];
      });
      say(opened.join('\n'));
      break;
    }
    case 17:
      say('Выберите, кому доверяете, и объясните почему. Ответ нельзя изменить.');
      for (const x of all) task(g, n, a, x.id, 'trust', 'Кому вы доверяете больше всего?', trustChoices(g, x.id));
      break;
    case 18:
      say('Ведущий задаёт общий вопрос о прошлом. Уличённый большинством пропустит ход.');
      task(g, n, a, null, 'answer', 'Задайте всем вопрос о прошлом вслух или в чате.', done);
      visit(g, n, a, all, 'Ответьте на вопрос ведущего.');
      task(g, n, a, null, 'liar', 'Кого большинство уличило во лжи?', [
        choice('none', 'Никого'),
        ...all.map(named),
      ]);
      break;
    case 19:
      speechTime(g, g.discussionSeconds / 2);
      say('Время обсуждения сокращено до ' + g.discussionSeconds + ' с.');
      break;
    case 20:
    case 21:
      e.publicBallot = n === 21;
      say(
        e.publicBallot
          ? 'После подсчёта все увидят выбор каждого. Объясните свой голос.'
          : 'При подсчёте будут показаны только суммы голосов.',
      );
      break;
    case 22:
      e.noTopics = true;
      say('Профессии и здоровье под запретом. Нарушитель лишится слова в следующем раунде.');
      break;
    case 23:
      e.doubled = true;
      say('Вес каждого голоса удвоен. Если нет большинства, пройдёт второй тур.');
      break;
    case 24:
      e.water = Math.max(0, (e.water ?? 4) - 1);
      say(bunker(g, p.cards.special.title, 'Запас воды уменьшен. Осталось ' + e.water + ' ед.', -1));
      break;
    case 25: {
      const label = id === 'food' ? 'продукты' : id === 'medicine' ? 'лекарства' : 'инструменты';
      say(
        id === 'food' ? food(g, 1, 'Тайник с едой') : bunker(g, 'Тайник', 'Найдены ' + label + '.', 1, id as Tag),
      );
      break;
    }
    case 26:
      say(food(g, -Math.ceil((e.food ?? 4) / 2), 'Пожар в хранилище'));
      break;
    case 27:
      say('Срок пребывания увеличится. Ведущий определит, на сколько.');
      task(
        g,
        n,
        a,
        null,
        'term',
        'На сколько продлить срок?',
        [1, 3, 6, 12].map(m => choice(String(m), 'Ещё ' + m + ' мес.')),
      );
      break;
    case 28:
      say('Появится новая угроза. Каждому нужно заново обосновать свою пользу.');
      task(
        g,
        n,
        a,
        null,
        'threat',
        'Выберите вторую угрозу.',
        [
          choice('radiation', 'Радиоактивная пыль'),
          choice('water', 'Загрязнение воды'),
          choice('medicine', 'Вспышка инфекции'),
          choice('energy', 'Отключение энергии'),
          choice('defense', 'Нападение мародёров'),
        ].filter(t => !g.catastrophe.needs.includes(t.value as Tag)),
      );
      break;
    case 29:
      say(term(g, -Math.ceil(g.catastrophe.months / 3)));
      break;
    case 30:
      say('Ведущий определит, что обнаружили в бункере.');
      task(g, n, a, null, 'feature', 'Что оказалось внутри?', [
        choice('food', 'Подземный сад'),
        choice('science', 'Лаборатория'),
        choice('communication', 'Линия связи'),
      ]);
      break;
    case 33: {
      const news = pick([g.catastrophe.outside, ...g.catastrophe.problems].filter(Boolean));
      say('Радиосводка. ' + news);
      logNews(g, news);
      break;
    }
    case 34: {
      const explain = all.filter(x => !x.cards.profession.tags.some(t => ['medicine', 'food'].includes(t)));
      say(
        explain.length
          ? 'Обоснуйте расход пайка — ' + explain.map(x => x.name).join(', ') + '.'
          : 'Профессии всех игроков помогают с едой или здоровьем.',
      );
      visit(g, n, a, explain, 'Объясните, как вы поможете сэкономить продукты.');
      break;
    }
    case 35:
    case 36:
    case 37:
    case 38:
    case 40:
    case 42: {
      const key = n === 42 ? k : swapKind[n];
      swap(p, q, key);
      if (n === 36 || n === 37 || n === 42) p.revealed[key] = q.revealed[key] = false;
      if (n === 40) h.loans.push([a, id]);
      if (n === 42) e.locked = [...(e.locked ?? []), { id: a, kind: key }, { id, kind: key }];
      const shared = p.revealed[key]
        ? ' ' + p.name + ' — ' + p.cards[key].title + ', ' + q.name + ' — ' + q.cards[key].title + '.'
        : '';
      say('Обмен картами «' + KIND_LABEL[key] + '»' + (n === 40 ? ' до следующего раунда.' : '.') + shared, {
        ...(n === 36
          ? host(p.name + ' — ' + p.cards[key].title + ', ' + q.name + ' — ' + q.cards[key].title)
          : {}),
        [a]: 'Ваша карта — ' + p.cards[key].title,
        [id]: 'Ваша карта — ' + q.cards[key].title,
      });
      break;
    }
    case 39: {
      const take = pick(hidden(q, g).filter(t => transferable(g, q, t)));
      if (!take) {
        say('Нет карт для обмена.');
        break;
      }
      swap(p, q, k, take);
      say('Завершён обмен вслепую.', {
        [a]: 'Получено — ' + p.cards[k].title,
        [id]: 'Получено — ' + q.cards[take].title,
      });
      break;
    }
    case 41: {
      const key = id as Trait;
      const before = all.map(x => x.cards[key]);
      all.forEach((x, i) => {
        x.cards[key] = before[(i + all.length - 1) % all.length];
      });
      say(
        'Каждый передал карту «' + KIND_LABEL[key] + '» соседу слева.',
        Object.fromEntries(all.map(x => [x.id, 'Получено — ' + x.cards[key].title])),
      );
      break;
    }
    case 44:
      addExtra(g, p, q.cards[k]);
      say('Получена карта изгнанного — ' + q.cards[k].title + '.');
      break;
    case 45: {
      const gift = p.cards[k];
      addExtra(g, q, gift);
      p.cards[k] = redraw(g, k);
      say('Подарена закрытая карта. Даритель получает замену.', {
        [id]: 'Получено — ' + gift.title,
        [a]: 'Новая карта — ' + p.cards[k].title,
      });
      break;
    }
    case 48:
      armed();
      say('Следующее чужое действие будет отменено.');
      break;
    case 49:
      e.ban = true;
      say('Новые особые условия до конца раунда запрещены. Действующие эффекты сохраняются.');
      break;
    case 51:
      p.revealed[id as Trait] = false;
      say('Одна характеристика вновь скрыта.');
      break;
    case 52:
    case 53:
      if (n === 53 || !q.revealed.special) spend(g, q, 'cancelled');
      say(
        'Особое условие — «' +
          q.cards.special.title +
          '».' +
          (e.used[id] === 'cancelled' ? ' Карта аннулирована.' : ' Карта уже открыта.'),
      );
      break;
    case 56:
      e.veto[id] = g.round;
      say('До конца раунда игрок не может применять особое условие.');
      break;
    case 57:
      e.double.push(a);
      say('В следующем голосовании голос весит два.');
      break;
    case 58:
      (h.reserved ??= {})[a] = id;
      armed();
      say('При угрозе изгнания один голос перейдёт выбранному игроку.');
      break;
    case 59:
      armed();
      say('Перед подсчётом один случайный голос против игрока будет отменён.');
      break;
    case 61:
      e.noVote[a] = g.round;
      e.double.push(id);
      say('Вместо автора голосует выбранный игрок. Его голос усилен.');
      break;
    case 62:
      h.forced = [id, sub];
      say('Голос засчитается против игрока ' + person(g, sub).name + '.');
      break;
    case 63:
      h.ally = [a, id];
      say('Союз заключён. Выбор союзника совпадёт с выбором автора.', { [a]: 'Ваш союзник — ' + q.name });
      break;
    case 64:
      armed();
      say('Если автор будет вторым по числу голосов, пройдёт дуэль двух лидеров.');
      break;
    case 65:
      g.stage = 'discussion';
      g.votes = {};
      g.votingEndsAt = null;
      g.nextBotChatAt = now + 3000;
      say('Бюллетени сброшены. Проведите ещё одно обсуждение.');
      break;
    case 66:
      if (e.ballot && !e.ballot.includes(id)) e.ballot.push(id);
      say('Кандидат возвращён в бюллетень.');
      break;
    case 79:
    case 80:
    case 81:
      g.seats += n === 80 ? -1 : 1;
      if (n === 81) e.cot = a;
      plan(g);
      say('Теперь мест в бункере — ' + g.seats + '. План голосований обновлён.');
      break;
    case 84:
      e.pairs.push([a, id]);
      plan(g);
      say('Одна кандидатура на двоих. Пара вместе пройдёт в бункер или покинет игру.');
      break;
    case 85:
      e.split = id;
      say(
        'Если возможно, места получат поровну обе группы. Критерий — ' +
          (id === 'sex' ? 'пол' : id === 'food' ? 'питание' : id === 'medicine' ? 'медицина' : 'техника') +
          '.',
      );
      break;
    case 86:
      h.wait = [a, id];
      say('Первое свободное место в финале достанется этому игроку.');
      break;
    case 88:
      g.seats--;
      e.extraVote = a;
      g.stage = 'voting';
      g.votes = {};
      g.discussionEndsAt = null;
      g.nextBotChatAt = null;
      say('Мест осталось ' + g.seats + '. Внеочередное голосование без голоса автора.');
      break;
    case 89:
      e.lockSeats = true;
      say('Новых мест больше не будет. Сейчас их ' + g.seats + '.');
      break;
    case 93:
      say('Ведущий проверит публичное обвинение во лжи.');
      task(
        g,
        n,
        a,
        null,
        'judge',
        'Обосновано ли обвинение игрока ' + q.name + '?',
        yesNo('Да', 'Нет, лишить голоса'),
        id,
      );
      break;
    case 94:
    case 99:
      if (n === 94) h.bomb = [a, id];
      else h.traitor = [a, id];
      say(
        n === 94
          ? 'В начале следующего раунда откроются две карты.'
          : 'При следующем раскрытии цели ведущий выберет ещё одну карту.',
        between('Выбран игрок ' + q.name + '.'),
      );
      break;
    case 96:
      say(expose(g, q, 'profession') + '. Автор может задать один вопрос.');
      visit(g, n, a, [q], 'Ответьте на один вопрос автора.');
      break;
    case 100:
      h.curse = [a, id];
      say('Передана запечатанная карта. Она откроется в следующем раунде.', { [a]: 'Получатель — ' + q.name });
      break;
    default:
      throw new Error('Неизвестное активное условие ' + n);
  }
}

function logNews(g: Draft, news: string) {
  g.catastrophe = { ...g.catastrophe, outside: 'По радио сообщили — ' + news };
}

export function playSpecial(
  s: GameState,
  actor: string,
  action: Extract<ConditionAction, { type: 'useSpecial' }>,
  now: number,
): Draft | string {
  const me = person(s, actor);
  if (!me || action.gameId !== s.id || action.round !== s.round || action.cardId !== me.cards.special.id)
    return 'Карта или раунд уже изменились.';
  const offer = offerFor(s, actor);
  if (!offer?.choices.some(item => item.value === action.choice))
    return offer?.choices.length ? 'Этот выбор недоступен.' : (offer?.status ?? 'Карта недоступна.');
  const g = draft(s);
  const p = person(g, actor);
  const n = numberOf(p);
  const target = person(g, action.choice.split(':')[0]);
  const defender = counter(g, p, n, target);
  spend(g, p);
  if (defender) defend(g, p, defender, n, action.choice, now);
  else perform(g, p, n, action.choice, now);
  return g;
}
