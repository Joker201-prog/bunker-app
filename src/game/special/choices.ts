import { KIND_LABEL } from '../../data/cards';
import type { GameState, Player } from '../types';
import {
  canVote,
  candidate,
  choice,
  hidden,
  live,
  named,
  numberOf,
  occupancy,
  own,
  paired,
  person,
  protectedGroup,
  trait,
  traits,
  type Choice,
  type Offer,
  type Question,
  type Trait,
  cardOf,
} from './model';

/** Время и способ розыгрыша сообщаем и до открытия, чтобы игрок мог спланировать ход. */
export const windows: Record<number, string> = {
  1: 'Задайте вопрос в чате или вслух. Ведущий оценит ответ.',
  4: 'Таймер выступления удвоится. Пока игрок говорит, остальным недоступен чат.',
  5: 'Ведущий получит имя и последнюю открытую карту. Его ответ увидите только вы.',
  6: 'После повторного показа ведущий подтвердит совпадение или назначит штраф.',
  9: 'Выберите свою карту. Второй игрок выберет свою до одновременного раскрытия.',
  11: 'После просьбы высказать мнение разыграйте право на блеф.',
  12: 'После подсчёта, если вы уцелели и против вас голосовали.',
  13: 'На минуту остановит чат и отсчёт обсуждения.',
  14: 'Каждый выбирает карту. Вы открываете свою последним.',
  15: 'После выступлений ведущий вручит иммунитет.',
  18: 'Ведущий задаст вопрос и укажет, кого большинство уличило во лжи.',
  19: 'При объявлении события во время обсуждения.',
  20: 'Скроет индивидуальные голоса даже после открытого голосования.',
  21: 'Все голоса станут видны только после подсчёта. Подготовьте объяснение.',
  22: 'Ведущий отметит нарушителя по итогам обсуждения.',
  23: 'При отсутствии большинства состоится один повторный тур.',
  24: 'Запас воды уменьшится на одну единицу.',
  27: 'Срок продления выберет ведущий.',
  28: 'Дополнительную угрозу выберет ведущий.',
  29: 'Срок сократится на треть, но останется не меньше месяца.',
  30: 'Ведущий выберет новую особенность.',
  31: 'Автоматически при попадании в убежище.',
  32: 'Автоматически при попадании в убежище.',
  34: 'Профессии без навыков питания и медицины должны обосновать свой паёк.',
  36: 'Новые сведения увидят только участники обмена и ведущий.',
  38: 'В досье меняются карты биологии.',
  39: 'Выберите, что отдать. Вместо этой карты вы получите закрытую характеристику другого игрока.',
  40: 'В начале следующего раунда хобби вернутся владельцам.',
  41: 'Можно выбрать только характеристику, закрытую у всех.',
  42: 'Обе карты останутся закрытыми до следующего раунда.',
  43: 'При изгнании вы сами выберете получателя и карту.',
  44: 'На этапе итогов, когда другой игрок выбыл.',
  46: 'Автоматически отменит первое действие против вас.',
  47: 'Автоматически отразит направленную на вас карту.',
  48: 'Подготовьте контрудар. Следующее чужое действие будет отменено до раскрытия его результата.',
  50: 'Автоматически отменит попытку обмена или кражи. Инициатор пропустит ход.',
  51: 'Скроет одну открытую характеристику в досье. Уже увиденное игроки могут помнить.',
  54: 'При изгнании вы получите ещё один раунд без права голоса.',
  55: 'Автоматически защитит от первого давления.',
  57: 'Вес следующего голоса удвоится один раз, даже если в этом раунде нет изгнания.',
  58: 'Выберите получателя до подсчёта. Если вас изгоняют, один голос перейдёт ему.',
  59: 'До подсчёта подготовьте отмену одного случайного голоса против вас.',
  60: 'Автоматический пересчёт при угрозе изгнания. В следующем раунде вы не голосуете.',
  61: 'Отдайте свой голос до того, как проголосуете.',
  62: 'Выберите голосующего, затем того, против кого будет засчитан его голос.',
  63: 'Цель останется в тайне. Проголосуйте за третьего игрока.',
  64: 'Подготовьте второй тур. Он состоится, если вы займёте второе место.',
  65: 'Вернёт всех с голосования на обсуждение и обнулит бюллетени.',
  66: 'Во время повторного голосования вернёт кандидата в ограниченный список.',
  67: 'Автоматически после голосования за выбывшего. Усилит ваш следующий голос.',
  68: 'В финале вы решите, делиться ли пайком.',
  69: 'Дополнительный багаж в финале.',
  70: 'В финале вы выберете характеристику для замены.',
  71: 'В финале записку увидите только вы.',
  72: 'В финале ваш голос за план выживания имеет вес два.',
  73: 'При ничьей вы решите, какой план выживания примет группа.',
  74: 'В финале вы получите карту последнего изгнанного.',
  75: 'В финале вернёте изгнанного. Если мест не хватит, пройдёт отбор.',
  76: 'В финале вы сможете получить личную сводку о внешнем мире.',
  77: 'В финале вы получите случайную карту и выберете, что отдать.',
  78: 'В финале ведущий решит, открыть ли запас.',
  81: 'При вашем изгнании дополнительное место исчезнет.',
  82: 'В финале уберёт место, если все помещаются впритык.',
  83: 'Сработает в финале, если не хватает одного места.',
  84: 'Пара занимает одно место. Голоса против пары суммируются.',
  85: 'В финале места будут распределены поровну по доступному критерию, если это возможно.',
  86: 'На этапе итогов выберите изгнанного для свободного места.',
  87: 'Автоматически займёте свободное место, если вы за дверью.',
  88: 'Место исчезнет сразу. Внеочередное голосование пройдёт без вашего голоса.',
  90: 'При попытке кражи или обмена противник получит другую свою карту.',
  91: 'При изгнании первый проголосовавший против вас откроет две карты.',
  92: 'При изгнании выберите, кому запретить карты до конца игры.',
  93: 'После обвинения выберите обвинителя. Ведущий оценит обвинение.',
  94: 'Имя останется в тайне до начала следующего раунда.',
  95: 'Автоматически уберёт одно место в финале, если вы выбыли.',
  96: 'Когда прозвучит ваша профессия, выберите назвавшего её игрока.',
  97: 'Если вы за дверью, последний голосовавший против вас тоже не попадёт внутрь.',
  98: 'Автоматически после голосования, если вы уцелели вопреки большинству.',
  99: 'Ведущий выберет вторую карту после следующего раскрытия цели.',
  100: 'Тайно передаст проклятие до следующего раунда.',
};

