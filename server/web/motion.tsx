import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { HATCH_MS, latch, shutter } from '../../src/ui/hatch';

declare global {
  interface Window {
    signalMotion?: {
      animate(node: Element, frames: Keyframe[], duration: number, options?: KeyframeAnimationOptions): Animation | null;
      dismiss(dialog: HTMLDialogElement, close: () => void): void;
      updateButton(button: HTMLButtonElement): void;
    };
  }
}

function isStill() {
  return !window.signalMotion || document.documentElement.hasAttribute('data-still');
}

function useStill() {
  const [still, set] = useState(isStill);
  useLayoutEffect(() => {
    const change = () => set(isStill());
    document.addEventListener('motionchange', change);
    return () => document.removeEventListener('motionchange', change);
  }, []);
  return still;
}

export function MotionButton({ compact = false }: { compact?: boolean }) {
  const still = useStill();
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => window.signalMotion?.updateButton(ref.current!), [still]);
  if (!window.signalMotion) return null;
  return <button type="button" class={compact ? 'tool motion-switch' : 'motion-switch'} ref={ref}
    data-motion-switch="" aria-pressed={!still} aria-label="Анимации">
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12h4l3-9 5 18 3-9h5"/>
    </svg>
    {!compact && <>Анимации<span>{still ? 'Выкл.' : 'Вкл.'}</span></>}
  </button>;
}

// Вступление занимает только иллюстрацию. Вся навигация доступна с первого кадра.
let opened = false;
export function Entrance({ invited }: { invited: boolean }) {
  const still = useStill();
  const [playing, setPlaying] = useState(() => {
    if (opened || invited || still) return false;
    try { return !sessionStorage.getItem('7b.gate'); } catch { return true; }
  });
  useEffect(() => {
    opened = true;
    if (!playing || still) { setPlaying(false); return; }
    try { sessionStorage.setItem('7b.gate', '1'); } catch { /* закрытое хранилище */ }
    const finish = () => setPlaying(false);
    const id = window.setTimeout(finish, HATCH_MS + 30);
    window.addEventListener('pointerdown', finish);
    window.addEventListener('keydown', finish);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointerdown', finish);
      window.removeEventListener('keydown', finish);
    };
  }, [playing, still]);
  return <>
    <div class="atmosphere" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i}/>)}</div>
    {playing && !still && <div class="gate" aria-hidden="true" style={{ '--gate': HATCH_MS + 'ms' }}>
      <div class="leaf" dangerouslySetInnerHTML={{ __html: shutter('left') }}/>
      <div class="leaf opposite" dangerouslySetInnerHTML={{ __html: shutter('right') }}/>
      <div class="latch" dangerouslySetInnerHTML={{ __html: latch }}/>
    </div>}
  </>;
}

// Анимация перестановки только у сместившихся строк. Таймер и опрос комнаты её не повторяют.
export function useRoster(ids: string) {
  const ref = useRef<HTMLDivElement>(null);
  const offsets = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    for (const row of ref.current?.querySelectorAll<HTMLElement>('[data-member]') ?? []) {
      const id = row.dataset.member!;
      const top = row.offsetTop;
      const last = offsets.current.get(id);
      next.set(id, top);
      if (last !== undefined && last !== top) {
        window.signalMotion?.animate(row, [{ transform: `translateY(${last - top}px)` }, { transform: 'none' }], 210);
      }
    }
    offsets.current = next;
  }, [ids]);
  return ref;
}
