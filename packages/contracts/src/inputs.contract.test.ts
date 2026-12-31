import { describe, expect, it } from "vitest";

import {
  CreateExpenseCategoryInputSchema,
  CreateExpenseInputSchema,
  CreateInventoryItemInputSchema,
  CreateSalesEntryInputSchema,
  CreateStockAdjustmentInputSchema,
  ExpenseListParamsSchema,
  InventoryListParamsSchema,
  SalesListParamsSchema,
  SalesSummarySchema,
  UpdateExpenseCategoryInputSchema,
  UpdateExpenseInputSchema,
  UpdateInventoryItemInputSchema,
  UpdateSalesEntryInputSchema,
  VAL,
} from "./index";

/** 첫 오류의 경로와 문구 */
function firstIssue(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  const issue = result.error?.issues[0];
  return { success: result.success, path: issue?.path, message: issue?.message };
}

const sale = { businessDate: "2026-12-18", card: 120000, cash: 30000, transfer: 0, delivery: 0 };

describe("CreateSalesEntryInputSchema", () => {
  it("API-SPEC 요청을 통과시켜요 (메모는 선택)", () => {
    expect(CreateSalesEntryInputSchema.safeParse({ ...sale, memo: "점심" }).success).toBe(true);
    expect(CreateSalesEntryInputSchema.safeParse(sale).success).toBe(true);
    expect(CreateSalesEntryInputSchema.safeParse({ ...sale, memo: null }).success).toBe(true);
  });

  it("모든 금액이 0이면 total 경로로 VAL.sale.anyPositive를 줘요", () => {
    const result = CreateSalesEntryInputSchema.safeParse({ ...sale, card: 0, cash: 0 });
    expect(firstIssue(result)).toEqual({
      success: false,
      path: ["total"],
      message: VAL.sale.anyPositive,
    });
  });

  it.each([
    ["음수", { card: -1 }, VAL.sale.amount.min],
    ["소수", { cash: 1.5 }, VAL.sale.amount.min],
    ["문자열", { cash: "1000" }, VAL.sale.amount.min],
    ["10자리 초과", { card: 10_000_000_000 }, VAL.sale.amount.max],
  ])("금액이 %s이면 거절해요", (_name, patch, message) => {
    const result = CreateSalesEntryInputSchema.safeParse({ ...sale, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("9,999,999,999원은 통과해요", () => {
    expect(CreateSalesEntryInputSchema.safeParse({ ...sale, card: 9_999_999_999 }).success).toBe(
      true,
    );
  });

  it("날짜가 없으면 VAL.date.required, 없는 날짜는 거절해요", () => {
    const rest = { ...sale, businessDate: undefined };
    expect(firstIssue(CreateSalesEntryInputSchema.safeParse(rest)).message).toBe(VAL.date.required);
    expect(
      firstIssue(CreateSalesEntryInputSchema.safeParse({ ...sale, businessDate: "" })).message,
    ).toBe(VAL.date.required);
    expect(
      CreateSalesEntryInputSchema.safeParse({ ...sale, businessDate: "2026-02-31" }).success,
    ).toBe(false);
  });

  it("메모는 200자까지예요", () => {
    expect(CreateSalesEntryInputSchema.safeParse({ ...sale, memo: "가".repeat(200) }).success).toBe(
      true,
    );
    const result = CreateSalesEntryInputSchema.safeParse({ ...sale, memo: "가".repeat(201) });
    expect(firstIssue(result)).toEqual({ success: false, path: ["memo"], message: VAL.memo.max });
  });
});

describe("UpdateSalesEntryInputSchema", () => {
  it("보낸 필드만 검증해요", () => {
    expect(UpdateSalesEntryInputSchema.safeParse({ cash: 5000 }).success).toBe(true);
    expect(UpdateSalesEntryInputSchema.safeParse({ memo: null }).success).toBe(true);
  });

  it("빈 객체는 VAL.update.empty예요", () => {
    expect(firstIssue(UpdateSalesEntryInputSchema.safeParse({})).message).toBe(VAL.update.empty);
  });

  it("네 금액을 모두 보내고 전부 0이면 거절해요", () => {
    const result = UpdateSalesEntryInputSchema.safeParse({
      card: 0,
      cash: 0,
      transfer: 0,
      delivery: 0,
    });
    expect(firstIssue(result).path).toEqual(["total"]);
  });
});

describe("SalesListParamsSchema", () => {
  it("양 끝을 포함해 92일까지 허용해요", () => {
    expect(SalesListParamsSchema.safeParse({ from: "2026-09-18", to: "2026-12-18" }).success).toBe(
      true,
    ); // 9/18~12/18 = 92일
    const tooLong = SalesListParamsSchema.safeParse({ from: "2026-09-17", to: "2026-12-18" });
    expect(firstIssue(tooLong)).toEqual({ success: false, path: ["to"], message: VAL.range.max });
  });

  it("시작일이 종료일보다 늦으면 VAL.range.order예요", () => {
    const result = SalesListParamsSchema.safeParse({ from: "2026-12-18", to: "2026-12-17" });
    expect(firstIssue(result).message).toBe(VAL.range.order);
  });

  it("같은 날은 1일이에요", () => {
    expect(SalesListParamsSchema.safeParse({ from: "2026-12-18", to: "2026-12-18" }).success).toBe(
      true,
    );
  });
});

describe("SalesSummarySchema", () => {
  it("API-SPEC 응답을 통과시켜요", () => {
    expect(
      SalesSummarySchema.safeParse({
        date: "2026-12-18",
        total: 482000,
        salesByMethod: { card: 300000, cash: 82000, transfer: 0, delivery: 100000 },
      }).success,
    ).toBe(true);
  });
});

const expense = { businessDate: "2026-12-18", categoryId: "c_1", amount: 85000, memo: "원두" };

describe("CreateExpenseInputSchema", () => {
  it("API-SPEC 요청을 통과시켜요", () => {
    expect(CreateExpenseInputSchema.safeParse(expense).success).toBe(true);
  });

  it("금액은 0보다 커야 해요", () => {
    const result = CreateExpenseInputSchema.safeParse({ ...expense, amount: 0 });
    expect(firstIssue(result)).toEqual({
      success: false,
      path: ["amount"],
      message: VAL.expense.amount.positive,
    });
  });

  it("카테고리가 비면 VAL.expense.category.required예요", () => {
    expect(
      firstIssue(CreateExpenseInputSchema.safeParse({ ...expense, categoryId: "" })).message,
    ).toBe(VAL.expense.category.required);
    const rest = { ...expense, categoryId: undefined };
    expect(firstIssue(CreateExpenseInputSchema.safeParse(rest)).message).toBe(
      VAL.expense.category.required,
    );
  });

  it("10자리 초과 금액은 VAL.sale.amount.max예요", () => {
    expect(
      firstIssue(CreateExpenseInputSchema.safeParse({ ...expense, amount: 10_000_000_000 }))
        .message,
    ).toBe(VAL.sale.amount.max);
  });
});

describe("UpdateExpenseInputSchema", () => {
  it("일부 필드만 보내도 돼요", () => {
    expect(UpdateExpenseInputSchema.safeParse({ amount: 1000 }).success).toBe(true);
  });
  it("빈 객체와 0원은 거절해요", () => {
    expect(UpdateExpenseInputSchema.safeParse({}).success).toBe(false);
    expect(UpdateExpenseInputSchema.safeParse({ amount: 0 }).success).toBe(false);
  });
});

describe("ExpenseListParamsSchema", () => {
  it("categoryId는 선택이고 기간 규칙은 매출과 같아요", () => {
    expect(
      ExpenseListParamsSchema.safeParse({ from: "2026-12-01", to: "2026-12-18", categoryId: "c_1" })
        .success,
    ).toBe(true);
    expect(
      ExpenseListParamsSchema.safeParse({ from: "2026-12-18", to: "2026-12-01" }).success,
    ).toBe(false);
  });
});

describe("expense category 입력", () => {
  it("이름은 앞뒤 공백을 지우고 1~20자예요", () => {
    const parsed = CreateExpenseCategoryInputSchema.parse({ name: "  포장재 " });
    expect(parsed.name).toBe("포장재");
    expect(firstIssue(CreateExpenseCategoryInputSchema.safeParse({ name: "   " })).message).toBe(
      VAL.categoryName.required,
    );
    expect(CreateExpenseCategoryInputSchema.safeParse({ name: "가".repeat(20) }).success).toBe(
      true,
    );
    expect(
      firstIssue(CreateExpenseCategoryInputSchema.safeParse({ name: "가".repeat(21) })).message,
    ).toBe(VAL.categoryName.max);
  });

  it("수정은 이름 또는 sortOrder 중 하나는 있어야 해요", () => {
    expect(UpdateExpenseCategoryInputSchema.safeParse({ name: "포장" }).success).toBe(true);
    expect(UpdateExpenseCategoryInputSchema.safeParse({ sortOrder: 2 }).success).toBe(true);
    expect(UpdateExpenseCategoryInputSchema.safeParse({ vatDeductible: false }).success).toBe(true);
    expect(UpdateExpenseCategoryInputSchema.safeParse({ vatDeductible: "yes" }).success).toBe(
      false,
    );
    expect(UpdateExpenseCategoryInputSchema.safeParse({}).success).toBe(false);
  });
});

const item = { name: "우유", unit: "L", quantity: 10, minQuantity: 5 };

describe("CreateInventoryItemInputSchema", () => {
  it("API-SPEC 요청을 통과시켜요", () => {
    expect(CreateInventoryItemInputSchema.safeParse(item).success).toBe(true);
  });

  it("이름 1~30자, 단위는 ea kg L만이에요", () => {
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, name: "" })).message,
    ).toBe(VAL.itemName.required);
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, name: "가".repeat(31) }))
        .message,
    ).toBe(VAL.itemName.max);
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, unit: "ml" })).message,
    ).toBe(VAL.unit.required);
  });

  it("수량은 0 이상 소수 둘째 자리까지예요", () => {
    expect(CreateInventoryItemInputSchema.safeParse({ ...item, quantity: 1.15 }).success).toBe(
      true,
    );
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, quantity: -1 })).message,
    ).toBe(VAL.quantity.min);
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, minQuantity: -1 })).message,
    ).toBe(VAL.minQuantity.min);
    expect(
      firstIssue(CreateInventoryItemInputSchema.safeParse({ ...item, quantity: 1.234 })).message,
    ).toBe(VAL.quantity.decimals);
  });
});

