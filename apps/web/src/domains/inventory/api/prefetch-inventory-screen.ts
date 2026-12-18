import type { QueryClient } from "@tanstack/react-query";

import { inventoryQueries } from "./inventory.queries";

/** 서버 `page.tsx`가 부르는 재고 화면의 prefetch: 필터 없는 전체 목록 (요약 개수도 여기서 계산해요) */
export async function prefetchInventoryScreen(queryClient: QueryClient): Promise<void> {
  await queryClient.prefetchQuery(inventoryQueries.list());
}
