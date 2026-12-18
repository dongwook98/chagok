import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { makeQueryClient } from "@/shared/api";

/**
 * 테스트용 `QueryClient`(재시도 없음)와 `renderHook`/`render`의 `wrapper`.
 * 테스트마다 새로 만들어서 캐시가 섞이지 않게 해요 (TESTING 2).
 */
export function createQueryWrapper(): {
  client: QueryClient;
  wrapper: (props: { children: ReactNode }) => ReactNode;
} {
  const client = makeQueryClient();
  client.setDefaultOptions({
    queries: { retry: false, staleTime: 30_000 },
    mutations: { retry: 0 },
  });
  return {
    client,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}
