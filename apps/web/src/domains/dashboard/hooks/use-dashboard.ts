import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";

import type { Dashboard } from "@chagok/contracts";

import { useBusinessDate } from "@/shared/lib";

import { dashboardQueries } from "../api/dashboard.queries";
import { useDashboardRangeStore } from "../model/range.store";

/**
 * 대시보드 응답의 일부(`select`)를 읽어요. 모든 블록이 같은 키(`['dashboard', 오늘, { range }]`)를 써서 요청은 하나예요.
 * 오늘·구간은 `useDeferredValue`로 따라가서, 7일/30일을 바꾸거나 자정이 지나도 로딩 화면으로 돌아가지 않고
 * 이전 화면을 유지해요 (QUERY 2). `isStale`이 true인 동안 새 값을 불러오는 중이에요.
 */
export function useDashboard<T>(select: (data: Dashboard) => T) {
  const date = useBusinessDate();
  const range = useDashboardRangeStore((s) => s.range);
  const deferredDate = useDeferredValue(date);
  const deferredRange = useDeferredValue(range);
  const { data } = useSuspenseQuery({
    ...dashboardQueries.detail(deferredDate, deferredRange),
    select,
  });
  return {
    data,
    date: deferredDate,
    range: deferredRange,
    isStale: date !== deferredDate || range !== deferredRange,
  };
}
