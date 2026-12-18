import { resetSessionQueries } from '@utils/session';
import { useQueryClient } from '@tanstack/react-query';
import { signin, useSignInForm } from '@ledova/shared';
import apiClient from '@services/apiClient';

export const useSignIn = () => {
  const queryClient = useQueryClient();
  const { submit, ...state } = useSignInForm();

  const handleSubmit = async (onSuccess?: () => void) => {
    await submit(async () => {
      await signin(apiClient, state.form);
      await resetSessionQueries(queryClient);
      if (onSuccess) onSuccess();
    });
  };

  return { ...state, handleSubmit };
};
