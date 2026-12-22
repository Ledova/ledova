/** @vitest-environment jsdom */
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import axios from 'axios';
import type { PropsWithChildren } from 'react';

import { ApiClientProvider } from '../../src/hooks/useApiClient';
import { useSignupAccountType } from '../../src/hooks/useSignupAccountType';

it.each([true, false])('holds back only the company account until approval (%s)', async (canRegisterCompany) => {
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
  expect(result.current.awaitsApproval('company')).toBe(!canRegisterCompany);
  expect(result.current.awaitsApproval('investor')).toBe(false);
  client.clear();
});
