import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Pressable as RNPressable, PressableProps, StyleProp, StyleSheet,
  Text, TextInput as RNTextInput, TextInputProps, TextStyle, ViewStyle,
} from 'react-native';
import { colors, fonts } from '../theme';
import {
  DUR, EASE_HIT, EASE_OUT, haptic, setReduceMotion, useMotionPreference, useReduceMotion, type HapticKind,
} from './motion';

type Signal = string | number | boolean;
const native = { useNativeDriver: true, isInteraction: false };
const interpolate = (v: Animated.Value, from: number, to: number) =>
  v.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

export function useMotionValue(initial: number) {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}

/** Единственный повод повторить движение — изменение события, например номера хода. */
export function useCue(cue: Signal = 0, duration = DUR.stage, index = 0, active = true, spring = false) {
  const still = useReduceMotion();
  const value = useMotionValue(still || !active ? 1 : 0);
  const skipResume = useRef(still);
  useLayoutEffect(() => {
    if (still || !active || skipResume.current) {
      skipResume.current = still;
      value.setValue(1);
      return;
    }
    value.setValue(0);
    const motion = Animated.timing(value, {
      ...native, toValue: 1, duration, delay: Math.min(6, index) * DUR.sheetGap,
      easing: spring ? EASE_HIT : EASE_OUT,
    });
    motion.start();
    return () => motion.stop();
  }, [cue, value, duration, active, still, index, spring]);
  return value;
}

type Kind = 'rise' | 'page' | 'deal' | 'focus' | 'message' | 'snap' | 'error' | 'fade';
function frames(v: Animated.Value, kind: Kind) {
  const opacity = interpolate(v, 0.18, 1);
  switch (kind) {
    case 'deal': return { opacity, transform: [{ translateY: interpolate(v, 12, 0) }, { scale: interpolate(v, 0.96, 1) }] };
    case 'focus': return { opacity, transform: [{ scale: interpolate(v, 0.945, 1) }] };
    case 'snap': return { opacity, transform: [{ scale: interpolate(v, 1.1, 1) }] };
    case 'message': return { opacity, transform: [{ translateX: interpolate(v, 7, 0) }, { translateY: interpolate(v, 6, 0) }] };
    case 'page': return { opacity, transform: [{ translateX: interpolate(v, 14, 0) }] };
    case 'error': return { opacity, transform: [{ translateX: v.interpolate({
      inputRange: [0, .36, .68, .9, 1], outputRange: [0, -4, 3, -1, 0],
    }) }] };
    case 'fade': return { opacity };
    default: return { opacity, transform: [{ translateY: interpolate(v, 10, 0) }] };
  }
}

interface CueProps {
  children?: React.ReactNode;
  cue?: Signal;
  kind?: Kind;
  index?: number;
  duration?: number;
  active?: boolean;
}

export function Block({ children, cue, kind = 'rise', index, duration, active, style }: CueProps & {
  style?: StyleProp<ViewStyle>;
}) {
  const time = duration ?? (kind === 'deal' ? DUR.card : kind === 'focus' ? DUR.focus : DUR.stage);
  const value = useCue(cue, time, index, active, kind === 'snap');
  const effect = useMemo(() => frames(value, kind), [value, kind]);
  return <Animated.View style={[style, effect]}>{children}</Animated.View>;
}

export function Readout({ children, cue, style, kind = 'snap', active, index, duration }: CueProps & {
  style?: StyleProp<TextStyle>;
}) {
  const value = useCue(cue, duration ?? DUR.focus, index, active, kind === 'snap');
  const effect = useMemo(() => frames(value, kind), [value, kind]);
  return <Animated.Text style={[style, effect]}>{children}</Animated.Text>;
}

const Touch = Animated.createAnimatedComponent(RNPressable);

function useContact(enabled: boolean) {
  const inactive = useReduceMotion() || !enabled;
  const v = useMotionValue(0);
  useLayoutEffect(() => {
    if (inactive) v.setValue(0);
    return () => v.stopAnimation();
  }, [inactive, v]);
  function press(down: boolean) {
    if (inactive) return;
    Animated.timing(v, {
      ...native, toValue: down ? 1 : 0, duration: down ? DUR.press : DUR.pressUp,
      easing: down ? EASE_OUT : EASE_HIT,
    }).start();
  }
  return { v, press };
}

/** Тот же нативный элемент и область касания. Не оборачиваем кнопку в дополнительный View. */
export function Pressable({ style, onPressIn, onPressOut, ...rest }: PressableProps) {
  const enabled = !rest.disabled && !!(rest.onPress || rest.onLongPress);
  const { v, press } = useContact(enabled);
  const scale = useMemo(() => interpolate(v, 1, .968), [v]);
  const [pressed, setPressed] = useState(false);
  useLayoutEffect(() => { if (!enabled) setPressed(false); }, [enabled]);
  const dynamic = typeof style === 'function';
  const base = StyleSheet.flatten(dynamic ? style({ pressed: enabled && pressed }) : style);
  const transform = Array.isArray(base?.transform) ? base.transform : [];
  return <Touch
    {...rest}
    style={[base, enabled && { transform: [...transform, { scale }, { translateY: v }] }]}
    onPressIn={e => { if (dynamic) setPressed(true); press(true); onPressIn?.(e); }}
    onPressOut={e => { if (dynamic) setPressed(false); press(false); onPressOut?.(e); }}
  />;
}

const Field = Animated.createAnimatedComponent(RNTextInput);

