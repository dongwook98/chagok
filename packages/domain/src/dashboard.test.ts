import { describe, expect, it } from "vitest";

import { buildDashboard, type DashboardSource } from "./dashboard";
import { addDays } from "./date";
import {
  buildActivity,
  buildClosing,
  buildExpense,
  buildInventoryItem,
  buildSale,
} from "./testing";

const empty: DashboardSource = {
  salesEntries: [],
  expenses: [],
  closings: [],
  inventoryItems: [],
  activities: [],
};

describe("buildDashboard", () => {
  const source: DashboardSource = {
    salesEntries: [
      buildSale({ businessDate: "2026-12-18", card: 300000, cash: 82000, delivery: 100000 }),
      buildSale({ businessDate: "2026-12-17", card: 430000 }),
      buildSale({ businessDate: "2026-12-01", card: 1000000 }),
      buildSale({ businessDate: "2026-11-30", card: 9000000 }), // 지난달
      buildSale({ businessDate: "2026-12-19", card: 7000000 }), // 기준일 이후
    ],
    expenses: [
      buildExpense({ businessDate: "2026-12-18", amount: 120000 }),
      buildExpense({
        businessDate: "2026-12-05",
        categoryId: "c_3",
        categoryName: "임대료",
        amount: 700000,
      }),
      buildExpense({ businessDate: "2026-11-30", amount: 999999 }),
    ],
    closings: [buildClosing({ date: "2026-12-18", status: "reopened" })],
    inventoryItems: [buildInventoryItem({ quantity: 1, minQuantity: 5 })],
    activities: [buildActivity({ id: "a_1" })],
  };
  const result = buildDashboard(source, { date: "2026-12-18", range: 7 });

  it("오늘 합계와 결제수단별 합계예요", () => {
    expect(result.today).toEqual({
      sales: 482000,
      expenses: 120000,
      salesByMethod: { card: 300000, cash: 82000, transfer: 0, delivery: 100000 },
    });
  });

  it("어제와의 차이는 음수일 수 있어요", () => {
    expect(result.compareYesterday.salesDiff).toBe(52000);
    const lower = buildDashboard(
      { ...empty, salesEntries: [buildSale({ businessDate: "2026-12-17", card: 30000 })] },
      { date: "2026-12-18", range: 7 },
    );
    expect(lower.compareYesterday.salesDiff).toBe(-30000);
  });

  it("월 누적은 1일~기준일이에요 (지난달·미래 제외)", () => {
    expect(result.monthToDate).toEqual({ sales: 1912000, expenses: 820000 });
    expect(result.expenseByCategory).toEqual([
      { categoryId: "c_3", name: "임대료", amount: 700000 },
      { categoryId: "c_1", name: "재료비", amount: 120000 },
    ]);
  });

  it("마감 상태·재고 부족·운영 기록·추이를 채워요", () => {
    expect(result.closing.status).toBe("reopened");
    expect(result.lowStock).toHaveLength(1);
    expect(result.recentActivities).toHaveLength(1);
    expect(result.salesTrend).toHaveLength(7);
    expect(result.salesTrend.at(-1)).toEqual({ date: "2026-12-18", total: 482000 });
  });

  it("인사이트를 우선순위대로 채워요 (마감한 날 같은 요일 매출·현금 차액 패턴)", () => {
    const sales = [0, 7, 14, 21, 28].map((ago, i) =>
      buildSale({ businessDate: addDays("2026-12-18", -ago), card: i === 0 ? 700000 : 400000 }),
    );
    const closings = [0, 1, 2, 3, 4].map((ago) =>
      buildClosing({ date: addDays("2026-12-18", -ago), status: "closed", cashDiff: -1000 }),
    );
    const withInsights = buildDashboard(
      { ...empty, salesEntries: sales, closings },
      { date: "2026-12-18", range: 7 },
    );
    expect(withInsights.insights.map((i) => i.kind)).toEqual(["weekdaySales", "cashDiffPattern"]);
    expect(result.insights).toEqual([]);
  });

  it("데이터가 없으면 전부 0과 빈 목록이에요", () => {
    const blank = buildDashboard(empty, { date: "2026-12-18", range: 30 });
    expect(blank.today.sales).toBe(0);
    expect(blank.compareYesterday.salesDiff).toBe(0);
    expect(blank.closing.status).toBe("open");
    expect(blank.salesTrend).toHaveLength(30);
    expect(blank.expenseByCategory).toEqual([]);
    expect(blank.lowStock).toEqual([]);
    expect(blank.recentActivities).toEqual([]);
    expect(blank.insights).toEqual([]);
  });
});
