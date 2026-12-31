import { queryOptions } from "@tanstack/react-query";

import { FixedCostListSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['fixed-costs']`. 고정비 mutation이 `fixedCostKeys.all`만 무효화해요 */
export const fixedCostKeys = {
  all: ["fixed-costs"] as const,
};

export const fixedCostQueries = {
  /** `GET /fixed-costs` → `{ items }` (보관 제외, 등록한 순서). 설정에서만 바뀌어서 5분 동안 최신으로 봐요 */
  list: () =>
    queryOptions({
      queryKey: fixedCostKeys.all,
      queryFn: ({ signal, client }) =>
        apiFetch("/fixed-costs", FixedCostListSchema, {
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 300_000,
    }),
};
