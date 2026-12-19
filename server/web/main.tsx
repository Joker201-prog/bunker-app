import { Bulletin } from './conditions';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { MAX_PLAYERS, MIN_PLAYERS, seatsFor } from '../../src/game/engine';
import { cleanName } from '../../src/game/room';
import { type Client, inviteCode, useClient } from './client';
import { Alert, Avatar, Brand, Confirm, Guide, Icon, Modal, Tool, type Close } from './ui';
import { Library } from './library';
import { Lobby } from './lobby';
import { Match } from './match';
import { Entrance, MotionButton } from './motion';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}
let installEvent: InstallEvent | null = null;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installEvent = event as InstallEvent;
});
window.addEventListener('appinstalled', () => { installEvent = null; });

function Install({ close, ready }: { close: Close; ready: boolean }) {
  const [available, setAvailable] = useState(!!installEvent);
  return <Modal title="Игра на устройстве" close={close}>
    <div class="notice"><Icon name={ready ? 'check' : 'info'}/>
      {ready ? 'Игра с ботами доступна без интернета.' : 'Для игры без интернета дождитесь сохранения файлов. Браузер должен поддерживать офлайн-режим.'}
    </div>
    <h3>На iPhone и iPad</h3>
    <p>В Safari коснитесь «Поделиться» и выберите «На экран Домой».</p>
    <h3>На Android и компьютере</h3>
    <p>Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран».</p>
    {available && <button class="primary full" onClick={() => {
      void installEvent?.prompt();
      installEvent = null;
      setAvailable(false);
    }}><Icon name="plus"/>Установить игру</button>}
  </Modal>;
}

function PlayerName({ client }: { client: Client }) {
  return <label class="identity">
    <Avatar/>
    <span><span class="eyebrow">Ваше имя</span>
      <input type="text" maxLength={16} autoComplete="nickname" placeholder="Игрок" aria-label="Ваше имя"
        value={client.name} onInput={e => client.changeName(e.currentTarget.value)} />
    </span>
    <Icon name="edit" size={18} />
  </label>;
}

type Screen = 'solo' | 'join' | 'help' | 'library' | 'install' | null;

function Start({ mode, client, code, close }: {
  mode: 'solo' | 'join'; client: Client; code?: string; close: Close;
}) {
  const [count, setCount] = useState(8);
  const [number, setNumber] = useState(code ?? '');
  const bots = mode === 'solo';
  const locked = client.busy || (!bots && number.length !== 4);
  return <Modal title={bots ? 'Игра с ботами' : 'Войти по коду'} close={close}>
    <form class="stack" onSubmit={e => {
      e.preventDefault();
      if (!locked) void client.enter(mode, cleanName(client.name) || 'Игрок', number, count);
    }}>
      <PlayerName client={client}/>
      {bots ? <>
        <div class="row"><label for="players">Игроков вместе с вами</label><b class="number" key={count}>{count}</b></div>
        <div class="stepper">
          <Tool icon="minus" label="Меньше игроков" onClick={() => setCount(count - 1)} disabled={count === MIN_PLAYERS}/>
          <input type="range" id="players" min={MIN_PLAYERS} max={MAX_PLAYERS} value={count} onInput={e => setCount(e.currentTarget.valueAsNumber)}/>
          <Tool icon="plus" label="Больше игроков" onClick={() => setCount(count + 1)} disabled={count === MAX_PLAYERS}/>
        </div>
        <div class="notice"><Icon name="seat" />Мест в убежище — {seatsFor(count)}. Вы будете ведущим и участником.</div>
      </> : <>
        <label class="field">Код комнаты
          <input class="roomNumber" value={number} inputMode="numeric" placeholder="0000" required pattern="[0-9]{4}"
            onInput={e => { const t = e.currentTarget; setNumber(t.value = t.value.replace(/\D/g, '').slice(0, 4)); }} />
        </label>
        <small>Введите четыре цифры из приглашения. Для входа подойдёт и код из Android-приложения в режиме «Через интернет».</small>
      </>}
      <Alert text={client.error}/>
      <button class="primary full" type="submit" disabled={locked} aria-busy={client.busy}>
        <Icon name={bots ? 'play' : 'enter'}/>{client.busy ? 'Подключаемся…' : bots ? 'Начать игру' : 'Войти в комнату'}
      </button>
    </form>
  </Modal>;
}

