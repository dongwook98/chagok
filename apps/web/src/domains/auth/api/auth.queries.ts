import { queryOptions } from "@tanstack/react-query";

import { SessionSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

export const authQueries = {
  /** 현재 세션 (`GET /auth/me`). 세션이 없으면 `UNAUTHORIZED` → 브라우저 QueryClient가 `/login`으로 보내요 */
  me: () =>
    queryOptions({
      queryKey: authKeys.me(),
      queryFn: ({ client, signal }) =>
        apiFetch("/auth/me", SessionSchema, { signal, headers: getForwardHeaders(client) }),
      staleTime: 5 * 60_000,
    }),
};
