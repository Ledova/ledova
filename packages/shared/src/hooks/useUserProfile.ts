import { useEffect, useRef } from 'react';
import { useMountedRef } from './useMountedRef';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CACHE_TIMING, TERMS_VERSION } from '../constants';
import { guardedCall } from '../utils/guarded';
import { getUserProfiles, updateUserProfile } from '../services/users';
import type { UpdateUserProfile } from '../types';
import { AUTH_QUERY_KEY, useAuth } from './useAuth';
import { USER_PREFERENCES_QUERY_KEY } from './useUserPreferences';
import { USER_PROFILES_QUERY_KEY } from './useSignupReview';
import { useSubmissionOwner } from './useSubmissionOwner';
import type { OrderSubmissionSession } from './useSubmissionOwner';
import { useApiClient } from './useApiClient';

type PersonalDetails = Pick<UpdateUserProfile, 'fullName' | 'residentialAddress'>;
type ProfileChanges = PersonalDetails | Pick<UpdateUserProfile, 'termsVersion' | 'termsAndConditions'>;

export function useUserProfile({ session }: { session?: OrderSubmissionSession } = {}) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { owner, boundary } = useSubmissionOwner(session);
  const key = [...USER_PROFILES_QUERY_KEY, owner?.userUuid, owner?.ownerAccountUuid, session?.getEpoch() ?? 0];
  const mounted = useMountedRef();
  const pending = useRef(false);
  const transport = useRef<AbortController | null>(null);
  useEffect(() => () => transport.current?.abort(), [owner]);
  const guard = () => {
    const auth = client.getQueryState<{ data: { valid: boolean } }>(AUTH_QUERY_KEY);
    if (
      !owner ||
      boundary.get() !== owner ||
      auth?.status !== 'success' ||
      !auth.data?.data.valid ||
      client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.status !== 'success'
    )
      throw new Error('Your signed-in account changed. Reopen Profile.');
  };
  const profile = useQuery({
    queryKey: key,
    enabled: !!owner,
    queryFn: async ({ signal }) => {
      const response = await guardedCall(guard, () =>
        getUserProfiles(apiClient, { ...session?.requestConfig(), signal, ledovaSubmissionGuard: guard }),
      );
      if (response.data.results.length > 1 || response.data.results.some((row) => row.uuid !== owner!.userUuid))
        throw new Error('Your own profile could not be confirmed.');
      return response;
    },
    staleTime: CACHE_TIMING.DEFAULT_STALE_TIME,
    gcTime: CACHE_TIMING.EXTRA_LONG_GC_TIME,
  });
  const preferences = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
  const ownerReady = !!owner && preferences?.status === 'success' && !preferences.isInvalidated;
  const userProfile = ownerReady && profile.data ? (profile.data.data.results[0] ?? null) : null;
  const snapshot = JSON.stringify(userProfile);
  const sourceKey = userProfile ? JSON.stringify([...key, snapshot]) : null;
  const ownerKey = owner && preferences?.status === 'success' ? JSON.stringify(key) : null;
  const update = useMutation({
    mutationFn: async ({ data }: { data: ProfileChanges }) => {
      const sourceGuard = () => {
        guard();
        const query = client.getQueryState(key);
        const preferences = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
        if (
          !userProfile ||
          userProfile.uuid !== owner?.userUuid ||
          query?.status !== 'success' ||
          query.fetchStatus !== 'idle' ||
          query.isInvalidated ||
          preferences?.fetchStatus !== 'idle' ||
          preferences.isInvalidated ||
          JSON.stringify(client.getQueryData<typeof profile.data>(key)?.data.results[0] ?? null) !== snapshot
        )
          throw new Error('Your profile changed or could not be refreshed. Refresh before saving.');
      };
      sourceGuard();
      const controller = new AbortController();
      transport.current = controller;
      try {
        const response = await updateUserProfile(apiClient, userProfile!.uuid, data, {
          ...session?.requestConfig(),
          signal: controller.signal,
          ledovaSubmissionGuard: sourceGuard,
        });
        sourceGuard();
        if (response.data.uuid !== userProfile!.uuid) throw new Error('Your saved profile could not be confirmed.');
        return response;
      } finally {
        if (transport.current === controller) transport.current = null;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const saveProfile = (data: ProfileChanges, onSuccess: () => void) => {
    if (!userProfile || profile.isFetching || profile.isError || update.isPending || pending.current) return;
    pending.current = true;
    const body = Object.freeze({ ...data });
    update.mutate(
      { data: body },
      {
        onSuccess: () => {
          if (boundary.get() === owner && mounted.current) onSuccess();
        },
        onSettled: () => {
          pending.current = false;
        },
      },
    );
  };
  const updateProfile = (data: PersonalDetails, onSuccess: () => void) => saveProfile(data, onSuccess);
  const acceptTerms = (onSuccess: () => void) =>
    saveProfile({ termsVersion: TERMS_VERSION, termsAndConditions: true }, onSuccess);
  const state = {
    ...profile,
    isLoading: isAuthenticated && preferences?.status !== 'error' && (!ownerReady || profile.isLoading),
    isError: preferences?.status === 'error' || profile.isError,
    isFetching: preferences?.fetchStatus === 'fetching' || profile.isFetching,
  };
  const flat = {
    isLoading: state.isLoading,
    isError: state.isError,
    isFetching: state.isFetching,
    refreshProfile: () => profile.refetch(),
    isUpdating: update.isPending,
    updateError: update.error,
    resetUpdate: update.reset,
  };
  return { userProfile, profile: state, update, updateProfile, acceptTerms, sourceKey, ownerKey, ...flat };
}
