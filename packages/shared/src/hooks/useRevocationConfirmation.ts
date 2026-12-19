import { useRef, useState } from 'react';

export function useRevocationConfirmation(blocked: boolean, revoked: boolean, onRevoke: () => Promise<unknown>) {
  const [confirmation, setConfirmation] = useState<symbol | null>(null);
  const ticket = useRef<symbol | null>(null);
  const close = () => {
    ticket.current = null;
    setConfirmation(null);
  };
  const begin = (blockedReason?: string | null) => {
    if (blocked || blockedReason || ticket.current) return;
    const next = Symbol();
    ticket.current = next;
    setConfirmation(next);
  };
  const confirm = () => {
    if (!confirmation || ticket.current !== confirmation || blocked || revoked) return;
    void onRevoke()
      .catch(() => undefined)
      .finally(close);
  };
  return { open: !!confirmation, disabled: !confirmation || blocked || revoked, close, confirm, begin };
}
