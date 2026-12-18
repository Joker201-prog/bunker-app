import { useState } from 'preact/hooks';
import { KIND_LABEL, KIND_ORDER } from '../../src/data/cards';
import { currentTurn, monthsText, playerById, revealableKinds } from '../../src/game/engine';
import type { CardKind, GameState, Player } from '../../src/game/types';
import { read, write, type Connected } from './client';
import { CardInfo, EventInfo, Shelter, world } from './library';
import { Alert, Avatar, Icon, Modal, type Close } from './ui';

export function WorldButton({ game, open }: { game: GameState; open: Close }) {
  const { catastrophe: e } = game;
  return <button class="world" onClick={open}>
    <img src={world(e)} alt="" />
    <span>
      <span class="eyebrow">Катастрофа</span>
      <strong>{e.title}</strong>
      <span>{monthsText(e.months)} · Сложность {e.difficulty}/3</span>
    </span>
    <Icon name="right" size={18}/>
  </button>;
}

export function WorldInfo({ game, close, shelter }: { game: GameState; close: Close; shelter: boolean }) {
  const [inside, setInside] = useState(shelter);
  return <Modal title={inside ? 'Убежище' : game.catastrophe.title} close={close} wide>
    <div class="buttons tabs">
      <button aria-pressed={!inside} onClick={() => setInside(false)}><Icon name="globe"/>Катастрофа</button>
      <button aria-pressed={inside} onClick={() => setInside(true)}><Icon name="house"/>Бункер</button>
    </div>
    {inside ? <><p>Мест в бункере — {game.seats}. Срок пребывания — {monthsText(game.catastrophe.months)}.</p><Shelter items={game.bunker}/></>
      : <EventInfo event={game.catastrophe}/>}
  </Modal>;
}

interface Notes {
  game: string;
  players: Record<string, string>;
}

function Note({ game, player }: { game: GameState; player: Player }) {
  const saved = read<Notes | null>('notes', null);
  const notes = saved?.game === game.id ? saved : { game: game.id, players: {} as Record<string, string> };
  const [text, setText] = useState(notes.players[player.id] || '');
  return <label class="field note">
    <span><Icon name="note" size={18}/> Личная заметка</span>
    <textarea rows={2} maxLength={500} placeholder="Что важно запомнить?" value={text} onInput={e => {
      const value = e.currentTarget.value;
      setText(value);
      notes.players[player.id] = value;
      write('notes', notes);
    }}/>
    <small>Видна только вам в этой вкладке.</small>
  </label>;
}

export type Inspect = (id: string) => void;
export function Dossier({ player: p, game, client, close }: {
  player: Player; game: GameState; client: Connected; close: Close;
}) {
  const mine = p.id === client.view.you;
  const turn = mine && currentTurn(game) === p.id;
  const choices = turn ? revealableKinds(game, p) : [];
  const [selected, select] = useState<CardKind | null>(null);
  const [showAll, setShowAll] = useState(false);
  const kinds = !mine || !turn || showAll ? KIND_ORDER : choices;
  return <Modal title={mine ? 'Мои карты' : 'Досье'} close={close} wide>
    <div class="flex profile">
      <Avatar photo={p.photo}/>
      <div><h3>{p.name}{mine && ' · Вы'}</h3>
        <small>{!p.alive ? 'За дверью' : 'Открыто ' + KIND_ORDER.filter(k => p.revealed[k]).length + ' из 9'}
          {p.shieldUsed && ' · Щит использован'}</small></div>
    </div>
    {turn && <div class="notice turn"><Icon name="cards"/>
      {game.round === 1 ? 'В первом раунде откройте профессию.' : 'Выберите одну карту, которую увидят все игроки.'}
    </div>}
    <div class="cardlist">
      {kinds.map(k => {
        const card = p.cards[k];
        const allowed = choices.includes(k);
        const chosen = selected === k;
        return <div key={k} class={'entry' + (chosen ? ' active' : '')}>
          <button class="face" disabled={!card.title} aria-expanded={chosen}
            onClick={() => select(chosen ? null : k)}>
            <Icon name={k}/>
            <span><small>{KIND_LABEL[k]}{p.revealed[k] && ' · Открыто'}</small>
              {card.title || 'Закрыто'}
            </span>
            <Icon name={p.revealed[k] ? 'eye' : allowed ? 'down' : 'lock'} size={17}/>
          </button>
          {chosen && <div><CardInfo card={card}/></div>}
          {allowed && (chosen || choices.length === 1) && <div>
            <button class="primary full" disabled={client.busy} onClick={async () => {
              if (await client.act({ type: 'reveal', kind: k })) close();
            }}><Icon name="eye"/>Открыть всем</button>
          </div>}
        </div>;
      })}
    </div>
    {turn && <button class="text full" onClick={() => setShowAll(!showAll)}>
      {showAll ? 'Только доступные для хода' : 'Посмотреть все карты'}
    </button>}
    {mine && game.effects?.extra[p.id]?.map((card,i)=><div key={i} class="notice"><Icon name="special"/>Дополнительно — {card.title}</div>)}
    {!mine && <Note game={game} player={p}/>}
    <Alert text={client.error}/>
  </Modal>;
}

