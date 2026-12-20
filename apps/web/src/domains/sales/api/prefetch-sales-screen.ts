import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { defaultSalesListParams } from "../model/default-params";
import { lastMonthRange } from "../model/period";
import { salesQueries } from "./sales.queries";

/** 서버 `page.tsx`가 부르는 매출 화면의 prefetch (RENDERING 1). 화면이 처음 읽는 쿼리를 여기에 모아요 */
export async function prefetchSalesScreen(queryClient: QueryClient, date: IsoDate): Promise<void> {
  const first = salesQueries.list(defaultSalesListParams(date));
  await queryClient.prefetchQuery(first);
  // 이번 달이 비었으면 빈 화면(SalesEmpty)이 "처음 쓰는지" 보려고 지난 달을 읽어요. 그것도 미리 받아요 (#68)
  if (queryClient.getQueryData(first.queryKey)?.items.length === 0) {
    await queryClient.prefetchQuery(salesQueries.list(lastMonthRange(date)));
  }
}
