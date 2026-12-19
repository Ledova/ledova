import { cleanup } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';

export function cleanupAndClear(client: QueryClient) {
  cleanup();
  client.clear();
}
