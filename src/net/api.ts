/** Обращения к игровому серверу. */
import type { RoomAction, RoomSettings, RoomView } from '../game/room';

/** Игровой сервер для игры через интернет. Встроен в приложение, игрок его не вводит. */
export const DEFAULT_SERVER = 'https://ubezhishe-poplavok.msk1.amvera.tech';

/** Создание комнаты и вход ждут дольше обычного: сервер может отвечать медленно. */
const WAKE_TIMEOUT_MS = 45_000;

export interface Session {
  server: string;
  code: string;
  playerId: string;
  token: string;
  /** Комната в Wi-Fi сети, сервер которой работает на этом телефоне. */
  lanHost?: boolean;
  /** Комната в Wi-Fi сети (на этом или другом телефоне). */
  lan?: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function normalizeServer(raw: string): string {
  let s = raw.trim().replace(/\s+/g, '').replace(/\/+$/, '');
  if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s;
}

async function request<T>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, init.timeoutMs ?? 12_000);
  try {
    const res = await fetch(url, {
      ...init,
      headers: { Accept: 'application/json', ...(init.headers as Record<string, string> | undefined) },
      signal: controller.signal,
    });
    let body: any = null;
    try {
      body = await res.json();
    } catch {
      throw new ApiError(`Сервер ответил не так, как ожидалось (код ${res.status})`, res.status);
    }
    if (!res.ok || body?.ok === false) {
      throw new ApiError(body?.error || `Ошибка сервера (код ${res.status})`, res.status);
    }
    return body as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    if (e?.name === 'AbortError') throw new ApiError('Сервер не ответил вовремя', 0);
    throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', 0);
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', abort);
  }
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export async function createRoom(server: string, name: string, settings: Partial<RoomSettings>): Promise<Session> {
  const r = await request<{ code: string; playerId: string; token: string }>(`${server}/api/rooms`, {
    ...json({ name, settings }),
    timeoutMs: WAKE_TIMEOUT_MS,
  });
  return { server, code: r.code, playerId: r.playerId, token: r.token };
}

export async function joinRoom(server: string, code: string, name: string): Promise<Session> {
  const r = await request<{ code: string; playerId: string; token: string }>(
    `${server}/api/rooms/${encodeURIComponent(code)}/join`,
    { ...json({ name }), timeoutMs: WAKE_TIMEOUT_MS },
  );
  return { server, code: r.code, playerId: r.playerId, token: r.token };
}

export async function sendAction(s: Session, action: RoomAction): Promise<void> {
  await request(`${s.server}/api/rooms/${s.code}/action`, json({ token: s.token, action }));
}

/** Долгий запрос: сервер отвечает сразу, если версия новее since, иначе ждёт до 20 секунд. */
export async function pollState(s: Session, since: number, signal?: AbortSignal): Promise<RoomView> {
  return request<RoomView>(
    `${s.server}/api/rooms/${s.code}/state?token=${encodeURIComponent(s.token)}&since=${since}`,
    { timeoutMs: 30_000, signal },
  );
}

export async function checkServer(server: string): Promise<void> {
  await request(`${server}/health`, { timeoutMs: WAKE_TIMEOUT_MS });
}
