import React from 'react';
import { Animated, StyleProp, StyleSheet, Text, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, spacing } from '../theme';
import { Block, Pressable, Readout, StampHit, useCue } from '../ui/anim';
import { haptic, useReduceMotion } from '../ui/motion';
import { SymbolIcon, type SymbolName } from './SignalArt';

export function Panel({ children, style, padded = true, index }: {
  children?: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean; index?: number;
}) {
  const panel = [styles.panel, padded && styles.padded, style];
  return padded
    ? <Block style={panel} kind="deal" index={index}>{children}</Block>
    : <View style={panel}>{children}</View>;
}

export const Stamp = StampHit;

export function Counter({ label, size = 24, style }: { label: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.counter, style]}>
    <Readout style={[styles.number, { fontSize: size }]} cue={label}>{label}</Readout>
  </View>;
}

function Glint() {
  const { width } = useWindowDimensions();
  const t = useCue(0, 850, 6);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-160, width + 80] });
  return <Animated.View style={[styles.glint, { transform: [{ translateX: x }, { rotate: '20deg' }] }]} pointerEvents="none">
    <LinearGradient style={StyleSheet.absoluteFill} colors={['#fff9db00', '#fff9db80', '#fff9db00']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}/>
  </Animated.View>;
}

export function DeskButton({ label, sub, onPress, variant = 'primary', disabled, style, arrow, size, icon, index }: {
  label: string; sub?: string; onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean;
  style?: StyleProp<ViewStyle>; arrow?: boolean; size?: number; icon?: SymbolName; index?: number;
}) {
  const primary = variant !== 'secondary';
  const ink = primary ? colors.onAccent : colors.text;
  const still = useReduceMotion();
  return <Pressable onPress={() => { haptic('light'); onPress(); }} disabled={disabled}
    accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
    style={[disabled && styles.disabled, style]}>
    <Block style={[styles.button, !primary && styles.compact, primary && styles.primary, variant === 'danger' && styles.danger]}
      kind="rise" index={index}>
      {primary && !disabled && !still && <Glint/>}
      {icon && <SymbolIcon name={icon} color={ink} size={20}/>}
      <View style={arrow || sub ? styles.fill : styles.fit}>
        <Text style={[styles.label, { color: ink, fontSize: size ?? 18 }, !arrow && !sub && styles.center]}
          numberOfLines={2} adjustsFontSizeToFit>{label}</Text>
        {sub && <Text style={[styles.sub, { color: ink }]}>{sub}</Text>}
      </View>
      {arrow && <SymbolIcon name="right" color={ink} size={21}/>}
    </Block>
  </Pressable>;
}

export function Heading({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Readout kind="rise" style={[styles.heading, style]}>{children}</Readout>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.panel, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  padded: { padding: spacing.lg },
  counter: { minHeight: 52, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  number: { color: colors.amber, fontFamily: fonts.display, textAlign: 'center' },
  button: {
    overflow: 'hidden', flexGrow: 1, minHeight: 52, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1,
    borderColor: colors.edge, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 9,
  },
  compact: { paddingHorizontal: 8, gap: 6 },
  primary: { borderColor: colors.amber, backgroundColor: colors.amber },
  danger: { borderColor: colors.bad, backgroundColor: colors.bad },
  disabled: { opacity: .5 },
  glint: { position: 'absolute', left: 0, top: -40, bottom: -40, width: 105 },
  fill: { flex: 1 },
  fit: { flexShrink: 1 },
  label: { fontFamily: fonts.bold },
  sub: { fontFamily: fonts.body, fontSize: 13, marginTop: 2 },
  center: { textAlign: 'center' },
  heading: { fontFamily: fonts.display, fontSize: 20, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
});
