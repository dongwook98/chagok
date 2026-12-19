import { describe, expect, it } from "vitest";

import { cashDiffKind, cashDiffOf, cashExpectedOf, resolveClosingDate } from "./cash";

describe("현금 시재 계산", () => {
  it("예상 현금은 시작 시재 + 현금 매출이에요 (API-SPEC 예시)", () => {
    expect(cashExpectedOf(50_000, 82_000)).toBe(132_000);
  });

  it("차액은 실제 − 예상이고, 실제 현금을 안 셌으면 null이에요", () => {
    expect(cashDiffOf(130_000, 132_000)).toBe(-2_000);
    expect(cashDiffOf(134_000, 132_000)).toBe(2_000);
    expect(cashDiffOf(null, 132_000)).toBeNull();
  });

  it("차액 문구 종류", () => {
    expect(cashDiffKind(0)).toBe("zero");
    expect(cashDiffKind(-1)).toBe("minus");
    expect(cashDiffKind(500)).toBe("plus");
  });
});

describe("resolveClosingDate", () => {
  const today = "2026-12-18";
  it("지난 날짜와 오늘은 그대로예요", () => {
    expect(resolveClosingDate("2026-12-01", today)).toBe("2026-12-01");
    expect(resolveClosingDate(today, today)).toBe(today);
  });
  it("없거나 형식이 틀렸거나 미래면 오늘이에요", () => {
    expect(resolveClosingDate(undefined, today)).toBe(today);
    expect(resolveClosingDate("2026-13-01", today)).toBe(today);
    expect(resolveClosingDate("2026-12-19", today)).toBe(today);
  });
});
