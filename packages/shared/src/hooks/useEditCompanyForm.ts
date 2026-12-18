import { useRef, useState } from 'react';
import { useMountedRef } from './useMountedRef';
import { useMutation } from '@tanstack/react-query';
import { FIELD_LIMITS } from '../constants';
import { updateCompany } from '../services/companies';
import type { Company, CompanyUpdate } from '../types';
import { createUserFriendlyError, readApiError } from '../utils/errors';
import { useApiClient } from './useApiClient';
import type { useCompanySelection } from './useCompanySelection';

type CompanyActionRead = Pick<
  ReturnType<typeof useCompanySelection>,
  'assertCurrent' | 'requestConfig' | 'canAdmin' | 'error' | 'isRefreshing' | 'refetch'
>;
export const COMPANY_EDIT_FIELDS = [
  ['name', 'Company name', FIELD_LIMITS.COMPANY_NAME],
  ['tradingName', 'Trading name', FIELD_LIMITS.COMPANY_NAME],
  ['addressLine1', 'Address line 1', FIELD_LIMITS.ADDRESS_LINE],
  ['addressLine2', 'Address line 2', FIELD_LIMITS.ADDRESS_LINE],
  ['city', 'City', FIELD_LIMITS.CITY],
  ['state', 'State', FIELD_LIMITS.STATE],
  ['postcode', 'Postcode', FIELD_LIMITS.POSTCODE],
  ['phone', 'Phone', FIELD_LIMITS.COMPANY_PHONE],
] as const;
type Draft = Record<(typeof COMPANY_EDIT_FIELDS)[number][0], string> & { shareOwnershipWithMembers: boolean };
export interface EditCompanyFormProps {
  company: Company | null;
  target: Company;
  canShareOwnership: boolean;
  read: CompanyActionRead;
  onClose: () => void;
  onSuccess: () => Promise<unknown>;
}
function targetAvailable({ company, target, read }: EditCompanyFormProps) {
  return company?.uuid === target.uuid && !read.error && !read.isRefreshing;
}
export function useEditCompanyForm(props: EditCompanyFormProps) {
  const { company, target, read, onClose, onSuccess } = props;
  const apiClient = useApiClient();
  const initial = {
    ...Object.fromEntries(COMPANY_EDIT_FIELDS.map(([key]) => [key, target[key] ?? ''])),
    shareOwnershipWithMembers: target.shareOwnershipWithMembers,
  } as Draft;
  const [draft, setDraft] = useState(initial);
  const pendingRef = useRef(false);
  const mounted = useMountedRef();
  const [assertCurrent] = useState(() => read.assertCurrent);
  const guard = (uuid: string) => {
    if (!mounted.current) throw createUserFriendlyError('This company action is closed. Reopen it before continuing.');
    assertCurrent(uuid, changes.shareOwnershipWithMembers === undefined ? 'admin' : 'personal');
  };
  const [config] = useState(() => read.requestConfig(target.uuid));
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== initial[key as keyof Draft]),
  ) as CompanyUpdate;
  const changed = Object.keys(changes).length > 0;
  const available =
    targetAvailable(props) &&
    !!company &&
    read.canAdmin &&
    changed &&
    (changes.shareOwnershipWithMembers === undefined || props.canShareOwnership);
  const problems: Partial<Record<keyof Draft, string | false>> = {
    name: !draft.name.trim() && 'Give the company name.',
  };
  const save = useMutation({
    mutationFn: async () => {
      guard(target.uuid);
      const result = await updateCompany(apiClient, target.uuid, changes, {
        ...config,
        ledovaSubmissionGuard: () => guard(target.uuid),
      });
      guard(target.uuid);
      if (
        result.data.uuid !== target.uuid ||
        Object.entries(changes).some(([key, value]) => result.data[key as keyof typeof result.data] !== value)
      )
        throw createUserFriendlyError('The company changes could not be confirmed. Refresh before retrying.');
      return result;
    },
    onSuccess: async () => {
      guard(target.uuid);
      await onSuccess();
      guard(target.uuid);
      onClose();
    },
    onSettled: () => {
      pendingRef.current = false;
    },
  });
  const reading = save.isError
    ? readApiError(save.error, {
        fallback: 'Company changes could not be saved. Try again.',
        unanswered: 'The company changes could not be confirmed. Refresh before retrying.',
        displayedFields: [...COMPANY_EDIT_FIELDS.map(([key]) => key), 'shareOwnershipWithMembers'],
      })
    : null;
  return {
    company,
    target,
    read,
    onClose,
    draft,
    setDraft,
    pendingRef,
    available,
    problems,
    save,
    reading,
  };
}