const automatic = [
  31, 32, 43, 46, 47, 50, 54, 55, 60, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 82, 83, 87, 90, 91, 92, 95,
  97, 98,
];
const discussion = [1, 2, 4, 5, 6, 7, 11, 13, 15, 17, 18, 19, 22, 34, 88, 93, 96];
const ballotCards = [8, 20, 21, 23, 58, 59, 61, 62, 63, 64];
const nextRound = [18, 22, 40, 94, 99, 100];

export function transferable(s: GameState, p: Player, k: Trait) {
  return (
    !(k === 'hobby' && s.secrets?.loans.some(pair => pair.includes(p.id))) &&
    !s.effects?.locked?.some(x => x.id === p.id && x.kind === k)
  );
}

const reserve = [choice('play', 'Подготовить')];
const activate = [choice('play', 'Применить')];

function options(s: GameState, p: Player, n: number): Choice[] {
  const e = s.effects;
  const others = live(s).filter(q => q !== p);
  const out = s.players.filter(q => !q.alive);
  const targets = (test: (q: Player) => boolean) => others.filter(test).map(named);
  const choose = (list: Player[], kinds: (q: Player) => Trait[], mine = false) =>
    list.flatMap(q => kinds(q).map(k => choice(q.id + ':' + k, mine ? own(p, k).label : KIND_LABEL[k], q.name)));
  const regular = s.elimsPerRound[s.round - 1] > 0;
  switch (n) {
    case 1:
    case 2:
    case 4:
    case 7:
    case 10:
    case 93:
    case 96:
      return others.map(named);
    case 5:
    case 6:
      return targets(q => traits.some(k => q.revealed[k]));
    case 3:
      return choose(others, q => hidden(q, s).filter(k => transferable(s, q, k)));
    case 8:
      return targets(q => candidate(s, p.id, q.id));
    case 9:
      return choose(
        others.filter(q => hidden(q, s).length),
        () => hidden(p, s).filter(k => transferable(s, p, k)),
        true,
      );
    case 12:
      return choose(
        others.filter(q => s.secrets?.lastVotes[q.id] === p.id),
        q => hidden(q, s),
      );
    case 14:
    case 16:
      return live(s).some(q => hidden(q, s).length) ? activate : [];
    case 15:
      return regular && !e?.extraVote ? activate : [];
    case 25:
      return [choice('food', 'Продукты'), choice('medicine', 'Лекарства'), choice('engineering', 'Инструменты')];
    case 29:
      return s.catastrophe.months > 1 ? activate : [];
    case 35:
    case 36:
    case 37:
    case 38:
    case 40: {
      const k = swapKind[n];
      return targets(q => transferable(s, p, k) && transferable(s, q, k));
    }
    case 39:
      return choose(
        others.filter(q => hidden(q, s).some(k => transferable(s, q, k))),
        () => traits.filter(k => transferable(s, p, k)),
        true,
      );
    case 41:
      return traits.filter(k => live(s).every(q => !q.revealed[k] && transferable(s, q, k))).map(trait);
    case 42:
      return choose(others, q =>
        hidden(q, s).filter(k => !p.revealed[k] && transferable(s, p, k) && transferable(s, q, k)),
      );
    case 44:
      return choose(
        out.filter(q => s.results[s.results.length - 1]?.eliminated.includes(q.id)),
        () => traits,
      );
    case 45:
      return choose(others, () => hidden(p, s).filter(k => transferable(s, p, k)), true);
    case 48:
    case 59:
    case 64:
      return reserve;
    case 51:
      return traits.filter(k => p.revealed[k]).map(k => own(p, k));
    case 52:
    case 53:
    case 56:
      return targets(q => !e?.used[q.id] && (e?.veto[q.id] ?? 0) < s.round);
    case 57:
      return regular || s.round < s.totalRounds ? activate : [];
    case 58:
      return targets(q => candidate(s, p.id, q.id));
    case 61:
      return !s.votes[p.id] && canVote(s, p.id) ? targets(q => canVote(s, q.id)) : [];
    case 62:
      return others
        .filter(q => canVote(s, q.id))
        .flatMap(q =>
          live(s)
            .filter(t => candidate(s, q.id, t.id))
            .map(t => choice(q.id + ':' + t.id, 'Против ' + t.name, q.name)),
        );
    case 63:
      return canVote(s, p.id) ? targets(q => canVote(s, q.id) && s.votes[p.id] !== q.id) : [];
    case 66:
      return targets(
        q =>
          !!e?.ballot && !e.ballot.includes(q.id) && !protectedGroup(s, q.id) && !paired(s, p.id).includes(q.id),
      );
    case 79:
    case 81:
      return !e?.lockSeats && gapped(s) ? activate : [];
    case 80:
    case 88:
      return s.seats > 1 && occupancy(s) - Number(!!e?.deferred) > 1 ? activate : [];
    case 84:
      return !e?.pairs.length && occupancy(s) > 2 ? others.map(named) : [];
    case 85:
      return [
        choice('sex', 'Пол'),
        choice('medicine', 'Медицина'),
        choice('engineering', 'Техника'),
        choice('food', 'Питание'),
      ];
    case 86:
      return out.map(named);
    case 94:
    case 99:
      return targets(q => hidden(q, s).length > 1);
    case 100:
      return others.map(named);
    default:
      return activate;
  }
}

