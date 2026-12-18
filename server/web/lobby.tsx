import { useState } from 'preact/hooks';
import { MAX_PLAYERS, MIN_PLAYERS, seatsFor } from '../../src/game/engine';
import type { HostMode, MemberView, RoomSettings } from '../../src/game/room';
import { inviteLink } from '../../src/net/invite';
import type { Connected } from './client';
import { Alert, Avatar, Brand, Confirm, Guide, Icon, Modal, Tool, type Close } from './ui';
import { MotionButton, useRoster } from './motion';

export function Leave({ client, close }: { client: Connected; close: Close }) {
  const { local, view, reconnecting, act, busy } = client;
  const last = !view.members.some(m => m.id !== view.you && !m.isBot);
  const detail = local ? 'Текущая партия с ботами завершится.'
    : reconnecting ? 'Сейчас нет связи. Сервер не узнает о выходе, а вернуться в эту партию не получится.'
    : last ? 'Вы последний участник. Комната закроется.'
    : view.game ? 'Партию продолжат без вас. Ваши карты получит бот.' : 'Если передумаете, можно войти снова по коду.';
  return <Confirm title={local ? 'Закончить игру?' : 'Выйти из комнаты?'} detail={detail}
    label="Выйти" danger busy={busy} close={close}
    submit={() => { close(); if (reconnecting) client.disconnect(); else void act({ type: 'leave' }); }}/>;
}

function Share({ code }: { code: string }) {
  const [state, setState] = useState<'copied' | 'manual' | null>(null);
  const url = inviteLink(location.origin, code);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      setTimeout(() => setState(null), 3500);
    } catch { setState('manual'); }
  }
  async function share() {
    try {
      await navigator.share({ title: 'Убежище', text: 'Заходи в комнату ' + code, url });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') void copy();
    }
  }
  return <div class="share stack">
    <div class="eyebrow">Код комнаты</div>
    <strong>{code}</strong>
    <p>Друзья могут открыть ссылку или ввести код в браузере либо в приложении.</p>
    <div class="flex">
      <button class="full" data-state={state} onClick={copy}><Icon name={state === 'copied' ? 'check' : 'copy'}/>
        {state === 'copied' ? 'Ссылка скопирована' : 'Скопировать ссылку'}
      </button>
      {'share' in navigator && <Tool icon="share" label="Поделиться" onClick={share}/>}
    </div>
    {state === 'manual' && <label class="field">Скопируйте ссылку
      <input readOnly value={url} onFocus={e => e.currentTarget.select()}/>
    </label>}
  </div>;
}

function Settings({ client }: { client: Connected }) {
  const { view, act, busy } = client;
  const { hostId, creatorId, you } = view;
  const [pending, setPending] = useState<Partial<RoomSettings> | null>(null);
  const s = { ...view.settings, ...pending };
  const disabled = busy || (you !== creatorId && you !== hostId);
  const patch = async (settings: Partial<RoomSettings>) => {
    setPending(settings);
    await act({ type: 'settings', settings });
    setPending(null);
  };
  return <section class="panel settings stack">
    <h3><Icon name="tune"/>Правила комнаты</h3>
    <label class="row">Ведущий
      <select value={s.hostMode} disabled={disabled}
        onChange={e => patch({ hostMode: e.currentTarget.value as HostMode })}>
        <option value="creator">{hostId && hostId !== creatorId ? 'Назначен' : 'Создатель'}</option>
        <option value="random">Случайно</option>
        <option value="vote">Голосование</option>
      </select>
    </label>
    <label class="row">Ведущий тоже играет
      <input type="checkbox" checked={s.hostPlays} disabled={disabled}
        onChange={e => patch({ hostPlays: e.currentTarget.checked })}/>
    </label>
    {(['discussionSeconds', 'votingSeconds'] as const).map(key => {
      const talk = key === 'discussionSeconds';
      const options = talk ? [30, 45, 60, 90, 120, 180, 240, 300] : [15, 30, 45, 60, 90, 120];
      if (!options.includes(s[key])) options.push(s[key]);
      return <label class="row" key={key}>{talk ? 'Обсуждение' : 'Голосование'}
        <select disabled={disabled} value={s[key]} onChange={e => patch({ [key]: Number(e.currentTarget.value) })}>
          {options.map(sec => <option key={sec} value={sec}>{sec} с</option>)}
        </select>
      </label>;
    })}
    <small>Ведущий сам решает, когда запустить таймер.</small>
  </section>;
}

