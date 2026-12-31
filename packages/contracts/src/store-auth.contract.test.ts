import { describe, expect, it } from "vitest";

import { SessionSchema, UpdateStoreInputSchema, VAL } from "./index";

function firstIssue(input: unknown) {
  const issue = UpdateStoreInputSchema.safeParse(input).error?.issues[0];
  return { path: issue?.path, message: issue?.message };
}

describe("UpdateStoreInputSchema", () => {
  it("바꿀 필드 하나만 있어도 통과하고, 이름은 앞뒤 공백을 지워요", () => {
    expect(UpdateStoreInputSchema.parse({ name: "  민지네 카페 " })).toEqual({
      name: "민지네 카페",
    });
    expect(UpdateStoreInputSchema.safeParse({ businessType: "bakery" }).success).toBe(true);
    expect(UpdateStoreInputSchema.safeParse({ defaultStartingCash: 0 }).success).toBe(true);
  });

  it("빈 객체는 VAL.update.empty예요", () => {
    expect(firstIssue({})).toMatchObject({ message: VAL.update.empty });
  });

  it("이름은 1~30자예요", () => {
    expect(firstIssue({ name: "   " })).toEqual({
      path: ["name"],
      message: VAL.storeName.required,
    });
    expect(firstIssue({ name: "가".repeat(31) })).toEqual({
      path: ["name"],
      message: VAL.storeName.max,
    });
    expect(UpdateStoreInputSchema.safeParse({ name: "가".repeat(30) }).success).toBe(true);
  });

  it("업종은 정해진 5개 중 하나예요", () => {
    expect(firstIssue({ businessType: "bar" })).toEqual({
      path: ["businessType"],
      message: VAL.businessType.required,
    });
  });

  it("과세 유형은 정해진 4개 중 하나예요", () => {
    expect(UpdateStoreInputSchema.safeParse({ taxType: "simplified" }).success).toBe(true);
    expect(firstIssue({ taxType: "etc" })).toEqual({
      path: ["taxType"],
      message: VAL.taxType.required,
    });
    expect(firstIssue({ taxType: null })).toEqual({
      path: ["taxType"],
      message: VAL.taxType.required,
    });
  });

  it("기본 시작 시재는 0 이상 정수, 9,999,999,999 이하예요", () => {
    expect(firstIssue({ defaultStartingCash: -1 })).toEqual({
      path: ["defaultStartingCash"],
      message: VAL.defaultStartingCash.min,
    });
    expect(firstIssue({ defaultStartingCash: 1.5 }).message).toBe(VAL.defaultStartingCash.min);
    expect(firstIssue({ defaultStartingCash: 10_000_000_000 })).toEqual({
      path: ["defaultStartingCash"],
      message: VAL.sale.amount.max,
    });
    expect(UpdateStoreInputSchema.safeParse({ defaultStartingCash: 9_999_999_999 }).success).toBe(
      true,
    );
  });
});

describe("SessionSchema", () => {
  const store = { id: "s_1", name: "민지네 카페", businessType: "cafe" };
  it("사용자와 매장 요약을 받아요", () => {
    const session = { user: { id: "u_1", email: "owner@example.com" }, store, isDemo: false };
    expect(SessionSchema.parse(session)).toEqual(session);
  });
  it("isDemo가 없으면 거절해요", () => {
    const session = { user: { id: "u_1", email: "owner@example.com" }, store };
    expect(SessionSchema.safeParse(session).success).toBe(false);
  });
  it("사용자나 매장이 없으면 거절해요", () => {
    expect(SessionSchema.safeParse({ store }).success).toBe(false);
    expect(SessionSchema.safeParse({ user: { id: "u_1", email: "a@b.c" } }).success).toBe(false);
  });
});
