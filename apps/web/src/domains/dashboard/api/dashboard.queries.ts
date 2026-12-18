import { queryOptions } from "@tanstack/react-query";

import type { DashboardRange, IsoDate } from "@chagok/contracts";
import { DashboardSchema } from "@chagok/contracts";

import { apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['dashboard', date, { range }]`. 입력·마감·재고 mutation은 `dashboardKeys.all`로 무효화해요 */
export const dashboardKeys = {
  all: ["dashboard"] as const,
  detail: (date: IsoDate, range: DashboardRange) =>
    [...dashboardKeys.all, date, { range }] as const,
};

export const dashboardQueries = {
  /** `date`는 항상 명시해서 보내요 (자정이 지나면 키가 바뀌어 새로 조회해요, DOMAIN 2) */
  detail: (date: IsoDate, range: DashboardRange) =>
    queryOptions({
      queryKey: dashboardKeys.detail(date, range),
      queryFn: ({ signal, client }) =>
        apiFetch("/dashboard", DashboardSchema, {
          query: { date, range },
          signal,
          headers: getForwardHeaders(client),
        }),
      // DASHBOARD 3: 30초 동안은 최신으로 보고, 탭에 돌아오면(창 포커스) 30초가 지났을 때 다시 받아요.
      // 입력 mutation이 `dashboardKeys.all`을 무효화하므로 입력 직후에는 바로 갱신돼요.
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    }),
};
