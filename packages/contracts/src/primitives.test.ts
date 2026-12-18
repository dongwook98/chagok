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
