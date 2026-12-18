import React, { useEffect, useRef, useState } from 'react';
import { ImageBackground, Keyboard, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Action } from '../game/actions';
import type { Choice, Notice } from '../game/special/model';
import type { GameState } from '../game/types';
import { colors, fonts, images } from '../theme';
import { Block, Pressable } from '../ui/anim';
import { haptic } from '../ui/motion';
import { DeskButton } from './Desk';
import { SymbolIcon } from './SignalArt';

export function Bulletin({
  event,
  unread,
  me,
  ack,
}: {
  event: Notice;
  unread: number;
  me: string;
  ack: () => Promise<string | null>;
}) {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useEffect(() => {
    Keyboard.dismiss();
    haptic('double');
    const delay = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(delay);
  }, []);
  const tone = event.kind === 'defense' ? colors.bad : event.kind === 'outcome' ? colors.good : colors.amber;
  const type = event.kind === 'defense' ? 'Защита' : event.kind === 'outcome' ? 'Результат' : 'Особое условие';
  return (
    <Modal
      visible
      statusBarTranslucent
      navigationBarTranslucent
      presentationStyle="fullScreen"
      onRequestClose={() => {}}
    >
      <ImageBackground
        source={images.inside}
        style={s.full}
        imageStyle={{ opacity: 0.13 }}
        accessibilityViewIsModal
      >
        <View style={[s.top, { paddingTop: insets.top + 20 }]}>
          <SymbolIcon name="radio" color={tone} />
          <Text style={[s.code, { color: tone, flex: 1 }]}>СИГНАЛ 7-Б</Text>
          <Text style={[s.code, { color: tone }]}>РАУНД {String(event.round).padStart(2, '0')}</Text>
        </View>
        <ScrollView contentContainerStyle={s.fill}>
          <Block kind="focus" style={s.center}>
            <View style={[s.seal, { borderColor: tone }]}>
              <SymbolIcon name="special" color={tone} size={44} />
            </View>
            <Text style={[s.code, { color: tone }]}>
              {type.toUpperCase()} · {String(event.card).padStart(3, '0')}
            </Text>
            <Text accessibilityRole="header" accessibilityLiveRegion="assertive" style={s.title}>
              {event.title}
            </Text>
            <Text style={[s.who, { color: tone }]}>
              {event.name}
              {event.actor === me ? ' (вы)' : ''}
              {event.target ? ' → ' + event.target : ''}
            </Text>
            <Text style={[s.body, s.middle]}>{event.detail}</Text>
            {event.personal && (
              <View style={s.personal}>
                <Text style={[s.code, { color: colors.good }]}>ТОЛЬКО ВАМ</Text>
                <Text style={s.body}>{event.personal}</Text>
              </View>
            )}
          </Block>
        </ScrollView>
        <View style={{ paddingBottom: insets.bottom + 20 }}>
          {!!error && <Text style={[s.body, { color: colors.bad }]}>{error}</Text>}
          <DeskButton
            label={unread > 1 ? 'Понятно · далее ' + (unread - 1) : 'Понятно'}
            icon="check"
            disabled={!ready}
            onPress={async () => {
              if (lock.current) return;
              lock.current = true;
              const failure = await ack();
              if (failure) {
                lock.current = false;
                setError(failure);
              }
            }}
          />
        </View>
      </ImageBackground>
    </Modal>
  );
}

