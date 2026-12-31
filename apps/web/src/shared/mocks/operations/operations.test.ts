import { beforeEach, describe, expect, it } from "vitest";

import { buildDashboard, createSeedDb } from "@chagok/domain";

import type { MockDb } from "../db";
import { getClosing } from "./closing";
import {
  archiveExpenseCategory,
  createExpenseCategory,
  listExpenseCategories,
  updateExpenseCategory,
} from "./expense-categories";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "./expenses";
import { archiveFixedCost, createFixedCost, listFixedCosts, updateFixedCost } from "./fixed-costs";
import {
  adjustStock,
  archiveInventoryItem,
  createInventoryItem,
  listInventoryItems,
  updateInventoryItem,
} from "./inventory";
import { createSale, deleteSale, listSales, summarizeSales, updateSale } from "./sales";

/** 시드는 "오늘" 기준이라 시각을 고정해요. 어제(12-17)는 마감, 오늘(12-18)은 마감 전이에요 */
const NOW = new Date("2026-12-18T05:00:00Z");
const TODAY = "2026-12-18";
const CLOSED = "2026-12-17";
const REOPENED = "2026-12-12";

let db: MockDb;
beforeEach(() => {
  db = createSeedDb(NOW);
});

function expectFail(result: { ok: boolean }, code: string) {
  expect(result).toMatchObject({ ok: false, code });
}

