import { queryOptions } from "@tanstack/react-query";

import { SessionSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['auth', 'me']` */
export const authKeys = {
  me: ["auth", "me"] as const,
};

export const authQueries = {
  /** `GET /auth/me` → `{ user: { id, email }, store }` */
  me: () =>
    queryOptions({
      queryKey: authKeys.me,
      queryFn: ({ signal, client }) =>
        apiFetch("/auth/me", SessionSchema, { signal, headers: getForwardHeaders(client) }),
      staleTime: 300_000,
    }),
};
