import { queryOptions } from "@tanstack/react-query";

import type { ExpenseListParams } from "@chagok/contracts";
import { ExpenseCategoryListSchema, ExpenseListSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['expenses', { from, to, categoryId }]`. 지출 mutation은 `expensesKeys.all`로 무효화해요 */
export const expensesKeys = {
  all: ["expenses"] as const,
  list: (params: ExpenseListParams) =>
    [
      ...expensesKeys.all,
      { from: params.from, to: params.to, categoryId: params.categoryId },
    ] as const,
};

/** ARCHITECTURE 5.1: `['expense-categories']`. 카테고리 mutation은 `expenseCategoryKeys.all`로 무효화해요 */
export const expenseCategoryKeys = {
  all: ["expense-categories"] as const,
};

export const expensesQueries = {
  /** `GET /expenses?from&to&categoryId` → `{ items }` 최신순 (`categoryName` 포함). 기간은 92일까지 */
  list: (params: ExpenseListParams) =>
    queryOptions({
      queryKey: expensesKeys.list(params),
      queryFn: ({ signal, client }) =>
        apiFetch("/expenses", ExpenseListSchema, {
          query: { from: params.from, to: params.to, categoryId: params.categoryId },
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 30_000,
    }),
};

export const expenseCategoryQueries = {
  /** `GET /expense-categories` → `{ items }` (보관 제외, `sortOrder` 순). 설정에서만 바뀌어서 5분 동안 최신으로 봐요 */
  list: () =>
    queryOptions({
      queryKey: expenseCategoryKeys.all,
      queryFn: ({ signal, client }) =>
        apiFetch("/expense-categories", ExpenseCategoryListSchema, {
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 300_000,
    }),
};
