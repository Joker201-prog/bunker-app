import { useEffect, useRef, useState } from 'preact/hooks';
import {
  applyRoomAction, createRoom as createLocal, roomView, tickRoom, DEFAULT_SETTINGS,
  type Room, type RoomAction, type RoomView,
} from '../../src/game/room';
import { ApiError, createRoom, joinRoom, pollState, sendAction, type Session } from '../../src/net/api';

// На общем устройстве у вкладок могут быть разные игроки. Данные доступа и заметки
// живут только в своей вкладке и не попадают в URL приглашения или в офлайн-кэш.
export function read<T>(key: string, fallback: T, persistent = false): T {
  try {
    const raw = (persistent ? localStorage : sessionStorage).getItem('7b.' + key);
    if (raw) return JSON.parse(raw);
  } catch { /* В приватном режиме хранилище может быть отключено. */ }
  return fallback;
}

export function write(key: string, value: unknown, persistent = false) {
  try {
    const storage = persistent ? localStorage : sessionStorage;
    if (value === null) storage.removeItem('7b.' + key);
    else storage.setItem('7b.' + key, JSON.stringify(value));
  } catch { /* Игра продолжится в памяти. */ }
}

export const inviteCode = new URL(location.href).searchParams.get('code')?.match(/^\d{4}$/)?.[0];
const human = 'human';

function restoreSession(): Session | null {
  const s = read<Session | null>('connection', null);
  if (!s || !/^\d{4}$/.test(s.code) || !s.token || !s.playerId) return null;
  return { ...s, server: location.origin };
}

function restoreSolo(): Room | null {
  const r = read<Room | null>('solo', null);
  return r?.code === 'solo' && r.game && Array.isArray(r.game.players) && r.creatorId === human ? r : null;
}

function localAction(room: Room, action: RoomAction) {
  const result = applyRoomAction(room, human, action, Date.now());
  if (!result.ok) throw new Error(result.error);
  return result.room;
}

function startSolo(name: string, count: number) {
  let r = createLocal('solo', { id: human, name }, DEFAULT_SETTINGS, Date.now());
  for (let i = 1; i < count; i++) r = localAction(r, { type: 'addBot' });
  return localAction(r, { type: 'start' });
}

function expired(e: unknown) {
  return e instanceof ApiError && [401, 403, 404].includes(e.status);
}

export function useClient() {
  const [name, setName] = useState(() => read('name', '', true));
  const [session, setSession] = useState(restoreSession);
  const [solo, setSolo] = useState(() => session ? null : restoreSolo());
  const [remote, setRemote] = useState<RoomView | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [restart, setRestart] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const offset = useRef(0);
  const active = useRef(session);
  const polling = useRef<AbortController | null>(null);
  const lock = useRef(false);
  const leaving = useRef(false);
  const lastVersion = useRef(0);

  function changeName(next: string) {
    setName(next);
    write('name', next, true);
  }

  function disconnect(reason = '') {
    active.current = null;
    polling.current?.abort();
    lastVersion.current = 0;
    for (const key of ['connection', 'solo', 'notes']) write(key, null);
    setRemote(null);
    setSession(null);
    setSolo(null);
    setRetrying(false);
    setError(reason);
  }

  function receive(s: Session, next: RoomView) {
    if (active.current !== s || next.version < lastVersion.current) return;
    if (!next.members.some(m => m.id === s.playerId)) {
      if (!leaving.current) disconnect('Вас больше нет в этой комнате.');
      return;
    }
    offset.current = next.serverTime - Date.now();
    lastVersion.current = next.version;
    setRetrying(false);
    setRemote(next);
  }

  useEffect(() => {
    // На мобильной сети navigator.onLine может ошибаться. При смене сети
    // повторяем запрос состояния, а доступность определяем по ответу сервера.
    const status = () => { if (active.current) setRestart(n => n + 1); };
    window.addEventListener('online', status);
    window.addEventListener('offline', status);
    return () => {
      window.removeEventListener('online', status);
      window.removeEventListener('offline', status);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    polling.current = controller;
    let timer: number;
    async function poll(s: Session, since: number, attempt = 0) {
      if (controller.signal.aborted) return;
      try {
        const next = await pollState(s, since, controller.signal);
        if (controller.signal.aborted || active.current !== s) return;
        receive(s, next);
        if (active.current === s) void poll(s, lastVersion.current);
      } catch (e) {
        if (controller.signal.aborted || active.current !== s) return;
        if (expired(e)) {
          if (!leaving.current) disconnect((e as Error).message);
          return;
        }
        setRetrying(true);
        timer = window.setTimeout(() => poll(s, 0, attempt + 1), Math.min(8000, 750 * 2 ** attempt));
      }
    }
    void poll(session, 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [session, restart]);

  useEffect(() => {
    if (!solo) return;
    write('solo', solo);
    const id = setInterval(() => setSolo(r => r && tickRoom(r, Date.now())), 250);
    return () => clearInterval(id);
  }, [solo]);

  async function run(fn: () => Promise<void>) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось выполнить действие.');
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function enter(mode: 'solo' | 'create' | 'join', playerName: string, code = '', count = 8) {
    return run(async () => {
      if (active.current || solo) throw new Error('Сначала выйдите из текущей партии.');
      changeName(playerName);
      if (mode === 'solo') {
        setSolo(startSolo(playerName, count));
      } else {
        const s = mode === 'create'
          ? await createRoom(location.origin, playerName, DEFAULT_SETTINGS)
          : await joinRoom(location.origin, code, playerName);
        write('connection', s);
        active.current = s;
        setSession(s);
      }
      history.replaceState(null, '', '/play');
    });
  }

  function act(action: RoomAction) {
    return run(async () => {
      if (solo) {
        if (action.type === 'leave') disconnect();
        else setSolo(localAction(solo, action));
        return;
      }
      const s = active.current;
      if (!s) return;
      const previous = lastVersion.current;
      leaving.current = action.type === 'leave';
      if (leaving.current) polling.current?.abort();
      try {
        await sendAction(s, action);
        if (leaving.current) disconnect();
        // Ответ на POST может обогнать долгий запрос. Не даём повторно нажать
        // «Дальше» со старого экрана, пока не пришла новая версия комнаты.
        else if (active.current === s && previous === lastVersion.current) receive(s, await pollState(s, 0));
      } catch (e) {
        if (!expired(e)) {
          if (leaving.current) setRestart(n => n + 1);
          throw e;
        }
        disconnect(leaving.current ? '' : (e as Error).message);
      } finally {
        leaving.current = false;
      }
    });
  }

  const view = solo ? roomView(solo, human, Date.now()) : remote;
  return {
    name, changeName, session, view, enter, act, disconnect, busy, error, setError,
    replay: () => { if (solo) setSolo(startSolo(solo.members[0].name, solo.members.length)); },
    local: !!solo, reconnecting: !!session && retrying, offset: solo ? 0 : offset.current,
  };
}

export type Client = ReturnType<typeof useClient>;
export type Connected = Client & { view: RoomView };
