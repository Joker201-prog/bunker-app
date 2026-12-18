import { eligible } from '../../src/game/special/ballot';
import { candidate, silence } from '../../src/game/special/model';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { KIND_LABEL, KIND_ORDER } from '../../src/data/cards';
import { secondsLeft } from '../../src/game/actions';
import { alivePlayers, playerById } from '../../src/game/engine';
import type { GameState } from '../../src/game/types';
import type { Connected } from './client';
import type { Inspect } from './dossier';
import { Tags } from './library';
import { Avatar, Icon } from './ui';

export type StageProps = { game: GameState; client: Connected };

export function Timer({ game, client }: StageProps) {
  const [now, setNow] = useState(Date.now);
  const running = game.discussionEndsAt !== null || game.votingEndsAt !== null;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  if (game.question || game.effects?.silenceUntil) return null;
  const duration = game.stage === 'discussion' ? game.discussionSeconds : game.votingSeconds;
  const deadline = game.stage === 'discussion' ? game.discussionEndsAt : game.votingEndsAt;
  const time = secondsLeft(game, now + client.offset) ?? duration;
  const digits = (n: number) => String(n).padStart(2, '0');
  return <div class="row timer">
    <span key={deadline ?? 'idle'} class={'flex' + (running ? time <= 10 ? ' red' : ' accent' : '')}>
      <svg width="25" height="25" viewBox="0 0 26 26" aria-hidden="true" class="dial">
        <circle cx="13" cy="13" r="10" opacity=".25"/>
        <circle cx="13" cy="13" r="10" pathLength={100} stroke-dasharray="100"
          stroke-dashoffset={100 * (1 - Math.min(1, time / Math.max(1, duration)))}/>
      </svg>
      {digits(Math.floor(time / 60))}:{digits(time % 60)}
    </span>
    {client.view.you === game.hostId ?
      <button class="small" disabled={client.busy} onClick={() => client.act(running
        ? { type: 'extend', seconds: 15 } : { type: 'startTimer' })}>
        <Icon name={running ? 'plus' : 'play'} size={17}/>{running ? '15 с' : 'Запустить таймер'}
      </button>
      : <small>{running ? 'До конца этапа' : 'Таймер не запущен'}</small>}
  </div>;
}

export function Chat({ game, client }: StageProps) {
  const { view: { you, members }, busy, act } = client;
  const [draft, setDraft] = useState('');
  const firstNew = useRef(game.nextMessageId);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const muted = silence(game,you,Date.now()+client.offset);
  const allowed = game.hostId === you || game.players.some(p => p.id === you && p.alive);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [game.nextMessageId]);
  return <section class="chat panel">
    <div class="messages" role="log" aria-label="Чат" ref={log} onScroll={e => {
      const el = e.currentTarget;
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    }}>
      {game.chat.map(msg => {
        const fresh = msg.id >= firstNew.current ? ' fresh' : '';
        if (msg.authorId === null) return <div class={'system' + fresh} key={msg.id}>{msg.text}</div>;
        const player = game.players.find(p => p.id === msg.authorId);
        const author = player?.name ?? members.find(m => m.id === msg.authorId)?.name ?? 'Ведущий';
        return <div class={'message' + (msg.authorId === you ? ' mine' : '') + fresh} key={msg.id}>
          <b>{msg.authorId === you ? 'Вы' : author}</b>{msg.text}
        </div>;
      })}
    </div>
    {muted ? <p>{muted}</p> : allowed ? <form class="flex" onSubmit={async e => {
      e.preventDefault();
      if (!draft.trim() || busy) return;
      follow.current = true;
      const text = draft;
      if (await act({ type: 'chat', text })) setDraft(value => value === text ? '' : value);
    }}>
      <input type="text" value={draft} aria-label="Сообщение" placeholder="Написать сообщение…" maxLength={200}
        onInput={e => setDraft(e.currentTarget.value)}/>
      <button class="primary" type="submit" aria-label="Отправить" disabled={busy || !draft.trim()}><Icon name="send"/></button>
    </form> : <p>Вы можете читать обсуждение.</p>}
  </section>;
}

