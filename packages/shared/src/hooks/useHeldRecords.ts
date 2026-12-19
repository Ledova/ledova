import { useCallback, useState } from 'react';

export function updateHeldRecords(current: ReadonlySet<string>, uuid: string, held: boolean) {
  if (current.has(uuid) === held) return current;
  const next = new Set(current);
  if (held) next.add(uuid);
  else next.delete(uuid);
  return next;
}

export function useHeldRecords() {
  const [heldRecords, setHeldRecords] = useState<ReadonlySet<string>>(() => new Set());
  const recordHeld = useCallback((uuid: string, held: boolean) => {
    setHeldRecords((current) => updateHeldRecords(current, uuid, held));
  }, []);
  return { held: heldRecords.size > 0, heldRecords, recordHeld };
}
