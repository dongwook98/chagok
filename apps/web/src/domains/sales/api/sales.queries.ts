import { queryOptions } from "@tanstack/react-query";

import type { IsoDate, SalesListParams } from "@chagok/contracts";
import { SalesListSchema, SalesSummarySchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/**
 * ARCHITECTURE 5.1: `['sales', { from, to }]`, `['sales', 'summary', date]`.
 * 모든 매출 mutation은 `salesKeys.all`(목록·요약 전부)을 무효화해요.
 */
export const salesKeys = {
  all: ["sales"] as const,
  list: (params: SalesListParams) =>
    [...salesKeys.all, { from: params.from, to: params.to }] as const,
  summary: (date: IsoDate) => [...salesKeys.all, "summary", date] as const,
};

export const salesQueries = {
  /** `GET /sales?from&to` → `{ items }` 최신순. 기간은 92일까지 */
  list: (params: SalesListParams) =>
    queryOptions({
      queryKey: salesKeys.list(params),
      queryFn: ({ signal, client }) =>
        apiFetch("/sales", SalesListSchema, {
          query: { from: params.from, to: params.to },
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 30_000,
    }),

  /** `GET /sales/summary?date=` — 하루 합계·결제수단별 합계 (서버 계산값을 그대로 보여줘요) */
  summary: (date: IsoDate) =>
    queryOptions({
      queryKey: salesKeys.summary(date),
      queryFn: ({ signal, client }) =>
        apiFetch("/sales/summary", SalesSummarySchema, {
          query: { date },
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 30_000,
    }),
};
