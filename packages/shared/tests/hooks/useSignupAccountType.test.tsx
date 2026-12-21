/** @vitest-environment jsdom */
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import axios from 'axios';
import type { PropsWithChildren } from 'react';

import { ApiClientProvider } from '../../src/hooks/useApiClient';
import { useSignupAccountType } from '../../src/hooks/useSignupAccountType';

it.each([
  [true, ['investor', 'company']],
  [false, ['investor']],
])('offers the company account only when the account may register one (%s)', async (canRegisterCompany, roles) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const apiClient = axios.create();
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { uuid: 'account', canRegisterCompany } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <ApiClientProvider client={apiClient}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useSignupAccountType(), { wrapper });

  await waitFor(() => expect(result.current.account).not.toBeNull());
  expect(result.current.options.map((option) => option.role)).toEqual(roles);
  client.clear();
});
