import { eligible } from '../../src/game/special/ballot';
import { candidate } from '../../src/game/special/model';
import { SpecialBar, SpecialCard } from './conditions';
import { useState } from 'preact/hooks';
import {
  alivePlayers, currentTurn, eliminationsThisRound, isLastRound, pendingReveals, playerById,
} from '../../src/game/engine';
import { Dossier, History, Players, WorldButton, WorldInfo } from './dossier';
import { Library } from './library';
import { Leave } from './lobby';
import { Ballot, Chat, Final, Result, Timer, type StageProps } from './stages';
import { Brand, Confirm, Guide, Icon, Modal, Tool } from './ui';
import { MotionButton } from './motion';

type Popup = 'special' | 'world' | 'bunker' | 'history' | 'players' | 'exit' | 'menu' | 'help' | 'library'
  | 'advance' | 'lobby' | 'transfer' | { player: string } | { skip: string } | null;

export function Match({ game: g, client }: StageProps) {
  const { view: { you, members, code }, act, busy, local } = client;
  const host = g.hostId === you;
  const me = g.players.find(p => p.id === you);
  const turn = currentTurn(g);
  const myTurn = turn === you;
  const alive = alivePlayers(g);
  const excluded = eliminationsThisRound(g);
  const [popup, open] = useState<Popup>(null);
  const [selected, select] = useState(g.votes[you] ?? '');
  const close = () => open(null);
  const inspect = (player: string) => open({ player });
  const props = { client, game: g };
  const table = g.stage === 'table';
  const talk = g.stage === 'discussion';
  const vote = g.stage === 'voting';
  const final = g.stage === 'final';
  const canCast = vote && eligible(g,you);
  const locked = !!g.question || !!g.effects?.silenceUntil;
  const awaitingVotes = vote && alive.some(p => p.isHuman && eligible(g,p.id) && !g.votes[p.id]);
  const pending = table && pendingReveals(g).length > 0;
  const advance = () => {
    if (pending || awaitingVotes) open('advance');
    else void act({ type: 'advance' });
  };
  const advanceText = table ? 'К обсуждению' : talk ? (excluded ? 'К голосованию' : 'Итоги раунда')
    : vote ? 'Подсчитать голоса' : isLastRound(g) ? 'Узнать исход' : 'Следующий раунд';
  const players = <Players game={g} you={you} inspect={inspect} history={() => open('history')}/>;
  const activeTab = table ? 0 : talk ? 1 : vote ? 2 : 3;
  return <main class={'shell ' + g.stage}>
    <header class="bar row">
      <Tool icon="exit" label="Выйти из игры" onClick={() => open('exit')}/>
      <div class="round">
        <h1>{final ? 'Финал' : <>Раунд {String(g.round).padStart(2, '0')} <small>/ 0{g.totalRounds}</small></>}</h1>
        <div class="progress">{g.elimsPerRound.map((_, i) => <i key={i} class={i < g.round ? 'lit' : ''}/>)}</div>
      </div>
      <div class="grow"/><Brand/>
      {me && <Tool icon="cards" label="Мои карты" onClick={() => inspect(you)}/>}
      {!table && <Tool icon="people" label="Все игроки" onClick={() => open('players')}/>}
      <Tool icon="menu" label="Меню игры" onClick={() => open('menu')}/>
    </header>
    <div class="track">
      {['Стол', 'Обсуждение', 'Голосование', final ? 'Финал' : 'Итоги'].map((label, i) =>
        <span key={i} class={i === activeTab ? 'active' : i < activeTab ? 'done' : ''}>{label}</span>)}
    </div>
    <div class="gameGrid">
      <aside class="stack">
        <WorldButton game={g} open={() => open('world')}/>
        <button class="row seats" onClick={() => open('bunker')}>
          <span class="flex"><Icon name="seat" size={19}/>Мест {g.seats}
            <span class="slots">{Array.from({ length: g.seats }, (_, i) => <i key={i}/>)}</span>
          </span>
          <span>В игре <b>{alive.length}</b></span>
        </button>
        <SpecialBar {...props} open={()=>open('special')}/>
        <div class="desktopOnly stack">
          <button class="bunker panel" onClick={() => open('bunker')}>
            <span class="row"><b>Внутри бункера</b><Icon name="right" size={17}/></span>
            {g.bunker.map(item => <span class="flex" key={item.title}>
              <Icon name={item.bonus > 0 ? 'check' : 'warn'} size={16}/>{item.title}
            </span>)}
          </button>
          <div class="row">
            <small>{local ? 'С ботами' : 'Комната ' + code}</small>
            <small>{host ? 'Вы ведущий' : 'Ведущий — ' + members.find(m => m.id === g.hostId)?.name}</small>
          </div>
          {!table && <button class="full" onClick={() => open('history')}><Icon name="list"/>Журнал партии</button>}
        </div>
      </aside>
      <div class="stage">
        {table && <>
          <div class={'notice' + (myTurn ? ' turn' : '')} role="status" key={turn ?? 'done'}>
            <Icon name={myTurn ? 'cards' : turn ? 'clock' : 'check'}/>
            <span class="grow">
              <b>{myTurn ? 'Ваш ход' : turn ? 'Ходит ' + playerById(g, turn).name : 'Все раскрыли карты'}</b>
              <small>{myTurn ? (g.round === 1 ? 'Откройте профессию' : 'Выберите одну карту')
                : turn ? 'Открыто в раунде ' + g.turnIndex + ' из ' + g.turnOrder.length
                : host ? 'Можно начинать обсуждение' : 'Ждём ведущего'}</small>
            </span>
            {host && turn && !myTurn && playerById(g, turn).isHuman && <button class="small" onClick={() => open({ skip: turn })}>Пропустить</button>}
          </div>
          {players}
        </>}
        {(talk || vote) && <Timer {...props}/>}
        {talk && <>
          <h2>Обсуждение</h2>
          <p>{excluded ? 'После обсуждения за дверью останется ' + excluded + (excluded === 1 ? ' игрок.' : ' игрока.')
            : 'В этом раунде никто не выбывает.'}</p>
          <Chat {...props}/>
        </>}
        {vote && <Ballot {...props} selected={selected} select={select} inspect={inspect}/>}
        {g.stage === 'result' && <Result game={g} inspect={inspect}/>}
        {final && <Final {...props} inspect={inspect}/>}
        <div class="dock stack">
          {myTurn && !locked && <button class="primary full" disabled={busy} onClick={() => inspect(you)}>
            <Icon name="cards"/>Выбрать карту<Icon name="right"/>
          </button>}
          {canCast && <button class="danger full" disabled={busy || locked || !candidate(g,you,selected) || selected === g.votes[you]}
            onClick={() => act({ type: 'vote', target: selected })}>
            <Icon name={selected && selected === g.votes[you] ? 'check' : 'vote'}/>
            <span key={selected + g.votes[you]}>{!selected ? 'Выберите игрока' : selected === g.votes[you] ? 'Голос принят'
              : 'Против игрока «' + playerById(g, selected).name + '»'}</span>
          </button>}
          {host && !final && !myTurn && <button class={canCast ? 'text full' : 'primary full'} disabled={busy || locked} onClick={advance}>
            <Icon name={vote ? 'report' : 'next'}/>{advanceText}
          </button>}
          {!host && !final && !myTurn && !(canCast) && <div class="row">
            <small>Ведущий — {members.find(m => m.id === g.hostId)?.name}</small>
            <button class="small" onClick={() => me ? inspect(you) : open('players')}>
              {me ? 'Мои карты' : 'Досье игроков'}
            </button>
          </div>}
          {final && (local ? <div class="buttons">
            <button onClick={() => act({ type: 'leave' })}>В меню</button>
            <button class="primary" onClick={() => client.replay()}><Icon name="refresh"/>Ещё раз</button>
          </div> : host ? <button class="primary full" onClick={() => act({ type: 'toLobby' })}>Вернуть всех в лобби</button>
            : <button class="full" onClick={() => open('exit')}>Выйти из комнаты</button>)}
        </div>
      </div>
    </div>
    {popup === 'special' && <SpecialCard {...props} close={close}/>}
    {popup === 'menu' && <Modal title={local ? 'Игра с ботами' : 'Комната ' + code} close={close}>
      <div class="stack menu">
        <small>{host ? 'Вы ведущий' : 'Ведущий — ' + members.find(m => m.id === g.hostId)?.name}</small>
        {host && myTurn && <button onClick={advance}><Icon name="next"/>Перейти к обсуждению</button>}
        {host && members.some(m => !m.isBot && m.id !== you) && <button onClick={() => open('transfer')}><Icon name="crown"/>Передать роль ведущего</button>}
        <button onClick={() => open('players')}><Icon name="people"/>Досье игроков</button>
        <button onClick={() => open('history')}><Icon name="list"/>Журнал партии</button>
        <button onClick={() => open('library')}><Icon name="archive"/>Картотека</button>
        <button onClick={() => open('help')}><Icon name="book"/>Как играть</button>
        <MotionButton/>
        {host && !local && <button onClick={() => open('lobby')}><Icon name="home"/>Вернуть всех в лобби</button>}
        <button class="red" onClick={() => open('exit')}><Icon name="exit"/>Выйти из игры</button>
      </div>
    </Modal>}
    {popup === 'transfer' && <Modal title="Передать роль ведущего" close={close}>
      <div class="stack">{members.filter(m => m.id !== you && !m.isBot).map(m =>
        <button key={m.id} disabled={busy} onClick={() => { close(); void act({ type: 'transferHost', id: m.id }); }}>
          {m.name}{!m.online && ' · Нет связи'}
        </button>)}</div>
    </Modal>}
    {popup === 'help' && <Guide close={close}/>}
    {popup === 'library' && <Library close={close}/>}
    {popup === 'exit' && <Leave client={client} close={close}/>}
    {popup === 'history' && <History game={g} close={close}/>}
    {popup === 'players' && <Modal title="За столом" close={close} wide>{players}</Modal>}
    {(popup === 'world' || popup === 'bunker') && <WorldInfo game={g} shelter={popup === 'bunker'} close={close}/>}
    {popup && typeof popup === 'object' && 'player' in popup &&
      <Dossier {...props} player={playerById(g, popup.player)} close={close}/>}
    {popup && typeof popup === 'object' && 'skip' in popup && turn === popup.skip &&
      <Confirm title="Пропустить ход?" detail={'За игрока «' + playerById(g, turn).name + '» автоматически откроется одна карта.'}
        label="Пропустить" close={close} busy={busy} submit={() => { close(); void act({ type: 'skipTurn' }); }}/>}
    {popup === 'advance' && <Confirm title={advanceText + '?'} label="Продолжить" close={close} busy={busy}
      detail={table ? 'За тех, кто ещё не сделал ход, карты будут открыты автоматически.' : 'Ещё не все проголосовали. Учтутся только полученные голоса и выбор ботов.'}
      submit={() => { close(); void act({ type: 'advance' }); }}/>}
    {popup === 'lobby' && <Confirm title="Вернуть всех в лобби?" danger busy={busy}
      detail="Текущая партия завершится для всех участников." label="В лобби" close={close}
      submit={() => { close(); void act({ type: 'toLobby' }); }}/>}
  </main>;
}
