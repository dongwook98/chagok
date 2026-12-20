import { describe, expect, it } from "vitest";

import { ApiErrorBodySchema, ErrorCodeSchema, HealthSchema } from "./index";

describe("common contract", () => {
  it("오류 코드를 검증해요", () => {
    expect(ErrorCodeSchema.safeParse("DAY_CLOSED").success).toBe(true);
    expect(ErrorCodeSchema.safeParse("DEMO_READ_ONLY").success).toBe(true);
    expect(ErrorCodeSchema.safeParse("BOOM").success).toBe(false);
  });
  it("오류 envelope의 details는 선택이에요", () => {
    expect(
      ApiErrorBodySchema.safeParse({ error: { code: "NOT_FOUND", message: "없어요" } }).success,
    ).toBe(true);
    expect(
      ApiErrorBodySchema.safeParse({
        error: {
          code: "VALIDATION_ERROR",
          message: "금액은 0보다 커야 해요",
          details: [{ path: ["items", 0, "amount"], message: "금액은 0보다 커야 해요" }],
        },
      }).success,
    ).toBe(true);
    expect(ApiErrorBodySchema.safeParse({ error: { code: "NOPE", message: "x" } }).success).toBe(
      false,
    );
  });
  it("health는 ok와 ISO 시각을 가져요", () => {
    expect(HealthSchema.safeParse({ ok: true, serverTime: new Date().toISOString() }).success).toBe(
      true,
    );
    expect(HealthSchema.safeParse({ ok: false, serverTime: "2026-12-18T00:00:00Z" }).success).toBe(
      false,
    );
    expect(HealthSchema.safeParse({ ok: true, serverTime: "어제" }).success).toBe(false);
  });
});