export function Lobby({ client }: { client: Connected }) {
  const { view, act, busy } = client;
  const { creatorId, hostId, members, settings, you } = view;
  const [popup, setPopup] = useState<'help' | 'exit' | MemberView | null>(null);
  const close = () => setPopup(null);
  const admin = (hostId ?? creatorId) === you;
  const count = members.length - Number(!settings.hostPlays);
  const canStart = count >= MIN_PLAYERS && count <= MAX_PLAYERS;
  const vote = settings.hostMode === 'vote';
  const roster = useRoster(members.map(m => m.id).join(','));
  return <main class="shell">
    <header class="bar row">
      <Tool icon="exit" label="Выйти из комнаты" onClick={() => setPopup('exit')}/>
      <h1>Лобби</h1><div class="grow"/><Brand/>
      <MotionButton compact/>
      <Tool icon="help" label="Как играть" onClick={() => setPopup('help')}/>
    </header>
    <div class="lobby">
      <Share code={view.code}/>
      <Settings client={client}/>
      <section class="roster stack">
        <div class="row"><h2>Участники <span class="muted number" key={members.length}>{members.length}</span></h2>
          {admin && <button class="small" disabled={busy || count >= MAX_PLAYERS} onClick={() => act({ type: 'addBot' })}>
            <Icon name="bot"/>Добавить бота
          </button>}
        </div>
        {vote && <div class="notice"><Icon name="vote"/>Выберите ведущего. При равенстве голосов решит жребий.</div>}
        <div class="memberList" ref={roster}>
          {members.map((m, i) => <div class="member flex" key={m.id} data-member={m.id}>
            <Avatar index={i}/>
            <div class="grow">
              <b>{m.name}{you === m.id && <span class="accent"> · Вы</span>}</b>
              <small>{m.isBot ? 'Бот' : [
                m.id === hostId ? 'Ведущий' : m.id === creatorId ? 'Создатель' : '',
                m.online ? 'В сети' : 'Нет связи',
              ].filter(Boolean).join(' · ')}</small>
            </div>
            {m.id === hostId && <span class="accent"><Icon name="crown"/></span>}
            {vote && !m.isBot && <button class="small" disabled={busy} aria-pressed={view.myHostVote === m.id}
              aria-label={'Выбрать ведущим ' + m.name} onClick={() => act({ type: 'voteHost', id: m.id })}>
              <Icon name="vote"/>{m.hostVotes}
            </button>}
            {admin && m.id !== you && <Tool icon={m.isBot ? 'minus' : 'menu'} disabled={busy}
              label={(m.isBot ? 'Убрать бота ' : 'Действия с игроком ') + m.name}
              onClick={() => m.isBot ? act({ type: 'kick', id: m.id }) : setPopup(m)}/>}
          </div>)}
        </div>
        <div class="dock stack">
          <small>{canStart ? 'Игроков — ' + count + ' · Мест в бункере — ' + seatsFor(count)
            : count > MAX_PLAYERS ? 'Максимум 16 игроков. Уберите одного участника.'
            : 'Для старта не хватает ' + (MIN_PLAYERS - count) + (count === 3 ? ' игрока' : ' игроков') + (settings.hostPlays ? '.' : ', кроме ведущего.')}</small>
          {admin ? <button class="primary full" disabled={busy || !canStart} onClick={() => act({ type: 'start' })}>
            <Icon name="play"/>Начать игру
          </button> : <div class="notice"><Icon name="clock"/>Ждём начала игры</div>}
        </div>
      </section>
    </div>
    {popup === 'help' && <Guide close={close}/>}
    {popup === 'exit' && <Leave client={client} close={close}/>}
    {popup && typeof popup === 'object' && <Modal title={popup.name} close={close}>
      <div class="stack">
        <button disabled={busy} onClick={() => { close(); void act({ type: 'transferHost', id: popup.id }); }}><Icon name="crown"/>Передать роль ведущего</button>
        <button class="danger" disabled={busy} onClick={() => { close(); void act({ type: 'kick', id: popup.id }); }}><Icon name="exit"/>Убрать из комнаты</button>
        <Alert text={client.error}/>
      </div>
    </Modal>}
  </main>;
}
