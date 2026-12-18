import type { InventoryItemList } from "@chagok/contracts";

import { addQuantity, isLowQuantity, toCenti } from "@/shared/lib";

/**
 * 재고 조정을 캐시의 품목 목록에 미리 반영해요 (낙관적 업데이트, QUERY 4). 순수 함수라서 따로 테스트해요.
 * - 수량은 centi 정수 산술 (`0.1 + 0.2` 오차 없음), `isLow`도 같이 다시 계산해요
 * - 결과가 0 미만이면 건드리지 않아요 (서버가 `INSUFFICIENT_STOCK`으로 거절할 값이에요)
 * - 대상이 없으면 그대로예요. 같은 참조를 돌려줘서 불필요한 리렌더를 만들지 않아요
 */
export function applyStockAdjustment(
  list: InventoryItemList,
  { itemId, delta }: { itemId: string; delta: number },
): InventoryItemList {
  const target = list.items.find((item) => item.id === itemId);
  if (!target) return list;
  const quantity = addQuantity(target.quantity, delta);
  if (toCenti(quantity) < 0) return list;
  return {
    ...list,
    items: list.items.map((item) =>
      item.id === itemId
        ? { ...item, quantity, isLow: isLowQuantity(quantity, item.minQuantity) }
        : item,
    ),
  };
}
