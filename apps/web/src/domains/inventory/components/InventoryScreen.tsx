"use client";

/**
 * `/inventory` 화면. **지금은 스텁이에요** — 재고 슬라이스가 INVENTORY.md대로 채워요.
 * `page.tsx`가 `prefetchInventoryScreen`으로 전체 목록(`inventoryQueries.list()`)을 서버에서 불러와 hydrate해요.
 * 부족 개수·전체 개수는 이 전체 목록에서 `isLow`로 렌더 중 계산해요 (INVENTORY 3).
 */
export function InventoryScreen() {
  return <h1 className="pt-4 text-title-1 text-text max-lg:text-title-3">재고</h1>;
}
