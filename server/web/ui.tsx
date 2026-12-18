import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

export type Close = () => void;

export function Icon({ name, size = 21 }: { name: string; size?: number }) {
  return <svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <use href={'/icons.svg#' + name} />
  </svg>;
}

export function Tool({ icon, label, onClick, disabled }: {
  icon: string; label: string; onClick: Close; disabled?: boolean;
}) {
  return <button type="button" class="tool" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
    <Icon name={icon} />
  </button>;
}

export function Modal({ title, close, children, wide = false }: {
  title: string; close: Close; children: ComponentChildren; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const dismiss = () => {
    if (ref.current && window.signalMotion) window.signalMotion.dismiss(ref.current, close);
    else close();
  };
  return <dialog aria-label={title} class={wide ? 'wide' : ''} ref={ref}
    onCancel={e => { e.preventDefault(); dismiss(); }}
    onClick={e => { if (e.target === ref.current) dismiss(); }}>
    <section>
      <div class="modalHead row">
        <h2>{title}</h2>
        <Tool icon="close" label="Закрыть" onClick={dismiss} />
      </div>
      <div class="modalBody">{children}</div>
    </section>
  </dialog>;
}

export function Confirm({ title, detail, label, close, submit, danger, busy }: {
  title: string; detail: string; label: string; close: Close; submit: Close; danger?: boolean; busy: boolean;
}) {
  return <Modal title={title} close={close}>
    <p>{detail}</p>
    <div class="buttons">
      <button onClick={close}>Отмена</button>
      <button class={danger ? 'danger' : 'primary'} disabled={busy} onClick={submit}>{label}</button>
    </div>
  </Modal>;
}

export function Brand() {
  return <span class="brand"><img src="/signal-emblem.svg" alt="" width="30" height="30"/>Убежище</span>;
}

export function Avatar({ photo, index = 0 }: { photo?: string; index?: number }) {
  // Порядок портретов в макете «Сигнал 7-Б» отличается от порядка в приложении.
  const deck = photo?.startsWith('m') ? [1, 3, 4, 6, 9, 11] : [0, 2, 5, 7, 8, 10];
  const portrait = photo ? deck[Number(photo.slice(1))] : index % 16;
  return <img class="avatar" src={'/p' + (portrait ?? 0) + '.webp'} alt="" width="48" height="48" />;
}

export function Alert({ text }: { text: string }) {
  return text ? <div class="notice error" role="alert" key={text}><Icon name="warn" />{text}</div> : null;
}

export function Guide({ close }: { close: Close }) {
  return <Modal title="Как играть" close={close}>
    <img class="scene" src="/inside.webp" alt="Внутри убежища" />
    <p>У двери от 4 до 16 человек. Мест хватит только половине. Убедите группу взять вас и соберите команду, способную пережить катастрофу.</p>
    <ol class="steps">
      <li><b>Изучите обстановку.</b> Нажмите на катастрофу, чтобы узнать, что угрожает группе, какие навыки нужны и что уже есть в бункере.</li>
      <li><b>Особое условие.</b> Со второго раунда нажмите на свою карту под числом мест, выберите цель и нажмите «Применить». Карта действует один раз. Условия защиты и финала срабатывают автоматически. Нажмите «Понятно», чтобы закрыть сводку. Все действия сохраняются в журнале.</li>
      <li><b>Откройте карту.</b> В первом раунде все по очереди показывают профессию. В каждом следующем выберите одну из оставшихся карт. Нажмите на игрока, чтобы изучить досье.</li>
      <li><b>Обсудите состав.</b> Пишите в чат или говорите вслух. Ведущий переводит стол на следующий этап и при желании запускает таймер. В одиночной игре ведущий — вы.</li>
      <li><b>Решите, кто останется за дверью.</b> В начале партии могут быть раунды без исключений. Голоса тайные. При равенстве решает жребий. Выбывший ведущий продолжает управлять игрой.</li>
      <li><b>Узнайте исход.</b> Через пять раундов учитываются все карты оставшихся игроков, включая закрытые, и оборудование убежища.</li>
    </ol>
    <button class="primary full" onClick={close}>Всё понятно</button>
  </Modal>;
}
