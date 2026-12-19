/** Prepared registry only. The game still imports data/cards directly. */
import * as classic from './cards';
import type { Card, CardKind, Catastrophe, BunkerCard } from '../game/types';
import type { GameMode, DeepReadonly, MinecraftContent } from './libraryTypes';
import { MINECRAFT_CONTENT } from './minecraft';

export interface ClassicLibrary {
  readonly mode: 'classic';
  readonly contentVersion: 'classic-v1';
  readonly decks: Readonly<Record<Exclude<CardKind, 'biology'>, readonly Card[]>>;
  readonly biology: { readonly male: readonly Card[]; readonly female: readonly Card[] };
  readonly catastrophes: readonly Catastrophe[];
  readonly bunkerCards: readonly BunkerCard[];
  readonly descriptions: Readonly<Record<string, string>>;
  readonly eventGroups: readonly string[];
}

// No cloning, freezing or transformation of the existing classic arrays.
export const CLASSIC_LIBRARY: DeepReadonly<ClassicLibrary> = {
  mode: 'classic', contentVersion: 'classic-v1',
  decks: {
    profession: classic.PROFESSIONS, health: classic.HEALTH, phobia: classic.PHOBIAS,
    character: classic.CHARACTERS, hobby: classic.HOBBIES, fact: classic.FACTS,
    baggage: classic.BAGGAGE, special: classic.SPECIALS,
  },
  biology: { male: classic.BIOLOGY_MALE, female: classic.BIOLOGY_FEMALE },
  catastrophes: classic.CATASTROPHES, bunkerCards: classic.BUNKER_CARDS,
  descriptions: classic.CARD_TEXT, eventGroups: classic.EVENT_GROUP_ORDER,
};

/** Content only: not a playable Card/Catastrophe adapter or an engine ruleset. */
export const MINECRAFT_LIBRARY: DeepReadonly<MinecraftContent> = MINECRAFT_CONTENT;
export const LIBRARIES = { classic: CLASSIC_LIBRARY, minecraft: MINECRAFT_LIBRARY } as const;
export type Library = typeof LIBRARIES[GameMode];

export function getLibrary(mode: 'classic'): DeepReadonly<ClassicLibrary>;
export function getLibrary(mode: 'minecraft'): DeepReadonly<MinecraftContent>;
export function getLibrary(mode: GameMode): Library;
export function getLibrary(mode: GameMode): Library {
  // Runtime check matters when called from untyped JS or future network code.
  if (mode !== 'classic' && mode !== 'minecraft') throw new Error(`Unsupported library mode: ${mode}`);
  return LIBRARIES[mode];
}
