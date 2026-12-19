import { queryOptions } from "@tanstack/react-query";

import { StoreSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['store']`. 매장 수정 mutation이 `storeKeys.all`로 무효화해요 */
export const storeKeys = {
  all: ["store"] as const,
};

export const storeQueries = {
  /** `GET /store` → `{ name, businessType, defaultStartingCash }`. 설정에서만 바뀌어서 5분 동안 최신으로 봐요 */
  detail: () =>
    queryOptions({
      queryKey: storeKeys.all,
      queryFn: ({ signal, client }) =>
        apiFetch("/store", StoreSchema, { signal, headers: getForwardHeaders(client) }),
      staleTime: 300_000,
    }),
};