describe("UpdateInventoryItemInputSchema", () => {
  it("이름·단위·최소 수량만 바꿀 수 있어요", () => {
    expect(UpdateInventoryItemInputSchema.safeParse({ name: "두유" }).success).toBe(true);
    expect(UpdateInventoryItemInputSchema.safeParse({ minQuantity: 2.5 }).success).toBe(true);
  });
  it("수량을 보내거나 빈 객체면 거절해요", () => {
    expect(UpdateInventoryItemInputSchema.safeParse({ quantity: 3 }).success).toBe(false);
    expect(UpdateInventoryItemInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("InventoryListParamsSchema", () => {
  it("lowStock 쿼리 문자열을 boolean으로 바꿔요", () => {
    expect(InventoryListParamsSchema.parse({ lowStock: "true" })).toEqual({ lowStock: true });
    expect(InventoryListParamsSchema.parse({ lowStock: "false" })).toEqual({ lowStock: false });
    expect(InventoryListParamsSchema.parse({})).toEqual({});
    expect(InventoryListParamsSchema.safeParse({ lowStock: "1" }).success).toBe(false);
  });
});

describe("CreateStockAdjustmentInputSchema", () => {
  it.each([-3, 3, 0.25, -1.15])("%s는 통과해요", (delta) => {
    expect(CreateStockAdjustmentInputSchema.safeParse({ delta }).success).toBe(true);
  });

  it("0은 VAL.delta.required, 셋째 자리는 VAL.quantity.decimals예요", () => {
    expect(firstIssue(CreateStockAdjustmentInputSchema.safeParse({ delta: 0 })).message).toBe(
      VAL.delta.required,
    );
    expect(firstIssue(CreateStockAdjustmentInputSchema.safeParse({ delta: 0.001 })).message).toBe(
      VAL.quantity.decimals,
    );
    expect(CreateStockAdjustmentInputSchema.safeParse({}).success).toBe(false);
  });
});
