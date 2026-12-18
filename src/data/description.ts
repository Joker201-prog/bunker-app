import { TAG_LABEL } from './cards';
import type { Card, Tag } from '../game/types';

/** Подписи внутри описаний карт в библиотеке — по ним текст делится на абзацы. */
const LABELS = ['Что это', 'Аргумент в споре', 'В бункере', 'Нужно для работы', 'Идея способности', 'Снимается', 'Лечится/компенсируется', 'Теги'];
const LABEL_RE = new RegExp(`(${LABELS.map((l) => l.replace('/', '\\/')).join('|')}):`, 'g');

interface Part {
  label: string | null;
  text: string;
}

export function splitDescription(desc: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  let label: string | null = null;
  for (const m of desc.matchAll(LABEL_RE)) {
    const chunk = desc.slice(last, m.index).trim();
    if (chunk) parts.push({ label, text: chunk });
    label = m[1];
    last = (m.index ?? 0) + m[0].length;
  }
  const tail = desc.slice(last).trim();
  if (tail) parts.push({ label, text: tail });
  return parts
    .filter((p) => p.label !== 'Теги' && !/^[—-]\.?$/.test(p.text))
    .map((p) => (p.label === 'Снимается' ? { ...p, text: translateTags(p.text) } : p));
}

/** «psychology, medicine.» → «психология, медицина.» */
function translateTags(text: string): string {
  return text.replace(/\b[a-z]+\b/g, (w) => (w in TAG_LABEL ? TAG_LABEL[w as Tag] : w));
}

export function usefulness(card: Card): number {
  return Math.round(card.value / 1.5 + 3);
}
