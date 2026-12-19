import React, { useEffect, useState } from 'react';
import { WebView } from "react-native-webview";
import { Alert, Modal, BackHandler, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DeskButton, Panel, Counter } from '../components/Desk';
import { Cover, Mark, Panorama, SymbolIcon, Wordmark } from '../components/SignalArt';
import { MAX_PLAYERS, MIN_PLAYERS, seatsFor } from '../game/engine';
import type { HostMode, RoomSettings } from '../game/room';
import { colors, fonts, images, spacing } from '../theme';
import { Block, MotionSwitch, Pressable, Readout, TextInput } from '../ui/anim';

function seatsWord(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'место';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'места';
  return 'мест';
}

/** Общая раскладка экранов меню: прокрутка и кнопка «Назад». */
function MenuLayout({ children, onBack }: { children: React.ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!onBack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
  return (
    <ScrollView
      contentContainerStyle={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
    >
      {onBack && (
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" style={styles.back}>
          <Readout style={styles.backText} kind="page">← Назад</Readout>
        </Pressable>
      )}
      {children}
    </ScrollView>
  );
}

function ErrorLine({ text }: { text: string | null }) {
  if (!text) return null;
  return <Readout kind="error" cue={text} style={styles.error}>{text}</Readout>;
}

/* ---------------- Главная ---------------- */

export function HomeScreen({
  entrance,
  name,
  onName,
  resumeCode,
  onResume,
  onCreate,
  onJoin,
  onLocal,
  onInfo,
}: {
  entrance?: React.ReactNode;
  name: string;
  onName: (v: string) => void;
  resumeCode: string | null;
  onResume: () => void;
  onCreate: () => void;
  onJoin: () => void;
  onLocal: () => void;
  onInfo: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [expedition, setExpedition] = useState(false);
  const leaveExpedition = () => Alert.alert('Выйти в меню?', 'Текущая партия завершится.', [
    { text: 'Остаться', style: 'cancel' },
    { text: 'Выйти', onPress: () => setExpedition(false) },
  ]);
  const heroHeight = Math.max(305, Math.min(610, height * .555, width * 1.35));
  return (
    <ScrollView contentContainerStyle={[home.container, { paddingBottom: insets.bottom + 10 }]}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={[home.art, { minHeight: heroHeight, paddingTop: insets.top + 5 }]}>
        <Cover/>
        <Block kind="fade" style={home.top}>
          <View style={home.signal}><Mark/><Text style={home.sector}>СЕКТОР 7-Б</Text></View>
          <MotionSwitch/>
        </Block>
        <View style={home.spacer}/>
        <Block kind="snap">
          <Wordmark width={Math.min(width - 46, 410)}/>
        </Block>
        <Readout kind="rise" index={2} style={home.lead}>Мест хватит лишь половине группы. Убедите остальных, что вы им нужны.</Readout>
        {entrance}
      </View>
      <View style={home.command}>
        <Block kind="deal" index={1} style={home.form}>
          <Image source={images.photos.f[0]} style={home.avatar} fadeDuration={0}/>
          <View style={styles.flex}>
            <Text style={home.label}>ВАШЕ ИМЯ</Text>
            <TextInput value={name} onChangeText={onName} placeholder="Игрок" placeholderTextColor={colors.muted}
              style={home.nameInput} maxLength={16} accessibilityLabel="Ваше имя"/>
          </View>
          <SymbolIcon name="edit" color={colors.muted} size={18}/>
        </Block>
        {resumeCode && <DeskButton label={`Вернуться в комнату ${resumeCode}`} variant="secondary" onPress={onResume}/>}
        <DeskButton label="Создать комнату" arrow icon="plus" onPress={onCreate} index={2}/>
        <View style={home.twoCols}>
          <DeskButton label="Войти по коду" icon={width >= 345 ? "enter" : undefined} variant="secondary" size={15} onPress={onJoin} style={styles.flex} index={3}/>
          <DeskButton label="С ботами" icon={width >= 345 ? "bot" : undefined} variant="secondary" size={15} onPress={onLocal} style={styles.flex} index={4}/>
        </View>
        <DeskButton label="Minecraft · с ботами" variant="secondary" onPress={() => setExpedition(true)} index={5}/>
        {expedition && <Modal visible onRequestClose={leaveExpedition}>
          <View style={{ flex: 1, backgroundColor: '#0b1419', paddingTop: insets.top, paddingBottom: insets.bottom }}>
            <WebView source={{ uri: 'file:///android_asset/minecraft.html' }}
              style={{ backgroundColor: '#0b1419' }}
              originWhitelist={['file://*']}
              onShouldStartLoadWithRequest={({ url }) => url === 'file:///android_asset/minecraft.html'}
              onMessage={({ nativeEvent }) => { if (nativeEvent.data === 'home') setExpedition(false); }}/>
          </View>
        </Modal>}
        <Block kind="fade" index={5}>
          <Pressable onPress={onInfo} accessibilityRole="button" hitSlop={5} style={home.infoLink}>
            <SymbolIcon name="archive" color={colors.soft} size={19}/>
            <Text style={home.infoText}>Картотека событий и карт</Text>
          </Pressable>
        </Block>
      </View>
    </ScrollView>
  );
}

const home = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', backgroundColor: colors.background },
  art: { alignItems: 'center', width: '100%', maxWidth: 620, flexGrow: 1, paddingHorizontal: 19, overflow: 'hidden' },
  top: { zIndex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 },
  signal: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sector: { color: colors.text, fontFamily: fonts.display, fontSize: 12, letterSpacing: 1 },
  spacer: { flexGrow: 1, minHeight: 120 },
  lead: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, textAlign: 'center', color: colors.text, marginTop: 9, maxWidth: 358 },
  command: { width: '100%', maxWidth: 540, paddingHorizontal: 19, gap: 12, marginTop: 18 },
  form: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.panel, padding: 10, paddingRight: 16, gap: 12,
    borderRadius: 13, borderColor: colors.edge, borderWidth: 1 },
  avatar: { width: 44, height: 44, borderRadius: 10 },
  label: { fontFamily: fonts.bold, fontSize: 11, color: colors.muted, letterSpacing: 1.5 },
  nameInput: { fontFamily: fonts.bold, fontSize: 19, color: colors.text, padding: 0, minHeight: 30, borderBottomWidth: 1, borderBottomColor: 'transparent' },
  twoCols: { flexDirection: 'row', gap: 10 },
  infoLink: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9 },
  infoText: { fontFamily: fonts.bold, fontSize: 15, color: colors.soft },
});

