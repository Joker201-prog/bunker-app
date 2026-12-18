import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { Stage } from '../game/types';
import { colors, fonts } from '../theme';
import { Block, MotionSwitch, Pressable, Readout, useCue } from '../ui/anim';
import { DUR, haptic } from '../ui/motion';
import { SymbolIcon } from './SignalArt';

const STEPS: { stage: Stage; label: string; width: number }[] = [
  { stage: 'table', label: 'Стол', width: .65 },
  { stage: 'discussion', label: 'Обсуждение', width: 1.28 },
  { stage: 'voting', label: 'Голосование', width: 1.28 },
  { stage: 'result', label: 'Итоги', width: .72 },
];

export function GameHeader({ round, totalRounds, stage, onExit, onInfo }: {
  round: number; totalRounds: number; stage: Stage; onExit: () => void; onInfo?: () => void;
}) {
  const activeIndex = STEPS.findIndex(s => s.stage === stage);
  const underline = useCue(stage, DUR.focus);
  const fill = useCue(round, DUR.card);
  const last = useRef(stage);
  useEffect(() => {
    if (stage !== last.current) haptic('light');
    last.current = stage;
  }, [stage]);

  return (
    <Block kind="fade">
      <View style={styles.top}>
        <Pressable onPress={onExit} hitSlop={5} accessibilityRole="button" accessibilityLabel="Выйти из партии" style={styles.iconBtn}>
          <SymbolIcon name="exit"/>
        </Pressable>
        <View style={styles.roundBox} accessibilityLabel={`Раунд ${round} из ${totalRounds}`}>
          <Readout cue={round} style={styles.round}>
            Раунд {String(round).padStart(2, '0')} <Text style={styles.roundOf}>/ {String(totalRounds).padStart(2, '0')}</Text>
          </Readout>
          <View style={styles.bars}>
            {Array.from({ length: totalRounds }, (_, i) => <View key={i} style={[styles.bar, i < round - 1 && styles.done]}>
              {i === round - 1 && <Animated.View style={[styles.barFill, { transform: [{ scaleX: fill }] }]}/>}
            </View>)}
          </View>
        </View>
        <View style={styles.space}/>
        <MotionSwitch compact/>
        {onInfo && <Pressable onPress={onInfo} hitSlop={5} accessibilityRole="button"
          accessibilityLabel="Положение дел: катастрофа и бункер" style={styles.iconBtn}>
          <SymbolIcon name="map"/>
        </Pressable>}
      </View>
      <View style={styles.tabs}>
        {STEPS.map((s, i) => {
          const now = i === activeIndex;
          return (
            <View key={s.stage} style={[styles.tab, { flex: s.width }]}>
              <Text style={[styles.label, now ? styles.active : i < activeIndex && styles.past]}
                accessibilityState={{ selected: now }} numberOfLines={1} adjustsFontSizeToFit>{s.label}</Text>
              {now && <Animated.View style={[styles.underline, { transform: [{ scaleX: underline }] }]}/>}
            </View>
          );
        })}
      </View>
    </Block>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 5 },
  iconBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  roundBox: { marginLeft: 5, flexShrink: 1 },
  round: { color: colors.text, fontFamily: fonts.display, fontSize: 19 },
  roundOf: { fontSize: 14, color: colors.muted },
  bars: { marginTop: 6, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.edge, overflow: 'hidden' },
  barFill: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.amber, transformOrigin: 'left center' },
  done: { backgroundColor: colors.amber },
  space: { flex: 1 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderTopWidth: 1, borderColor: colors.line, marginHorizontal: 14 },
  tab: { paddingVertical: 12, alignItems: 'center', paddingHorizontal: 2 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
  underline: { position: 'absolute', bottom: 0, width: '100%', height: 3, backgroundColor: colors.amber, transformOrigin: 'left center' },
  active: { color: colors.amber },
  past: { color: colors.good },
});
