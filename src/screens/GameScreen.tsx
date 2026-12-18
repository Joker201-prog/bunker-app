import { ConditionHistory, ConditionPanel } from '../components/Conditions';
import { eligible } from '../game/special/ballot';
import { candidate, silence } from '../game/special/model';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DeskButton, Panel } from '../components/Desk';
import { Dossier } from '../components/Dossier';
import { EventDetails } from '../components/EventSheet';
import { SymbolIcon } from '../components/SignalArt';
import { GameHeader } from '../components/StageBar';
import {
  BottomBar,
  CatastropheCard,
  clock,
  photoFor,
  PlayerGrid,
  SeatsStrip,
  TimerStamp,
} from '../components/TableParts';
import { KIND_LABEL, KIND_ORDER } from '../data/cards';
import type { Action } from '../game/actions';
import {
  alivePlayers,
  canLeaveTable,
  currentTurn,
  eliminationsThisRound,
  isLastRound,
  pendingReveals,
  playerById,
  revealableKinds,
} from '../game/engine';
import type { CardKind, GameState, Player } from '../game/types';
import { useNotes } from '../hooks/useNotes';
import { colors, fonts, images, spacing } from '../theme';
import { Block, DropIn, Meter, Pressable, Readout, StampHit, TextInput, useCue, useMotionValue } from '../ui/anim';
import { DUR, EASE_OUT, haptic, useReduceMotion } from '../ui/motion';
import { FinalScreen } from './FinalScreen';

export interface OnlineInfo {
  code: string;
  hostName: string | null;
  linkOk: boolean;
}

interface Props {
  game: GameState;
  /** Кто смотрит на экран. Ведущий, который не играет, тоже здесь, но его нет среди игроков. */
  viewerId: string;
  send: (a: Action) => Promise<string | null>;
  secondsLeft: number | null;
  /** Выйти из партии (одиночная — на главный экран, сетевая — из комнаты). */
  onExit: () => void;
  exitWarning: string;
  online?: OnlineInfo;
  /** Кнопки под итоговым отчётом. */
  finalActions: React.ReactNode;
}

function peopleWord(n: number): string {
  const d = n % 10;
  const h = n % 100;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'человека';
  return 'человек';
}

function votesWord(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'голос';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'голоса';
  return 'голосов';
}

function confirm(title: string, message: string, ok: string, onOk: () => void) {
  Alert.alert(title, message, [
    { text: 'Отмена', style: 'cancel' },
    { text: ok, onPress: onOk },
  ]);
}

/** Высота нижней панели, чтобы содержимое не пряталось под ней. */
const BAR_SPACE = 120;
type Sheet = ({ type: 'info' } | { type: 'dossier'; id: string }) & { closing?: boolean };

