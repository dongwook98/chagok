import type {
  CreateInventoryItemInput,
  CreateStockAdjustmentInput,
  InventoryItem,
  StockAdjustment,
  UpdateInventoryItemInput,
} from "@chagok/contracts";
import { MAX_QUANTITY, VAL } from "@chagok/contracts";

import { addQuantity, isLowQuantity, toCenti } from "@/shared/lib";

import type { MockDb } from "../db";
import { appendActivity, nextId } from "./common";
import { fail, fieldError, ok, type OpResult } from "./result";
import { itemCreatedSummary, stockAdjustedSummary } from "./summaries";

/** `GET /inventory-items?lowStock=true` — 보관 제외. `lowStock`이 `true`면 부족한 품목만 (`false`·생략은 전체) */
export function listInventoryItems(db: MockDb, lowStock?: boolean): InventoryItem[] {
  return lowStock ? db.inventoryItems.filter((item) => item.isLow) : [...db.inventoryItems];
}

/** `POST /inventory-items` */
export function createInventoryItem(
  db: MockDb,
  input: CreateInventoryItemInput,
  now: Date,
): OpResult<InventoryItem> {
  const item: InventoryItem = {
    id: nextId("i", [
      ...db.inventoryItems.map((i) => i.id),
      ...db.archived.inventoryItems.map((i) => i.id),
    ]),
    name: input.name.trim(),
    unit: input.unit,
    quantity: input.quantity,
    minQuantity: input.minQuantity,
    isLow: isLowQuantity(input.quantity, input.minQuantity),
    updatedAt: now.toISOString(),
  };
  db.inventoryItems.push(item);
  appendActivity(
    db,
    { type: "item.created", summary: itemCreatedSummary(item), refId: item.id },
    now,
  );
  return ok(item);
}

/** `PATCH /inventory-items/:id` — 이름·단위·최소 수량. 수량은 조정으로만 바뀌어요 */
export function updateInventoryItem(
  db: MockDb,
  id: string,
  input: UpdateInventoryItemInput,
  now: Date,
): OpResult<InventoryItem> {
  const index = db.inventoryItems.findIndex((item) => item.id === id);
  const current = db.inventoryItems[index];
  if (!current) return fail("NOT_FOUND");

  const minQuantity = input.minQuantity ?? current.minQuantity;
  const updated: InventoryItem = {
    ...current,
    name: input.name?.trim() ?? current.name,
    unit: input.unit ?? current.unit,
    minQuantity,
    isLow: isLowQuantity(current.quantity, minQuantity),
    updatedAt: now.toISOString(),
  };
  db.inventoryItems[index] = updated;
  return ok(updated);
}

/** `DELETE /inventory-items/:id` — 삭제 = 보관 (과거 조정 기록은 그대로) */
export function archiveInventoryItem(db: MockDb, id: string): OpResult<null> {
  const index = db.inventoryItems.findIndex((item) => item.id === id);
  const current = db.inventoryItems[index];
  if (!current) return fail("NOT_FOUND");
  db.inventoryItems.splice(index, 1);
  db.archived.inventoryItems.push(current);
  return ok(null);
}

/**
 * `POST /inventory-items/:id/adjustments` — 결과가 0 미만이면 `INSUFFICIENT_STOCK`.
 * 산술은 centi 정수로 해서 `0.1 + 0.2` 같은 오차가 없어요. 마감과 무관하게 언제든 조정할 수 있어요.
 */
export function adjustStock(
  db: MockDb,
  id: string,
  { delta }: CreateStockAdjustmentInput,
  now: Date,
): OpResult<InventoryItem> {
  const index = db.inventoryItems.findIndex((item) => item.id === id);
  const current = db.inventoryItems[index];
  if (!current) return fail("NOT_FOUND");

  const quantity = addQuantity(current.quantity, delta);
  if (toCenti(quantity) < 0) return fail("INSUFFICIENT_STOCK");
  if (toCenti(quantity) > toCenti(MAX_QUANTITY)) {
    return fieldError("delta", VAL.quantity.max);
  }

  const at = now.toISOString();
  const updated: InventoryItem = {
    ...current,
    quantity,
    isLow: isLowQuantity(quantity, current.minQuantity),
    updatedAt: at,
  };
  db.inventoryItems[index] = updated;
  const adjustment: StockAdjustment = {
    id: nextId(
      "adj",
      db.stockAdjustments.map((a) => a.id),
    ),
    itemId: id,
    delta,
    quantityAfter: quantity,
    createdAt: at,
  };
  db.stockAdjustments.push(adjustment);
  appendActivity(
    db,
    { type: "stock.adjusted", summary: stockAdjustedSummary(updated, delta), refId: id },
    now,
  );
  return ok(updated);
}