/* ---------------- Игра с ботами ---------------- */

export function LocalSetupScreen({ onStart, onBack }: { onStart: (players: number) => void; onBack: () => void }) {
  const [count, setCount] = useState(8);
  const seats = seatsFor(count);
  return (
    <MenuLayout onBack={onBack}>
      <Readout kind="page" style={styles.heading}>Игра с ботами</Readout>
      <Readout kind="rise" index={1} style={styles.description}>Вы и боты. Вы же ведёте партию.</Readout>
      <Block kind="deal" index={2} style={styles.counter}>
        <RoundButton label="−" disabled={count <= MIN_PLAYERS} onPress={() => setCount((c) => Math.max(MIN_PLAYERS, c - 1))} a11y="Меньше игроков" />
        <Counter label={`Участники: ${count}`} size={18} style={styles.countLabel} />
        <RoundButton label="+" disabled={count >= MAX_PLAYERS} onPress={() => setCount((c) => Math.min(MAX_PLAYERS, c + 1))} a11y="Больше игроков" />
      </Block>
      <Block kind="focus" style={styles.capacity}>
        <Panorama source={images.inside} />
        <LinearGradient colors={['#0b14192b', '#0b1419f2']} style={StyleSheet.absoluteFill}/>
        <Readout cue={seats} style={styles.seatCount}>В убежище {seats} {seatsWord(seats)}</Readout>
        <View style={styles.seats}>
          {Array.from({ length: seats }, (_, i) => (
            <Block kind="snap" key={i} style={styles.seat}><SymbolIcon name="seat" size={18} color={colors.amber}/></Block>
          ))}
        </View>
      </Block>
      <DeskButton label="Открыть дверь" onPress={() => onStart(count)} style={styles.btnBig} />
    </MenuLayout>
  );
}

function RoundButton({ label, disabled, onPress, a11y }: { label: string; disabled: boolean; onPress: () => void; a11y: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.step, disabled && { opacity: .45 }, pressed && styles.stepPressed]}
    >
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

/* ---------------- Создание комнаты ---------------- */

const HOST_MODES: { mode: HostMode; title: string; text: string }[] = [
  { mode: 'creator', title: 'Создатель комнаты', text: 'Ведёте вы. Роль можно передать другому игроку.' },
  { mode: 'random', title: 'Случайный игрок', text: 'Ведущий выбирается жребием при старте.' },
  { mode: 'vote', title: 'Голосование', text: 'В лобби все голосуют, кто будет вести.' },
];

export type RoomPlace = 'lan' | 'online';

