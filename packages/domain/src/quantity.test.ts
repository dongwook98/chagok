import { describe, expect, it } from "vitest";

import { addQuantity, fromCenti, hasAtMostTwoDecimals, isLowQuantity, toCenti } from "./quantity";

describe("quantity", () => {
  it("addQuantity(0.1, 0.2)는 0.3이에요", () => {
    expect(addQuantity(0.1, 0.2)).toBe(0.3);
    expect(addQuantity(1.15, -0.05)).toBe(1.1);
    expect(addQuantity(2, -3)).toBe(-1);
  });

  it("toCenti·fromCenti는 서로 되돌려요", () => {
    expect(toCenti(1.15)).toBe(115);
    expect(fromCenti(115)).toBe(1.15);
    expect(fromCenti(toCenti(0.1 + 0.2))).toBe(0.3);
  });

  it("재고 부족은 최소 수량보다 적을 때만이에요", () => {
    expect(isLowQuantity(2, 5)).toBe(true);
    expect(isLowQuantity(3, 3)).toBe(false);
    expect(isLowQuantity(0.1 + 0.2, 0.3)).toBe(false);
  });

  it("소수 둘째 자리까지만 허용해요", () => {
    expect(hasAtMostTwoDecimals("1.25")).toBe(true);
    expect(hasAtMostTwoDecimals("1.")).toBe(true);
    expect(hasAtMostTwoDecimals("")).toBe(true);
    expect(hasAtMostTwoDecimals("1.234")).toBe(false);
  });
});