describe("매출", () => {
  it("추가하면 total이 합이고 목록·요약·대시보드·운영 기록에 반영돼요", () => {
    const before = summarizeSales(db, TODAY).total;
    const result = createSale(
      db,
      { businessDate: TODAY, card: 120000, cash: 30000, transfer: 0, delivery: 0, memo: " 점심 " },
      NOW,
    );
    expect(result).toMatchObject({ ok: true, value: { total: 150000, memo: "점심" } });
    expect(summarizeSales(db, TODAY).total).toBe(before + 150000);
    expect(listSales(db, { from: TODAY, to: TODAY })[0]?.total).toBe(150000);

    const dashboard = buildDashboard(db, { date: TODAY, range: 7 });
    expect(dashboard.today.sales).toBe(before + 150000);
    expect(dashboard.recentActivities[0]).toMatchObject({
      type: "sale.created",
      summary: "매출 150,000원을 입력했어요",
    });
  });

  it("결제수단이 하나면 운영 기록에 결제수단 이름이 들어가요", () => {
    createSale(db, { businessDate: TODAY, card: 120000, cash: 0, transfer: 0, delivery: 0 }, NOW);
    expect(db.activities.at(-1)?.summary).toBe("카드 매출 120,000원을 입력했어요");
  });

  it("id는 시드와 겹치지 않아요", () => {
    const ids = new Set(db.salesEntries.map((e) => e.id));
    const result = createSale(
      db,
      { businessDate: TODAY, card: 1, cash: 0, transfer: 0, delivery: 0 },
      NOW,
    );
    expect(result.ok && ids.has(result.value.id)).toBe(false);
  });

  it("마감한 날에는 추가·수정·삭제 모두 DAY_CLOSED예요", () => {
    expectFail(
      createSale(db, { businessDate: CLOSED, card: 1, cash: 0, transfer: 0, delivery: 0 }, NOW),
      "DAY_CLOSED",
    );
    const closedEntry = db.salesEntries.find((e) => e.businessDate === CLOSED);
    expect(closedEntry).toBeDefined();
    const id = closedEntry?.id ?? "";
    expectFail(updateSale(db, id, { memo: "x" }, NOW), "DAY_CLOSED");
    expectFail(deleteSale(db, id, NOW), "DAY_CLOSED");
  });

  it("다시 연(reopened) 날은 수정할 수 있어요", () => {
    expect(
      createSale(db, { businessDate: REOPENED, card: 1000, cash: 0, transfer: 0, delivery: 0 }, NOW)
        .ok,
    ).toBe(true);
  });

  it("마감한 날로 옮기는 수정도 DAY_CLOSED예요", () => {
    const today = db.salesEntries.find((e) => e.businessDate === TODAY);
    expectFail(updateSale(db, today?.id ?? "", { businessDate: CLOSED }, NOW), "DAY_CLOSED");
  });

  it("수정은 기존 값과 합쳐서 하나 이상 > 0인지 다시 확인해요", () => {
    const created = createSale(
      db,
      { businessDate: TODAY, card: 5000, cash: 0, transfer: 0, delivery: 0 },
      NOW,
    );
    const id = created.ok ? created.value.id : "";
    const bad = updateSale(db, id, { card: 0 }, NOW);
    expect(bad).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    const good = updateSale(db, id, { cash: 3000, memo: null }, NOW);
    expect(good).toMatchObject({ ok: true, value: { card: 5000, cash: 3000, total: 8000 } });
  });

  it("없는 id는 NOT_FOUND, 삭제하면 목록에서 빠지고 기록이 남아요", () => {
    expectFail(updateSale(db, "nope", { memo: "x" }, NOW), "NOT_FOUND");
    expectFail(deleteSale(db, "nope", NOW), "NOT_FOUND");
    const target = db.salesEntries.find((e) => e.businessDate === TODAY);
    const id = target?.id ?? "";
    expect(deleteSale(db, id, NOW).ok).toBe(true);
    expect(db.salesEntries.some((e) => e.id === id)).toBe(false);
    expect(db.activities.at(-1)).toMatchObject({ type: "sale.deleted", refId: id });
  });

  it("목록은 최신순이에요", () => {
    const list = listSales(db, { from: "2026-12-10", to: TODAY });
    const dates = list.map((e) => e.businessDate);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});

describe("지출", () => {
  it("추가하면 categoryName이 붙고 대시보드 월 누적에 반영돼요", () => {
    const before = buildDashboard(db, { date: TODAY, range: 7 }).monthToDate.expenses;
    const result = createExpense(
      db,
      { businessDate: TODAY, categoryId: "c_1", amount: 85000, memo: "원두" },
      NOW,
    );
    expect(result).toMatchObject({ ok: true, value: { categoryName: "재료비", amount: 85000 } });
    expect(buildDashboard(db, { date: TODAY, range: 7 }).monthToDate.expenses).toBe(before + 85000);
    expect(db.activities.at(-1)?.summary).toBe("재료비 지출 85,000원을 입력했어요");
  });

  it("마감한 날은 DAY_CLOSED, 없는·보관된 카테고리는 categoryId 필드 오류예요", () => {
    expectFail(
      createExpense(db, { businessDate: CLOSED, categoryId: "c_1", amount: 1 }, NOW),
      "DAY_CLOSED",
    );
    const missing = createExpense(db, { businessDate: TODAY, categoryId: "zzz", amount: 1 }, NOW);
    expect(missing).toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
      details: [{ path: ["categoryId"] }],
    });

    archiveExpenseCategory(db, "c_6");
    const archived = createExpense(db, { businessDate: TODAY, categoryId: "c_6", amount: 1 }, NOW);
    expect(archived).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
  });

  it("보관된 카테고리의 과거 지출은 이름을 유지하고, 그대로 수정할 수 있어요", () => {
    const expense = createExpense(db, { businessDate: TODAY, categoryId: "c_6", amount: 500 }, NOW);
    const id = expense.ok ? expense.value.id : "";
    archiveExpenseCategory(db, "c_6");
    expect(listExpenses(db, { from: TODAY, to: TODAY }).find((e) => e.id === id)).toMatchObject({
      categoryName: "기타",
    });
    expect(updateExpense(db, id, { amount: 700 }, NOW)).toMatchObject({
      ok: true,
      value: { amount: 700, categoryName: "기타" },
    });
  });

  it("카테고리를 바꾸면 이름도 바뀌고, 삭제하면 목록에서 빠져요", () => {
    const expense = createExpense(db, { businessDate: TODAY, categoryId: "c_1", amount: 500 }, NOW);
    const id = expense.ok ? expense.value.id : "";
    expect(updateExpense(db, id, { categoryId: "c_2" }, NOW)).toMatchObject({
      ok: true,
      value: { categoryId: "c_2", categoryName: "인건비" },
    });
    expect(deleteExpense(db, id, NOW).ok).toBe(true);
    expect(db.expenses.some((e) => e.id === id)).toBe(false);
  });

  it("categoryId로 거를 수 있어요", () => {
    const list = listExpenses(db, { from: "2026-12-01", to: TODAY, categoryId: "c_2" });
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.categoryId === "c_2")).toBe(true);
  });

  it("마감한 날의 지출은 수정·삭제할 수 없어요", () => {
    const closed = db.expenses.find((e) => e.businessDate === CLOSED);
    const id = closed?.id ?? "";
    expectFail(updateExpense(db, id, { amount: 1 }, NOW), "DAY_CLOSED");
    expectFail(deleteExpense(db, id, NOW), "DAY_CLOSED");
  });
});

