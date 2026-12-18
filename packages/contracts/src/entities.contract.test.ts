import { describe, expect, it } from "vitest";

import {
  ClosingSchema,
  ExpenseSchema,
  InventoryItemSchema,
  QuantitySchema,
  SalesEntrySchema,
  StoreSchema,
} from "./index";

const timestamps = { createdAt: "2026-12-18T03:00:00Z", updatedAt: "2026-12-18T03:00:00Z" };

describe("StoreSchema", () => {
  it("이름은 1~30자예요", () => {
    const store = { id: "s_1", businessType: "cafe", defaultStartingCash: 50000 };
    expect(StoreSchema.safeParse({ ...store, name: "민지네 카페" }).success).toBe(true);
    expect(StoreSchema.safeParse({ ...store, name: "" }).success).toBe(false);
    expect(StoreSchema.safeParse({ ...store, name: "가".repeat(31) }).success).toBe(false);
    expect(StoreSchema.safeParse({ ...store, name: "a", businessType: "bar" }).success).toBe(false);
  });
});

describe("SalesEntrySchema", () => {
  const entry = {
    id: "sl_1",
    businessDate: "2026-12-18",
    card: 120000,
    cash: 30000,
    transfer: 0,
    delivery: 0,
    total: 150000,
    memo: null,
    ...timestamps,
  };

  it("API-SPEC 응답 모양을 통과시켜요", () => {
    expect(SalesEntrySchema.safeParse({ ...entry, memo: "점심" }).success).toBe(true);
  });

  it("음수 금액과 200자 넘는 메모를 거절해요", () => {
    expect(SalesEntrySchema.safeParse({ ...entry, cash: -1 }).success).toBe(false);
    expect(SalesEntrySchema.safeParse({ ...entry, memo: "가".repeat(201) }).success).toBe(false);
  });
});

describe("ExpenseSchema", () => {
  const expense = {
    id: "ex_1",
    businessDate: "2026-12-18",
    categoryId: "c_1",
    categoryName: "재료비",
    amount: 85000,
    memo: null,
    ...timestamps,
  };

  it("지출 금액은 0보다 커야 해요", () => {
    expect(ExpenseSchema.safeParse(expense).success).toBe(true);
    const result = ExpenseSchema.safeParse({ ...expense, amount: 0 });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("금액은 0보다 커야 해요");
  });
});

describe("QuantitySchema", () => {
  it.each([0, 1.15, 0.3, 2, 10000.01])("%s는 통과해요", (value) => {
    expect(QuantitySchema.safeParse(value).success).toBe(true);
  });

  it.each([-0.01, 1.234, 100_000_000])("%s는 거절해요", (value) => {
    expect(QuantitySchema.safeParse(value).success).toBe(false);
  });
});

describe("InventoryItemSchema", () => {
  it("단위는 ea kg L만 허용해요", () => {
    const item = {
      id: "i_1",
      name: "우유",
      quantity: 2,
      minQuantity: 5,
      isLow: true,
      updatedAt: "2026-12-18T01:00:00Z",
    };
    expect(InventoryItemSchema.safeParse({ ...item, unit: "L" }).success).toBe(true);
    expect(InventoryItemSchema.safeParse({ ...item, unit: "ml" }).success).toBe(false);
  });
});

describe("ClosingSchema", () => {
  const open = {
    date: "2026-12-18",
    status: "open",
    salesByMethod: { card: 300000, cash: 82000, transfer: 0, delivery: 100000 },
    expenseTotal: 120000,
    startingCash: 50000,
    cashExpected: 132000,
    cashCounted: null,
    cashDiff: null,
    memo: null,
    closedAt: null,
    reopenedAt: null,
  };

  it("마감 전 미리보기(null 필드)를 통과시켜요", () => {
    expect(ClosingSchema.safeParse(open).success).toBe(true);
  });

  it("cashDiff는 음수일 수 있고 cashCounted는 음수가 될 수 없어요", () => {
    const closed = {
      ...open,
      status: "closed",
      cashCounted: 130000,
      closedAt: "2026-12-18T14:00:00Z",
    };
    expect(ClosingSchema.safeParse({ ...closed, cashDiff: -2000 }).success).toBe(true);
    expect(ClosingSchema.safeParse({ ...closed, cashCounted: -1, cashDiff: -2000 }).success).toBe(
      false,
    );
  });
});
