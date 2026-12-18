import { queryOptions } from "@tanstack/react-query";

import { HealthSchema } from "@chagok/contracts";

import { apiFetch } from "./apiFetch";
import { getForwardHeaders } from "./queryClient";

/** 개발 전용 `GET /health` 예시. 서버 prefetch + hydrate 경로를 확인하는 데 써요. */
export const healthQueries = {
  all: () => ["health"] as const,
  status: () =>
    queryOptions({
      queryKey: [...healthQueries.all(), "status"] as const,
      queryFn: ({ signal, client }) =>
        apiFetch("/health", HealthSchema, { signal, headers: getForwardHeaders(client) }),
    }),
};