describe("지출 카테고리", () => {
  it("추가하면 마지막 순서·isDefault false이고, 목록은 sortOrder 순이에요", () => {
    const result = createExpenseCategory(db, { name: "포장재" });
    expect(result).toMatchObject({
      ok: true,
      value: { id: "c_7", sortOrder: 6, isDefault: false },
    });
    expect(listExpenseCategories(db).at(-1)?.name).toBe("포장재");
  });

  it("이름이 겹치면 CONFLICT (name 필드 사유 포함)예요", () => {
    const result = createExpenseCategory(db, { name: "재료비" });
    expect(result).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: "이미 있는 카테고리예요",
      details: [{ path: ["name"] }],
    });
    expectFail(updateExpenseCategory(db, "c_2", { name: "재료비" }), "CONFLICT");
  });

  it("공제 대상은 vatDeductible만 보내서 바꾸고, 이름을 바꿔도 값이 남아요", () => {
    const before = listExpenseCategories(db).find((c) => c.id === "c_1");
    expect(before?.vatDeductible).toBe(true);
    expect(updateExpenseCategory(db, "c_1", { vatDeductible: false })).toMatchObject({
      ok: true,
      value: { id: "c_1", name: before?.name, vatDeductible: false },
    });
    expect(updateExpenseCategory(db, "c_1", { name: "원재료" })).toMatchObject({
      ok: true,
      value: { name: "원재료", vatDeductible: false },
    });
    expect(listExpenseCategories(db).find((c) => c.id === "c_2")?.vatDeductible).toBe(false);
  });

  it("직접 만든 카테고리는 공제 대상이 꺼진 채로 시작해요", () => {
    expect(createExpenseCategory(db, { name: "포장재" })).toMatchObject({
      ok: true,
      value: { isDefault: false, vatDeductible: false },
    });
  });

  it("보관한 이름은 다시 쓸 수 있어요", () => {
    archiveExpenseCategory(db, "c_6");
    expect(createExpenseCategory(db, { name: "기타" }).ok).toBe(true);
  });

  it("이름을 바꾸면 지난 지출의 categoryName도 따라가요", () => {
    expect(updateExpenseCategory(db, "c_1", { name: "원재료" }).ok).toBe(true);
    const names = new Set(
      db.expenses.filter((e) => e.categoryId === "c_1").map((e) => e.categoryName),
    );
    expect([...names]).toEqual(["원재료"]);
  });

  it("삭제는 보관이고, 마지막 하나는 보관할 수 없어요", () => {
    expect(archiveExpenseCategory(db, "c_1").ok).toBe(true);
    expect(listExpenseCategories(db).some((c) => c.id === "c_1")).toBe(false);
    expect(db.archived.expenseCategories.map((c) => c.id)).toContain("c_1");
    for (const id of ["c_2", "c_3", "c_4", "c_5"]) archiveExpenseCategory(db, id);
    expect(archiveExpenseCategory(db, "c_6")).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: "카테고리는 하나 이상 있어야 해요",
    });
    expectFail(archiveExpenseCategory(db, "nope"), "NOT_FOUND");
  });
});

