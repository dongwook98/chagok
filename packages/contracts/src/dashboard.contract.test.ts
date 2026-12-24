import { describe, expect, it } from "vitest";

import {
  ActivitiesQuerySchema,
  ActivityPageSchema,
  DashboardQuerySchema,
  DashboardSchema,
  InsightSchema,
  MAX_INSIGHTS,
} from "./index";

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
  insights: [],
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

describe("DashboardSchema insights", () => {
  const insight = {
    kind: "weekdaySales",
    tone: "positive",
    message: "화요일치고 매출이 30% 높아요",
    detail: "지난 화요일 4번 평균 412,000원",
  };

  it("insights는 필수이고 최대 MAX_INSIGHTS개예요", () => {
    const withoutInsights: Partial<typeof valid> = { ...valid };
    delete withoutInsights.insights;
    expect(DashboardSchema.safeParse(withoutInsights).success).toBe(false);
    expect(DashboardSchema.safeParse({ ...valid, insights: [insight] }).success).toBe(true);
    expect(
      DashboardSchema.safeParse({ ...valid, insights: Array(MAX_INSIGHTS).fill(insight) }).success,
    ).toBe(true);
    expect(
      DashboardSchema.safeParse({ ...valid, insights: Array(MAX_INSIGHTS + 1).fill(insight) })
        .success,
    ).toBe(false);
  });

  it("잘못된 인사이트가 섞이면 거절해요", () => {
    expect(
      DashboardSchema.safeParse({ ...valid, insights: [{ ...insight, kind: "unknown" }] }).success,
    ).toBe(false);
  });
});

describe("ActivitiesQuerySchema", () => {
  it("아무것도 안 보내면 limit 20이에요", () => {
    expect(ActivitiesQuerySchema.parse({})).toEqual({ limit: 20 });
  });

  it("쿼리 문자열 limit을 숫자로 바꾸고 cursor는 그대로 둬요", () => {
    expect(ActivitiesQuerySchema.parse({ limit: "50", cursor: "abc" })).toEqual({
      limit: 50,
      cursor: "abc",
    });
  });

  it.each(["0", "51", "-1", "2.5", "", "abc"])("limit=%j는 거절해요", (limit) => {
    const result = ActivitiesQuerySchema.safeParse({ limit });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0]?.message).toBe("limit은 1~50 사이의 정수여야 해요");
  });

  it("빈 cursor는 거절해요", () => {
    expect(ActivitiesQuerySchema.safeParse({ cursor: "" }).success).toBe(false);
  });
});

describe("ActivityPageSchema", () => {
  const item = {
    id: "a_1",
    type: "day.closed",
    summary: "12월 17일을 마감했어요",
    refId: "2026-12-17",
    createdAt: "2026-12-17T14:00:00.000Z",
  };

  it("마지막 페이지는 nextCursor가 null이에요", () => {
    expect(ActivityPageSchema.safeParse({ items: [item], nextCursor: null }).success).toBe(true);
    expect(ActivityPageSchema.safeParse({ items: [item], nextCursor: "abc" }).success).toBe(true);
  });

  it("nextCursor가 없으면 거절해요", () => {
    expect(ActivityPageSchema.safeParse({ items: [item] }).success).toBe(false);
  });
});

describe("InsightSchema", () => {
  const valid = {
    kind: "weekdaySales",
    tone: "caution",
    message: "화요일치고 매출이 30% 낮아요",
    detail: "지난 화요일 4번 평균 412,000원",
  };

  it("올바른 인사이트를 통과시켜요", () => {
    expect(InsightSchema.safeParse(valid).success).toBe(true);
  });

  it.each([{ kind: "unknown" }, { tone: "bad" }, { message: "" }, { detail: "" }])(
    "%j는 거절해요",
    (override) => {
      expect(InsightSchema.safeParse({ ...valid, ...override }).success).toBe(false);
    },
  );
});
