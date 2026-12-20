import type { AccountRole } from '@ledova/shared';
import { QueryClient, focusManager } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, vi, type Mock } from 'vitest';
import { cleanupAndClear } from './cleanup';
import { prepareCompanyClient, renderCompanyPage } from './company';
import { CompanyContextLinks } from './ledger';

interface MockedApi {
  get: Mock;
  post: Mock;
  patch: Mock;
  delete: Mock;
}

export let client: QueryClient;
let api: MockedApi;
let defaultContent: ReactNode;

export function installLedgerHarness(mocked: MockedApi, content: ReactNode, { shareState = false } = {}) {
  api = mocked;
  defaultContent = content;
  const start = () => {
    if (!shareState) {
      api.get.mockReset();
      api.post.mockReset();
      api.patch.mockReset();
      api.delete.mockReset();
    }
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  };
  const finish = () => {
    cleanupAndClear(client);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    focusManager.setFocused(undefined);
  };
  if (shareState) {
    beforeAll(start);
    afterAll(finish);
  } else {
    beforeEach(start);
    afterEach(finish);
  }
}

export function show(
  role: AccountRole = 'company',
  content: ReactNode = defaultContent,
  title = 'Register',
  route?: { entry?: string; path?: string },
) {
  prepareCompanyClient(client, role);
  return renderCompanyPage(
    client,
    <>
      {content}
      <CompanyContextLinks />
    </>,
    title,
    route,
  );
}

export function readUrls() {
  return api.get.mock.calls.map(([url]) => String(url));
}

export const editStep = () =>
  within(screen.getByRole('list', { name: 'Ledger setup steps' })).getByRole('button', {
    name: '1. Share class',
  }) as HTMLButtonElement;
