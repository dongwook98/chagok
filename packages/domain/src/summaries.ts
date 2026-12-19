import type { Expense, InventoryItem, IsoDate, SalesEntry } from "@chagok/contracts";
import { INVENTORY_UNIT_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@chagok/contracts";

import { formatMonthDay } from "./date";
import { formatQuantity, formatWon } from "./format";

export type ActivityVerb = "입력했어요" | "수정했어요" | "삭제했어요";

/** "카드 매출 120,000원을 입력했어요" (결제수단이 하나일 때), 여러 개면 "매출 150,000원을 …" (시드와 같은 형식) */
export function saleSummary(entry: SalesEntry, verb: ActivityVerb): string {
  const used = PAYMENT_METHODS.filter((method) => entry[method] > 0);
  const [only] = used;
  if (used.length === 1 && only) {
    return `${PAYMENT_METHOD_LABELS[only]} 매출 ${formatWon(entry[only])}을 ${verb}`;
  }
  return `매출 ${formatWon(entry.total)}을 ${verb}`;
}

export function expenseSummary(expense: Expense, verb: ActivityVerb): string {
  return `${expense.categoryName} 지출 ${formatWon(expense.amount)}을 ${verb}`;
}

export function itemCreatedSummary(item: InventoryItem): string {
  return `${item.name} 품목을 추가했어요`;
}

/** "우유 재고를 3L 줄였어요" */
export function stockAdjustedSummary(item: InventoryItem, delta: number): string {
  const verb = delta < 0 ? "줄였어요" : "늘렸어요";
  return `${item.name} 재고를 ${formatQuantity(Math.abs(delta), INVENTORY_UNIT_LABELS[item.unit])} ${verb}`;
}

/** "12월 18일을 마감했어요" */
export function dayClosedSummary(date: IsoDate): string {
  return `${formatMonthDay(date)}을 마감했어요`;
}

/** "12월 18일 마감을 다시 열었어요" */
export function dayReopenedSummary(date: IsoDate): string {
  return `${formatMonthDay(date)} 마감을 다시 열었어요`;
}
