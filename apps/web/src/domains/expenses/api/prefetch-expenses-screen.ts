import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { defaultExpenseListParams } from "../model/default-params";
import { expenseCategoryQueries, expensesQueries } from "./expenses.queries";

/** 서버 `page.tsx`가 부르는 지출 화면의 prefetch: 첫 목록과 필터·폼이 쓰는 카테고리 (병렬) */
export async function prefetchExpensesScreen(
  queryClient: QueryClient,
  date: IsoDate,
): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery(expensesQueries.list(defaultExpenseListParams(date))),
    queryClient.prefetchQuery(expenseCategoryQueries.list()),
  ]);
}
