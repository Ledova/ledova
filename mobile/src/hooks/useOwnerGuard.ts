import { useMemo } from 'react';
import type { OrderSubmissionOwner } from '@ledova/shared';

export type OwnerProps = {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
};

export function ownerGuard(
  owner: OrderSubmissionOwner,
  currentOwner: () => OrderSubmissionOwner | null,
  message: string,
) {
  return () => {
    if (currentOwner() !== owner) throw new Error(message);
  };
}

export function useOwnerGuard(
  owner: OrderSubmissionOwner,
  currentOwner: () => OrderSubmissionOwner | null,
  message: string,
) {
  return useMemo(() => ownerGuard(owner, currentOwner, message), [owner, currentOwner, message]);
}
