import { windows } from '../game/special/choices';
/**
 * «Информация»: вся библиотека карт и событий с поиском. Открывается из меню перед игрой.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, FlatList, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BAGGAGE,
  BIOLOGY_FEMALE,
  BIOLOGY_MALE,
  CARD_TEXT,
  CATASTROPHES,
  CHARACTERS,
  EVENT_GROUP_ORDER,
  FACTS,
  HEALTH,
  HOBBIES,
  PHOBIAS,
  PROFESSIONS,
  SPECIALS,
  TAG_LABEL,
} from '../data/cards';
import { splitDescription, usefulness } from '../data/description';
import { monthsText } from '../game/engine';
import type { Card, Catastrophe, Tag } from '../game/types';
import { Block, Pressable, Readout, TextInput } from '../ui/anim';
import { colors, fonts, images, spacing } from '../theme';

type SectionKey =
  | 'events'
  | 'profession'
  | 'biology'
  | 'health'
  | 'phobia'
  | 'character'
  | 'hobby'
  | 'fact'
  | 'baggage'
  | 'special';

const SECTIONS: { key: SectionKey; label: string; cards?: readonly Card[] }[] = [
  { key: 'events', label: 'События' },
  { key: 'profession', label: 'Профессии', cards: PROFESSIONS },
  { key: 'biology', label: 'Биология', cards: [...BIOLOGY_FEMALE, ...BIOLOGY_MALE] },
  { key: 'health', label: 'Здоровье', cards: HEALTH },
  { key: 'phobia', label: 'Фобии', cards: PHOBIAS },
  { key: 'character', label: 'Характер', cards: CHARACTERS },
  { key: 'hobby', label: 'Хобби', cards: HOBBIES },
  { key: 'fact', label: 'Факты', cards: FACTS },
  { key: 'baggage', label: 'Багаж', cards: BAGGAGE },
  { key: 'special', label: 'Особые условия', cards: SPECIALS },
];

function tagsText(tags: Tag[]): string {
  return tags.map((t) => TAG_LABEL[t]).join(', ');
}

function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е');
}

export function InfoScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<SectionKey>('events');
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const current = SECTIONS.find((s) => s.key === section)!;
  const q = norm(query.trim());

  const events = useMemo(
    () =>
      CATASTROPHES.filter(
        (e) => (!group || e.group === group) && (!q || norm(e.title).includes(q) || norm(e.text).includes(q)),
      ),
    [group, q],
  );
  const cards = useMemo(
    () => (current.cards ?? []).filter((c) => !q || norm(c.title).includes(q)),
    [current, q],
  );

  function choose(key: SectionKey) {
    setSection(key);
    setOpen(null);
    setGroup(null);
  }

  const header = (
    <Block kind="page">
      <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>← Назад</Text>
      </Pressable>
      <Readout kind="rise" style={styles.heading}>Картотека</Readout>
      <Text style={styles.lead}>Все карты и события игры. Нажмите на карточку, чтобы прочитать её полностью.</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {SECTIONS.map((s) => (
          <Chip
            key={s.key}
            label={`${s.label} · ${s.key === 'events' ? CATASTROPHES.length : s.cards!.length}`}
            on={section === s.key}
            onPress={() => choose(s.key)}
          />
        ))}
      </ScrollView>

      {section === 'events' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Все" on={!group} onPress={() => setGroup(null)} small />
          {EVENT_GROUP_ORDER.map((g) => (
            <Chip
              key={g}
              label={`${g} · ${CATASTROPHES.filter((e) => e.group === g).length}`}
              on={group === g}
              onPress={() => setGroup(group === g ? null : g)}
              small
            />
          ))}
        </ScrollView>
      )}

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={section === 'events' ? 'Поиск по событиям' : `Поиск: ${current.label.toLowerCase()}`}
        placeholderTextColor={colors.muted}
        style={styles.search}
        autoCorrect={false}
      />
      <Readout kind="fade" cue={section + (group ?? '')} style={styles.count}>
        Найдено: {section === 'events' ? events.length : cards.length}
      </Readout>
    </Block>
  );

  const empty = <Readout kind="rise" style={styles.empty}>Ничего не найдено. Попробуйте другое слово.</Readout>;

  if (section === 'events') {
    return (
      <FlatList
        data={events}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <Block kind="rise" index={index < 6 ? index : 0}>
          <EventItem event={item} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} />
          </Block>
        )}
      />
    );
  }

  return (
    <FlatList
      data={cards}
      keyExtractor={(c) => c.id ?? c.title}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={[styles.list, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      renderItem={({ item, index }) => (
        <Block kind="rise" index={index < 6 ? index : 0}>
        <CardItem
          card={item}
          section={section}
          open={open === item.id}
          onToggle={() => setOpen(open === item.id ? null : item.id ?? null)}
        />
        </Block>
      )}
    />
  );
}

function Chip({ label, on, onPress, small }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, small && styles.chipSmall, on && styles.chipOn]}
    >
      <Readout active={on} style={[styles.chipText, small && styles.chipTextSmall, on && styles.chipTextOn]}>{label}</Readout>
    </Pressable>
  );
}

function CardItem({
  card,
  section,
  open,
  onToggle,
}: {
  card: Card;
  section: SectionKey;
  open: boolean;
  onToggle: () => void;
}) {
  const desc = (card.id && CARD_TEXT[card.id]) || card.note || '';
  const parts = useMemo(() => (open || section === 'phobia' ? splitDescription(desc) : []), [open, section, desc]);
  const isSpecial = section === 'special';
  const u = usefulness(card);

  // У фобий в названии уже есть пояснение: «Арахнофобия — боязнь пауков»
  const dash = section === 'phobia' ? card.title.indexOf(' — ') : -1;
  const title = dash > 0 ? card.title.slice(0, dash) : card.title;
  const explain = dash > 0 ? card.title.slice(dash + 3) : null;
  const argument = section === 'phobia' ? parts.find((p) => p.label === 'Аргумент в споре')?.text : null;

  return (
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.item, open && styles.open]}>
      <View style={styles.itemHead}>
        <Text style={styles.itemTitle}>{title}</Text>
        {!isSpecial && (
          <Text
            style={[styles.useful, { color: u >= 4 ? colors.good : u <= 2 ? colors.bad : colors.muted }]}
            accessibilityLabel={`Полезность ${u} из 5`}
          >
            {u}/5
          </Text>
        )}
      </View>
      {explain && <Text style={styles.explain}>{explain}</Text>}
      {card.tags.length > 0 && <Text style={styles.meta}>{tagsText(card.tags)}</Text>}
      {argument && !open && (
        <Text style={styles.argument}>
          <Text style={styles.partLabel}>Аргумент в споре: </Text>
          {argument}
        </Text>
      )}
      {isSpecial && !open && (
        <Text style={styles.preview} numberOfLines={2}>
          {desc}
        </Text>
      )}
      {isSpecial && open && <Text style={styles.argument}>
        {windows[Number(card.id?.split('_')[1])] ?? 'Сыграйте карту один раз со второго раунда. Раскрытие и применение — отдельные действия.'}
      </Text>}
      {open &&
        parts.map((p, i) => (
          <Readout key={i} kind="rise" index={i} style={[styles.part, p.label === 'Аргумент в споре' && styles.argument]}>
            {p.label && <Text style={styles.partLabel}>{p.label}: </Text>}
            {p.text}
          </Readout>
        ))}
    </Pressable>
  );
}

function EventItem({ event, open, onToggle }: { event: Catastrophe; open: boolean; onToggle: () => void }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.item, open && styles.open]}>
      <View style={styles.itemHead}>
        <Text style={styles.itemTitle}>{event.title}</Text>
        <Text style={styles.difficulty} accessibilityLabel={`Сложность ${event.difficulty} из 3`}>
          {'●'.repeat(event.difficulty)}
          <Text style={styles.difficultyOff}>{'●'.repeat(3 - event.difficulty)}</Text>
        </Text>
      </View>
      <Text style={styles.meta}>
        {event.group} · в бункере {monthsText(event.months)} · выжило {String(event.survivorsPercent).replace('.', ',')}%
      </Text>
      <Text style={styles.meta}>Без чего не выжить: {tagsText(event.needs)}</Text>
      {open && (
        <Block kind="rise">
          <Image source={images.worlds[Math.max(0, EVENT_GROUP_ORDER.indexOf(event.group))]} style={styles.scene} fadeDuration={0}/>
          <Text style={styles.part}>{event.text}</Text>
          <Text style={styles.part}>
            <Text style={styles.partLabel}>Население: </Text>было {event.population}, выжило {event.survivors}.
          </Text>
          <Text style={styles.part}>
            <Text style={styles.partLabel}>Срок: </Text>
            {monthsText(event.months)}.{event.monthsReason ? ` ${event.monthsReason}` : ''}
          </Text>
          <Text style={styles.part}>
            <Text style={styles.partLabel}>Снаружи: </Text>
            {event.outside}.
          </Text>
          <Text style={styles.part}>
            <Text style={styles.partLabel}>Главные проблемы: </Text>
            {event.problems.join('; ')}.
          </Text>
          {event.valued.length > event.needs.length && (
            <Text style={styles.part}>
              <Text style={styles.partLabel}>Тоже пригодится: </Text>
              {tagsText(event.valued.filter((t) => !event.needs.includes(t)))}.
            </Text>
          )}
          {event.useless.length > 0 && (
            <Text style={styles.part}>
              <Text style={styles.partLabel}>Бесполезно: </Text>
              {tagsText(event.useless)}.
            </Text>
          )}
        </Block>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg },
  back: { alignSelf: 'flex-start', marginBottom: spacing.lg },
  backText: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  heading: {
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 2,
    color: colors.text,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 2 },
  },
  lead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text, marginTop: spacing.xs, marginBottom: spacing.md },
  chips: { gap: spacing.sm, paddingVertical: spacing.sm },
  chip: {
    borderWidth: 2,
    borderColor: colors.edge,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1.5 },
  chipOn: { backgroundColor: colors.amber, borderColor: colors.amber },
  chipText: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.5, color: colors.text },
  chipTextSmall: { fontFamily: fonts.body, fontSize: 13, letterSpacing: 0 },
  chipTextOn: { color: colors.onAccent },
  search: {
    marginTop: spacing.sm,
    fontFamily: fonts.type,
    fontSize: 15,
    color: colors.text,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.muted,
    paddingVertical: 8,
  },
  count: { fontFamily: fonts.type, fontSize: 12, color: colors.muted, marginTop: spacing.sm, marginBottom: spacing.sm },
  empty: { fontFamily: fonts.type, fontSize: 15, color: colors.text, marginTop: spacing.lg, textAlign: 'center' },
  open: { borderColor: colors.amber, backgroundColor: colors.raised },
  scene: { width: '100%', height: 122, borderRadius: 9, marginTop: 10 },
  item: {
    backgroundColor: colors.panel,
    borderRadius: 12, borderWidth: 1, borderColor: colors.line,
    padding: spacing.md,
    marginBottom: spacing.sm,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  itemHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
  useful: { fontFamily: fonts.type, fontSize: 14 },
  difficulty: { fontSize: 12, color: colors.bad, letterSpacing: 1 },
  difficultyOff: { color: colors.edge },
  explain: { fontFamily: fonts.type, fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 2 },
  meta: { fontFamily: fonts.type, fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 2 },
  preview: { fontFamily: fonts.type, fontSize: 13, lineHeight: 18, color: colors.text, marginTop: spacing.xs },
  part: { fontFamily: fonts.type, fontSize: 14, lineHeight: 20, color: colors.text, marginTop: spacing.sm },
  partLabel: { fontFamily: fonts.bold, color: colors.muted },
  argument: { fontFamily: fonts.type, fontSize: 14, lineHeight: 20, color: colors.good, marginTop: spacing.sm },
});
