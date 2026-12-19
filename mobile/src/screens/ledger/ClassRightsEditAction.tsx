import { Action } from '../../components/Ledger';
import type { Rights } from './ClassRightsShared';

export function ClassRightsEditAction({ rights, blocked = false }: { rights: Rights; blocked?: boolean }) {
  if (!rights.tokenReady || rights.hasError || !rights.ready || rights.editor) return null;
  if (!rights.appointment && !rights.pending) return null;
  const label = rights.current ? 'Edit' : 'Add';
  return (
    <Action
      label={label}
      accessibilityLabel={`${label} (Class rights)`}
      disabled={rights.busy || blocked}
      onPress={() => {
        try {
          rights.open();
        } catch {
          return;
        }
      }}
    />
  );
}
