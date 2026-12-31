import { describe, expect, it } from "vitest";

import { ERROR_MESSAGES } from "../messages";
import { buildClosing, buildExpense, buildInventoryItem, buildSale } from "../testing";
import { checkDaysOpen, closeSnapshot, previewClosing, reopenedClosing } from "./closing";
import { byNewest, normalizeMemo } from "./common";
import {
  checkCanArchiveCategory,
  checkCategoryName,
  defaultExpenseCategories,
  nextCategorySortOrder,
} from "./expense-categories";
import { applyExpenseUpdate, newExpense } from "./expenses";
import { applyStockAdjustment } from "./inventory";
import { applySalesUpdate, newSalesEntry, saleTotal } from "./sales";
import { applyStoreUpdate } from "./store";

const NOW = new Date("2026-12-18T03:00:00.000Z");
const TOTALS = {
  salesByMethod: { card: 100, cash: 30_000, transfer: 0, delivery: 0 },
  expenseTotal: 5_000,
};

describe("common", () => {
  it("메모는 공백뿐이면 null, 아니면 앞뒤 공백을 지워요", () => {
    expect(normalizeMemo("  ")).toBeNull();
    expect(normalizeMemo(undefined)).toBeNull();
    expect(normalizeMemo(" 점심 ")).toBe("점심");
  });

  it("최신순: 영업일 → 만든 시각 → id 번호", () => {
    const a = buildSale({ id: "sl_2", businessDate: "2026-12-17" });
    const b = buildSale({ id: "sl_10", businessDate: "2026-12-18" });
    const c = buildSale({ id: "sl_3", businessDate: "2026-12-18" });
    expect([a, c, b].sort(byNewest).map((s) => s.id)).toEqual(["sl_10", "sl_3", "sl_2"]);
  });
});

describe("checkDaysOpen", () => {
  const closings = [
    buildClosing({ date: "2026-12-17", status: "closed" }),
    buildClosing({ date: "2026-12-16", status: "reopened" }),
  ];

  it("열린 날 → 마감한 날로 옮기면 DAY_CLOSED예요", () => {
    expect(checkDaysOpen(closings, "2026-12-18", "2026-12-17")).toMatchObject({
      ok: false,
      code: "DAY_CLOSED",
    });
  });

  it("다시 연 날과 기록 없는 날은 통과해요", () => {
    expect(checkDaysOpen(closings, "2026-12-16", "2026-12-18")).toEqual({ ok: true, value: null });
  });
});

describe("sales", () => {
  it("합계는 네 금액의 합이에요", () => {
    expect(saleTotal({ card: 1, cash: 2, transfer: 3, delivery: 4 })).toBe(10);
  });

  it("새 매출도 금액이 모두 0원이면 total 필드 오류예요", () => {
    const zero = { businessDate: "2026-12-18", card: 0, cash: 0, transfer: 0, delivery: 0 };
    expect(newSalesEntry(zero, "sl_1", NOW)).toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
      details: [{ path: ["total"] }],
    });
    expect(newSalesEntry({ ...zero, cash: 500 }, "sl_1", NOW)).toMatchObject({
      ok: true,
      value: { total: 500 },
    });
  });

  it("수정 결과가 모두 0원이면 total 필드 오류예요", () => {
    const current = buildSale({ card: 1000 });
    const result = applySalesUpdate(current, { card: 0 }, NOW);
    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
  });
});

describe("closing", () => {
  it("기록 없는 날은 기본 시재로 미리보기해요", () => {
    const closing = previewClosing("2026-12-18", undefined, TOTALS, 50_000);
    expect(closing).toMatchObject({ status: "open", startingCash: 50_000, cashExpected: 80_000 });
    expect(closing.cashDiff).toBeNull();
  });

  it("마감한 날은 저장된 스냅샷 그대로예요", () => {
    const stored = buildClosing({ date: "2026-12-17" });
    expect(previewClosing("2026-12-17", stored, TOTALS, 1)).toBe(stored);
  });

  it("스냅샷은 예상 현금과 차이를 계산해요", () => {
    const result = closeSnapshot(
      "2026-12-18",
      undefined,
      { startingCash: 50_000, cashCounted: 79_000, memo: " " },
      TOTALS,
      NOW,
    );
    expect(result).toMatchObject({
      ok: true,
      value: { status: "closed", cashExpected: 80_000, cashDiff: -1_000, memo: null },
    });
  });

  it("미래 날짜는 VALIDATION_ERROR, 이미 마감한 날은 CONFLICT예요", () => {
    const input = { startingCash: 0, cashCounted: 0 };
    expect(closeSnapshot("2026-12-19", undefined, input, TOTALS, NOW)).toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    const stored = buildClosing({ date: "2026-12-17" });
    expect(closeSnapshot("2026-12-17", stored, input, TOTALS, NOW)).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: ERROR_MESSAGES.CONFLICT_ALREADY_CLOSED,
    });
  });

  it("마감한 날만 다시 열 수 있어요", () => {
    expect(reopenedClosing(undefined, NOW)).toMatchObject({
      ok: false,
      message: ERROR_MESSAGES.CONFLICT_NOT_CLOSED,
    });
    const result = reopenedClosing(buildClosing(), NOW);
    expect(result).toMatchObject({ ok: true, value: { status: "reopened" } });
  });
});

