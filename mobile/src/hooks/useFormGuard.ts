import { useLayoutEffect, useMemo, useRef } from 'react';

export function useFormGuard(guard: () => void, ready: boolean, appointment: string, expected: string | undefined) {
  const live = useRef({ ready: false, appointment: '' });
  useLayoutEffect(() => {
    live.current = { ready, appointment };
  });
  return useMemo(
    () => () => {
      guard();
      if (!live.current.ready || live.current.appointment !== expected)
        throw new Error('Your preparation appointment changed. Reopen this form.');
    },
    [guard, expected],
  );
}
