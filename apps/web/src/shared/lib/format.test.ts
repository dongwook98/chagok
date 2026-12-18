import { describe, expect, it } from "vitest";

import { formatSignedWon, formatWon } from "./format";

describe("formatWon", () => {
  it("천 단위로 끊고 '원'을 붙여요", () => {
    expect(formatWon(482000)).toBe("482,000원");
    expect(formatWon(0)).toBe("0원");
    expect(formatWon(1234567)).toBe("1,234,567원");
  });
  it("음수는 앞에 -를 붙여요", () => {
    expect(formatWon(-12000)).toBe("-12,000원");
  });
});

describe("formatSignedWon", () => {
  it("양수는 +, 음수는 -를 붙여요", () => {
    expect(formatSignedWon(52000)).toBe("+52,000원");
    expect(formatSignedWon(-3000)).toBe("-3,000원");
    expect(formatSignedWon(0)).toBe("0원");
  });
});
