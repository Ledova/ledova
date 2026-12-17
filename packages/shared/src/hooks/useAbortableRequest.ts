import { useCallback, useLayoutEffect, useRef } from 'react';

export function useAbortableRequest() {
  const mounted = useRef(true);
  const pending = useRef(false);
  const transport = useRef<AbortController | null>(null);
  const abort = useCallback(() => transport.current?.abort(), []);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abort();
    };
  }, [abort]);
  const begin = () => {
    pending.current = true;
    const controller = new AbortController();
    transport.current = controller;
    return controller;
  };
  const finish = (controller: AbortController, update: () => void) => {
    pending.current = false;
    if (transport.current === controller) transport.current = null;
    if (mounted.current) update();
  };
  return { mounted, pending, begin, finish, abort };
}
