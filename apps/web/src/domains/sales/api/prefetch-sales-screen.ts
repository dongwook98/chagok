import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { defaultSalesListParams } from "../model/default-params";
import { salesQueries } from "./sales.queries";

/** 서버 `page.tsx`가 부르는 매출 화면의 prefetch (RENDERING 1). 화면이 처음 읽는 쿼리를 여기에 모아요 */
export async function prefetchSalesScreen(queryClient: QueryClient, date: IsoDate): Promise<void> {
  await queryClient.prefetchQuery(salesQueries.list(defaultSalesListParams(date)));
}
