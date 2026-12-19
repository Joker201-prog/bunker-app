import type { CardKind, Tag } from '../game/types';

export type GameMode = 'classic' | 'minecraft';
export type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

/** Only the new dataset is frozen; classic arrays retain their existing behavior. */
export function freezeLibrary<T>(value: T): DeepReadonly<T> {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(freezeLibrary);
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}

export interface MinecraftCard {
  id: string;
  category: CardKind;
  title: string;
  usefulness: number;
  description: string;
  shelterEffect: string;
  topicTags: Tag[];
  providesTags: Tag[];
  resourceTags: Tag[];
  provision: string;
  biology?: { sex: 'male' | 'female'; species: string; age: number; authorialSpecies?: boolean };
}

export interface MinecraftCatastrophe {
  id: string;
  title: string;
  kind: string;
  group: string;
  difficulty: number;
  backstory: string;
  populationText: string;
  survivorsText: string;
  durationText: string;
  outside: string;
  problemsText: string;
  valuableSkillsText: string;
  lessUsefulSkillsText: string;
  narrativeDiscussionNotes: string;
  needs: Tag[];
  valued: Tag[];
  lessUseful: Tag[];
  mandatoryRequirements: string[];
  population: number;
  survivors: number;
  survivorsPercent: number;
  stayDuration: { amount: number; unit: 'gameDays' };
  shelterId: string;
  authorialScenario: boolean;
}

export interface MinecraftShelter {
  id: string;
  catastropheId: string;
  title: string;
  description: string;
  capacity: number;
  inventory: string[];
  weaknesses: string[];
  challenge: string;
  map: { nodes: { id: string; label: string }[]; links: [string, string][] };
}

/** Content contract, intentionally distinct from the engine's playable GameState. */
export interface MinecraftContent {
  schemaVersion: '1.0';
  contentVersion: string;
  mode: 'minecraft';
  source: { cardsDocumentId: string; catastrophesDocumentId: string; auditDocumentId: string };
  tags: Tag[];
  rules: { topicTags: string; providesTags: string; resourceTags: string; sex: string; specialEffects: string; usefulness: string };
  cards: MinecraftCard[];
  catastrophes: MinecraftCatastrophe[];
  shelters: MinecraftShelter[];
}
