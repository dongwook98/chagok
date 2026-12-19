import { queryOptions } from "@tanstack/react-query";

import { SessionSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['auth', 'me']` (매장 수정이 `AUTH_ME_QUERY_KEY` 리터럴로 무효화해요) */
export const authKeys = {
  me: ["auth", "me"] as const,
};

export const authQueries = {
  /** 현재 세션 (`GET /auth/me`). 세션이 없으면 `UNAUTHORIZED` → 브라우저 QueryClient가 `/login`으로 보내요 */
  me: () =>
    queryOptions({
      queryKey: authKeys.me,
      queryFn: ({ signal, client }) =>
        apiFetch("/auth/me", SessionSchema, { signal, headers: getForwardHeaders(client) }),
      staleTime: 300_000,
    }),
};
