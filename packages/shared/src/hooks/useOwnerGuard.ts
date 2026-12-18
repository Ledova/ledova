import { useMemo } from 'react';
import { createUserFriendlyError } from '../utils/errors';
import type { OrderSubmissionOwner } from './useSubmissionOwner';

const ACCOUNT_CHANGED = 'Your signed-in account changed. Reopen the register.';

export function ownerGuard(
  owner: OrderSubmissionOwner,
  currentOwner: () => OrderSubmissionOwner | null,
  message = ACCOUNT_CHANGED,
  userFriendly = true,
) {
  return () => {
    if (currentOwner() !== owner) throw userFriendly ? createUserFriendlyError(message) : new Error(message);
  };
}

export function useOwnerGuard(
  owner: OrderSubmissionOwner,
  currentOwner: () => OrderSubmissionOwner | null,
  message: string,
) {
  return useMemo(() => ownerGuard(owner, currentOwner, message, false), [owner, currentOwner, message]);
}
