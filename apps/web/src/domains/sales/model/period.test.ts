import { describe, expect, it } from "vitest";

import { formatPeriod, lastMonthRange, resolvePeriod, thisMonthRange } from "./period";

const TODAY = "2026-12-18";

describe("기간", () => {
  it("이번 달은 1일부터 오늘까지예요", () => {
    expect(thisMonthRange(TODAY)).toEqual({ from: "2026-12-01", to: TODAY });
  });

  it("지난 달은 1일부터 말일까지예요 (연초면 지난해 12월)", () => {
    expect(lastMonthRange(TODAY)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(lastMonthRange("2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(lastMonthRange("2027-03-31")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });

  it.each([
    [{ from: "", to: TODAY }, "날짜를 선택해 주세요"],
    [{ from: "2026-12-10", to: "2026-12-19" }, "오늘 이후 날짜는 선택할 수 없어요"],
    [{ from: "2026-12-10", to: "2026-12-01" }, "시작일이 종료일보다 늦어요"],
    [{ from: "2026-09-17", to: TODAY }, "기간은 92일까지 볼 수 있어요"],
  ])("직접 선택 %o → %s", (custom, error) => {
    const result = resolvePeriod("custom", custom, TODAY);
    expect(result.ok ? null : result.error).toBe(error);
  });

  it("양 끝 포함 92일은 볼 수 있어요", () => {
    expect(resolvePeriod("custom", { from: "2026-09-18", to: TODAY }, TODAY)).toEqual({
      ok: true,
      params: { from: "2026-09-18", to: TODAY },
    });
  });

  it("기간 표기는 '12월 1일 ~ 12월 18일', 하루면 날짜 하나예요", () => {
    expect(formatPeriod({ from: "2026-12-01", to: TODAY })).toBe("12월 1일 ~ 12월 18일");
    expect(formatPeriod({ from: TODAY, to: TODAY })).toBe("12월 18일");
  });
});