export function CreateRoomScreen({
  busy,
  error,
  onCreate,
  onBack,
}: {
  busy: boolean;
  error: string | null;
  onCreate: (place: RoomPlace, settings: Partial<RoomSettings>) => void;
  onBack: () => void;
}) {
  const [place, setPlace] = useState<RoomPlace>('lan');
  const [hostMode, setHostMode] = useState<HostMode>('creator');
  const [hostPlays, setHostPlays] = useState(true);
  const [seconds, setSeconds] = useState(60);
  const [voteSeconds, setVoteSeconds] = useState(30);
  return (
    <MenuLayout onBack={onBack}>
      <Readout kind="page" style={styles.heading}>Новая комната</Readout>

      <Panel style={styles.form}>
        <Text style={styles.label}>Где играем:</Text>
        <Choice
          title="В этой Wi-Fi сети"
          text="Все рядом, в одной Wi-Fi сети или на точке доступа этого телефона. Комнату держит этот телефон — не сворачивайте приложение."
          selected={place === 'lan'}
          onPress={() => setPlace('lan')}
        />
        <Choice
          title="Через интернет"
          text="Игроки могут быть где угодно — нужен только интернет. Друзей можно позвать ссылкой из лобби."
          selected={place === 'online'}
          onPress={() => setPlace('online')}
        />
      </Panel>

      <Panel style={styles.form} index={3}>
        <Text style={styles.label}>Кто ведущий:</Text>
        {HOST_MODES.map((m) => (
          <Choice
            key={m.mode}
            title={m.title}
            text={m.text}
            selected={hostMode === m.mode}
            onPress={() => setHostMode(m.mode)}
          />
        ))}

        <Text style={[styles.label, styles.gapTop]}>Ведущий тоже играет:</Text>
        <Choice title="Да" text="Получает карты и голосует, как все." selected={hostPlays} onPress={() => setHostPlays(true)} />
        <Choice
          title="Нет"
          text="Только ведёт партию: без карт и без голоса."
          selected={!hostPlays}
          onPress={() => setHostPlays(false)}
        />

        <Text style={[styles.label, styles.gapTop]}>Время на обсуждение:</Text>
        <View style={styles.row}>
          {[60, 90, 120].map((s) => (
            <Pressable
              key={s}
              onPress={() => setSeconds(s)}
              accessibilityRole="button"
              accessibilityState={{ selected: seconds === s }}
              style={[styles.pill, seconds === s && styles.pillOn]}
            >
              <Readout active={seconds === s} style={[styles.pillText, seconds === s && styles.pillTextOn]}>{s} с</Readout>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, styles.gapTop]}>Время на голосование:</Text>
        <View style={styles.row}>
          {[30, 45, 60].map((v) => (
            <Pressable
              key={v}
              onPress={() => setVoteSeconds(v)}
              accessibilityRole="button"
              accessibilityState={{ selected: voteSeconds === v }}
              style={[styles.pill, voteSeconds === v && styles.pillOn]}
            >
              <Readout active={voteSeconds === v} style={[styles.pillText, voteSeconds === v && styles.pillTextOn]}>{v} с</Readout>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>Таймеры запускает и продлевает ведущий.</Text>
      </Panel>

      <ErrorLine text={error} />
      <DeskButton
        label={busy ? 'Создаём…' : 'Создать комнату'}
        disabled={busy}
        onPress={() => onCreate(place, { hostMode, hostPlays, discussionSeconds: seconds, votingSeconds: voteSeconds })}
        style={styles.btnBig}
      />
    </MenuLayout>
  );
}

function Choice({ title, text, selected, onPress }: { title: string; text: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={styles.choice}
    >
      <Readout active={selected} style={[styles.box, selected && styles.boxOn]}>{selected ? '✓' : ' '}</Readout>
      <View style={styles.flex}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceText}>{text}</Text>
      </View>
    </Pressable>
  );
}

/* ---------------- Вход по коду ---------------- */

export function JoinScreen({
  initialCode,
  invited,
  name,
  onName,
  busy,
  progress,
  error,
  onJoin,
  onBack,
}: {
  /** Код из ссылки-приглашения. */
  initialCode?: string;
  /** Открыто по ссылке-приглашению. */
  invited?: boolean;
  name: string;
  onName: (v: string) => void;
  busy: boolean;
  /** Текст хода поиска комнаты в сети. */
  progress: string | null;
  error: string | null;
  onJoin: (code: string) => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState(initialCode ?? '');
  const lan = code.length === 5;
  const online = code.length === 4;
  return (
    <MenuLayout onBack={onBack}>
      <Readout kind="page" style={styles.heading}>Вход в комнату</Readout>
      <Panel style={styles.form}>
        {invited && (
          <>
            <Text style={styles.label}>Фамилия, имя:</Text>
            <TextInput
              value={name}
              onChangeText={onName}
              placeholder="как вас называть"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.gapBottom]}
              maxLength={16}
            />
          </>
        )}
        <Text style={styles.label}>Код комнаты:</Text>
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 5))}
          placeholder="00000"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          maxLength={5}
          accessibilityLabel="Код комнаты"
          style={[styles.codeInput, (lan || online) && styles.valid]}
          autoFocus={!initialCode}
        />
        <Readout kind="rise" cue={online ? 4 : lan ? 5 : 0} style={styles.hint}>
          {invited && online && code === initialCode
            ? 'Вас пригласили в эту комнату. Впишите имя и нажмите «Войти».'
            : lan
            ? 'Пять цифр — комната в Wi-Fi сети. Подключитесь к той же сети, что и ведущий.'
            : online
              ? 'Четыре цифры — комната через интернет.'
              : 'Код показывает создатель комнаты: пять цифр — игра в Wi-Fi сети, четыре — через интернет.'}
        </Readout>
      </Panel>
      <ErrorLine text={error} />
      <DeskButton
        label={busy ? (lan ? 'Ищем комнату…' : 'Входим…') : 'Войти'}
        disabled={!(lan || online) || busy}
        onPress={() => onJoin(code)}
        style={styles.btnBig}
      />
      {busy && progress && <Readout kind="fade" style={styles.wake}>{progress}</Readout>}
    </MenuLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { paddingHorizontal: spacing.xl },
  back: { alignSelf: 'flex-start', marginBottom: spacing.lg },
  backText: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  heading: {
    fontFamily: fonts.display,
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: .7,
    color: colors.text,
    textTransform: 'uppercase',
    marginBottom: spacing.lg,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 2 },
  },
  description: { fontFamily: fonts.type, fontSize: 15, lineHeight: 22, color: colors.text, marginBottom: spacing.lg },
  form: { marginBottom: spacing.lg },
  gapTop: { marginTop: spacing.lg },
  gapBottom: { marginBottom: spacing.lg },
  label: { fontFamily: fonts.type, fontSize: 14, color: colors.muted, marginBottom: 2 },
  hint: { fontFamily: fonts.type, fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: spacing.sm },
  input: {
    fontFamily: fonts.type,
    fontSize: 18,
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.text,
    paddingVertical: 6,
    paddingHorizontal: 0,
  },
  valid: { color: colors.good, borderBottomColor: colors.good },
  codeInput: {
    fontFamily: fonts.display,
    fontSize: 48,
    letterSpacing: 10,
    color: colors.text,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    textAlign: 'center',
    paddingVertical: 4,
  },
  btnBig: { marginTop: spacing.xl },
  error: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onAccent,
    backgroundColor: colors.bad,
    padding: spacing.md,
    borderRadius: 10,
    marginTop: spacing.sm,
  },
  wake: { fontFamily: fonts.type, fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'center', marginTop: spacing.md },

  capacity: { marginTop: spacing.lg, minHeight: 148, overflow: 'hidden', borderRadius: 14, padding: 16,
    borderColor: colors.line, borderWidth: 1, justifyContent: 'flex-end', gap: 9 },
  seatCount: { fontFamily: fonts.display, fontSize: 18, color: colors.text },
  seats: { flexDirection: 'row', gap: 5 },
  seat: { alignItems: 'center', justifyContent: 'center', height: 32, flex: 1, maxWidth: 34,
    borderColor: '#8c6931', borderWidth: 1, backgroundColor: '#2b281f', borderRadius: 7 },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  countLabel: { flex: 1, minWidth: 0 },
  step: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.edge, backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { backgroundColor: 'rgba(234, 220, 191, 0.15)' },
  stepText: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.text },

  choice: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, alignItems: 'flex-start' },
  box: {
    width: 24,
    height: 24, borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.edge,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 20,
    color: colors.bad,
    marginTop: 2,
  },
  boxOn: { borderColor: colors.amber, color: colors.amber },
  choiceTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  choiceText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  pill: { borderWidth: 2, borderColor: colors.edge, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  pillOn: { borderColor: colors.amber, backgroundColor: '#312a1d' },
  pillText: { fontFamily: fonts.type, fontSize: 15, color: colors.text },
  pillTextOn: { color: colors.amber, fontFamily: fonts.bold },
});
