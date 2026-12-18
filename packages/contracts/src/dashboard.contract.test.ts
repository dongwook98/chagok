import { describe, expect, it } from "vitest";

import { DashboardQuerySchema, DashboardSchema } from "./index";

describe("DashboardQuerySchema", () => {
  it("아무것도 안 보내면 date 없이 range 7이에요", () => {
    expect(DashboardQuerySchema.parse({})).toEqual({ range: 7 });
  });

  it("쿼리 문자열 range를 숫자로 바꿔요", () => {
    expect(DashboardQuerySchema.parse({ range: "30" }).range).toBe(30);
    expect(DashboardQuerySchema.parse({ range: "7", date: "2026-12-18" })).toEqual({
      date: "2026-12-18",
      range: 7,
    });
  });

  it.each(["9", "0", "", "abc", "7.5", "-7"])("range=%j는 거절해요", (range) => {
    const result = DashboardQuerySchema.safeParse({ range });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0]?.message).toBe("range는 7 또는 30이어야 해요");
  });

  it.each(["2026-12-1", "12/18", "", "2026-02-31", "2026-13-01"])("date=%j는 거절해요", (date) => {
    expect(DashboardQuerySchema.safeParse({ date }).success).toBe(false);
  });
});

const valid = {
  date: "2026-12-18",
  today: {
    sales: 482000,
    expenses: 120000,
    salesByMethod: { card: 300000, cash: 82000, transfer: 0, delivery: 100000 },
  },
  compareYesterday: { salesDiff: -52000 },
  monthToDate: { sales: 8420000, expenses: 3150000 },
  closing: { status: "reopened" },
  salesTrend: [{ date: "2026-12-12", total: 0 }],
  expenseByCategory: [{ categoryId: "c_1", name: "재료비", amount: 1800000 }],
  lowStock: [{ id: "i_1", name: "우유", unit: "L", quantity: 2, minQuantity: 5 }],
  recentActivities: [
    {
      id: "a_1",
      type: "sale.created",
      summary: "카드 매출 120,000원을 입력했어요",
      refId: "sl_1",
      createdAt: "2026-12-18T05:12:00Z",
    },
  ],
};

describe("DashboardSchema", () => {
  it("API-SPEC 예시 모양을 통과시켜요 (salesDiff 음수, reopened 포함)", () => {
    expect(DashboardSchema.safeParse(valid).success).toBe(true);
  });

  it("closing.status는 open closed reopened만 허용해요", () => {
    expect(DashboardSchema.safeParse({ ...valid, closing: { status: "locked" } }).success).toBe(
      false,
    );
  });

  it("금액은 정수 원이어야 해요 (음수·소수 거절)", () => {
    expect(
      DashboardSchema.safeParse({ ...valid, monthToDate: { sales: -1, expenses: 0 } }).success,
    ).toBe(false);
    expect(
      DashboardSchema.safeParse({ ...valid, compareYesterday: { salesDiff: 1.5 } }).success,
    ).toBe(false);
  });

  it("recentActivities는 최대 5건이에요", () => {
    const [activity] = valid.recentActivities;
    expect(
      DashboardSchema.safeParse({ ...valid, recentActivities: Array(6).fill(activity) }).success,
    ).toBe(false);
  });
});