export function Players({ game, you, inspect, history }: {
  game: GameState; you: string; inspect: Inspect; history: Close;
}) {
  const turn = currentTurn(game);
  return <section>
    <div class="row heading"><h2>Игроки</h2><button class="text" onClick={history}><Icon name="list" size={18}/>Журнал</button></div>
    <div class="players">
      {game.players.map(p => {
        const mine = p.id === you;
        const opened = KIND_ORDER.filter(k => p.revealed[k]).length;
        const latest = [...game.revealLog].reverse().find(r => r.playerId === p.id);
        const card = latest && p.cards[latest.kind];
        return <button key={p.id} class={'tile' + (turn === p.id ? ' current' : '') + (p.alive ? '' : ' out')}
          onClick={() => inspect(p.id)}>
          <span class="flex">
            <Avatar photo={p.photo}/>
            <span class="who">
              <b>{p.name}</b>
              <small>{!p.alive ? 'За дверью' : turn === p.id ? (mine ? 'Ваш ход' : 'Ходит') : mine ? 'Это вы'
                : game.hostId === p.id ? 'Ведущий' : p.isHuman ? 'Игрок' : 'Бот'}</small>
            </span>
          </span>
          <span class={'last' + (card ? ' known' : '')} key={card?.kind ?? 'lock'}><Icon name={card?.kind ?? 'lock'} size={16} />
            <span>{!p.alive ? 'Все карты открыты' : card?.title ?? 'Карты закрыты'}</span>
          </span>
          <span class="score">{KIND_ORDER.map((k, i) =>
            <i key={k} class={i < opened ? 'lit' : ''} />)}<small>{opened}/9</small>
          </span>
        </button>;
      })}
    </div>
  </section>;
}

export function History({ game, close }: { game: GameState; close: Close }) {
  return <Modal title="Журнал партии" close={close}>
    {!game.revealLog.length && <p>Здесь появятся открытые игроками карты.</p>}
    {Array.from({ length: game.round }, (_, i) => game.round - i).map(n => {
      const log = game.revealLog.filter(r => r.round === n);
      const result = game.results.find(r => r.round === n);
      const events = game.effects?.events.filter(x=>x.round===n) ?? [];
      if (!log.length && !events.length) return null;
      return <div class="history" key={n}>
        <h3>Раунд {n}</h3>
        {events.map(event => <div key={event.id} class="transcript">
          <b class="accent">{event.title}</b>
          <small>{event.name}{event.target && ' → ' + event.target}</small>
          <p>{event.detail}</p>{event.personal && <small class="mint">Только вам · {event.personal}</small>}
        </div>)}
        {log.map((r,i) => {
          const p = playerById(game, r.playerId);
          return <div class="flex item" key={i}>
            <Icon name={r.kind} size={19}/>
            <span><small>{p.name} · {KIND_LABEL[r.kind]}{r.auto ? ' · Автоматически' : ''}</small>{p.cards[r.kind].title || 'Скрыто'}</span>
          </div>;
        })}
        {result && <p class="accent">{result.eliminated.length
          ? 'За дверью — ' + result.eliminated.map(id => playerById(game, id).name).join(', ')
          : 'В этом раунде никто не выбыл.'}</p>}
      </div>;
    })}
  </Modal>;
}
