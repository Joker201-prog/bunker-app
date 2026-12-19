import { getLibrary } from '../data/libraries';
import { KIND_ORDER } from '../data/cards';
import type { DeepReadonly, MinecraftCatastrophe, MinecraftCard } from '../data/libraryTypes';
import type { Participant } from './engine';
import type { Card, CardKind, Catastrophe, GameState, Player } from './types';
import { pick } from './rng';

const library = getLibrary('minecraft');
const cards = new Map(library.cards.map(card => [card.id, card]));
// Bot voting hints only. The host evaluates all survival requirements.
const botHints = new Set(['mc_hobby_02', 'mc_trait_02']);

function playable(source: DeepReadonly<MinecraftCard>): Card {
  return {
    id: source.id, kind: source.category, title: source.title, note: source.shelterEffect,
    description: source.description, shelterEffect: source.shelterEffect,
    ...(source.biology && { biology: source.biology }),
    value: 0, tags: botHints.has(source.id) && !source.provision ? [...source.providesTags] : [],
  };
}

export function minecraftDeal(participants: Participant[], makeDeck: <T>(pool: readonly T[]) => () => T) {
  const draws = KIND_ORDER.map(kind => makeDeck(library.cards.filter(card => card.category === kind)));
  const players: Player[] = participants.map(part => {
    const hand = Object.fromEntries(draws.map(draw => {
      const card = draw();
      return [card.category, playable(card)];
    })) as Record<CardKind, Card>;
    return {
      id: part.id, name: part.name, isHuman: part.isHuman, photo: 'minecraft', alive: true, cards: hand,
      revealed: Object.fromEntries(KIND_ORDER.map(k => [k, false])) as Record<CardKind, boolean>, shieldUsed: false,
    };
  });
  const event = library.catastrophes.find(e => e.id === globalThis.qaEvent) ?? pick(library.catastrophes);
  const shelter = library.shelters.find(s => s.id === event.shelterId);
  if (!shelter || shelter.catastropheId !== event.id) throw new Error('Не найдена связанная карта убежища');
  const catastrophe: Catastrophe = {
    id: event.id, title: event.title, kind: event.kind, group: event.group, difficulty: event.difficulty,
    text: event.backstory, population: event.populationText, survivors: event.survivorsText,
    survivorsPercent: event.survivorsPercent, stayDuration: event.stayDuration, monthsReason: '',
    outside: event.outside, problems: [event.problemsText], valued: [...event.valued], useless: [...event.lessUseful],
    needs: [...event.needs],
  };
  return { players, catastrophe, world: { event, shelter } };
}

export function minecraftAssessment(s: GameState, event: DeepReadonly<MinecraftCatastrophe>) {
  const survivors = s.players.filter(p => p.alive);
  const potentialCards = new Set<string>();
  const resources = new Set<string>();
  for (const player of survivors) {
    for (const kind of KIND_ORDER) {
      // The shared report must not identify any unrevealed cards.
      if (!player.revealed[kind]) continue;
      const card = player.cards[kind];
      const source = cards.get(card.id!);
      if (!source) throw new Error('Неизвестная карта Minecraft');
      if (source.providesTags.length) potentialCards.add(source.id);
      if (source.resourceTags.length) resources.add(source.id);
    }
  }
  return {
    survivors: survivors.map(p => p.id),
    decisionNote: 'Итог рассчитывается автоматически по задачам убежища.',
    pendingNeeds: event.needs,
    potentialCards: [...potentialCards],
    resources: [...resources], mandatoryRequirements: event.mandatoryRequirements,
  };
}