function Options({
  options,
  action,
  submit,
}: {
  options: Choice[];
  action: string;
  submit: (value: string) => Promise<boolean>;
}) {
  const [group, setGroup] = useState('');
  const [value, select] = useState('');
  const [busy, setBusy] = useState(false);
  const groups = [...new Set(options.map(o => o.group).filter((g): g is string => !!g))];
  const one = options.length === 1;
  const current = options.filter(o => !o.group || o.group === group);
  const key = one ? options[0].value : current.find(c => c.value === value)?.value;
  function item(label: string, id: string, active: boolean, onPress: () => void) {
    return (
      <Pressable
        accessibilityRole="button"
        key={id}
        accessibilityState={{ selected: active }}
        style={[s.choice, active && s.selected]}
        onPress={onPress}
      >
        <Text style={[s.choiceText, active && { color: colors.amber }]}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={s.stack}>
      {!one && !!groups.length && (
        <>
          <Text style={s.sub}>Выберите игрока</Text>
          <View style={s.grid}>
            {groups.map(name =>
              item(name, name, group === name, () => {
                setGroup(name);
                select('');
              }),
            )}
          </View>
        </>
      )}
      {one && options[0].label !== 'Применить' && (
        <Text style={s.body}>
          {options[0].group && options[0].group + ' · '}
          {options[0].label}
        </Text>
      )}
      {!one && (
        <View style={s.grid}>
          {current.map(c => item(c.label, c.value, key === c.value, () => select(c.value)))}
        </View>
      )}
      <DeskButton
        label={action}
        icon="special"
        disabled={!key || busy}
        onPress={async () => {
          if (!key || busy) return;
          setBusy(true);
          try {
            await submit(key);
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

interface Props {
  game: GameState;
  viewer: string;
  run: (a: Action) => Promise<boolean>;
}

export function ConditionPanel({ game, viewer, run }: Props) {
  const [expanded, show] = useState(false);
  const [pass, ask] = useState(false);
  const offer = game.offer;
  const me = game.players.find(p => p.id === viewer);
  const card = me?.cards.special;
  const q = game.question;
  if (q)
    return (
      <Block style={[s.wrap, s.stack]} cue={q.id}>
        <Text style={s.code}>{q.title.toUpperCase()}</Text>
        <Text style={s.body}>{q.prompt}</Text>
        {q.choices.length ? (
          <Options
            options={q.choices}
            action="Подтвердить"
            submit={choice => run({ type: 'answerSpecial', id: q.id, choice })}
          />
        ) : (
          <>
            <Text style={s.sub}>{q.waitingFor} принимает решение. Таймер партии на паузе.</Text>
            {q.hostCanPass &&
              (pass ? (
                <>
                  <Text style={s.body}>Выбрать резервный вариант без ответа игрока?</Text>
                  <DeskButton label="Продолжить" onPress={() => run({ type: 'passSpecial', id: q.id })} />
                  <DeskButton label="Подождать" variant="secondary" onPress={() => ask(false)} />
                </>
              ) : (
                <DeskButton label="Пропустить ожидание" variant="secondary" onPress={() => ask(true)} />
              ))}
          </>
        )}
      </Block>
    );
  if (!offer || !card) return null;
  const active = !!offer.choices.length;
  return (
    <View style={[s.wrap, active && s.ready]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={s.row}
        onPress={() => show(!expanded)}
      >
        <SymbolIcon name="special" color={active ? colors.amber : colors.muted} size={25} />
        <View style={{ flex: 1 }}>
          <Text style={s.sub}>Особое условие</Text>
          <Text style={s.name}>{active ? card.title : offer.status}</Text>
        </View>
        {active && <Text style={s.code}>{expanded ? 'Скрыть' : 'Разыграть'}</Text>}
        <SymbolIcon name={expanded ? 'down' : 'right'} size={17} />
      </Pressable>
      {expanded && (
        <Block style={[s.stack, { marginTop: 14 }]}>
          {!active && <Text style={s.name}>{card.title}</Text>}
          <Text style={s.body}>{card.note}</Text>
          <Text style={s.sub}>{offer.rule}</Text>
          {active && (
            <>
              <Text style={s.sub}>Один раз за партию. Обычный ход сохранится. Карту увидят все.</Text>
              <Options
                options={offer.choices}
                action="Применить"
                submit={choice =>
                  run({
                    type: 'useSpecial',
                    gameId: game.id,
                    round: game.round,
                    cardId: card.id!,
                    choice,
                  })
                }
              />
            </>
          )}
        </Block>
      )}
    </View>
  );
}

export function ConditionHistory({ game, viewer }: { game: GameState; viewer: string }) {
  const events = game.effects?.events;
  const extra = game.effects?.extra[viewer];
  if (!events?.length) return null;
  return (
    <View style={s.stack}>
      {!!extra?.length && <Text style={s.body}>Дополнительные карты — {extra.map(x => x.title).join(', ')}</Text>}
      <Text style={s.code}>ЖУРНАЛ ОСОБЫХ УСЛОВИЙ</Text>
      {events
        .slice()
        .reverse()
        .map(e => (
          <View key={e.id} style={[s.wrap, s.stack]}>
            <Text style={s.sub}>
              Раунд {e.round} · {e.name}
              {e.target && ' → ' + e.target}
            </Text>
            <Text style={s.name}>{e.title}</Text>
            <Text style={s.body}>{e.detail}</Text>
            {!!e.personal && <Text style={[s.sub, { color: colors.good }]}>Только вам · {e.personal}</Text>}
          </View>
        ))}
    </View>
  );
}

const s = StyleSheet.create({
  full: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomColor: colors.edge,
    borderBottomWidth: 1,
  },
  fill: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  center: { alignItems: 'center', gap: 16 },
  seal: {
    width: 90,
    height: 90,
    borderWidth: 2,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: colors.background,
  },
  code: { fontFamily: fonts.type, fontSize: 13, letterSpacing: 1, color: colors.amber },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 37, color: colors.bright, textAlign: 'center' },
  who: { fontFamily: fonts.bold, fontSize: 21, textAlign: 'center' },
  middle: { textAlign: 'center', fontSize: 18, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  personal: { gap: 6, padding: 16, borderRadius: 14, backgroundColor: '#143236' },
  wrap: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    backgroundColor: colors.panel,
    borderColor: colors.line,
    marginBottom: 10,
  },
  stack: { gap: 10 },
  ready: { borderColor: '#966d30', backgroundColor: '#30281b' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontFamily: fonts.bold, color: colors.text, fontSize: 17 },
  sub: { fontFamily: fonts.body, color: colors.muted, fontSize: 14, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    padding: 13,
    flexGrow: 1,
    borderRadius: 11,
    borderColor: colors.edge,
    borderWidth: 1,
    backgroundColor: colors.raised,
    maxWidth: '100%',
  },
  selected: { backgroundColor: '#433521', borderColor: colors.amber },
  choiceText: { fontSize: 16, fontFamily: fonts.bold, color: colors.text, textAlign: 'center' },
});