function gapped(s: GameState) {
  return s.seats < s.players.length;
}

export const swapKind: Record<number, Trait> = {
  35: 'profession',
  36: 'health',
  37: 'baggage',
  38: 'biology',
  40: 'hobby',
};

export function offerFor(s: GameState, id: string): Offer | undefined {
  const p = person(s, id);
  if (!p) return;
  const n = numberOf(p);
  const rule = windows[n] ?? 'Можно разыграть за столом или во время обсуждения со второго раунда.';
  const stop = (status: string): Offer => ({ rule, status, choices: [] });
  const e = s.effects;
  const used = e?.used[id];
  if (used)
    return stop(used === 'armed' ? 'Подготовлено' : used === 'cancelled' ? 'Аннулировано' : 'Использовано');
  if (s.stage === 'final') return stop('Партия завершена');
  if (e?.ban || (e?.veto[id] ?? 0) >= s.round)
    return stop((e?.veto[id] ?? 0) > s.round ? 'Запрещено до конца партии' : 'Запрещено в этом раунде');
  if (automatic.includes(n)) return stop('Сработает автоматически');
  if (!p.alive) return stop('Вы за дверью');
  if (e?.pending) return stop('Ждём решения по карте');
  if (e?.silenceUntil) return stop('Идёт минута тишины');
  if (s.round < 2) return stop('Со второго раунда');
  if (nextRound.includes(n) && s.round === s.totalRounds) return stop('Нужен следующий раунд');
  if (e?.extraVote) return stop('Идёт дополнительное голосование');
  if (n === 12 || n === 44 || n === 86) {
    if (s.stage !== 'result') return stop('На этапе итогов раунда');
  } else if (n === 65 || n === 66) {
    if (s.stage !== 'voting') return stop('При голосовании');
  } else if (ballotCards.includes(n)) {
    if (!(s.stage === 'voting' || (s.stage === 'discussion' && s.elimsPerRound[s.round - 1])))
      return stop('Перед голосованием с изгнанием');
  } else if (discussion.includes(n)) {
    if (s.stage !== 'discussion') return stop('При обсуждении');
  } else if (s.stage !== 'table' && s.stage !== 'discussion') return stop('За столом или при обсуждении');
  const choices = options(s, p, n);
  return choices.length ? { rule, status: 'Можно применить', choices } : stop('Нет подходящих условий');
}

export function questionFor(g: GameState, viewer: string): Question | undefined {
  const q = g.secrets?.tasks[0];
  if (!q) return;
  const owner = q.owner ?? g.hostId;
  const yours = owner === viewer;
  return {
    id: q.id,
    title: cardOf(q.card).title,
    prompt: yours ? q.prompt : 'Ждём решения по особому условию.',
    choices: yours ? q.choices : [],
    waitingFor: q.owner ? person(g, q.owner)?.name : 'Ведущий',
    hostCanPass: !yours && viewer === g.hostId,
  };
}
