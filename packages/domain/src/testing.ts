/** 테스트 전용 데이터 빌더 (`@chagok/domain/testing`). 호출 순서에 따라 바뀌는 id 카운터가 있어서 메인 진입점에는 넣지 않아요 */
import type { Activity, Closing, Expense, InventoryItem, SalesEntry } from "@chagok/contracts";

/** 테스트 데이터 빌더. 필요한 값만 덮어쓰고 나머지는 유효한 기본값이에요 */

const AT = "2026-12-18T03:00:00.000Z";

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}_${seq}`;
}

/** `total`은 네 금액의 합으로 맞춰요 (직접 넘기면 그 값을 써요) */
export function buildSale(overrides: Partial<SalesEntry> = {}): SalesEntry {
  const sale: SalesEntry = {
    id: nextId("sl"),
    businessDate: "2026-12-18",
    card: 0,
    cash: 0,
    transfer: 0,
    delivery: 0,
    total: 0,
    memo: null,
    createdAt: AT,
    updatedAt: AT,
    ...overrides,
  };
  return overrides.total === undefined
    ? { ...sale, total: sale.card + sale.cash + sale.transfer + sale.delivery }
    : sale;
}

export function buildExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: nextId("ex"),
    businessDate: "2026-12-18",
    categoryId: "c_1",
    categoryName: "재료비",
    amount: 10000,
    memo: null,
    createdAt: AT,
    updatedAt: AT,
    ...overrides,
  };
}

export function buildInventoryItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: nextId("i"),
    name: "우유",
    unit: "L",
    quantity: 10,
    minQuantity: 5,
    isLow: false,
    updatedAt: AT,
    ...overrides,
  };
}

export function buildClosing(overrides: Partial<Closing> = {}): Closing {
  return {
    date: "2026-12-17",
    status: "closed",
    salesByMethod: { card: 0, cash: 0, transfer: 0, delivery: 0 },
    expenseTotal: 0,
    startingCash: 50000,
    cashExpected: 50000,
    cashCounted: 50000,
    cashDiff: 0,
    memo: null,
    closedAt: AT,
    reopenedAt: null,
    ...overrides,
  };
}

export function buildActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: nextId("a"),
    type: "sale.created",
    summary: "카드 매출 10,000원을 입력했어요",
    refId: null,
    createdAt: AT,
    ...overrides,
  };
}
