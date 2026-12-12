/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import type { AxiosInstance } from 'axios';
import type { ReactNode } from 'react';
import { createElement } from 'react';

import { ApiClientProvider, useApiClient } from '../../src/hooks/useApiClient';

const client = { defaults: { baseURL: 'https://ledova.test' } } as unknown as AxiosInstance;
const other = { defaults: { baseURL: 'https://other.test' } } as unknown as AxiosInstance;

const wrapWith = (instance: AxiosInstance) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(ApiClientProvider, { client: instance, children });
  };

afterEach(cleanup);

describe('useApiClient', () => {
  it('gives each app its own instance rather than a module-level singleton', () => {
    const first = renderHook(() => useApiClient(), { wrapper: wrapWith(client) });
    const second = renderHook(() => useApiClient(), { wrapper: wrapWith(other) });

    expect(first.result.current).toBe(client);
    expect(second.result.current).toBe(other);
  });

  it('refuses rather than returning null when no provider is mounted', () => {
    expect(() => renderHook(() => useApiClient())).toThrow(/outside an ApiClientProvider/);
  });
});
