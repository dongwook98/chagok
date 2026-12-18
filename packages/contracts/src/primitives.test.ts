import { describe, expect, it } from "vitest";

import { IsoDateSchema, PaymentMethodSchema, WonSchema } from "./index";

describe("primitives", () => {
  it("Won은 0 이상의 정수만 허용해요", () => {
    expect(WonSchema.safeParse(482000).success).toBe(true);
    expect(WonSchema.safeParse(-1).success).toBe(false);
    expect(WonSchema.safeParse(1.5).success).toBe(false);
  });
  it("IsoDate와 PaymentMethod를 검증해요", () => {
    expect(IsoDateSchema.safeParse("2026-12-18").success).toBe(true);
    expect(IsoDateSchema.safeParse("12/18").success).toBe(false);
    expect(PaymentMethodSchema.safeParse("card").success).toBe(true);
    expect(PaymentMethodSchema.safeParse("bitcoin").success).toBe(false);
  });
});

describe("IsoDate 달력 검증", () => {
  it("존재하지 않는 날짜를 거절해요", () => {
    expect(IsoDateSchema.safeParse("2026-02-31").success).toBe(false);
    expect(IsoDateSchema.safeParse("2026-13-01").success).toBe(false);
    expect(IsoDateSchema.safeParse("2026-00-10").success).toBe(false);
  });

  it("윤년 2월 29일만 통과시켜요", () => {
    expect(IsoDateSchema.safeParse("2028-02-29").success).toBe(true);
    expect(IsoDateSchema.safeParse("2026-02-29").success).toBe(false);
  });
});
