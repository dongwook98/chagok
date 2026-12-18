import type { Dashboard } from "@chagok/contracts";

export type LowStockItem = Dashboard["lowStock"][number];

/** L1에 보이는 최대 개수 (DASHBOARD 8) */
export const LOW_STOCK_LIMIT = 5;

/**
 * 부족 비율(`quantity / minQuantity`)이 낮은 순. 같으면 이름순이에요.
 * 서버 순서에 기대지 않고 렌더 중에 정렬해요 (원본 배열은 바꾸지 않아요).
 */
export function sortLowStock(items: readonly LowStockItem[]): LowStockItem[] {
  const ratio = (item: LowStockItem) =>
    item.minQuantity > 0 ? item.quantity / item.minQuantity : 0;
  return [...items].sort((a, b) => ratio(a) - ratio(b) || a.name.localeCompare(b.name, "ko"));
}
