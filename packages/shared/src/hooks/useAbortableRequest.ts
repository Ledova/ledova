import { useLayoutEffect, useRef } from 'react';

export function useAbortableRequest() {
  const mounted = useRef(true);
  const pending = useRef(false);
  const transport = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      transport.current?.abort();
    };
  }, []);
  return { mounted, pending, transport };
}
