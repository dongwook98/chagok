import { describe, expect, it } from "vitest";

import type { Expense } from "@chagok/contracts";
import { VAL } from "@chagok/contracts";

import {
  expenseFormResolver,
  resolveDefaultCategoryId,
  toCreateInput,
  toUpdateInput,
} from "./expense-form";
import { groupByDate, sumAmounts, totalsByCategory } from "./group";
import { lastMonthRange, rangeFor, toListParams } from "./period";

const TODAY = "2026-12-18";

function expense(overrides: Partial<Expense>): Expense {
  return {
    id: "e",
    businessDate: TODAY,
    categoryId: "c_1",
    categoryName: "재료비",
    amount: 1000,
    memo: null,
    createdAt: "2026-12-18T01:00:00.000Z",
    updatedAt: "2026-12-18T01:00:00.000Z",
    ...overrides,
  };
}

describe("기간", () => {
  it("이번 달은 1일 ~ 오늘, 지난 달은 1일 ~ 말일이에요 (연초·윤년 포함)", () => {
    expect(rangeFor("thisMonth", TODAY, null)).toEqual({ from: "2026-12-01", to: TODAY });
    expect(rangeFor("lastMonth", TODAY, null)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(lastMonthRange("2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(lastMonthRange("2028-03-01")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("직접 선택은 고른 값, 아직 없으면 이번 달이에요", () => {
    const custom = { from: "2026-10-01", to: "2026-10-31" };
    expect(rangeFor("custom", TODAY, custom)).toEqual(custom);
    expect(rangeFor("custom", TODAY, null)).toEqual({ from: "2026-12-01", to: TODAY });
  });

  it("순서·92일·미래를 검사해요", () => {
    expect(toListParams({ from: "2026-12-01", to: TODAY }, "c_1", TODAY, "future")).toEqual({
      ok: true,
      params: { from: "2026-12-01", to: TODAY, categoryId: "c_1" },
    });
    expect(toListParams({ from: TODAY, to: "2026-12-01" }, null, TODAY, "future")).toEqual({
      ok: false,
      message: VAL.range.order,
    });
    expect(toListParams({ from: "2026-01-01", to: TODAY }, null, TODAY, "future")).toEqual({
      ok: false,
      message: VAL.range.max,
    });
    expect(toListParams({ from: TODAY, to: "2026-12-19" }, null, TODAY, "future")).toEqual({
      ok: false,
      message: "future",
    });
  });
});

describe("묶기·합계", () => {
  const items = [
    expense({ id: "a", businessDate: "2026-12-18", amount: 85000 }),
    expense({
      id: "b",
      businessDate: "2026-12-18",
      categoryId: "c_2",
      categoryName: "인건비",
      amount: 120000,
    }),
    expense({ id: "c", businessDate: "2026-12-17", amount: 30000 }),
  ];

  it("날짜별로 묶고 최신 날짜가 위예요", () => {
    const groups = groupByDate([...items].reverse());
    expect(groups.map((g) => [g.date, g.total, g.items.length])).toEqual([
      ["2026-12-18", 205000, 2],
      ["2026-12-17", 30000, 1],
    ]);
  });

  it("카테고리별 합계는 금액이 큰 순이에요", () => {
    expect(totalsByCategory(items)).toEqual([
      { categoryId: "c_2", name: "인건비", total: 120000 },
      { categoryId: "c_1", name: "재료비", total: 115000 },
    ]);
    expect(sumAmounts(items)).toBe(235000);
  });
});

describe("지출 폼", () => {
  const resolve = (values: Parameters<ReturnType<typeof expenseFormResolver>>[0]) =>
    expenseFormResolver(TODAY)(values, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
    });

  it("금액 0·카테고리 없음·미래 날짜는 오류예요", async () => {
    const result = await resolve({
      businessDate: "2026-12-19",
      categoryId: "",
      amount: 0,
      memo: "",
    });
    expect(result.errors.amount?.message).toBe(VAL.expense.amount.positive);
    expect(result.errors.categoryId?.message).toBe(VAL.expense.category.required);
    expect(result.errors.businessDate?.message).toBe(VAL.date.future);
  });

  it("올바른 값은 통과하고, 빈 메모는 null로 보내요", async () => {
    const values = { businessDate: TODAY, categoryId: "c_1", amount: 5000, memo: "  " };
    expect((await resolve(values)).errors).toEqual({});
    expect(toCreateInput(values)).toEqual({ ...values, memo: null });
  });

  it("수정은 바뀐 필드만 보내고, 메모를 지우면 null이에요", () => {
    const original = expense({ memo: "원두" });
    expect(
      toUpdateInput(original, {
        businessDate: TODAY,
        categoryId: "c_1",
        amount: 1000,
        memo: "원두",
      }),
    ).toBeNull();
    expect(
      toUpdateInput(original, { businessDate: TODAY, categoryId: "c_2", amount: 2000, memo: "" }),
    ).toEqual({ categoryId: "c_2", amount: 2000, memo: null });
  });

  it("기본 카테고리는 마지막 사용 카테고리, 없거나 보관됐으면 첫 카테고리예요", () => {
    const list = [{ id: "c_1" }, { id: "c_2" }];
    expect(resolveDefaultCategoryId(list, "c_2")).toBe("c_2");
    expect(resolveDefaultCategoryId(list, "c_9")).toBe("c_1");
    expect(resolveDefaultCategoryId(list, null)).toBe("c_1");
    expect(resolveDefaultCategoryId([], null)).toBe("");
  });
});