function Home({ client, ready }: { client: Client; ready: boolean }) {
  const [code, setCode] = useState(() => new URL(location.href).searchParams.has('code') ? inviteCode : undefined);
  const [screen, setScreen] = useState<Screen>(code ? 'join' : null);
  const close = () => {
    if (client.busy) return;
    if (code) history.replaceState(null, '', '/play');
    setCode(undefined);
    setScreen(null);
    client.setError('');
  };
  return <main class="home">
    <header class="homeTop row">
      <a class="text" href="/" aria-label="Об игре на сайте"><Brand/></a>
      <div class="homeTools">
        <button class="text install" onClick={() => setScreen('install')}><Icon name="plus" size={18}/>На главный экран</button>
        <MotionButton compact/>
      </div>
    </header>
    <section class="homeGrid">
      <div class="art">
        <Entrance invited={!!code}/>
        <div class="artTitle">
          <div class="eyebrow"><Icon name="radio" size={19}/> Сигнал 7-Б</div>
          <h1><img src="/ubezhishe.svg" width="356" height="62" alt="Убежище" /></h1>
          <p>Мест хватит лишь половине группы. Убедите остальных, что вы им нужны.</p>
        </div>
      </div>
      <div class="command">
        <div class="row menuTitle"><h2>Начать игру</h2><span class="meta"><Icon name="people" size={18}/>4–16</span></div>
        <PlayerName client={client}/>
        {!screen && <Alert text={client.error}/>}
        <button class="primary full create" disabled={client.busy} aria-busy={client.busy}
          onClick={() => client.enter('create', cleanName(client.name) || 'Игрок')}>
          <Icon name="plus"/>{client.busy ? 'Создаём комнату…' : 'Создать комнату'}<Icon name="right" />
        </button>
        <div class="buttons">
          <button disabled={client.busy} onClick={() => setScreen('join')}><Icon name="enter"/>Войти по коду</button>
          <button disabled={client.busy} onClick={() => setScreen('solo')}><Icon name="bot"/>С ботами</button>
        </div>
        <button disabled={client.busy} onClick={() => location.assign('/minecraft.html')}>
          <Icon name="map"/>Minecraft · с ботами<Icon name="right"/>
        </button>
        <div class="buttons moreLinks">
          <button class="text" onClick={() => setScreen('library')}><Icon name="archive" size={18}/>Картотека</button>
          <button class="text" onClick={() => setScreen('help')}><Icon name="book" size={18}/>Как играть</button>
        </div>
      </div>
    </section>
    {screen === 'help' && <Guide close={close}/>}
    {screen === 'library' && <Library close={close}/>}
    {screen === 'install' && <Install close={close} ready={ready}/>}
    {(screen === 'join' || screen === 'solo') && <Start mode={screen} client={client} code={code} close={close}/>}
  </main>;
}

function App() {
  const client = useClient();
  const [ready, setReady] = useState(false);
  const { view, session, reconnecting, error } = client;
  const [invited, setInvited] = useState(inviteCode);
  const dismissInvite = () => {
    history.replaceState(null, '', '/play');
    setInvited(undefined);
  };
  useEffect(() => {
    if (invited && session?.code === invited) dismissInvite();
  }, [session, invited]);
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/play-sw.js', { scope: '/play' })
        .then(() => navigator.serviceWorker.ready).then(() => setReady(true)).catch(() => {});
    }
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view?.game?.id, view?.game?.stage, view?.code]);
  if (!view && !session) return <Home client={client} ready={ready}/>;
  if (!view) return <main class="loading">
    <Brand/>
    <p>{reconnecting ? 'Восстанавливаем связь с сервером…' : 'Входим в комнату ' + session?.code + '…'}</p>
    <button onClick={() => reconnecting ? client.disconnect() : client.act({ type: 'leave' })}>Вернуться в меню</button>
    <Alert text={error}/>
  </main>;
  return <>
    {invited && location.search && view.code !== invited && <Confirm
      title={'Приглашение в комнату ' + invited}
      detail={client.local ? 'Если перейти к приглашению, текущая игра с ботами завершится.'
        : 'Сначала придётся выйти из комнаты ' + view.code + '. Вернуться в начатую партию не получится.'}
      label="Перейти" busy={client.busy} close={dismissInvite}
      submit={async () => {
        if (!await client.act({ type: 'leave' })) dismissInvite();
      }}/>}
    {reconnecting && <div class="reconnect" role="status">Нет связи с сервером. Переподключаемся…</div>}
    {error && <button class="toast error" role="alert" onClick={() => client.setError('')}>{error}<Icon name="close"/></button>}
    {view.game
      ? <Match client={{ ...client, view }} game={view.game} key={view.game.id + view.game.stage + view.game.round + (view.game.effects?.repeat ? '-repeat' : '')} />
      : <Lobby client={{ ...client, view }} />}
    {view.notice && <Bulletin key={view.notice.id} client={{...client,view}} event={view.notice}/>}
  </>;
}

render(<App/>, document.getElementById('app')!);
