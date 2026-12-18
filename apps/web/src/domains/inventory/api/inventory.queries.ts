import { queryOptions } from "@tanstack/react-query";

import type { InventoryListParams } from "@chagok/contracts";
import { InventoryItemListSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/**
 * ARCHITECTURE 5.1: `['inventory-items', { lowStock }]`.
 * 모든 재고 mutation은 `inventoryKeys.all`(전체·부족 목록 모두)로 무효화하고, 낙관적 갱신도 이 prefix로 해요.
 */
export const inventoryKeys = {
  all: ["inventory-items"] as const,
  list: (params: InventoryListParams = {}) =>
    [...inventoryKeys.all, { lowStock: params.lowStock }] as const,
};

export const inventoryQueries = {
  /** `GET /inventory-items?lowStock=true` → `{ items }` (보관 제외). `lowStock`을 생략하면 전체 */
  list: (params: InventoryListParams = {}) =>
    queryOptions({
      queryKey: inventoryKeys.list(params),
      queryFn: ({ signal, client }) =>
        apiFetch("/inventory-items", InventoryItemListSchema, {
          query: { lowStock: params.lowStock },
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 30_000,
    }),
};
