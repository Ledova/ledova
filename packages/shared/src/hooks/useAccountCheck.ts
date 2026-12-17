import { useUserPreferences } from './useUserPreferences';

export function useAccountCheck() {
  const preferences = useUserPreferences();
  return {
    isLoading: preferences.isLoading || preferences.isFetching,
    retry: preferences.refetch,
  };
}