export function GameScreen({ game, viewerId, send, secondsLeft, onExit, exitWarning, online, finalActions }: Props) {
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const openDossier = (id: string) => setSheet({ type: 'dossier', id });
  const closeSheet = useCallback(() => setSheet(s => s && !s.closing ? { ...s, closing: true } : s), []);
  const removeSheet = useCallback(() => setSheet(s => s?.closing ? null : s), []);
  const [notice, setNotice] = useState<string | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const scrollRef = useRef<any>(null);
  const chatRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();
  const nextChat = useRef(game.nextMessageId);
  useEffect(() => {
    if (game.stage !== 'discussion') nextChat.current = game.nextMessageId;
  }, [game.stage, game.nextMessageId]);

  const me = game.players.find((p) => p.id === viewerId) ?? null;
  const isHost = game.hostId === viewerId;
  const muted = silence(game,viewerId,Date.now());
  const locked = !!game.question || !!game.effects?.silenceUntil;
  const numberOf = (id: string) => game.players.findIndex((p) => p.id === id) + 1;
  const { notes, setNote } = useNotes(game.id);
  const turn = game.stage === 'table' ? currentTurn(game) : null;
  const myTurn = !!me && me.alive && turn === me.id;

  // «Назад»: закрыть досье или сводку, иначе — спросить про выход из партии.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheet) closeSheet();
      else confirmExit();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, closeSheet, onExit, exitWarning]);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setSelected(null);
    // При смене этапа не ждём завершения эффекта старого досье.
    setSheet(s => s?.type === 'dossier' ? null : s);
  }, [game.stage, game.round, game.question?.id, game.effects?.repeat]);

  // Настал ваш ход — телефон вздрагивает, внизу появляется «Ваш ход».
  const wasMyTurn = useRef(myTurn);
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) haptic('medium');
    wasMyTurn.current = myTurn;
  }, [myTurn]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  function confirmExit() {
    Alert.alert('Выйти из партии?', exitWarning, [
      { text: 'Остаться', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: onExit },
    ]);
  }

  async function run(a: Action): Promise<boolean> {
    const err = await send(a);
    if (err) setNotice(err);
    return !err;
  }

  function sendMessage() {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    run({ type: 'chat', text });
  }

  if (game.stage === 'final') {
    return <FinalScreen state={game} viewerId={viewerId} actions={finalActions} />;
  }

  const elims = eliminationsThisRound(game);
  const hostLabel = online ? (isHost ? 'вы ведущий' : `ведущий: ${online.hostName ?? '—'}`) : null;
  const grid = (
    <>
      <View style={styles.doorHead}>
        <Text style={styles.doorTitle}>У ДВЕРИ</Text>
        <Text style={styles.doorHint}>нажмите на досье</Text>
      </View>
      <PlayerGrid state={game} viewerId={viewerId} turnId={turn} notes={notes} onOpen={openDossier} />
      <OutsideLine game={game} onOpen={openDossier} />
    </>
  );
  const myDossierBtn = me ? (
    <DeskButton label="Моё досье" variant="secondary" size={15} onPress={() => openDossier(me.id)} style={styles.myBtn} />
  ) : null;

  let body: React.ReactNode = null;
  let bar: React.ReactNode = null;

  if (game.stage === 'table') {
    const turnPlayer = turn ? playerById(game, turn) : null;
    const done = canLeaveTable(game, viewerId);
    const waiting = pendingReveals(game);
    const hostCanGo = online ? true : done;
    let hint: string;
    if (!me) hint = turnPlayer ? `Ходит: ${turnPlayer.name}` : 'Все раскрыли карты.';
    else if (!me.alive) hint = 'Вы за дверью и наблюдаете за игрой.';
    else if (myTurn) hint = 'Ваш ход: раскройте одну карту в своём досье.';
    else if (turnPlayer) hint = `Ходит: ${turnPlayer.name}. Карты раскрывают по очереди.`;
    else hint = isHost ? 'Все раскрыли карты. Можно начинать спор.' : 'Все раскрыли карты. Ждём ведущего.';
    body = (
      <>
        <CatastropheCard state={game} />
        <SeatsStrip state={game} />
        <Readout cue={hint} kind="rise" style={[styles.hint, myTurn && styles.hintMine]}>{hint}</Readout>
        {isHost && online && turnPlayer && turnPlayer.isHuman && turnPlayer.id !== viewerId && (
          <Pressable onPress={() => run({ type: 'skipTurn' })} style={styles.smallLink} accessibilityRole="button">
            <Text style={styles.smallLinkText}>Пропустить ход: {turnPlayer.name}</Text>
          </Pressable>
        )}
        {grid}
      </>
    );
    bar = myTurn && me ? (
      <DeskButton label="Ваш ход — открыть досье" arrow onPress={() => openDossier(me.id)} />
    ) : (
      <View style={styles.barRow}>
        {myDossierBtn}
        {isHost ? (
          <DeskButton
            label="К обсуждению"
            disabled={!hostCanGo}
            style={styles.flex}
            onPress={() => {
              if (online && waiting.length) {
                confirm(
                  'Не все раскрыли карту',
                  `Ещё не выбрали: ${waiting.map((p) => p.name).join(', ')}. Им раскроется первая доступная карта.`,
                  'Начать',
                  () => run({ type: 'advance' }),
                );
              } else run({ type: 'advance' });
            }}
          />
        ) : (
          <Text style={[styles.barNote, styles.flex]}>Спор начнёт ведущий</Text>
        )}
      </View>
    );
  }

  if (game.stage === 'discussion') {
    body = (
      <>
        <View style={styles.timerRow}>
          <TimerStamp seconds={secondsLeft} size={68} />
          <View style={styles.flex}>
            <Text style={styles.question}>Кто нужнее бункеру?</Text>
            <TimerButtons
              isHost={isHost && !locked}
              seconds={secondsLeft}
              defaultSeconds={game.discussionSeconds}
              extendBy={30}
              onStart={() => run({ type: 'startTimer' })}
              onExtend={(sec) => run({ type: 'extend', seconds: sec })}
              idle="Таймер запустит ведущий."
            />
          </View>
        </View>

        <DropIn style={styles.chatWrap}>
          <Panel padded={false}>
            <ScrollView
              ref={chatRef}
              style={styles.chat}
              contentContainerStyle={styles.chatContent}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => chatRef.current?.scrollToEnd({ animated: false })}
            >
              {game.chat.map((m) => {
                if (m.authorId === null) {
                  return (
                    <Readout key={m.id} style={styles.systemMsg} active={m.id >= nextChat.current} kind="fade">
                      — {m.text} —
                    </Readout>
                  );
                }
                const author = game.players.find((p) => p.id === m.authorId);
                const mine = m.authorId === viewerId;
                const name = mine ? 'Вы' : author ? author.name : m.authorId === game.hostId ? 'Ведущий' : 'Игрок';
                return (
                  <Readout key={m.id} active={m.id >= nextChat.current} kind="message" style={styles.msg}>
                    <Text style={[styles.author, mine && styles.authorMine]}>
                      {name}
                      {m.authorId === game.hostId && !mine ? ' (ведущий)' : ''}:{' '}
                    </Text>
                    {m.text}
                  </Readout>
                );
              })}
            </ScrollView>
          </Panel>
        </DropIn>

        {muted ? <Text style={styles.hint}>{muted}</Text> : (me && me.alive) || isHost ? (
          <Block style={styles.inputRow}>
            <Panel padded={false} style={styles.flex}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={me && me.alive ? 'Сообщение…' : 'Слово ведущего'}
                accessibilityLabel="Сообщение"
                placeholderTextColor={colors.muted}
                style={styles.input}
                onSubmitEditing={sendMessage}
                maxLength={200}
              />
            </Panel>
            <DeskButton label="Сказать" onPress={sendMessage} style={styles.send} size={15} />
          </Block>
        ) : (
          <Text style={styles.hint}>Вы за дверью и только наблюдаете.</Text>
        )}
        {grid}
      </>
    );
    bar = (
      <View style={styles.barRow}>
        {myDossierBtn}
        {isHost ? (
          <DeskButton label={elims > 0 ? 'К голосованию' : 'Завершить раунд'} style={styles.flex} onPress={() => run({ type: 'advance' })} />
        ) : (
          <Text style={[styles.barNote, styles.flex]}>Голосование откроет ведущий или таймер</Text>
        )}
      </View>
    );
  }

  if (game.stage === 'voting') {
    const canVote = eligible(game,viewerId);
    const myVote = game.votes[viewerId] && game.votes[viewerId] !== '?' ? game.votes[viewerId] : null;
    const humansAlive = alivePlayers(game).filter((p) => p.isHuman && eligible(game,p.id));
    const aliveCount = alivePlayers(game).length;
    const voted = humansAlive.filter((p) => !!game.votes[p.id]).length;
    const pending = humansAlive.length - voted;
    const marked = selected ?? myVote;
    const target = marked && candidate(game,viewerId,marked) ? playerById(game, marked) : null;
    body = (
      <>
        <View style={styles.timerRow}>
          <TimerStamp seconds={secondsLeft} />
          <View style={styles.flex}>
            <Text style={styles.question}>Кто останется за дверью?</Text>
            <Text style={styles.sub}>
              {canVote ? 'Голос можно сменить до подсчёта. ' : me ? 'В этом туре вы не голосуете. ' : ''}
              {online ? `Проголосовали ${voted} из ${humansAlive.length}.` : ''}
              {elims > 1 ? ` За дверью останутся ${elims} ${peopleWord(elims)}.` : ''}
            </Text>
            <TimerButtons
              isHost={isHost && !locked}
              seconds={secondsLeft}
              defaultSeconds={game.votingSeconds}
              extendBy={15}
              onStart={() => run({ type: 'startTimer' })}
              onExtend={(sec) => run({ type: 'extend', seconds: sec })}
            />
          </View>
        </View>
        {online && humansAlive.length > 0 && <Meter value={voted / humansAlive.length}/>}
        <View style={styles.ballot}>
          {alivePlayers(game)
            .filter((p) => candidate(game,viewerId,p.id))
            .map((p, i) => (
              <Candidate
                key={p.id}
                player={p}
                number={numberOf(p.id)}
                index={i}
                picked={marked === p.id}
                onPress={canVote ? () => setSelected(marked === p.id ? null : p.id) : undefined}
                onLongPress={() => openDossier(p.id)}
              />
            ))}
        </View>
        <Text style={styles.footNote}>{canVote ? 'Выберите игрока и подтвердите голос. ' : ''}Всего у двери {aliveCount}.</Text>
      </>
    );
    bar = (
      <>
        {canVote && (
          <DeskButton
            variant="danger" icon="vote"
            label={
              !target ? 'Выберите, против кого' : marked === myVote ? `Ваш голос: против ${target.name}` : `Голосую против: ${target.name}`
            }
            disabled={!target || !selected || selected === myVote}
            onPress={() => {
              if (selected) {
                haptic('medium');
                run({ type: 'vote', target: selected });
              }
            }}
          />
        )}
        {isHost && (online || !canVote) ? (
          <DeskButton
            label="Подсчитать голоса" icon="vote"
            variant={canVote ? "secondary" : "primary"}
            size={15}
            onPress={() => {
              if (pending > 0) {
                confirm('Подсчитать голоса?', `Ещё не проголосовали: ${pending}. Их голоса не будут учтены.`, 'Подсчитать', () =>
                  run({ type: 'advance' }),
                );
              } else run({ type: 'advance' });
            }}
          />
        ) : (
          <Text style={styles.barNote}>
            {online ? 'Голоса подсчитает ведущий или таймер' : 'Голоса подсчитаются, когда вы проголосуете'}
          </Text>
        )}
      </>
    );
  }

  if (game.stage === 'result') {
    const last = isLastRound(game);
    body = <ResultStage game={game} viewerId={viewerId} numberOf={numberOf} onOpen={openDossier} />;
    bar = isHost ? (
      <DeskButton label={last ? 'Узнать судьбу бункера' : 'Следующий раунд'} onPress={() => run({ type: 'advance' })} />
    ) : (
      <Text style={styles.barNote}>Ждём, пока ведущий продолжит</Text>
    );
  }

  const viewed = sheet?.type === 'dossier' ? game.players.find(p => p.id === sheet.id) : null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <GameHeader
          round={game.round}
          totalRounds={game.totalRounds}
          stage={game.stage}
          onExit={confirmExit}
          onInfo={() => setSheet({ type: 'info' })}
        />
        {online && (
          <Readout kind="fade" cue={online.linkOk} style={styles.roomLine}>
            комната {online.code} · {hostLabel}
            {online.linkOk ? '' : ' · нет связи, переподключаемся…'}
          </Readout>
        )}
      </View>

      {notice && (
        <Block cue={notice} kind="error" style={styles.notice}>
          <Text style={styles.noticeText}>{notice}</Text>
        </Block>
      )}

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + BAR_SPACE }]}
        keyboardShouldPersistTaps="handled"
      >
        <ConditionPanel game={game} viewer={viewerId} run={run} key={game.question?.id ?? game.stage+game.round}/>
        <Block kind="fade" cue={game.stage + game.round}>{body}</Block>
      </ScrollView>

      {!keyboard && !locked && bar && <BottomBar>{bar}</BottomBar>}

      {sheet && (viewed || sheet.type === 'info') && (
        <GameSheet
          key={viewed?.id ?? 'info'}
          title={viewed ? (viewed.id === viewerId ? 'ВАШЕ ДОСЬЕ' : `ДОСЬЕ № ${numberOf(viewed.id)}`) : 'ПОЛОЖЕНИЕ ДЕЛ'}
          backLabel={viewed ? 'Стол' : 'Назад'}
          closing={!!sheet.closing}
          onClose={closeSheet}
          onClosed={removeSheet}
        >
          {viewed ? (
            <DossierContent
              game={game}
              player={viewed}
              number={numberOf(viewed.id)}
              mine={viewed.id === viewerId}
              myTurn={myTurn && viewed.id === viewerId}
              secondsLeft={secondsLeft}
              revealable={myTurn && viewed.id === viewerId && me ? revealableKinds(game, me) : []}
              note={notes[viewed.id]}
              onNote={(text) => setNote(viewed.id, text)}
              onReveal={kind => run({ type: 'reveal', kind })}
              onClose={closeSheet}
            />
          ) : (
            <Panel>
              <Image source={images.inside} style={styles.scene} fadeDuration={0} />
              <Text style={styles.infoTitle}>{game.catastrophe.title}</Text>
              <EventDetails state={game} />
              <ConditionHistory game={game} viewer={viewerId}/>
            </Panel>
          )}
        </GameSheet>
      )}
    </KeyboardAvoidingView>
  );
}

