import { useLatestRef } from '@ledova/shared';

export function useRegisterTaskGuard(visible: boolean, guard: () => void) {
  const available = useLatestRef(visible);
  return () => {
    guard();
    if (!available.current) throw new Error('Open the current register task before reading or deciding this record.');
  };
}
