import { describe, expect, it } from "vitest";

import { CloseDayInputSchema } from "./closing.contract";
import { VAL } from "./validation";

function firstMessage(value: unknown, path: string) {
  const result = CloseDayInputSchema.safeParse(value);
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === path)?.message;
}

describe("CloseDayInputSchema", () => {
  it("API-SPEC 예시 요청을 통과시켜요 (메모는 선택)", () => {
    expect(
      CloseDayInputSchema.safeParse({ startingCash: 50000, cashCounted: 130000, memo: "동전 부족" })
        .success,
    ).toBe(true);
    expect(CloseDayInputSchema.safeParse({ startingCash: 0, cashCounted: 0 }).success).toBe(true);
  });

  it("실제 현금을 아직 안 셌으면(null) 필수 오류예요", () => {
    expect(firstMessage({ startingCash: 50000, cashCounted: null }, "cashCounted")).toBe(
      VAL.cashCounted.required,
    );
  });

  it("음수·소수는 필드별 min 문구, 상한을 넘으면 max 문구예요", () => {
    expect(firstMessage({ startingCash: -1, cashCounted: 0 }, "startingCash")).toBe(
      VAL.startingCash.min,
    );
    expect(firstMessage({ startingCash: 0, cashCounted: 1.5 }, "cashCounted")).toBe(
      VAL.cashCounted.min,
    );
    expect(firstMessage({ startingCash: 10_000_000_000, cashCounted: 0 }, "startingCash")).toBe(
      VAL.sale.amount.max,
    );
  });

  it("메모는 200자까지예요", () => {
    expect(firstMessage({ startingCash: 0, cashCounted: 0, memo: "가".repeat(201) }, "memo")).toBe(
      VAL.memo.max,
    );
  });
});

describe("CloseDayInputSchema 빠진 값", () => {
  it("실제 현금이 없으면(undefined) 필수 오류예요", () => {
    expect(firstMessage({ startingCash: 0 }, "cashCounted")).toBe(VAL.cashCounted.required);
  });
});
