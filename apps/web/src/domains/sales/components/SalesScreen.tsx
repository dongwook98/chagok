"use client";

/**
 * `/sales` 화면. **지금은 스텁이에요** — 매출 슬라이스가 SALES.md대로 채워요.
 * `app/(app)/sales/page.tsx`는 `prefetchSalesScreen`으로 첫 목록을 서버에서 불러와 hydrate하니
 * 여기서는 같은 쿼리(`salesQueries.list(defaultSalesListParams(date))`)를 `useSuspenseQuery`로 읽으면 돼요.
 */
export function SalesScreen() {
  return <h1 className="pt-4 text-title-1 text-text max-lg:text-title-3">매출</h1>;
}
