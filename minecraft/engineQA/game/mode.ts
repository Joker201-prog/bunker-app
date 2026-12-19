import type { GameMode } from '../data/libraryTypes';

export const MC_VERSION = 'minecraft-lib-mc-003';
export const MC_PROTOCOL = 'minecraft-room-v1';
export function resolveMode(value: unknown): GameMode {
  if (value === undefined || value === 'classic') return 'classic';
  if (value === 'minecraft') return value;
  throw new Error('Неизвестный режим комнаты');
}
export function roomContent(mode: unknown) {
  const selected = resolveMode(mode);
  return { mode: selected, contentVersion: selected === 'minecraft' ? MC_VERSION : 'classic-v1' };
}
