/** Одиночная партия с ботами: те же действия, что и в сети, но прямо на телефоне. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { applyAction, tick, type Action } from '../game/actions';
import type { GameState } from '../game/types';

export const LOCAL_PLAYER = 'human';

export function useLocalGame(initial: GameState) {
  const [state, setState] = useState(initial);
  const ref = useRef(state);

  useEffect(() => {
    const id = setInterval(() => {
      const next = tick(ref.current,Date.now());
      if (next !== ref.current) setState(ref.current = next);
    }, 500);
    return () => clearInterval(id);
  }, []);

  const send = useCallback(async (a: Action): Promise<string | null> => {
    // Розыгрыш может использовать случайность. Применяем его ровно один раз.
    const check = applyAction(ref.current, LOCAL_PLAYER, a, Date.now());
    if (!check.ok) return check.error;
    setState(ref.current = check.state);
    return null;
  }, []);

  return { state, send };
}
