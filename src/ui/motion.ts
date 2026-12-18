import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { HATCH_MS } from './hatch';

// «Сигнал 7-Б». Значения в мс соответствуют макету и server/public/motion.css.
export const DUR = {
  press: 75,
  pressUp: 175,
  stamp: 240,
  stage: 210,
  focus: 240,
  sheet: 260,
  dismiss: 145,
  sheetGap: 27,
  card: 320,
  door: HATCH_MS,
  vote: 350,
};
export const EASE_OUT = Easing.bezier(0.22, 0.8, 0.25, 1);
export const EASE_HIT = Easing.bezier(0.22, 0.9, 0.32, 1.12);

export type HapticKind = 'light' | 'medium' | 'heavy' | 'double';

export function haptic(kind: HapticKind) {
  try {
    const style = kind === 'light' ? Haptics.ImpactFeedbackStyle.Light
      : kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy;
    Haptics.impactAsync(style).catch(() => {});
    if (kind === 'double') setTimeout(() => Haptics.impactAsync(style).catch(() => {}), 140);
  } catch { /* На этом устройстве нет тактильного отклика. */ }
}

const KEY = '@ubezhishe/reduceMotion';
type Preference = 'loading' | 'system' | 'still' | 'motion';
const listeners = new Set<() => void>();
let system: boolean | undefined;
let manual: boolean | undefined;
function preference(): Preference {
  if (system === undefined || manual === undefined) return 'loading';
  return system ? 'system' : manual ? 'still' : 'motion';
}
function changed() {
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Событие изменения настройки могло прийти до ответа на первоначальный запрос.
AccessibilityInfo.addEventListener?.('reduceMotionChanged', value => {
  system = value;
  changed();
});
async function loadPreference() {
  const [pref, saved] = await Promise.all([
    AccessibilityInfo.isReduceMotionEnabled?.().catch(() => false),
    AsyncStorage.getItem(KEY).catch(() => null),
  ]);
  system ??= !!pref;
  manual ??= saved === '1';
  changed();
}
void loadPreference();

export function setReduceMotion(value: boolean) {
  manual = value;
  changed();
  AsyncStorage.setItem(KEY, value ? '1' : '0').catch(() => {});
}

export function useMotionPreference() {
  return useSyncExternalStore(subscribe, preference, preference);
}

export function useReduceMotion() {
  return useMotionPreference() !== 'motion';
}