describe("월 고정비", () => {
  it("시드에는 세 가지가 등록한 순서로 있어요", () => {
    expect(listFixedCosts(db).map((cost) => cost.name)).toEqual([
      "인터넷·전화",
      "화재보험",
      "포스기 대여",
    ]);
  });

  it("추가하면 다음 번호와 정리된 이름이 붙고, 같은 이름도 허용해요", () => {
    expect(createFixedCost(db, { name: " 화재보험 ", amount: 31_000 })).toMatchObject({
      ok: true,
      value: { id: "fc_4", name: "화재보험", amount: 31_000 },
    });
    expect(listFixedCosts(db)).toHaveLength(4);
  });

  it("수정은 보낸 필드만 바꾸고, 없는 id는 NOT_FOUND예요", () => {
    expect(updateFixedCost(db, "fc_2", { amount: 35_000 })).toMatchObject({
      ok: true,
      value: { id: "fc_2", name: "화재보험", amount: 35_000 },
    });
    expect(updateFixedCost(db, "fc_2", { name: " 상해보험 " })).toMatchObject({
      value: { name: "상해보험", amount: 35_000 },
    });
    expectFail(updateFixedCost(db, "nope", { amount: 1 }), "NOT_FOUND");
  });

  it("삭제는 보관이고, 보관한 id는 수정·삭제할 수 없고 번호도 다시 쓰지 않아요", () => {
    expect(archiveFixedCost(db, "fc_3")).toEqual({ ok: true, value: null });
    expect(listFixedCosts(db).map((cost) => cost.id)).toEqual(["fc_1", "fc_2"]);
    expect(db.archived.fixedCosts.map((cost) => cost.id)).toEqual(["fc_3"]);
    expectFail(archiveFixedCost(db, "fc_3"), "NOT_FOUND");
    expectFail(updateFixedCost(db, "fc_3", { amount: 1 }), "NOT_FOUND");
    expect(createFixedCost(db, { name: "새 고정비", amount: 1000 })).toMatchObject({
      value: { id: "fc_4" },
    });
  });
});