describe("inventory", () => {
  it("결과가 0 미만이면 INSUFFICIENT_STOCK이에요", () => {
    const item = buildInventoryItem({ quantity: 1 });
    expect(applyStockAdjustment(item, -2, NOW)).toMatchObject({
      ok: false,
      code: "INSUFFICIENT_STOCK",
    });
  });

  it("조정 결과와 quantityAfter, 부족 여부를 계산해요", () => {
    const item = buildInventoryItem({ quantity: 5.1, minQuantity: 5 });
    const result = applyStockAdjustment(item, -0.2, NOW);
    expect(result).toMatchObject({
      ok: true,
      value: { quantityAfter: 4.9, item: { quantity: 4.9, isLow: true } },
    });
  });
});

describe("expense categories", () => {
  const active = [
    { id: "c_1", name: "재료비", sortOrder: 0, isDefault: true, vatDeductible: true },
    { id: "c_2", name: "Rent", sortOrder: 3, isDefault: false, vatDeductible: false },
  ];

  it("이름 중복은 대소문자·공백을 무시하고, 자기 자신은 제외해요", () => {
    expect(checkCategoryName(active, " rent ")).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(checkCategoryName(active, "rent", "c_2")).toEqual({ ok: true, value: "rent" });
  });

  it("마지막 하나는 보관할 수 없고, 새 순서는 맨 뒤예요", () => {
    expect(checkCanArchiveCategory(active.slice(0, 1))).toMatchObject({ ok: false });
    expect(checkCanArchiveCategory(active)).toEqual({ ok: true, value: null });
    expect(nextCategorySortOrder(active)).toBe(4);
    expect(nextCategorySortOrder([])).toBe(0);
  });
});

describe("default expense categories", () => {
  it("재료비·임대료·공과금·소모품만 부가세 공제 대상으로 켜 둬요", () => {
    const categories = defaultExpenseCategories();
    expect(categories.map((c) => [c.name, c.vatDeductible])).toEqual([
      ["재료비", true],
      ["인건비", false],
      ["임대료", true],
      ["공과금", true],
      ["소모품", true],
      ["기타", false],
    ]);
    expect(categories.every((c) => c.isDefault)).toBe(true);
    expect(categories.map((c) => c.sortOrder)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe("applyStoreUpdate", () => {
  const store = {
    id: "s_1",
    name: "내 매장",
    businessType: "cafe",
    taxType: "unknown",
    defaultStartingCash: 0,
  } as const;

  it("과세 유형만 보내면 그것만 바뀌어요", () => {
    expect(applyStoreUpdate(store, { taxType: "simplified" })).toEqual({
      ...store,
      taxType: "simplified",
    });
  });

  it("보내지 않은 과세 유형은 그대로예요", () => {
    expect(applyStoreUpdate(store, { name: " 새 이름 " })).toEqual({ ...store, name: "새 이름" });
  });
});

describe("expenses", () => {
  const categories = {
    active: [{ id: "c_1", name: "재료비", sortOrder: 0, isDefault: true, vatDeductible: true }],
    archived: [
      { id: "c_9", name: "옛 카테고리", sortOrder: 1, isDefault: false, vatDeductible: false },
    ],
  };
  const input = { businessDate: "2026-12-18", categoryId: "c_1", amount: 1000 };

  it("보관된 카테고리는 새 지출에 쓸 수 없어요", () => {
    expect(newExpense({ ...input, categoryId: "c_9" }, categories, "ex_1", NOW)).toMatchObject({
      ok: false,
      message: ERROR_MESSAGES.ARCHIVED_CATEGORY,
    });
    expect(newExpense(input, categories, "ex_1", NOW)).toMatchObject({
      ok: true,
      value: { categoryName: "재료비" },
    });
  });

  it("카테고리를 바꾸지 않으면 보관 여부를 확인하지 않아요", () => {
    const current = buildExpense({ categoryId: "c_9", categoryName: "옛 카테고리" });
    expect(applyExpenseUpdate(current, { amount: 2000 }, categories, NOW)).toMatchObject({
      ok: true,
      value: { categoryId: "c_9", amount: 2000 },
    });
  });
});
