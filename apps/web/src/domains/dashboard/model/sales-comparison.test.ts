import { describe, expect, it } from "vitest";

import { getSalesComparison } from "./sales-comparison";

describe("getSalesComparison (CMP.* 6규칙)", () => {
  it("1. 오늘 0 · 어제 0 → none", () => {
    expect(getSalesComparison(0, 0)).toEqual({
      rule: "none",
      message: "아직 오늘 매출이 없어요",
    });
  });
  it("2. 오늘 0 · 어제 > 0 → noToday (어제 금액을 알려줘요)", () => {
    expect(getSalesComparison(0, -410000)).toEqual({
      rule: "noToday",
      message: "아직 오늘 매출이 없어요. 어제는 410,000원 벌었어요",
    });
  });
  it("3. 어제 0 · 오늘 > 0 → noYesterday (diff가 양수여도 4번보다 먼저예요)", () => {
    expect(getSalesComparison(482000, 482000)).toEqual({
      rule: "noYesterday",
      message: "어제는 매출 기록이 없어요",
    });
  });
  it("4. diff > 0 → more", () => {
    expect(getSalesComparison(482000, 52000)).toEqual({
      rule: "more",
      message: "어제보다 52,000원 더 벌었어요",
    });
  });
  it("5. diff < 0 → less (절댓값)", () => {
    expect(getSalesComparison(380000, -30000)).toEqual({
      rule: "less",
      message: "어제보다 30,000원 적게 벌었어요",
    });
  });
  it("6. diff = 0 → equal", () => {
    expect(getSalesComparison(410000, 0)).toEqual({
      rule: "equal",
      message: "어제와 똑같이 벌었어요",
    });
  });
});
