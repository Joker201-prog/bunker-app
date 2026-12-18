import { KIND_ORDER, TAG_LABEL } from '../data/cards';
import type { GameState, FinalReport, Tag } from './types';

/** Пороги итога относительно ориентира base (подобраны симуляцией scripts/simulate.js). */
export const THRIVE_K = 1.0;
export const SURVIVE_K = 0.6;

export function monthsText(m: number): string {
  if (m % 12 === 0 && m >= 12) {
    const y = m / 12;
    const w =
      y % 10 === 1 && y % 100 !== 11
        ? 'год'
        : [2, 3, 4].includes(y % 10) && ![12, 13, 14].includes(y % 100)
          ? 'года'
          : 'лет';
    return `${y} ${w}`;
  }
  const w =
    m % 10 === 1 && m % 100 !== 11
      ? 'месяц'
      : [2, 3, 4].includes(m % 10) && ![12, 13, 14].includes(m % 100)
        ? 'месяца'
        : 'месяцев';
  return `${m} ${w}`;
}

export function buildFinal(s: GameState): FinalReport {
  const survivors = s.players.filter(p => p.alive);
  const provided = new Set<Tag>();
  let cardScore = 0;
  for (const p of survivors) {
    for (const c of [...KIND_ORDER.map(k => p.cards[k]), ...(s.effects?.extra[p.id] ?? [])]) {
      cardScore += c.value;
      c.tags.forEach(t => provided.add(t));
    }
  }
  let bunkerScore = 0;
  for (const b of s.bunker) {
    bunkerScore += b.bonus;
    b.tags.forEach(t => provided.add(t));
  }

  const covered: Tag[] = [];
  const missing: Tag[] = [];
  for (const need of s.catastrophe.needs) {
    (provided.has(need) ? covered : missing).push(need);
  }
  // Остальные ценные при этой катастрофе темы дают небольшой бонус.
  const extraValued = s.catastrophe.valued.filter(t => !s.catastrophe.needs.includes(t) && provided.has(t)).length;

  const score = cardScore + bunkerScore + covered.length * 4 + extraValued * 2 - missing.length * 6;
  // Чем тяжелее катастрофа (1–3), тем больше нужно набрать.
  const base = survivors.length * (4 + s.catastrophe.difficulty);

  let verdict: FinalReport['verdict'];
  if (missing.length === 0 && score >= base * THRIVE_K) verdict = 'thrive';
  else if (score >= base * SURVIVE_K && missing.length <= 1) verdict = 'survive';
  else verdict = 'fall';

  const term = monthsText(s.catastrophe.months);
  const lines: string[] = [];
  for (const need of covered) {
    const hero =
      survivors.find(p => p.cards.profession.tags.includes(need)) ??
      survivors.find(p => KIND_ORDER.some(k => p.cards[k].tags.includes(need)));
    const card = hero ? KIND_ORDER.map(k => hero.cards[k]).find(c => c.tags.includes(need)) : undefined;
    if (hero && card) {
      lines.push(`С темой «${TAG_LABEL[need]}» справились благодаря игроку ${hero.name} («${card.title}»).`);
    } else {
      lines.push(`Тема «${TAG_LABEL[need]}» была закрыта оборудованием бункера.`);
    }
  }
  for (const need of missing) {
    lines.push(`Никто в бункере не мог обеспечить тему «${TAG_LABEL[need]}», и это стало слабым местом.`);
  }
  const flaws = s.bunker.filter(b => b.bonus < 0);
  for (const f of flaws) {
    lines.push(`Проблема бункера: «${f.title}». ${f.text}`);
  }

  let headline: string;
  if (verdict === 'thrive') {
    headline = `Бункер выжил и процветает. Через ${term} люди вышли на поверхность.`;
  } else if (verdict === 'survive') {
    headline = `Бункер выжил, но дорогой ценой. Через ${term} вышла лишь часть группы.`;
  } else {
    headline = `Бункер не выдержал. Группа погибла, не дождавшись конца катастрофы (нужно было продержаться ${term}).`;
  }

  return {
    survivors: survivors.map(p => p.id),
    score,
    base,
    verdict,
    headline,
    lines,
    covered,
    missing,
  };
}
