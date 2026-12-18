import { describe, expect, it } from "vitest";

import {
  buildDashboard,
  buildExpenseByCategory,
  buildSalesTrend,
  closingStatusOf,
  type DashboardSource,
  findLowStock,
  latestActivities,
} from "./aggregate";
import {
  buildActivity,
  buildClosing,
  buildExpense,
  buildInventoryItem,
  buildSale,
} from "./builders";

const empty: DashboardSource = {
  salesEntries: [],
  expenses: [],
  closings: [],
  inventoryItems: [],
  activities: [],
};

describe("buildSalesTrend", () => {
  it("range일을 오름차순으로 만들고 매출 없는 날은 0으로 채워요", () => {
    const trend = buildSalesTrend(
      [
        buildSale({ businessDate: "2026-12-18", card: 300000 }),
        buildSale({ businessDate: "2026-12-18", cash: 82000 }),
        buildSale({ businessDate: "2026-12-14", card: 100000 }),
      ],
      "2026-12-18",
      7,
    );
    expect(trend.map((p) => p.date)).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
    expect(trend.map((p) => p.total)).toEqual([0, 0, 100000, 0, 0, 0, 382000]);
  });

  it("30일이면 30개이고 월 경계를 넘어가요", () => {
    const trend = buildSalesTrend([], "2027-01-05", 30);
    expect(trend).toHaveLength(30);
    expect(trend[0]?.date).toBe("2026-12-07");
    expect(trend[29]?.date).toBe("2027-01-05");
    expect(trend.every((p) => p.total === 0)).toBe(true);
  });
});

describe("buildExpenseByCategory", () => {
  it("카테고리별로 합치고 금액 내림차순이에요", () => {
    const result = buildExpenseByCategory([
      buildExpense({ categoryId: "c_5", categoryName: "소모품", amount: 20000 }),
      buildExpense({ categoryId: "c_1", amount: 50000 }),
      buildExpense({ categoryId: "c_1", amount: 70000 }),
    ]);
    expect(result).toEqual([
      { categoryId: "c_1", name: "재료비", amount: 120000 },
      { categoryId: "c_5", name: "소모품", amount: 20000 },
    ]);
  });

  it("금액이 같으면 이름순이에요", () => {
    const result = buildExpenseByCategory([
      buildExpense({ categoryId: "c_6", categoryName: "기타", amount: 5000 }),
      buildExpense({ categoryId: "c_4", categoryName: "공과금", amount: 5000 }),
    ]);
    expect(result.map((r) => r.name)).toEqual(["공과금", "기타"]);
  });
});

describe("findLowStock", () => {
  it("quantity < minQuantity만 부족이고 같으면 부족이 아니에요", () => {
    const low = findLowStock([
      buildInventoryItem({ id: "a", quantity: 2, minQuantity: 5 }),
      buildInventoryItem({ id: "b", quantity: 5, minQuantity: 5 }),
      buildInventoryItem({ id: "c", quantity: 0.99, minQuantity: 1 }),
      buildInventoryItem({ id: "d", quantity: 10, minQuantity: 5 }),
    ]);
    expect(low.map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("응답 필드만 내려요 (isLow·updatedAt 제외)", () => {
    const [item] = findLowStock([buildInventoryItem({ quantity: 1, minQuantity: 5 })]);
    expect(Object.keys(item ?? {}).sort()).toEqual([
      "id",
      "minQuantity",
      "name",
      "quantity",
      "unit",
    ]);
  });
});

describe("latestActivities", () => {
  it("최신순 5건이에요", () => {
    const all = Array.from({ length: 8 }, (_, i) =>
      buildActivity({ id: `a_${i + 1}`, createdAt: `2026-12-1${i}T01:00:00.000Z` }),
    );
    expect(latestActivities(all, 5).map((a) => a.id)).toEqual(["a_8", "a_7", "a_6", "a_5", "a_4"]);
  });

  it("시각이 같으면 id가 큰 것이 먼저예요 (a_10 > a_9)", () => {
    const same = "2026-12-18T01:00:00.000Z";
    const result = latestActivities(
      [
        buildActivity({ id: "a_9", createdAt: same }),
        buildActivity({ id: "a_10", createdAt: same }),
      ],
      5,
    );
    expect(result.map((a) => a.id)).toEqual(["a_10", "a_9"]);
  });
});

describe("closingStatusOf", () => {
  it("기록이 없으면 open이고 있으면 그 상태예요", () => {
    const closings = [
      buildClosing({ date: "2026-12-17", status: "closed" }),
      buildClosing({ date: "2026-12-16", status: "reopened" }),
    ];
    expect(closingStatusOf(closings, "2026-12-18")).toBe("open");
    expect(closingStatusOf(closings, "2026-12-17")).toBe("closed");
    expect(closingStatusOf(closings, "2026-12-16")).toBe("reopened");
  });
});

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

  it("데이터가 없으면 전부 0과 빈 목록이에요", () => {
    const blank = buildDashboard(empty, { date: "2026-12-18", range: 30 });
    expect(blank.today.sales).toBe(0);
    expect(blank.compareYesterday.salesDiff).toBe(0);
    expect(blank.closing.status).toBe("open");
    expect(blank.salesTrend).toHaveLength(30);
    expect(blank.expenseByCategory).toEqual([]);
    expect(blank.lowStock).toEqual([]);
    expect(blank.recentActivities).toEqual([]);
  });
});
