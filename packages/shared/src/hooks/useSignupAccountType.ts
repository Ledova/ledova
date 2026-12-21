import { USER_PREFERENCES_QUERY_KEY } from './useUserPreferences';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { CACHE_TIMING } from '../constants/api';
import { SIGNUP_ACCOUNT_TYPES, SIGNUP_NETWORK_ERROR } from '../constants/business/signup';
import { getUserAccount, setAccountRole } from '../services/userAccount';
import type { AccountRole } from '../types';
import { apiErrorSentence, describeFailure } from '../utils/errors';
import { useApiClient } from './useApiClient';

type SignupRole = Exclude<AccountRole, 'both'>;

const USER_ACCOUNT_QUERY_KEY = ['userAccount'] as const;

export function useSignupAccountType() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { data: accountResponse } = useQuery({
    queryKey: USER_ACCOUNT_QUERY_KEY,
    queryFn: () => getUserAccount(apiClient),
    staleTime: CACHE_TIMING.DEFAULT_STALE_TIME,
  });

  const account = accountResponse?.data ?? null;
  const options = SIGNUP_ACCOUNT_TYPES.filter(
    (option) => option.role !== 'company' || account?.canRegisterCompany !== false,
  );

  const updateRoleMutation = useMutation({
    mutationFn: (role: SignupRole) => setAccountRole(apiClient, account!.uuid, role),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: USER_ACCOUNT_QUERY_KEY }, { throwOnError: true }),
        queryClient.invalidateQueries(
          { queryKey: USER_PREFERENCES_QUERY_KEY, refetchType: 'all' },
          { throwOnError: true },
        ),
      ]);
    },
  });

  const chooseRole = async (role: SignupRole, onChosen: () => void) => {
    if (!account || isSubmitting) return;

    setIsSubmitting(true);
    setError('');
    try {
      await updateRoleMutation.mutateAsync(role);
      onChosen();
    } catch (failure) {
      console.error(`Failed to update account role: ${describeFailure(failure)}`);
      setError(
        apiErrorSentence(failure, 'We could not save your account type. Please try again.', SIGNUP_NETWORK_ERROR),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return { account, options, isSubmitting, error, chooseRole };
}
