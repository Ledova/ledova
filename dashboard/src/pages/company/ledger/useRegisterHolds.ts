import { useCallback, useState } from 'react';

export function useRegisterHolds() {
  const [heldClasses, setHeldClasses] = useState<ReadonlySet<string>>(() => new Set());
  const [editingAwards, setEditingAwards] = useState<ReadonlySet<string>>(() => new Set());
  const awardEditing = useCallback((token: string, editing: boolean) => {
    setEditingAwards((current) => {
      if (current.has(token) === editing) return current;
      const next = new Set(current);
      if (editing) next.add(token);
      else next.delete(token);
      return next;
    });
  }, []);
  const classHeld = useCallback((token: string, held: boolean) => {
    setHeldClasses((current) => {
      if (current.has(token) === held) return current;
      const next = new Set(current);
      if (held) next.add(token);
      else next.delete(token);
      return next;
    });
  }, []);
  const allotmentHeld = useCallback(
    (token: string, held: boolean) => classHeld(`allotments/${token}`, held),
    [classHeld],
  );
  const deletionHeld = useCallback((held: boolean) => classHeld('class-deletion', held), [classHeld]);
  const awardHeld = useCallback((token: string, held: boolean) => classHeld(`awards/${token}`, held), [classHeld]);
  const grantHeld = useCallback((token: string, held: boolean) => classHeld(`grants/${token}`, held), [classHeld]);
  const transferHeld = useCallback(
    (token: string, uuid: string, held: boolean) => classHeld(`transfer/${token}/${uuid}`, held),
    [classHeld],
  );
  const correctionHeld = useCallback(
    (token: string, uuid: string, held: boolean) => classHeld(`corrections/${token}/${uuid}`, held),
    [classHeld],
  );
  return {
    heldClasses,
    editingAwards,
    awardEditing,
    allotmentHeld,
    deletionHeld,
    awardHeld,
    grantHeld,
    transferHeld,
    correctionHeld,
  };
}
