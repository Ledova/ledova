import { useEffect } from 'react';

export function useHeldChange(held: boolean, onHeldChange?: (held: boolean) => void, deps?: readonly unknown[]) {
  const dependencies = deps ?? [held, onHeldChange];
  useEffect(() => {
    onHeldChange?.(held);
    return () => onHeldChange?.(false);
  }, dependencies);
}
