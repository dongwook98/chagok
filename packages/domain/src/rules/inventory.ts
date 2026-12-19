import type {
  CreateInventoryItemInput,
  InventoryItem,
  UpdateInventoryItemInput,
} from "@chagok/contracts";
import { MAX_QUANTITY, VAL } from "@chagok/contracts";

import { addQuantity, isLowQuantity, toCenti } from "../quantity";
import { type DomainResult, fail, fieldError, ok } from "../result";

/** 새 품목. `id`는 저장소가 정해서 넘겨요 */
export function newInventoryItem(
  input: CreateInventoryItemInput,
  id: string,
  now: Date,
): InventoryItem {
  return {
    id,
    name: input.name.trim(),
    unit: input.unit,
    quantity: input.quantity,
    minQuantity: input.minQuantity,
    isLow: isLowQuantity(input.quantity, input.minQuantity),
    updatedAt: now.toISOString(),
  };
}

/** 이름·단위·최소 수량만 바뀌어요. 수량은 조정으로만 바뀌어요 */
export function applyItemUpdate(
  current: InventoryItem,
  input: UpdateInventoryItemInput,
  now: Date,
): InventoryItem {
  const minQuantity = input.minQuantity ?? current.minQuantity;
  return {
    ...current,
    name: input.name?.trim() ?? current.name,
    unit: input.unit ?? current.unit,
    minQuantity,
    isLow: isLowQuantity(current.quantity, minQuantity),
    updatedAt: now.toISOString(),
  };
}

/**
 * 재고 조정. 결과가 0 미만이면 `INSUFFICIENT_STOCK`, 최대 수량을 넘으면 `VALIDATION_ERROR`.
 * 산술은 centi 정수로 해서 `0.1 + 0.2` 같은 오차가 없어요. 마감과 무관하게 언제든 조정할 수 있어요.
 * `quantityAfter`는 조정 기록(`StockAdjustment`)에 남길 값이에요.
 */
export function applyStockAdjustment(
  current: InventoryItem,
  delta: number,
  now: Date,
): DomainResult<{ item: InventoryItem; quantityAfter: number }> {
  const quantity = addQuantity(current.quantity, delta);
  if (toCenti(quantity) < 0) return fail("INSUFFICIENT_STOCK");
  if (toCenti(quantity) > toCenti(MAX_QUANTITY)) return fieldError("delta", VAL.quantity.max);
  return ok({
    item: {
      ...current,
      quantity,
      isLow: isLowQuantity(quantity, current.minQuantity),
      updatedAt: now.toISOString(),
    },
    quantityAfter: quantity,
  });
}
