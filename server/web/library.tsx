import { windows } from '../../src/game/special/choices';
import { useMemo, useState } from 'preact/hooks';
import {
  BAGGAGE, BIOLOGY_FEMALE, BIOLOGY_MALE, BUNKER_CARDS, CARD_TEXT, CATASTROPHES, CHARACTERS,
  EVENT_GROUP_ORDER, FACTS, HEALTH, HOBBIES, KIND_LABEL, KIND_ORDER, PHOBIAS, PROFESSIONS,
  SPECIALS, TAG_LABEL,
} from '../../src/data/cards';
import { splitDescription, usefulness } from '../../src/data/description';
import { monthsText } from '../../src/game/engine';
import type { BunkerCard, Card, Catastrophe, Tag } from '../../src/game/types';
import { Icon, Modal, type Close } from './ui';

export const world = (event: Catastrophe) => '/world' + Math.max(0, EVENT_GROUP_ORDER.indexOf(event.group)) + '.webp';

export function Tags({ items }: { items: Tag[] }) {
  if (!items.length) return null;
  return <div class="tags">{items.map(t => <span key={t}>{TAG_LABEL[t]}</span>)}</div>;
}

export function CardInfo({ card }: { card: Card }) {
  const text = (card.id && CARD_TEXT[card.id]) || card.note || '';
  return <>
    {splitDescription(text).map((part, i) => <p key={i}>
      {part.label && <b class="partLabel">{part.label}</b>}{part.text}
    </p>)}
    {card.note && card.note !== text && <p class="accent">{card.note}</p>}
    {card.kind === 'special' && <small class="mint">{windows[Number(card.id?.split('_')[1])] ?? 'Сыграйте карту один раз со второго раунда. Раскрытие и применение — отдельные действия.'}</small>}
    {card.kind !== 'special' && <small class="utility">Полезность {usefulness(card)} из 5</small>}
    <Tags items={card.tags} />
  </>;
}

export function Shelter({ items }: { items: BunkerCard[] }) {
  return <div class="shelter">
    <img class="scene" src="/inside.webp" alt="Бункер" />
    {items.map(b => <div class="item" key={b.title}>
      <b class={b.bonus < 0 ? 'red' : 'mint'}>{b.title}</b>
      <p>{b.text}</p>
      <Tags items={b.tags}/>
    </div>)}
  </div>;
}

export function EventInfo({ event: e }: { event: Catastrophe }) {
  return <div class="eventText">
    <img class="scene" src={world(e)} alt="" />
    <div class="row"><span class="accent">{e.group}</span><small>Сложность {e.difficulty}/3</small></div>
    <p>{e.text}</p>
    <h3>В убежище на {monthsText(e.months)}</h3>
    <p>{e.monthsReason}</p>
    <h3>Что снаружи</h3>
    <p>{e.outside}</p>
    <p>Население до катастрофы — {e.population}. Выжили {e.survivors} ({e.survivorsPercent}%).</p>
    <ul>{e.problems.map(problem => <li key={problem}>{problem}</li>)}</ul>
    <h3>Необходимо для выживания</h3>
    <Tags items={e.needs}/>
    {e.valued.length > 0 && <><h3>Особенно ценно</h3><Tags items={e.valued}/></>}
    {e.useless.length > 0 && <><h3>Мало пользы</h3><Tags items={e.useless}/></>}
  </div>;
}

const cards = [
  ...PROFESSIONS, ...BIOLOGY_MALE, ...BIOLOGY_FEMALE, ...HEALTH, ...PHOBIAS,
  ...CHARACTERS, ...HOBBIES, ...FACTS, ...BAGGAGE, ...SPECIALS,
];
const all = [...cards, ...CATASTROPHES, ...BUNKER_CARDS];
const normalize = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim();
const pageSize = 30;

export function Library({ close }: { close: Close }) {
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const hits = useMemo(() => {
    const query = normalize(q);
    return all.filter(item => {
      const family = 'group' in item ? 'world' : 'bonus' in item ? 'shelter' : item.kind;
      return (group === 'all' || group === family || (family === 'world' && 'group' in item && item.group === group))
        && normalize(item.title).includes(query);
    });
  }, [q, group]);
  return <Modal title="Картотека" close={close} wide>
    <div class="filters">
      <label class="search"><Icon name="search"/>
        <input type="search" aria-label="Поиск по названию" placeholder="Поиск по названию" value={q}
          onInput={e => { setQ(e.currentTarget.value); setLimit(pageSize); }}/>
      </label>
      <select aria-label="Категория" value={group} onChange={e => { setGroup(e.currentTarget.value); setLimit(pageSize); }}>
        <option value="all">Все категории</option>
        <optgroup label="Карты персонажей">{KIND_ORDER.map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</optgroup>
        <option value="world">Все катастрофы</option>
        <optgroup label="Катастрофы">{EVENT_GROUP_ORDER.map(g => <option key={g} value={g}>{g}</option>)}</optgroup>
        <option value="shelter">Бункер</option>
      </select>
    </div>
    <div class="row count"><small>Найдено {hits.length} из {all.length}</small>
      {(group !== 'all' || q) && <button class="text" onClick={() => { setQ(''); setGroup('all'); setLimit(pageSize); }}>Сбросить</button>}
    </div>
    {hits.slice(0, limit).map(item => {
      const event = 'group' in item;
      const inBunker = 'bonus' in item;
      return <details class="entry" key={'id' in item ? item.id : item.title}>
        <summary><Icon name={event ? 'globe' : inBunker ? 'house' : item.kind}/>
          <span><small>{event ? item.group : inBunker ? 'Бункер' : KIND_LABEL[item.kind]}</small>{item.title}</span>
          <Icon name="down" size={17}/>
        </summary>
        <div>{event ? <EventInfo event={item}/> : inBunker ? <><p>{item.text}</p><Tags items={item.tags}/></> : <CardInfo card={item}/>}</div>
      </details>;
    })}
    {!hits.length && <p>Ничего не найдено. Попробуйте другое название или категорию.</p>}
    {limit < hits.length && <button class="full more" onClick={() => setLimit(limit + pageSize)}>Показать ещё</button>}
  </Modal>;
}