describe("재고", () => {
  it("추가하면 isLow가 계산되고 item.created 기록이 쌓여요", () => {
    const result = createInventoryItem(
      db,
      { name: " 두유 ", unit: "L", quantity: 2, minQuantity: 5 },
      NOW,
    );
    expect(result).toMatchObject({ ok: true, value: { name: "두유", isLow: true } });
    expect(db.activities.at(-1)).toMatchObject({
      type: "item.created",
      summary: "두유 품목을 추가했어요",
    });
  });

  it("조정하면 수량·부족 여부가 바뀌고 stock.adjusted가 쌓여요 (대시보드 재고 부족 반영)", () => {
    const milk = db.inventoryItems.find((i) => i.name === "우유");
    const id = milk?.id ?? "";
    const result = adjustStock(db, id, { delta: 4 }, NOW);
    expect(result).toMatchObject({ ok: true, value: { quantity: 6, isLow: false } });
    expect(db.activities.at(-1)).toMatchObject({
      type: "stock.adjusted",
      summary: "우유 재고를 4L 늘렸어요",
    });
    expect(buildDashboard(db, { date: TODAY, range: 7 }).lowStock.some((i) => i.id === id)).toBe(
      false,
    );
    expect(db.stockAdjustments.at(-1)).toMatchObject({ itemId: id, delta: 4, quantityAfter: 6 });
  });

  it("0.1 + 0.2 같은 소수 조정도 정확해요", () => {
    const item = createInventoryItem(
      db,
      { name: "x", unit: "kg", quantity: 0.1, minQuantity: 0 },
      NOW,
    );
    const id = item.ok ? item.value.id : "";
    expect(adjustStock(db, id, { delta: 0.2 }, NOW)).toMatchObject({
      ok: true,
      value: { quantity: 0.3 },
    });
  });

  it("0 미만이 되면 INSUFFICIENT_STOCK이고 값은 그대로예요, 정확히 0은 돼요", () => {
    const milk = db.inventoryItems.find((i) => i.name === "우유");
    const id = milk?.id ?? "";
    expectFail(adjustStock(db, id, { delta: -2.01 }, NOW), "INSUFFICIENT_STOCK");
    expect(db.inventoryItems.find((i) => i.id === id)?.quantity).toBe(2);
    expect(adjustStock(db, id, { delta: -2 }, NOW)).toMatchObject({
      ok: true,
      value: { quantity: 0 },
    });
  });

  it("결과가 최대 수량을 넘으면 VALIDATION_ERROR(VAL.quantity.max)이고 값은 그대로예요", () => {
    const id = db.inventoryItems.find((i) => i.name === "우유")?.id ?? "";
    const result = adjustStock(db, id, { delta: 99_999_999.99 }, NOW);
    expectFail(result, "VALIDATION_ERROR");
    expect(result).toMatchObject({ message: "수량이 너무 커요" });
    expect(db.inventoryItems.find((i) => i.id === id)?.quantity).toBe(2);
  });

  it("마감한 날에도 조정할 수 있어요 (재고는 마감과 무관)", () => {
    const id = db.inventoryItems[0]?.id ?? "";
    expect(adjustStock(db, id, { delta: 1 }, NOW).ok).toBe(true);
  });

  it("lowStock=true는 부족한 품목만, 보관하면 목록에서 빠져요", () => {
    const low = listInventoryItems(db, true);
    expect(low.length).toBeGreaterThan(0);
    expect(low.every((i) => i.isLow)).toBe(true);
    expect(listInventoryItems(db, false)).toHaveLength(db.inventoryItems.length);

    const id = low[0]?.id ?? "";
    expect(archiveInventoryItem(db, id).ok).toBe(true);
    expect(listInventoryItems(db).some((i) => i.id === id)).toBe(false);
    expectFail(adjustStock(db, id, { delta: 1 }, NOW), "NOT_FOUND");
  });

  it("수정은 최소 수량에 따라 isLow를 다시 계산해요", () => {
    const sugar = db.inventoryItems.find((i) => i.name === "설탕"); // 3 / 최소 3
    const id = sugar?.id ?? "";
    expect(updateInventoryItem(db, id, { minQuantity: 4 }, NOW)).toMatchObject({
      ok: true,
      value: { isLow: true, quantity: 3 },
    });
  });
});

describe("GET /closings/:date 계산", () => {
  it("마감 전이면 미리보기예요 (시작 시재는 기본값, 예상 현금 = 시작 시재 + 현금 매출)", () => {
    const closing = getClosing(db, TODAY);
    expect(closing.status).toBe("open");
    expect(closing.startingCash).toBe(db.store.defaultStartingCash);
    expect(closing.cashExpected).toBe(closing.startingCash + closing.salesByMethod.cash);
    expect(closing).toMatchObject({ cashCounted: null, cashDiff: null, closedAt: null });
  });

  it("마감한 날은 저장된 스냅샷을 그대로 줘요", () => {
    const stored = db.closings.find((c) => c.date === CLOSED);
    expect(getClosing(db, CLOSED)).toEqual(stored);
  });

  it("다시 연 날은 지금 기록으로 다시 계산해요", () => {
    createSale(db, { businessDate: REOPENED, card: 0, cash: 10000, transfer: 0, delivery: 0 }, NOW);
    const stored = db.closings.find((c) => c.date === REOPENED);
    const closing = getClosing(db, REOPENED);
    expect(closing.status).toBe("reopened");
    expect(closing.cashExpected).toBe((stored?.cashExpected ?? 0) + 10000);
    expect(closing.cashDiff).toBe((stored?.cashCounted ?? 0) - closing.cashExpected);
  });
});
