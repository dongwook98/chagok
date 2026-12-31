import { describe, expect, it } from "vitest";

import {
  CreateFixedCostInputSchema,
  FixedCostListSchema,
  FixedCostSchema,
  MAX_WON,
  UpdateFixedCostInputSchema,
  VAL,
} from "./index";

function firstMessage(result: { error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("FixedCostSchema", () => {
  const cost = { id: "fc_1", name: "인터넷·전화", amount: 44_000 };

  it("이름 1~20자, 0보다 큰 정수 금액을 받아요", () => {
    expect(FixedCostSchema.safeParse(cost).success).toBe(true);
    expect(FixedCostSchema.safeParse({ ...cost, name: "" }).success).toBe(false);
    expect(FixedCostSchema.safeParse({ ...cost, name: "가".repeat(21) }).success).toBe(false);
    expect(FixedCostSchema.safeParse({ ...cost, amount: 0 }).success).toBe(false);
    expect(FixedCostSchema.safeParse({ ...cost, amount: 1.5 }).success).toBe(false);
    expect(FixedCostSchema.safeParse({ id: "", name: "a", amount: 1 }).success).toBe(false);
  });

  it("목록은 items 배열이에요", () => {
    expect(FixedCostListSchema.safeParse({ items: [cost] }).success).toBe(true);
    expect(FixedCostListSchema.safeParse({ items: [{ ...cost, amount: -1 }] }).success).toBe(false);
  });
});

describe("CreateFixedCostInputSchema", () => {
  it("이름은 앞뒤 공백을 지우고 금액은 상한까지 받아요", () => {
    const parsed = CreateFixedCostInputSchema.parse({ name: "  포스기 대여 ", amount: MAX_WON });
    expect(parsed).toEqual({ name: "포스기 대여", amount: MAX_WON });
  });

  it("빈 이름·21자 이름·0원·상한 초과를 문구와 함께 거절해요", () => {
    expect(firstMessage(CreateFixedCostInputSchema.safeParse({ name: "   ", amount: 1000 }))).toBe(
      VAL.fixedCostName.required,
    );
    expect(
      firstMessage(CreateFixedCostInputSchema.safeParse({ name: "가".repeat(21), amount: 1000 })),
    ).toBe(VAL.fixedCostName.max);
    expect(firstMessage(CreateFixedCostInputSchema.safeParse({ name: "a", amount: 0 }))).toBe(
      VAL.expense.amount.positive,
    );
    expect(
      firstMessage(CreateFixedCostInputSchema.safeParse({ name: "a", amount: MAX_WON + 1 })),
    ).toBe(VAL.sale.amount.max);
    expect(CreateFixedCostInputSchema.safeParse({ name: "a" }).success).toBe(false);
  });
});

describe("UpdateFixedCostInputSchema", () => {
  it("보낸 필드만 검사하고, 하나는 있어야 해요", () => {
    expect(UpdateFixedCostInputSchema.safeParse({ name: "보험" }).success).toBe(true);
    expect(UpdateFixedCostInputSchema.safeParse({ amount: 30_000 }).success).toBe(true);
    expect(firstMessage(UpdateFixedCostInputSchema.safeParse({}))).toBe(VAL.update.empty);
    expect(UpdateFixedCostInputSchema.safeParse({ amount: 0 }).success).toBe(false);
    expect(UpdateFixedCostInputSchema.safeParse({ name: " " }).success).toBe(false);
  });
});