export function TextInput({ style, onFocus, onBlur, ...rest }: TextInputProps) {
  const { v, press } = useContact(rest.editable !== false);
  const translateY = useMemo(() => interpolate(v, 0, -1), [v]);
  const [focus, setFocus] = useState(false);
  return <Field
    selectionColor={colors.amber} {...rest}
    style={[style, focus && styles.focus, { transform: [{ translateY }] }]}
    onFocus={e => { setFocus(true); press(true); onFocus?.(e); }}
    onBlur={e => { setFocus(false); press(false); onBlur?.(e); }}
  />;
}

export function MotionSwitch({ compact = false }: { compact?: boolean }) {
  const setting = useMotionPreference();
  const active = setting === 'motion';
  const locked = setting === 'system' || setting === 'loading';
  const position = useMotionValue(active ? 13 : 0);
  const wasOn = useRef(active);
  useLayoutEffect(() => {
    if (wasOn.current === active) return;
    wasOn.current = active;
    // Выключение всех эффектов, в том числе самого переключателя, происходит мгновенно.
    if (!active) { position.setValue(0); return; }
    const slide = Animated.timing(position, { ...native, toValue: 13, duration: DUR.pressUp, easing: EASE_OUT });
    slide.start();
    return () => slide.stop();
  }, [active, position]);
  return <Pressable disabled={locked} accessibilityRole="switch" accessibilityLabel="Анимации" aria-checked={active}
    accessibilityHint={locked ? 'Движение отключено в системе' : undefined}
    accessibilityState={{ checked: active, disabled: locked }} onPress={() => setReduceMotion(active)}
    style={styles.motion} hitSlop={4}>
    {!compact && <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.caption, active && styles.on]}>
      {locked ? 'Анимации выкл. системой' : active ? 'Анимации вкл.' : 'Анимации выкл.'}
    </Text>}
    <Animated.View style={[styles.switch, active && styles.enabled]}>
      <Animated.View style={[styles.knob, { transform: [{ translateX: position }] }]} />
    </Animated.View>
  </Pressable>;
}

export function DropIn({ children, index = 0, rotate = '0deg', style, fast }: {
  children?: React.ReactNode; index?: number; rotate?: string; style?: StyleProp<ViewStyle>; fast?: boolean;
}) {
  const t = useCue(0, fast ? DUR.stage : DUR.card, index);
  const deg = parseFloat(rotate) || 0;
  return (
    <Animated.View style={[style, {
      opacity: interpolate(t, .18, 1),
      transform: [
        { translateY: interpolate(t, 13, 0) },
        { rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${deg - 1.2}deg`, `${deg}deg`] }) },
        { scale: interpolate(t, .965, 1) },
      ],
    }]}>
      {children}
    </Animated.View>
  );
}

export function StampHit({
  label, color = colors.bad, size = 19, rotate = '-3deg', play = true, feel, style, fill,
}: {
  label: string; color?: string; size?: number; rotate?: string; play?: boolean;
  feel?: HapticKind; style?: ViewStyle; fill?: boolean;
}) {
  const t = useCue(label, DUR.stamp, 0, play, true);
  useEffect(() => {
    if (play && feel) haptic(feel);
  }, [play, feel, label]);
  const deg = parseFloat(rotate) || 0;
  return (
    <Animated.View pointerEvents="none" style={[
      styles.stamp, { borderColor: color }, fill && styles.stampFill, style, {
        opacity: interpolate(t, .28, 1),
        transform: [
          { scale: interpolate(t, 1.32, 1) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${deg + 6}deg`, `${deg}deg`] }) },
        ],
      },
    ]}>
      <Text style={[styles.stampText, { color, fontSize: size, lineHeight: size * 1.2 }]}>{label}</Text>
    </Animated.View>
  );
}

/** Два спокойных импульса в начале хода. Постоянная подсветка сохраняется после них. */
export function useBeacon(active: boolean) {
  const v = useCue(active, 2400, 0, active);
  return useMemo(() => v.interpolate({
    inputRange: [0, .4, .65, .82, .93, 1], outputRange: [.8, 1, .65, 1, .72, 1],
  }), [v]);
}

const styles = StyleSheet.create({
  focus: { borderColor: colors.amber, borderBottomColor: colors.amber },
  stamp: { alignSelf: 'flex-start', borderWidth: 2, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8 },
  stampFill: { backgroundColor: colors.panel },
  stampText: { fontFamily: fonts.display, letterSpacing: 1, textTransform: 'uppercase' },
  motion: { minHeight: 44, minWidth: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 7, justifyContent: 'center' },
  caption: { color: colors.muted, fontFamily: fonts.bold, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  on: { color: colors.amber },
  switch: { width: 32, height: 19, borderRadius: 12, backgroundColor: colors.edge, padding: 3 },
  enabled: { backgroundColor: colors.amber },
  knob: { width: 13, height: 13, borderRadius: 8, backgroundColor: colors.background },
});

/** Доля видна сразу в числе рядом с полосой. Ширина её контейнера не меняется. */
export function Meter({ value, color = colors.good }: { value: number; color?: string }) {
  const still = useReduceMotion();
  const ratio = Math.max(0, Math.min(value, 1));
  const fill = useMotionValue(still ? ratio : 0);
  useLayoutEffect(() => {
    if (still) { fill.setValue(ratio); return; }
    const motion = Animated.timing(fill, { ...native, toValue: ratio, duration: DUR.vote, easing: EASE_OUT });
    motion.start();
    return () => motion.stop();
  }, [ratio, still, fill]);
  return <Animated.View style={{ height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }}>
    <Animated.View style={{ flex: 1, backgroundColor: color, transformOrigin: 'left center', transform: [{ scaleX: fill }] }}/>
  </Animated.View>;
}
