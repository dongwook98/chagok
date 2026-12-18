import { describe, expect, it } from "vitest";

import { addDays } from "@/shared/lib";

import { hasTrendSales, sumTrend, toTrendBars } from "./trend";

const TODAY = "2026-12-18";

function points(days: number, totals: Partial<Record<number, number>> = {}) {
  return Array.from({ length: days }, (_, i) => ({
    date: addDays(TODAY, i - (days - 1)),
    total: totals[days - 1 - i] ?? 0,
  }));
}

describe("toTrendBars", () => {
  it("7일은 모든 막대에 M/D 라벨, 오늘만 강조하고 만 단위 값 라벨을 붙여요", () => {
    const bars = toTrendBars(points(7, { 0: 482000 }), TODAY);
    expect(bars.map((b) => b.axisLabel)).toEqual([
      "12/12",
      "12/13",
      "12/14",
      "12/15",
      "12/16",
      "12/17",
      "12/18",
    ]);
    expect(bars.filter((b) => b.highlighted).map((b) => b.id)).toEqual([TODAY]);
    expect(bars.at(-1)).toMatchObject({
      valueLabel: "48만",
      ariaLabel: "12월 18일 (금) 482,000원",
      tooltipTitle: "12월 18일 (금)",
    });
    expect(bars[0]?.valueLabel).toBeUndefined();
  });
  it("30일은 오늘부터 5일 간격으로만 라벨을 보여줘요", () => {
    const bars = toTrendBars(points(30), TODAY);
    const labeled = bars.filter((b) => b.axisLabel).map((b) => b.axisLabel);
    expect(labeled).toEqual(["11/23", "11/28", "12/3", "12/8", "12/13", "12/18"]);
    expect(bars.at(-1)?.axisLabel).toBe("12/18");
  });
  it("0원인 날도 막대와 aria-label이 있어요", () => {
    const [first] = toTrendBars(points(7), TODAY);
    expect(first).toMatchObject({ value: 0, ariaLabel: "12월 12일 (토) 0원" });
  });
});

describe("sumTrend / hasTrendSales", () => {
  it("구간 합계와 전부 0 여부를 계산해요", () => {
    const pts = points(7, { 0: 100, 3: 250 });
    expect(sumTrend(pts)).toBe(350);
    expect(hasTrendSales(pts)).toBe(true);
    expect(hasTrendSales(points(7))).toBe(false);
  });
});
