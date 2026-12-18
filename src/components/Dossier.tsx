import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { CARD_TEXT, KIND_LABEL, KIND_ORDER } from '../data/cards';
import type { CardKind, Player, RevealEntry } from '../game/types';
import { colors, fonts, spacing } from '../theme';
import { Block, DropIn, Pressable, Readout, StampHit, TextInput, useCue } from '../ui/anim';
import { DUR, haptic, useReduceMotion } from '../ui/motion';
import { Panel } from './Desk';
import { photoFor } from './TableParts';

interface Props {
  player: Player;
  /** Номер игрока в партии, начиная с 1. */
  number: number;
  /** Своё досье: видны и закрытые карты, стоит штамп «Секретно». */
  mine?: boolean;
  /** Показать все карты (итоговый отчёт). */
  showAll?: boolean;
  revealable?: CardKind[];
  onReveal?: (kind: CardKind) => void;
  /** Журнал раскрытий партии: у открытой карты — бирка «раунд N». */
  revealLog?: RevealEntry[];
  /** Личная заметка (видна только на этом телефоне). Без onNote заметок нет. */
  note?: string;
  onNote?: (text: string) => void;
}

export function Dossier({ player, number, mine, showAll, revealable = [], onReveal, revealLog, note, onNote }: Props) {
  const out = !player.alive;
  const openCount = KIND_ORDER.filter((k) => player.revealed[k]).length;
  const openedIn: Partial<Record<CardKind, RevealEntry>> = {};
  for (const r of revealLog ?? []) if (r.playerId === player.id) openedIn[r.kind] = r;

  return (
    <DropIn style={styles.wrap}>
      <Panel padded={false}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={styles.photoFrame}>
              <Image source={photoFor(player)} style={[styles.photo, out && styles.photoOut]} fadeDuration={0} />
            </View>
            <View style={styles.headText}>
              <Text style={styles.number}>ИГРОК № {number}</Text>
              <Text style={styles.name} numberOfLines={1}>
                {player.name}
              </Text>
              <Readout style={styles.count} cue={openCount}>Открыто {openCount} из 9</Readout>
              {mine && !out && <StampHit label="Секретно" color={colors.bad} size={14} rotate="-5deg" style={styles.secret} />}
            </View>
          </View>

          <View style={styles.rows}>
            {KIND_ORDER.map((kind) => (
              <CardRow
                key={kind}
                kind={kind}
                player={player}
                mine={!!mine || !!showAll}
                canReveal={revealable.includes(kind)}
                onReveal={onReveal}
                entry={openedIn[kind]}
              />
            ))}
          </View>

          {onNote && <NoteLine note={note} onNote={onNote} />}
        </View>
      </Panel>

      {out && <StampHit label="Выбыл" size={40} rotate="-14deg" style={styles.outStamp} fill play={false} />}
    </DropIn>
  );
}

function CardRow({
  kind,
  player,
  mine,
  canReveal,
  onReveal,
  entry,
}: {
  kind: CardKind;
  player: Player;
  mine: boolean;
  canReveal: boolean;
  onReveal?: (kind: CardKind) => void;
  entry?: RevealEntry;
}) {
  const card = player.cards[kind];
  const open = player.revealed[kind];
  const visible = open || mine || !player.alive;
  const hasDetails = visible && !!card.id && !!CARD_TEXT[card.id];

  const [expanded, setExpanded] = useState(false);
  const still = useReduceMotion();
  const alreadyOpen = useRef(open).current;
  const fresh = open && !alreadyOpen && !still;
  const wipe = useCue(open, player.isHuman ? DUR.card : DUR.card / 2, 0, fresh);
  useEffect(() => {
    if (open && !alreadyOpen) haptic('light');
  }, [open, alreadyOpen]);

  return <Block kind="rise" index={KIND_ORDER.indexOf(kind)}>
    <View style={styles.row}>
      <Pressable disabled={!hasDetails} style={styles.rowBody}
        onPress={() => setExpanded(v => !v)}
        accessibilityRole={hasDetails ? 'button' : 'text'}
        accessibilityState={hasDetails ? { expanded } : undefined}
        accessibilityHint={hasDetails ? 'Показать или свернуть описание карты' : undefined}>
        <Text style={styles.kind}>{KIND_LABEL[kind].toUpperCase()}</Text>
        {visible ? (
          <View>
            <Text style={[styles.value, !open && styles.valueHidden]}>{card.title}</Text>
            {visible && card.note ? <Text style={styles.cardNote}>{card.note}</Text> : null}
            {open && fresh && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.wipe,
                  {
                    transformOrigin: 'right center',
                    transform: [{ scaleX: wipe.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }],
                  },
                ]}
              />
            )}
          </View>
        ) : (
          <View style={[styles.redaction, { width: 70 + ((kind.length * 37 + player.id.length * 11) % 90) }]} />
        )}
      </Pressable>
      {open && entry ? (
        <Animated.Text
          style={[
            styles.roundChip,
            fresh
              ? {
                  opacity: wipe.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0, 0, 1] }),
                  transform: [{ translateY: wipe.interpolate({ inputRange: [0, 0.8, 1], outputRange: [4, 4, 0] }) }],
                }
              : null,
          ]}
        >
          раунд {entry.round}
          {entry.auto ? ', авто' : ''}
        </Animated.Text>
      ) : null}
      {canReveal && onReveal ? (
        <Pressable
          onPress={() => onReveal(kind)}
          accessibilityRole="button"
          accessibilityLabel={`Раскрыть: ${KIND_LABEL[kind]}`}
          hitSlop={6}
          style={({ pressed }) => [styles.revealBtn, pressed && styles.revealPressed]}
        >
          <Text style={styles.revealText}>РАСКРЫТЬ</Text>
        </Pressable>
      ) : null}
    </View>
    {expanded && hasDetails && card.id && <Block style={styles.description}>
      <Text style={styles.value}>{CARD_TEXT[card.id]}</Text>
    </Block>}
  </Block>;
}

