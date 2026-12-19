import { describe, expect, it } from "vitest";

import { formatManWon, formatQuantity, formatSignedWon, formatWon } from "./format";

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

describe("formatManWon", () => {
  it("1만 이상은 만 단위로 줄여요", () => {
    expect(formatManWon(482000)).toBe("48만");
    expect(formatManWon(10000)).toBe("1만");
    expect(formatManWon(1_250_000)).toBe("125만");
  });
  it("1만 미만은 전체 금액이에요", () => {
    expect(formatManWon(0)).toBe("0원");
    expect(formatManWon(9999)).toBe("9,999원");
  });
  it("반올림해요", () => {
    expect(formatManWon(484999)).toBe("48만");
    expect(formatManWon(485000)).toBe("49만");
  });
});

describe("formatQuantity", () => {
  it("단위를 붙이고 소수는 필요한 자리까지만 보여줘요", () => {
    expect(formatQuantity(2, "L")).toBe("2L");
    expect(formatQuantity(1.5, "kg")).toBe("1.5kg");
    expect(formatQuantity(1.25, "kg")).toBe("1.25kg");
    expect(formatQuantity(0, "개")).toBe("0개");
    expect(formatQuantity(1000, "개")).toBe("1,000개");
  });
});
