import type { InventoryItem } from "@chagok/contracts";

export type InventoryFilter = "all" | "lowStock";

/** URL `?filter=lowStock` → 필터. 대시보드 "모두 보기"가 이 값으로 들어와요. 다른 값은 전체예요 */
export function parseInventoryFilter(value: string | null): InventoryFilter {
  return value === "lowStock" ? "lowStock" : "all";
}

const byName = new Intl.Collator("ko-KR");

/** 정렬: 재고 부족 품목이 위, 그다음 이름순 (INVENTORY 2). 원본 배열은 바꾸지 않아요 */
export function sortInventoryItems(items: readonly InventoryItem[]): InventoryItem[] {
  return [...items].sort((a, b) => {
    if (a.isLow !== b.isLow) return a.isLow ? -1 : 1;
    return byName.compare(a.name, b.name);
  });
}

/** 요약 카드 숫자: 전체 품목 수와 재고 부족 품목 수 (전체 목록의 `isLow`로 렌더 중 계산) */
export function summarizeInventory(items: readonly InventoryItem[]): {
  total: number;
  low: number;
} {
  return { total: items.length, low: items.filter((item) => item.isLow).length };
}

/**
 * 필터에 보일 품목. 부족 필터에서는 `isLow`인 품목과, 이 필터에서 방금 조정한 품목(`keep`)을 보여줘요.
 * 연속으로 [+]를 누르다 부족이 풀린 품목이 손가락 밑에서 사라지지 않게 하려고요.
 */
export function filterInventoryItems(
  items: readonly InventoryItem[],
  filter: InventoryFilter,
  keep: ReadonlySet<string> = new Set(),
): InventoryItem[] {
  const sorted = sortInventoryItems(items);
  if (filter === "all") return sorted;
  return sorted.filter((item) => item.isLow || keep.has(item.id));
}