/** После сохранения показываем всю заметку за один кадр, не меняя ширину строки. */
function NoteLine({ note, onNote }: { note?: string; onNote: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note ?? '');
  const saved = useRef(false);
  function save() {
    setEditing(false);
    const text = draft.trim();
    saved.current = !!text && text !== note;
    onNote(text);
  }

  if (editing) {
    return (
      <Block style={styles.noteBox} kind="fade">
        <Text style={styles.pencil}>✎</Text>
        <View style={styles.flex}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Ваши мысли об этом игроке — их видите только вы"
            placeholderTextColor={colors.muted}
            style={styles.noteInput}
            multiline
            maxLength={300}
            autoFocus
            onBlur={save}
          />
          <Pressable onPress={save} hitSlop={8} accessibilityRole="button" style={styles.noteDone}>
            <Text style={styles.noteAction}>Готово</Text>
          </Pressable>
        </View>
      </Block>
    );
  }

  return (
    <Pressable
      onPress={() => {
        setDraft(note ?? '');
        setEditing(true);
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={note ? `Заметка: ${note}. Изменить` : 'Добавить заметку'}
      style={styles.noteBox}
    >
      <Text style={styles.pencil}>✎</Text>
      {note ? (
        <Readout style={[styles.flex, styles.noteText]} active={saved.current} kind="message" cue={note}>{note}</Readout>
      ) : (
        <Text style={styles.noteAdd}>Добавить заметку</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { marginTop: 22, marginBottom: spacing.lg },
  sheet: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 12 },
  head: { flexDirection: 'row', gap: 12 },
  photoFrame: { borderRadius: 12, overflow: 'hidden', alignSelf: 'flex-start' },
  description: { backgroundColor: colors.raised, padding: 12, marginVertical: 8, borderRadius: 8 },
  photo: { width: 68, height: 80 },
  photoOut: { filter: [{ grayscale: 1 }] } as any,
  headText: { flex: 1 },
  number: { fontFamily: fonts.display, fontSize: 15, lineHeight: 21, letterSpacing: 1, color: colors.text },
  name: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  count: { marginTop: 6, fontFamily: fonts.type, fontSize: 12, color: colors.muted },
  secret: { marginTop: 6 },

  rows: { marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderBottomWidth: 1,
    borderBottomColor: colors.edge,
  },
  rowBody: { flex: 1, minWidth: 0, paddingVertical: 3 },
  kind: { fontFamily: fonts.type, fontSize: 11, letterSpacing: 0.5, color: colors.muted },
  value: { fontFamily: fonts.body, fontSize: 15, lineHeight: 19, color: colors.text },
  valueHidden: { color: colors.muted },
  cardNote: { fontFamily: fonts.type, fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 2 },
  wipe: { position: 'absolute', left: 0, right: 0, top: 1, height: 17, backgroundColor: colors.obscured },
  redaction: { height: 14, marginTop: 3, backgroundColor: colors.obscured, borderRadius: 4 },
  roundChip: {
    fontFamily: fonts.type,
    fontSize: 11,
    color: colors.muted,
    borderWidth: 1,
    borderColor: colors.edge, borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  revealBtn: {
    minHeight: 40,
    paddingHorizontal: 9,
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.amber, backgroundColor: colors.amber,
    borderRadius: 9,
  },
  revealPressed: { backgroundColor: '#ffd584' },
  revealText: { fontFamily: fonts.display, fontSize: 12, letterSpacing: .4, color: colors.onAccent },

  noteBox: { marginTop: 8, flexDirection: 'row', gap: 8, alignItems: 'flex-start', minHeight: 40 },
  pencil: { fontSize: 18, lineHeight: 26, color: colors.good },
  noteText: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 23, color: colors.good },
  noteAdd: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, color: colors.good, opacity: 0.75 },
  noteInput: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 24,
    color: colors.good,
    borderBottomWidth: 1,
    borderBottomColor: colors.good,
    minHeight: 44,
    paddingVertical: 2,
    textAlignVertical: 'top',
  },
  noteDone: { alignSelf: 'flex-end', marginTop: spacing.xs, minHeight: 32, justifyContent: 'center' },
  noteAction: { fontFamily: fonts.type, fontSize: 14, color: colors.good, textDecorationLine: 'underline' },

  outStamp: { position: 'absolute', top: '40%', alignSelf: 'center', zIndex: 11, elevation: 13 },
});
