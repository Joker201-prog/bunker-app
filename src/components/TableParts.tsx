import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EVENT_GROUP_ORDER, KIND_LABEL, KIND_ORDER, TAG_LABEL } from '../data/cards';
import { monthsText } from '../game/engine';
import type { CardKind, GameState, Player } from '../game/types';
import { colors, fonts, hashIndex, images, spacing } from '../theme';
import { Block, DropIn, Pressable, Readout, useBeacon, useMotionValue } from '../ui/anim';
import { haptic, useReduceMotion } from '../ui/motion';
import { Panorama, SymbolIcon } from './SignalArt';
import { EventDetails } from './EventSheet';

export function photoFor(p: Player) {
  const set = p.photo && p.photo[0] === 'f' ? images.photos.f : images.photos.m;
  const idx = Number(p.photo ? p.photo.slice(1) : hashIndex(p.id, set.length)) || 0;
  return set[idx % set.length];
}

export function seatsWord(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'место';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'места';
  return 'мест';
}

/* ---------- Сводка катастрофы ---------- */

export function CatastropheCard({ state }: { state: GameState }) {
  const c = state.catastrophe;
  const [open, setOpen] = useState(false);
  const image = images.worlds[Math.max(0, EVENT_GROUP_ORDER.indexOf(c.group))];
  return (
    <Block kind="focus" cue={state.id} style={styles.world}>
      <Pressable onPress={() => setOpen(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={styles.poster}>
          <Panorama source={image} />
          <LinearGradient colors={['#05101844','#051018df','#081217']} style={StyleSheet.absoluteFill}/>
          <View style={styles.row}>
            <Text style={styles.kicker}>КАТАСТРОФА</Text>
            <Readout cue={open} style={styles.more}>{open ? 'Свернуть' : 'Подробнее'}</Readout>
          </View>
          <Text style={styles.title}>{c.title}</Text>
          <Text style={styles.caption}>{monthsText(c.months)} · Сложность {c.difficulty}/3</Text>
        </View>
        {open && <Block kind="rise" style={styles.details}>
          <Text style={styles.need}>Нужны {c.needs.map(n => TAG_LABEL[n]).join(', ')}</Text>
          <EventDetails state={state}/>
        </Block>}
      </Pressable>
    </Block>
  );
}

export function SeatsStrip({ state }: { state: GameState }) {
  const alive = state.players.filter(p => p.alive).length;
  const out = state.players.length - alive;
  return <Block kind="fade" style={styles.seats}>
    <View style={styles.group}>
      <SymbolIcon name="seat" color={colors.amber} size={18}/>
      <Text style={styles.seatsBig}>{state.seats} {seatsWord(state.seats)}</Text>
      <View style={styles.seatBox}>
        {Array.from({ length: state.seats }, (_, i) => <Block kind="focus" index={i} key={i} style={styles.seat}/>)}
      </View>
    </View>
    <Readout cue={alive} style={styles.caption}>В игре {alive}{out ? ` · Выбыло ${out}` : ''}</Readout>
  </Block>;
}

/** Последняя открытая карта игрока: по журналу раскрытий, иначе — последняя по порядку. */
export function lastOpened(state: GameState, p: Player): CardKind | null {
  const log = state.revealLog.filter((r) => r.playerId === p.id);
  if (log.length) return log[log.length - 1].kind;
  for (let i = KIND_ORDER.length - 1; i >= 0; i--) if (p.revealed[KIND_ORDER[i]]) return KIND_ORDER[i];
  return null;
}

export function MiniDossier({
  state,
  player,
  number,
  index,
  me,
  turn,
  note,
  onPress,
}: {
  state: GameState;
  player: Player;
  number: number;
  index: number;
  me: boolean;
  turn: boolean;
  note?: string;
  onPress: () => void;
}) {
  const open = KIND_ORDER.filter((k) => player.revealed[k]).length;
  const last = lastOpened(state, player);
  const card = last ? player.cards[last] : null;
  const glow = useBeacon(turn);
  const status = turn ? (me ? 'Ваш ход' : 'Ходит') : me ? 'Это вы' : player.isHuman ? 'Игрок' : 'Бот';
  return <DropIn index={index} style={styles.miniWrap}>
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`Досье № ${number}, ${player.name}, ${status}. Открыто карт ${open} из 9.`}
      style={[styles.mini, turn && styles.current]}>
      {turn && <Animated.View pointerEvents="none" style={[styles.ring, { opacity: glow }]}/>}
      <View style={styles.group}>
        <Image source={photoFor(player)} style={styles.photo} fadeDuration={0}/>
        <View style={styles.fill}>
          <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
          <Readout kind="rise" cue={status} style={[styles.kind, turn && styles.active]}>{status}</Readout>
        </View>
      </View>
      <Block cue={last ?? 'locked'} kind="message" style={styles.last}>
        {card && last ? <>
          <Text style={styles.kind} numberOfLines={1}>{KIND_LABEL[last]}</Text>
          <Text style={styles.card} numberOfLines={2}>{card.title}</Text>
        </> : <View style={styles.group}>
          <SymbolIcon name="lock" size={14} color={colors.muted}/>
          <Text style={[styles.kind, styles.fill]}>Карты закрыты</Text>
        </View>}
      </Block>
      {note ? <Readout cue={note} kind="fade" style={styles.note}>{note.length > 18 ? note.slice(0, 17) + '…' : note}</Readout> : null}
      <View style={styles.ticks}>
        {KIND_ORDER.map((k, i) => (
          <View key={k} style={styles.tick}>
            {i < open && <Block style={[styles.lit, turn && styles.turnLit]} kind="focus"/>}
          </View>
        ))}
        <Text style={styles.count}>{open}/9</Text>
      </View>
    </Pressable>
  </DropIn>;
}

/** Два столбца досье. Выбывшие переходят в список под столом. */
export function PlayerGrid({
  state,
  viewerId,
  turnId,
  notes,
  onOpen,
}: {
  state: GameState;
  viewerId: string;
  turnId: string | null;
  notes: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  const alive = state.players.filter((p) => p.alive);
  return (
    <View style={styles.grid}>
      {alive.map((p, i) => (
        <View key={p.id} style={styles.cell}>
          <MiniDossier
            state={state}
            player={p}
            number={state.players.indexOf(p) + 1}
            index={i}
            me={p.id === viewerId}
            turn={turnId === p.id}
            note={notes[p.id]}
            onPress={() => onOpen(p.id)}
          />
        </View>
      ))}
    </View>
  );
}

/* ---------- Нижняя панель ---------- */

export function BottomBar({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={['#0b141900', '#0b1419f5', '#0b1419']}
      locations={[0, 0.34, 1]}
      style={[styles.bottom, { paddingBottom: insets.bottom + 18 }, style]}
    >
      {children}
    </LinearGradient>
  );
}

/* ---------- Таймеры ---------- */

export function clock(sec: number): string {
  const s = Math.max(0, sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Вибрация «3, 2, 1» в конце таймера. */
function useCountdownHaptics(seconds: number | null) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (seconds !== null && seconds !== last.current && seconds >= 1 && seconds <= 3) haptic('heavy');
    last.current = seconds;
  }, [seconds]);
}

/** Максимум секунд, виденный с запуска таймера: от него считается кольцо. */
function useTotal(seconds: number | null): number {
  const total = useRef(0);
  if (seconds === null) total.current = 0;
  else if (seconds > total.current) total.current = seconds;
  return Math.max(1, total.current);
}

/**
 * Круглый штамп-таймер: кольцо убывает линейно; за 10 с янтарь сменяется красным,
 * цифры пульсируют; если ведущий добавил время — кольцо отматывается назад.
 */
export function TimerStamp({ seconds, size = 78 }: { seconds: number | null; size?: number }) {
  const still = useReduceMotion();
  const total = useTotal(seconds);
  const frac = seconds === null ? 1 : Math.max(0, Math.min(1, seconds / total));
  const ring = useMotionValue(frac);
  const pulse = useMotionValue(1);
  const prevSec = useRef<number | null>(seconds);
  useCountdownHaptics(seconds);

  useEffect(() => {
    const back = prevSec.current !== null && seconds !== null && seconds > prevSec.current;
    prevSec.current = seconds;
    if (still) {
      pulse.setValue(1);
      ring.setValue(frac);
    } else {
      Animated.timing(ring, {
        toValue: frac,
        duration: back ? 450 : 1000,
        easing: back ? Easing.out(Easing.cubic) : Easing.linear,
        useNativeDriver: false, isInteraction: false,
      }).start();
    }
    if (seconds !== null && seconds <= 10 && seconds > 0 && !still) {
      pulse.setValue(1.045);
      Animated.timing(pulse, { toValue: 1, duration: 260, useNativeDriver: true, isInteraction: false }).start();
    }
    return () => { ring.stopAnimation(); pulse.stopAnimation(); };
  }, [seconds, frac, ring, pulse, still]);

  const low = seconds !== null && seconds <= 10;
  const color = low ? colors.bad : colors.amber;
  const r = size / 2 - 3;
  const len = 2 * Math.PI * r;
  return (
    <View
      style={[styles.timerStamp, { width: size, height: size }]}
      accessibilityLabel={seconds === null ? 'Таймер не запущен' : `Осталось ${seconds} секунд`}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(234,220,191,0.2)" strokeWidth={3} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={3}
          fill="none"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Animated.Text adjustsFontSizeToFit numberOfLines={1} style={[styles.timerNum, low && styles.timerNumLow, { transform: [{ scale: pulse }] }]}>
        {seconds === null ? '—:—' : clock(seconds)}
      </Animated.Text>

    </View>
  );
}

const AnimatedCircle: any = Animated.createAnimatedComponent(Circle as any);

const styles = StyleSheet.create({
  world: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.edge, borderRadius: 14, overflow: 'hidden' },
  poster: { minHeight: 98, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'flex-end', gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  kicker: { fontFamily: fonts.bold, fontSize: 12, color: colors.amber, letterSpacing: 1.4 },
  more: { color: colors.text, fontFamily: fonts.bold, fontSize: 13 },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 21 },
  caption: { color: colors.soft, fontFamily: fonts.body, fontSize: 13 },
  details: { padding: 14 },
  need: { color: colors.amber, fontFamily: fonts.bold, fontSize: 15 },
  seats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 14, flexWrap: 'wrap', gap: 6 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  seatsBig: { color: colors.amber, fontFamily: fonts.bold, fontSize: 15 },
  seatBox: { flexDirection: 'row', gap: 3 },
  seat: { width: 9, height: 9, backgroundColor: colors.amber, borderRadius: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  cell: { width: '48.6%' },
  miniWrap: { flexGrow: 1 },
  mini: { padding: 10, borderRadius: 13, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.panel, flexGrow: 1 },
  current: { backgroundColor: '#2b261e', borderColor: colors.amber },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: 12, borderWidth: 1, borderColor: colors.amber },
  photo: { width: 37, height: 39, borderRadius: 8 },
  fill: { flex: 1 },
  name: { fontFamily: fonts.bold, color: colors.text, fontSize: 16 },
  kind: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  active: { color: colors.amber },
  last: { marginVertical: 9, minHeight: 48, flexGrow: 1, gap: 1 },
  card: { fontFamily: fonts.body, fontSize: 13, color: colors.text, lineHeight: 16 },
  ticks: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  tick: { flex: 1, height: 4, backgroundColor: colors.edge, borderRadius: 1 },
  lit: { flex: 1, backgroundColor: colors.good, borderRadius: 1 },
  turnLit: { backgroundColor: colors.amber },
  count: { fontFamily: fonts.body, fontSize: 11, marginLeft: 3, color: colors.muted },
  note: { fontFamily: fonts.body, fontSize: 12, lineHeight: 15, marginBottom: 6, color: colors.good },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 30, paddingHorizontal: spacing.lg, gap: 8 },

  timerStamp: { alignItems: 'center', justifyContent: 'center' },
  timerNum: { maxWidth: '80%', fontFamily: fonts.type, fontSize: 18, color: colors.bright, lineHeight: 24 },
  timerNumLow: { color: '#ffb2a6' },
});
