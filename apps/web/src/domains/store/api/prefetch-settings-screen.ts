import type { QueryClient } from "@tanstack/react-query";

import { expenseCategoryQueries } from "@/domains/expenses";

import { fixedCostQueries } from "./fixed-costs.queries";
import { storeQueries } from "./store.queries";

/** 서버 `page.tsx`가 부르는 설정 화면의 prefetch: 매장 정보·지출 카테고리·월 고정비 (병렬). 이메일(`auth`)은 라우트가 따로 불러요 */
export async function prefetchSettingsScreen(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery(storeQueries.detail()),
    queryClient.prefetchQuery(expenseCategoryQueries.list()),
    queryClient.prefetchQuery(fixedCostQueries.list()),
  ]);
}