export function Ballot({ game, client, selected, select, inspect }: StageProps & {
  selected: string; select: (id: string) => void; inspect: Inspect;
}) {
  const you = client.view.you;
  const voters = alivePlayers(game);
  const people = voters.filter(p => p.isHuman && eligible(game,p.id));
  const canVote = people.some(p => p.id === you);
  const cast = game.votes[you];
  const voted = people.filter(p => game.votes[p.id]).length;
  return <section class="vote">
    <h2>Кто останется за дверью?</h2>
    <p>{!canVote ? 'Вы наблюдаете за голосованием.' : cast
      ? 'Ваш голос принят. До подсчёта его можно изменить.'
      : 'Выберите игрока и подтвердите свой голос. Последний голос запускает подсчёт.'}</p>
    <div class="row count"><small>Проголосовали</small><b key={voted}>{voted} из {people.length}</b></div>
    <div class="voted" aria-hidden="true"><i style={{ transform: 'scaleX(' + voted / Math.max(1, people.length) + ')' }}/></div>
    <div class="ballot">
      {voters.filter(p => candidate(game,you,p.id)).map(p => {
        const picked = selected === p.id;
        const cards = KIND_ORDER.filter(k => p.revealed[k]);
        return <article class={'candidate panel' + (picked ? ' picked' : '')} key={p.id}>
          <button class="choice" onClick={() => canVote ? select(picked ? '' : p.id) : inspect(p.id)}
            aria-pressed={picked} aria-label={(canVote ? 'Выбрать ' : 'Досье ') + p.name}>
            <span class="flex">
              <Avatar photo={p.photo}/>
              <span class="grow"><b>{p.name}</b>
                <small>{cast === p.id ? 'Ваш голос' : 'Открыто ' + cards.length + ' из 9'}</small>
              </span>
              {canVote && <span class="radio"/>}
            </span>
            {(picked ? cards : cards.slice(0, 1)).map(k =>
              <span class="trait" key={k}><Icon name={k} size={17}/><span>
                {picked && <small>{KIND_LABEL[k]}</small>}{p.cards[k].title}
              </span></span>)}
          </button>
          {canVote && <button class="text" onClick={() => inspect(p.id)}><Icon name="dossier" size={17}/>Досье</button>}
        </article>;
      })}
    </div>
  </section>;
}

export function Result({ game, inspect }: { game: GameState; inspect: Inspect }) {
  const result = game.results[game.results.length - 1];
  const maxVotes = Math.max(1, ...Object.values(result.tally));
  const names = (ids: string[]) => ids.map(id => playerById(game, id).name).join(', ');
  return <section class="report stack">
    <div>
      <span class="eyebrow">Итоги раунда {game.round}</span>
      <h2>{result.eliminated.length ? 'За дверью — ' + names(result.eliminated) : 'Все остаются в игре'}</h2>
    </div>
    {result.openVotes && <div class="stack panel"><h3>Открытое голосование</h3>
      {Object.entries(result.openVotes).map(([id,t])=><p key={id}>{names([id])} → {names([t])}</p>)}</div>}
    {result.hadBallot ?? (result.eliminated.length > 0) ? <>
      {result.tieBroken && <div class="notice">При равном числе голосов решал жребий.</div>}
      {result.shieldBlocked.length > 0 && <div class="notice"><Icon name="secure"/>«Страховка» отложила изгнание на один раунд. В игре остаётся {names(result.shieldBlocked)}.</div>}
      <div class="row"><small>Игрок</small><small>Голосов против</small></div>
      <div class="memberList">
        {Object.entries(result.tally).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
          const p = playerById(game, id);
          return <button class="member flex" key={id} onClick={() => inspect(id)}>
            <Avatar photo={p.photo}/>
            <span class={'grow' + (!p.alive ? ' red' : '')}>{p.name}{!p.alive && ' · За дверью'}
              <span class="tally" aria-hidden="true"><i style={{ width: (100 * n / maxVotes) + '%' }}/></span>
            </span>
            <b>{n}</b>
          </button>;
        })}
      </div>
    </> : <p>В этом раунде голосования не было.</p>}
  </section>;
}

export function Final({ game, client, inspect }: StageProps & { inspect: Inspect }) {
  const f = game.final!;
  const inside = f.survivors.includes(client.view.you);
  return <section class="report stack">
    <img class="scene" src={f.verdict === 'fall' ? '/world5.webp' : '/dawn.webp'} alt=""/>
    <div><span class="eyebrow">Итог партии</span>
      <h2>{f.verdict === 'fall' ? 'Бункер не выстоял' : f.verdict === 'thrive' ? 'Новое начало' : 'Шанс на жизнь'}</h2>
      <p>{f.headline}</p>
    </div>
    {game.players.some(p => p.id === client.view.you) && <div class="notice">
      <Icon name={inside ? 'house' : 'exit'}/>{inside ? 'Вы попали в убежище.' : 'Вы остались за дверью.'}
    </div>}
    <h3>Кто попал в бункер</h3>
    <div class="survivors">
      {alivePlayers(game).map(p => <button class="small" key={p.id} onClick={() => inspect(p.id)}>
        <Avatar photo={p.photo}/>{p.name}
      </button>)}
    </div>
    {f.covered.length > 0 && <div><h3>Что помогло</h3><Tags items={f.covered}/></div>}
    {f.missing.length > 0 && <div><h3>Чего не хватило</h3><Tags items={f.missing}/></div>}
    <div class="panel">{f.lines.map((text, i) => <p key={i}>{text}</p>)}</div>
  </section>;
}