/** Кто уже за дверью: одной строкой под сеткой. */
function OutsideLine({ game, onOpen }: { game: GameState; onOpen: (id: string) => void }) {
  const out = game.players.filter((p) => !p.alive);
  if (!out.length) return null;
  return (
    <View style={styles.outside}>
      <Text style={styles.outsideLabel}>За дверью: </Text>
      {out.map((p, i) => (
        <Pressable key={p.id} onPress={() => onOpen(p.id)} accessibilityRole="button" hitSlop={6}>
          <Text style={styles.outsideName}>
            {p.name}
            {i < out.length - 1 ? ', ' : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Кнопки таймера для ведущего: запустить или добавить время. */
function TimerButtons({
  isHost,
  seconds,
  defaultSeconds,
  extendBy,
  onStart,
  onExtend,
  idle,
}: {
  isHost: boolean;
  seconds: number | null;
  defaultSeconds: number;
  extendBy: number;
  onStart: () => void;
  onExtend: (seconds: number) => void;
  idle?: string;
}) {
  if (!isHost) return seconds === null && idle ? <Text style={styles.sub}>{idle}</Text> : null;
  return (
    <Pressable
      onPress={() => (seconds === null ? onStart() : onExtend(extendBy))}
      accessibilityRole="button"
      style={({ pressed }) => [styles.timerBtn, pressed && styles.timerBtnPressed]}
    >
      <Readout kind="rise" cue={seconds === null} style={styles.timerBtnText}>
        {seconds === null ? `Запустить таймер · ${defaultSeconds} с` : `Добавить ${extendBy} с`}
      </Readout>
    </Pressable>
  );
}

function Candidate({
  player,
  number,
  index,
  picked,
  onPress,
  onLongPress,
}: {
  player: Player;
  number: number;
  index: number;
  picked: boolean;
  onPress?: () => void;
  onLongPress: () => void;
}) {
  const opened = KIND_ORDER.filter(k => player.revealed[k]);
  return (
    <DropIn index={index} style={[styles.candidate, picked && styles.picked]}>
      <Pressable
        onPress={onPress ?? onLongPress}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityState={{ selected: picked }}
        accessibilityLabel={`${number}, ${player.name}${picked ? ', выбран: против' : ''}`}
        accessibilityHint={onPress ? 'Нажмите для выбора. Долгое нажатие открывает досье' : 'Открыть досье'}
        style={styles.choose}>
        <View style={styles.candidateHead}>
          <Image source={photoFor(player)} style={styles.portrait} fadeDuration={0}/>
          <View style={styles.flex}>
            <Text style={styles.candidateName} numberOfLines={2}>{player.name}</Text>
            <Readout cue={picked} kind="fade" style={[styles.candidateLabel, picked && styles.coral]}>
              {picked ? 'Выбрано' : `Открыто ${opened.length} из 9`}
            </Readout>
          </View>
          {onPress && <View style={[styles.radio, picked && styles.radioOn]}>
            {picked && <Block kind="snap" style={styles.radioDot}/>}
          </View>}
        </View>
        {(picked ? opened : opened.slice(0, 1)).map((k, i) => (
          <Block kind="rise" key={k} index={i} style={styles.trait}>
            <Text style={styles.candidateLabel}>{KIND_LABEL[k]}</Text>
            <Text style={styles.traitText}>{player.cards[k].title}</Text>
          </Block>
        ))}
      </Pressable>
      <View style={styles.voteActions}>
        <Pressable onPress={onLongPress} accessibilityRole="button" accessibilityLabel={`Досье игрока ${player.name}`} style={styles.inspect}>
          <SymbolIcon name="dossier" color={colors.muted} size={18}/>
          <Text style={styles.inspectLabel}>Досье</Text>
        </Pressable>
        {picked && <View><StampHit label="Против" size={13} rotate="-3deg" feel="medium"/></View>}
      </View>
    </DropIn>
  );
}

/** Все результаты доступны сразу. Полосы показывают распределение голосов. */
function ResultStage({
  game,
  viewerId,
  numberOf,
  onOpen,
}: {
  game: GameState;
  viewerId: string;
  numberOf: (id: string) => number;
  onOpen: (id: string) => void;
}) {
  const result = game.results[game.results.length - 1];
  const leaving = result.eliminated.map((id) => playerById(game, id));
  const tally = Object.entries(result.tally)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const totalVotes = tally.reduce((s, [, n]) => s + n, 0);
  const myVote = game.votes[viewerId] && game.votes[viewerId] !== '?' ? game.votes[viewerId] : null;
  const alive = alivePlayers(game).length;

  const maxVotes = Math.max(1, ...tally.map(([, n]) => n));
  const [now] = useState(() => new Date());
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const noVote = result.hadBallot === false || (result.hadBallot == null && !leaving.length);

  return (
    <View>
      <View style={styles.resultHead}>
        <Text style={styles.resultTitle}>ИТОГИ РАУНДА {game.round}</Text>
        <Text style={styles.resultSub}>
          у двери {alive} · мест {game.seats}
        </Text>
      </View>

      {result.openVotes && <Panel>
        <Text style={styles.protoMeta}>ОТКРЫТОЕ ГОЛОСОВАНИЕ</Text>
        {Object.entries(result.openVotes).map(([id,t])=><Text key={id} style={styles.protoText}>
          {playerById(game,id).name} → {playerById(game,t).name}
        </Text>)}
      </Panel>}
      <DropIn style={styles.protoWrap}>
        <Panel padded={false}>
          <View style={styles.proto}>
            <View style={styles.protoHead}>
              <Text style={styles.protoMeta}>ПРОТОКОЛ № {game.round}</Text>
              <Text style={styles.protoMeta}>{time}, бункер 7-Б</Text>
            </View>

            {noVote && <Text style={styles.protoText}>В этом раунде голосования не было.</Text>}

            {leaving.map((p) => (
                <OutBlock
                  key={p.id}
                  game={game}
                  player={p}
                  number={numberOf(p.id)}
                  votes={result.tally[p.id] ?? 0}
                  totalVotes={totalVotes}
                  onOpen={() => onOpen(p.id)}
                />
              ))}
            {result.tieBroken && <Text style={styles.protoNote}>Голоса разделились поровну — решил жребий.</Text>}
            {result.shieldBlocked.length > 0 && (
              <Text style={styles.protoNote}>
                «Страховка» отложила изгнание на один раунд. В игре остаётся {result.shieldBlocked.map((id) => playerById(game, id).name).join(', ')}.
              </Text>
            )}

            {tally.length > 0 && (
              <View style={styles.votes}>
                <Text style={styles.protoMeta}>ГОЛОСА</Text>
                {tally.map(([id, n], i) => {
                  const ink = result.eliminated.includes(id) ? colors.bad : colors.good;
                  return <Block key={id} index={i} style={styles.tallyRow}>
                    <Text style={styles.tallyName} numberOfLines={1}>{playerById(game, id).name}</Text>
                    <View style={styles.flex}><Meter value={n / maxVotes} color={ink}/></View>
                    <Readout style={[styles.tallyNum, { color: ink }]}>{n}</Readout>
                  </Block>;
                })}
                {myVote && <Text style={[styles.protoMeta, styles.gapTop]}>Вы голосовали против: {playerById(game, myVote).name}</Text>}
              </View>
            )}
          </View>
        </Panel>
      </DropIn>

      {!isLastRound(game) && (
        <Text style={styles.nextLine}>Раунд {game.round + 1}: каждый раскрывает ещё одну карту.</Text>
      )}
    </View>
  );
}


/** Выбывший: фото выцветает в ч/б, бьёт печать «ВЫБЫЛ». */
function OutBlock({
  game,
  player,
  number,
  votes,
  totalVotes,
  onOpen,
}: {
  game: GameState;
  player: Player;
  number: number;
  votes: number;
  totalVotes: number;
  onOpen: () => void;
}) {
  const grey = useCue(player.id, DUR.vote);
  // Что он успел показать до вылета — по журналу раскрытий.
  const shown: CardKind[] = [];
  for (const r of game.revealLog) if (r.playerId === player.id && !shown.includes(r.kind)) shown.push(r.kind);
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityHint="Открывает досье" style={styles.outBlock}>
      <View style={styles.outPhotoWrap}>
        <View style={styles.outFrame}>
          <Image source={photoFor(player)} style={styles.outPhoto} fadeDuration={0} />
          <Animated.Image source={photoFor(player)} style={[styles.outPhoto, styles.outPhotoGrey, { opacity: grey }]} fadeDuration={0} />
          <Animated.View style={[styles.outTint, { opacity: grey }]} />
        </View>
        <StampHit label="Выбыл" size={21} rotate="-16deg" feel="double" fill style={styles.outStamp} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.outName}>
          № {number} · {player.name}
        </Text>
        <Text style={styles.protoText}>
          Остаётся за дверью.{totalVotes ? ` Против — ${votes} ${votesWord(votes)} из ${totalVotes}.` : ''}
        </Text>
        {shown.length > 0 && (
          <>
            <Text style={[styles.protoMeta, styles.gapTopSm]}>ЧТО УСПЕЛ ПОКАЗАТЬ</Text>
            {shown.slice(0, 5).map((k) => {
              const c = player.cards[k];
              return (
                <Text key={k} style={styles.shownLine} numberOfLines={1}>
                  — {c.title}
                </Text>
              );
            })}
          </>
        )}
      </View>
    </Pressable>
  );
}

/** Полное досье поверх стола. Своё — с полосой «Ваш ход». */
function DossierContent({
  game,
  player,
  number,
  mine,
  myTurn,
  secondsLeft,
  revealable,
  note,
  onNote,
  onReveal,
  onClose,
}: {
  game: GameState;
  player: Player;
  number: number;
  mine: boolean;
  myTurn: boolean;
  secondsLeft: number | null;
  revealable: CardKind[];
  note?: string;
  onNote: (text: string) => void;
  onReveal: (kind: CardKind) => Promise<boolean>;
  onClose: () => void;
}) {
  const still = useReduceMotion();
  const [revealed, setRevealed] = useState(false);
  const sending = useRef(false);
  useEffect(() => {
    if (!revealed) return;
    if (still) { onClose(); return; }
    const timeout = setTimeout(onClose, DUR.card + 90);
    return () => clearTimeout(timeout);
  }, [revealed, still, onClose]);
  return (
    <>
      {myTurn && (
        <View style={styles.turnStrip}>
          <Text style={styles.turnStripText}>
            <Text style={styles.bold}>Ваш ход.</Text> Раскройте одну карту — её увидят все.
          </Text>
          {secondsLeft !== null && <Text style={styles.turnClock}>{clock(secondsLeft)}</Text>}
        </View>
      )}
      <Dossier
        player={player}
        number={number}
        mine={mine}
        revealable={revealable}
        onReveal={async kind => {
          if (sending.current) return;
          sending.current = true;
          try {
            if (await onReveal(kind)) setRevealed(true);
          } finally { sending.current = false; }
        }}
        revealLog={game.revealLog}
        note={note}
        onNote={onNote}
      />
      {!mine && <Text style={styles.footNote}>Заметка видна только вам. Нажмите на карту, чтобы прочитать её описание.</Text>}
    </>
  );
}

/** Единое движение для досье и сводки. Смена сетевого этапа может прервать его в любой момент. */
function GameSheet({ title, backLabel, closing, onClose, onClosed, children }: {
  title: string;
  backLabel: string;
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const progress = useMotionValue(still ? 1 : 0);

  useLayoutEffect(() => {
    if (still) {
      progress.setValue(1);
      if (closing) onClosed();
      return;
    }
    const movement = Animated.timing(progress, {
      toValue: closing ? 0 : 1,
      duration: closing ? DUR.dismiss : DUR.sheet,
      easing: EASE_OUT,
      useNativeDriver: true,
      isInteraction: false,
    });
    let mounted = true;
    movement.start(({ finished }) => {
      if (mounted && finished && closing) onClosed();
    });
    return () => { mounted = false; movement.stop(); };
  }, [progress, still, closing, onClosed]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [22, 0] });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, { opacity: progress, transform: [{ translateX }] }]}
      pointerEvents={closing ? 'box-only' : 'auto'}
      accessibilityViewIsModal
    >
      <View style={[styles.overlayHead, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" style={styles.backBtn}>
          <Text style={styles.backText}>‹ {backLabel}</Text>
        </Pressable>
        <Text style={styles.overlayTitle}>{title}</Text>
        <View style={styles.backBtn} />
      </View>
      <ScrollView contentContainerStyle={[styles.overlayBody, { paddingBottom: insets.bottom + 32 }]}>
        {children}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  gapTop: { marginTop: spacing.sm },
  gapTopSm: { marginTop: 8 },
  header: { paddingHorizontal: 4, paddingBottom: 8 },
  roomLine: { paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginTop: 6, textAlign: 'center' },
  notice: { backgroundColor: colors.bad, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  noticeText: { fontFamily: fonts.body, fontSize: 14, color: colors.onAccent },
  content: { paddingHorizontal: spacing.lg, paddingTop: 10 },

  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft, padding: 12,
    borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.panel },
  hintMine: { color: colors.amber, fontFamily: fonts.bold, borderColor: '#825e28', backgroundColor: '#30281b' },
  smallLink: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  smallLinkText: { fontFamily: fonts.type, fontSize: 13, color: colors.text, textDecorationLine: 'underline' },
  doorHead: { marginBottom: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14 },
  doorTitle: { fontFamily: fonts.display, fontSize: 16, letterSpacing: 1.5, color: colors.text },
  doorHint: { fontFamily: fonts.type, fontSize: 12, color: colors.soft },
  outside: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 },
  outsideLabel: { fontFamily: fonts.type, fontSize: 13, color: colors.soft },
  outsideName: { fontFamily: fonts.type, fontSize: 13, color: colors.text, textDecorationLine: 'underline' },

  barRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  myBtn: { flexShrink: 0 },
  barNote: { fontFamily: fonts.type, fontSize: 12, color: colors.soft, textAlign: 'center' },

  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 },
  question: { fontFamily: fonts.display, fontSize: 22, lineHeight: 25, letterSpacing: 0.5, color: colors.bright },
  sub: { marginTop: 4, fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.soft },
  timerBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    minHeight: 42, borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.amber,
  },
  timerBtnPressed: { backgroundColor: 'rgba(224, 164, 58, 0.25)' },
  timerBtnText: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 1, color: colors.amber, textTransform: 'uppercase' },

  chatWrap: { marginTop: 14 },
  chat: { height: 240 },
  chatContent: { padding: spacing.lg, gap: spacing.sm },
  systemMsg: { fontFamily: fonts.type, fontSize: 13, color: colors.muted, textAlign: 'center' },
  msg: { fontFamily: fonts.type, fontSize: 14, lineHeight: 20, color: colors.text },
  author: { fontFamily: fonts.bold, color: colors.good },
  authorMine: { color: colors.amber },
  inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch', marginTop: spacing.md },
  input: { fontFamily: fonts.type, fontSize: 15, color: colors.text, paddingHorizontal: spacing.md, minHeight: 54 },
  send: { width: 112 },

  ballot: { gap: 12, marginTop: 16 },
  candidate: { backgroundColor: colors.panel, borderColor: colors.line, borderRadius: 14, borderWidth: 1.5, overflow: 'hidden' },
  picked: { backgroundColor: '#302326', borderColor: colors.bad },
  choose: { gap: 10, padding: 14 },
  candidateHead: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  portrait: { borderRadius: 9, width: 44, height: 46 },
  candidateName: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  candidateLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  coral: { color: colors.bad },
  radio: { borderRadius: 12, width: 22, height: 22, borderColor: colors.edge, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.bad },
  radioDot: { width: 12, height: 12, backgroundColor: colors.bad, borderRadius: 6 },
  trait: { paddingLeft: 4, gap: 2 },
  traitText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20, color: colors.text },
  voteActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: colors.line },
  inspect: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  inspectLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.soft },
  footNote: { fontFamily: fonts.type, fontSize: 12, lineHeight: 17, color: colors.soft, marginTop: 4, textAlign: 'center' },

  resultHead: { alignItems: 'center', marginTop: 4 },
  resultTitle: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 2, color: colors.text },
  resultSub: { fontFamily: fonts.type, fontSize: 12, color: colors.soft },
  protoWrap: { marginTop: 22 },
  proto: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16 },
  protoHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  protoMeta: { fontFamily: fonts.type, fontSize: 11, color: colors.muted },
  protoText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.text, marginTop: 4 },
  protoNote: { fontFamily: fonts.type, fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 6 },
  outBlock: { flexDirection: 'row', gap: 14, marginBottom: 12 },
  outPhotoWrap: { alignItems: 'center' },
  outFrame: {
    backgroundColor: colors.raised,
    padding: 5,
    paddingBottom: 16,
    transform: [{ rotate: '-2deg' }],
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 3 },
  },
  outPhoto: { width: 94, height: 112 },
  outPhotoGrey: { position: 'absolute', left: 5, top: 5, filter: [{ grayscale: 1 }], opacity: 0 } as any,
  outStamp: { position: 'absolute', top: 44 },
  outTint: { position: 'absolute', left: 5, top: 5, width: 94, height: 112, backgroundColor: 'rgba(110, 104, 96, 0.28)' },
  outName: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: colors.text },
  shownLine: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.text },
  votes: { marginTop: 8, borderTopWidth: 1.5, borderTopColor: colors.text, paddingTop: 10 },
  tallyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34, borderBottomWidth: 1, borderBottomColor: colors.edge },
  tallyName: { width: 92, fontFamily: fonts.type, fontSize: 14, color: colors.text },
  tallyNum: { fontFamily: fonts.display, fontSize: 16 },
  nextLine: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft, marginTop: 18, paddingHorizontal: 4 },

  overlay: { zIndex: 20, elevation: 20, backgroundColor: colors.background },
  scene: { width: '100%', height: 135, marginBottom: spacing.sm, borderRadius: 10 },
  overlayHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 48 },
  backBtn: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  backText: { fontFamily: fonts.type, fontSize: 15, color: colors.text },
  overlayTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.display, fontSize: 20, letterSpacing: 2, color: colors.text },
  overlayBody: { paddingHorizontal: 14, paddingTop: 6 },
  turnStrip: {
    marginTop: 6,
    backgroundColor: colors.good, borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 4,
  },
  turnStripText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 18, color: colors.onAccent },
  turnClock: { fontFamily: fonts.type, fontSize: 16, color: colors.bright },
  infoTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.text },
});
