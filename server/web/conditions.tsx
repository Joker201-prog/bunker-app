import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Choice, Notice, Question } from '../../src/game/special/model';
import type { Connected } from './client';
import type { StageProps } from './stages';
import { Alert, Icon, Modal, type Close } from './ui';

// В отличие от обычного диалога сводка остаётся до явного подтверждения.
// showModal поднимает её и над открытым досье, и над экраном выбора цели.
export function Bulletin({ client, event }: { client: Connected; event: Notice }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);
  const count = client.view.unread ?? 1;
  useLayoutEffect(() => {
    const node = ref.current!;
    node.showModal();
    node.querySelector('h2')?.focus({ preventScroll: true });
    // Не засчитывать второе касание двойного тапа за чтение следующей сводки.
    const delay = setTimeout(() => setReady(true), 400);
    return () => {
      clearTimeout(delay);
      node.close();
    };
  }, []);
  const kind = event.kind === 'defense' ? 'Защита' : event.kind === 'outcome' ? 'Результат' : 'Особое условие';
  return (
    <dialog
      ref={ref}
      class={'bulletin ' + event.kind}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="signal-title"
      aria-describedby="signal-body"
      onCancel={e => e.preventDefault()}
    >
      <div class="bulletin-body">
        <header class="row">
          <span class="flex">
            <Icon name="radio" size={20} />
            Сигнал 7-Б
          </span>
          <span>Раунд {String(event.round).padStart(2, '0')}</span>
        </header>
        <section>
          <div class="beacon">
            <Icon name={event.kind === 'defense' ? 'secure' : 'special'} size={46} />
          </div>
          <div class="eyebrow">
            {kind} · {String(event.card).padStart(3, '0')}
          </div>
          <h2 id="signal-title" tabIndex={-1}>
            {event.title}
          </h2>
          <div class="transmission">
            <b>
              {event.name}
              {event.actor === client.view.you && ' (вы)'}
            </b>
            {event.target && (
              <>
                <Icon name="right" size={18} />
                <b>{event.target}</b>
              </>
            )}
          </div>
          <p id="signal-body">{event.detail}</p>
          {event.personal && (
            <div class="private-note">
              <small>Только вам</small>
              {event.personal}
            </div>
          )}
        </section>
        <footer>
          {client.reconnecting ? <p role="status">Восстанавливаем связь…</p> : <Alert text={client.error} />}
          <button
            class="primary full"
            disabled={!ready || client.busy}
            onClick={() => client.act({ type: 'readNotice', id: event.id })}
          >
            <Icon name="check" />
            Понятно{count > 1 && ' · далее ' + (count - 1)}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function Options({
  items,
  busy,
  submit,
  action,
}: {
  items: Choice[];
  busy: boolean;
  submit: (key: string) => void;
  action: string;
}) {
  const [group, chooseGroup] = useState('');
  const [selected, select] = useState('');
  const groups = [...new Set(items.map(c => c.group).filter((s): s is string => !!s))];
  const current = items.filter(o => !o.group || o.group === group);
  const one = items.length === 1;
  const value = one ? items[0].value : current.find(c => c.value === selected)?.value;
  return (
    <div class="stack special-options">
      {!!groups.length && !one && (
        <label class="field">
          Игрок
          <select
            value={group}
            onChange={e => {
              chooseGroup(e.currentTarget.value);
              select('');
            }}
          >
            <option value="">Выберите игрока</option>
            {groups.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {one && items[0].label !== 'Применить' && items[0].label !== action && (
        <b>
          {items[0].group && items[0].group + ' · '}
          {items[0].label}
        </b>
      )}
      {!one && !!current.length && (
        <div class="option-grid">
          {current.map(c => (
            <button key={c.value} aria-pressed={value === c.value} disabled={busy} onClick={() => select(c.value)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <button class="primary full" disabled={busy || !value} onClick={() => value && submit(value)}>
        <Icon name="special" />
        {action}
      </button>
    </div>
  );
}

export function SpecialCard({ game, client, close }: StageProps & { close: Close }) {
  const id = client.view.you;
  const card = game.players.find(p => p.id === id)?.cards.special;
  const offer = game.offer;
  if (!card || !offer) return null;
  return (
    <Modal title="Особое условие" close={close}>
      <div class="stack">
        <h2>{card.title}</h2>
        <p>{card.note}</p>
        <div class="notice turn">
          <Icon name="special" />
          <div>
            <b>{offer.status}</b>
            <small>{offer.rule}</small>
          </div>
        </div>
        {offer.choices.length > 0 && (
          <>
            <small>Один раз за партию. Карту увидят все. Раскрытие за столом остаётся отдельным ходом.</small>
            <Options
              items={offer.choices}
              busy={client.busy}
              action="Применить"
              submit={async choice => {
                if (
                  await client.act({
                    type: 'useSpecial',
                    gameId: game.id,
                    round: game.round,
                    cardId: card.id!,
                    choice,
                  })
                )
                  close();
              }}
            />
          </>
        )}
        <Alert text={client.error} />
      </div>
    </Modal>
  );
}

function Decision({ client, q }: { client: Connected; q: Question }) {
  const [pass, setPass] = useState(false);
  return (
    <section class="panel stack decision">
      <span class="eyebrow">{q.title}</span>
      <b>{q.prompt}</b>
      {q.choices.length ? (
        <Options
          items={q.choices}
          action="Подтвердить"
          busy={client.busy}
          submit={choice => client.act({ type: 'answerSpecial', id: q.id, choice })}
        />
      ) : (
        <>
          <small>{q.waitingFor} принимает решение. Таймер партии на паузе.</small>
          {q.hostCanPass &&
            (pass ? (
              <>
                <p>Применить резервный вариант без ответа игрока?</p>
                <div class="buttons">
                  <button onClick={() => setPass(false)}>Подождать</button>
                  <button disabled={client.busy} onClick={() => client.act({ type: 'passSpecial', id: q.id })}>
                    Продолжить
                  </button>
                </div>
              </>
            ) : (
              <button class="small" onClick={() => setPass(true)}>
                Пропустить ожидание
              </button>
            ))}
        </>
      )}
    </section>
  );
}

function Silence({ until, offset }: { until: number; offset: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <div class="notice turn">
      <Icon name="clock" />
      Минута тишины · {Math.max(0, Math.ceil((until - now - offset) / 1000))} с
    </div>
  );
}

export function SpecialBar({ game, client, open }: StageProps & { open: Close }) {
  if (game.question) return <Decision client={client} q={game.question} key={game.question.id} />;
  if (game.effects?.silenceUntil) return <Silence until={game.effects.silenceUntil} offset={client.offset} />;
  const offer = game.offer;
  if (!offer || game.stage === 'final') return null;
  return (
    <button class={'condition-bar full' + (offer.choices.length ? ' ready' : '')} onClick={open}>
      <Icon name="special" size={25} />
      <span class="grow">
        <small>Особое условие</small>
        <b>
          {offer.choices.length
            ? game.players.find(p => p.id === client.view.you)?.cards.special.title
            : offer.status}
        </b>
      </span>
      {offer.choices.length > 0 && <span class="accent">Разыграть</span>}
      <Icon name="right" size={16} />
    </button>
  );
}
