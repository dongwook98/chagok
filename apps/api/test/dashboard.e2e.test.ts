import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiErrorBodySchema, type Dashboard, DashboardSchema } from "@chagok/contracts";
import { buildDashboard, type DashboardSource, todayKst } from "@chagok/domain";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import {
  activity,
  expense,
  insertActivities,
  insertClosing,
  insertExpenses,
  insertItems,
  insertSales,
  item,
  sale,
  signupStore,
} from "./helpers/store-data";

const DATE = "2026-12-18";

describe("GET /dashboard (e2e)", () => {
  let ctx: TestApp;
  let a: { storeId: string; cookie: string };
  let b: { storeId: string; cookie: string };
  let categories: { id: string; name: string }[];

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    a = await signupStore(ctx, "a@example.com");
    b = await signupStore(ctx, "b@example.com");
    categories = await ctx.prisma.expenseCategory.findMany({
      where: { storeId: a.storeId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    });
  });

  const http = () => request(ctx.app.getHttpServer());
  const get = (query: string, cookie = a.cookie) =>
    http().get(`/api/v1/dashboard${query}`).set("Cookie", cookie);
  const category = (name: string) => {
    const found = categories.find((c) => c.name === name);
    if (!found) throw new Error(`카테고리 ${name} 없음`);
    return found;
  };

  /** 달의 중간 날짜·경계·범위 밖 날짜가 섞인 한 달치 데이터를 A에 넣고, domain 입력 모양을 돌려줘요 */
  async function seedStoreA(): Promise<DashboardSource> {
    const food = category("재료비");
    const labor = category("인건비");
    const utility = category("공과금");
    const salesEntries = [
      sale("s01", "2026-12-18", { card: 300_000, delivery: 100_000 }),
      sale("s02", "2026-12-18", { cash: 82_000 }),
      sale("s03", "2026-12-17", { card: 430_000 }),
      sale("s04", "2026-12-12", { card: 410_000, transfer: 20_000 }),
      sale("s05", "2026-12-01", { cash: 50_000 }),
      sale("s06", "2026-11-30", { card: 999_999 }), // 지난달이지만 30일 추이에는 들어가요
      sale("s07", "2026-11-10", { card: 111_111 }), // 30일 추이 밖
      sale("s08", "2026-12-19", { card: 777_777 }), // 기준일 이후
    ];
    const expenses = [
      expense("e01", "2026-12-18", food.id, food.name, 120_000),
      expense("e02", "2026-12-05", food.id, food.name, 1_680_000),
      expense("e03", "2026-12-10", labor.id, labor.name, 500_000),
      expense("e04", "2026-12-10", utility.id, utility.name, 60_000),
      expense("e05", "2026-11-30", food.id, food.name, 33_333), // 지난달
      expense("e06", "2026-12-19", food.id, food.name, 5_000), // 기준일 이후
    ];
    const inventoryItems = [
      item("i1", "우유", "L", 2, 5),
      item("i2", "설탕", "kg", 3, 3), // 같으면 부족이 아니에요
      item("i3", "원두", "kg", 1.5, 4),
      item("i4", "휘핑크림", "L", 0.8, 1),
      item("i5", "밀가루", "kg", 12.5, 10),
      item("i6", "보관한 품목", "ea", 0, 10), // 보관됐으니 빠져요
    ];
    const activities = [
      activity(
        "a1",
        "sale.created",
        "2026-12-18T01:00:00.000Z",
        "카드 매출 300,000원을 입력했어요",
      ),
      activity("a2", "expense.created", "2026-12-18T02:00:00.000Z"),
      activity("a3", "stock.adjusted", "2026-12-18T03:00:00.000Z"),
      activity("a4", "item.created", "2026-12-18T04:00:00.000Z"),
      activity("a5", "day.reopened", "2026-12-18T05:00:00.000Z"),
      activity("a6", "sale.updated", "2026-12-18T06:00:00.000Z"),
      activity("a7", "day.closed", "2026-12-18T07:00:00.000Z"),
    ];

    await insertSales(ctx.prisma, a.storeId, salesEntries);
    await insertExpenses(ctx.prisma, a.storeId, expenses);
    await insertItems(ctx.prisma, a.storeId, inventoryItems, ["i6"]);
    await insertClosing(ctx.prisma, a.storeId, DATE, "reopened");
    await insertClosing(ctx.prisma, a.storeId, "2026-12-17", "closed");
    await insertActivities(ctx.prisma, a.storeId, activities);

    // 도메인 쪽 기대값 입력: 보관된 품목은 빼고, 마감은 대시보드 날짜 기준 상태만 의미가 있어요
    return {
      salesEntries,
      expenses,
      inventoryItems: inventoryItems.filter((i) => i.id !== "i6"),
      closings: [
        {
          date: DATE,
          status: "reopened",
          salesByMethod: { card: 0, cash: 0, transfer: 0, delivery: 0 },
          expenseTotal: 0,
          startingCash: 0,
          cashExpected: 0,
          cashCounted: 0,
          cashDiff: 0,
          memo: null,
          closedAt: "2026-12-01T00:00:00.000Z",
          reopenedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      activities,
    };
  }

  it("같은 데이터를 domain 함수에 넣은 결과와 응답이 같아요 (range 7·30)", async () => {
    const source = await seedStoreA();
    for (const range of [7, 30] as const) {
      const res = await get(`?date=${DATE}&range=${range}`).expect(200);
      const body = DashboardSchema.parse(res.body);
      expect(body).toEqual(DashboardSchema.parse(buildDashboard(source, { date: DATE, range })));
    }
  });

  it("값이 기대대로 계산돼요 (직접 센 값)", async () => {
    await seedStoreA();
    const res = await get(`?date=${DATE}`).expect(200);
    const body: Dashboard = DashboardSchema.parse(res.body);

    expect(body.date).toBe(DATE);
    expect(body.today).toEqual({
      sales: 482_000,
      expenses: 120_000,
      salesByMethod: { card: 300_000, cash: 82_000, transfer: 0, delivery: 100_000 },
    });
    expect(body.compareYesterday).toEqual({ salesDiff: 482_000 - 430_000 });
    expect(body.monthToDate).toEqual({
      sales: 482_000 + 430_000 + 430_000 + 50_000,
      expenses: 120_000 + 1_680_000 + 500_000 + 60_000,
    });
    expect(body.closing).toEqual({ status: "reopened" });
    expect(body.salesTrend).toHaveLength(7);
    expect(body.salesTrend[0]).toEqual({ date: "2026-12-12", total: 430_000 });
    expect(body.salesTrend.at(-1)).toEqual({ date: DATE, total: 482_000 });
    expect(body.salesTrend.map((d) => d.total)).toEqual([430_000, 0, 0, 0, 0, 430_000, 482_000]);
    expect(body.expenseByCategory.map((c) => [c.name, c.amount])).toEqual([
      ["재료비", 1_800_000],
      ["인건비", 500_000],
      ["공과금", 60_000],
    ]);
    expect(body.lowStock.map((i) => i.name).sort()).toEqual(["우유", "원두", "휘핑크림"]);
    expect(body.lowStock.find((i) => i.name === "원두")).toMatchObject({
      unit: "kg",
      quantity: 1.5,
      minQuantity: 4,
    });
    expect(body.recentActivities.map((x) => x.id)).toEqual(["a7", "a6", "a5", "a4", "a3"]);
    expect(body.recentActivities[0]).toMatchObject({ type: "day.closed", refId: null });
  });

  it("range=30은 지난달까지 걸친 추이를 줘요", async () => {
    await seedStoreA();
    const res = await get(`?date=${DATE}&range=30`).expect(200);
    const { salesTrend } = DashboardSchema.parse(res.body);
    expect(salesTrend).toHaveLength(30);
    expect(salesTrend[0]?.date).toBe("2026-11-19");
    expect(salesTrend.find((d) => d.date === "2026-11-30")?.total).toBe(999_999);
    expect(salesTrend.find((d) => d.date === "2026-11-10")).toBeUndefined();
    // 월 누적은 range와 상관없이 이번 달만이에요
    expect(DashboardSchema.parse(res.body).monthToDate.sales).toBe(1_392_000);
  });

  it("매출·지출·마감이 없는 새 매장은 전부 0·빈 목록·open이에요", async () => {
    const res = await get(`?date=${DATE}`, b.cookie).expect(200);
    const body = DashboardSchema.parse(res.body);
    expect(body.today).toEqual({
      sales: 0,
      expenses: 0,
      salesByMethod: { card: 0, cash: 0, transfer: 0, delivery: 0 },
    });
    expect(body.closing.status).toBe("open");
    expect(body.expenseByCategory).toEqual([]);
    expect(body.lowStock).toEqual([]);
    expect(body.recentActivities).toEqual([]);
    expect(body.salesTrend).toHaveLength(7);
    expect(body.salesTrend.every((d) => d.total === 0)).toBe(true);
  });

  it("date를 생략하면 KST 오늘이고 range 기본은 7이에요", async () => {
    const before = todayKst();
    const res = await get("").expect(200);
    const body = DashboardSchema.parse(res.body);
    // 자정 경계에서 흔들리지 않게 호출 전후 날짜 중 하나로 봐요
    expect([before, todayKst()]).toContain(body.date);
    expect(body.salesTrend).toHaveLength(7);
    expect(body.salesTrend.at(-1)?.date).toBe(body.date);
  });

  it("다른 매장의 데이터가 섞이지 않아요", async () => {
    await seedStoreA();
    const wasteful = category("재료비");
    // B의 값은 눈에 띄게 크게 해서, 섞이면 바로 드러나게 해요
    const bCategory = await ctx.prisma.expenseCategory.findFirstOrThrow({
      where: { storeId: b.storeId, name: wasteful.name },
    });
    await insertSales(ctx.prisma, b.storeId, [sale("bs1", DATE, { card: 9_000_000 })]);
    await insertExpenses(ctx.prisma, b.storeId, [
      expense("be1", DATE, bCategory.id, bCategory.name, 8_000_000),
    ]);
    await insertItems(ctx.prisma, b.storeId, [item("bi1", "B 품목", "ea", 0, 10)]);
    await insertClosing(ctx.prisma, b.storeId, DATE, "closed");
    await insertActivities(ctx.prisma, b.storeId, [
      activity("ba1", "sale.created", "2026-12-19T00:00:00.000Z", "B 매장 기록"),
    ]);

    const resA = await get(`?date=${DATE}`).expect(200);
    const bodyA = DashboardSchema.parse(resA.body);
    expect(bodyA.today.sales).toBe(482_000);
    expect(bodyA.closing.status).toBe("reopened");
    expect(bodyA.lowStock.map((i) => i.id)).not.toContain("bi1");
    expect(bodyA.recentActivities.map((x) => x.id)).not.toContain("ba1");
    expect(JSON.stringify(resA.body)).not.toContain("B 품목");

    const resB = await get(`?date=${DATE}`, b.cookie).expect(200);
    const bodyB = DashboardSchema.parse(resB.body);
    expect(bodyB.today.sales).toBe(9_000_000);
    expect(bodyB.today.expenses).toBe(8_000_000);
    expect(bodyB.closing.status).toBe("closed");
    expect(bodyB.lowStock.map((i) => i.id)).toEqual(["bi1"]);
    expect(bodyB.recentActivities.map((x) => x.id)).toEqual(["ba1"]);
  });

  it("쿼리 수는 기간 길이와 상관없이 같아요 (범위 조회 한 번씩)", async () => {
    await seedStoreA();
    const spies = [
      vi.spyOn(ctx.prisma.salesEntry, "findMany"),
      vi.spyOn(ctx.prisma.expense, "findMany"),
      vi.spyOn(ctx.prisma.dailyClosing, "findUnique"),
      vi.spyOn(ctx.prisma.inventoryItem, "findMany"),
      vi.spyOn(ctx.prisma.activity, "findMany"),
    ];
    try {
      for (const range of [7, 30]) {
        spies.forEach((spy) => spy.mockClear());
        await get(`?date=${DATE}&range=${range}`).expect(200);
        expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1, 1, 1]);
      }
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });

  it("쿠키가 없으면 401이에요", async () => {
    const res = await http().get("/api/v1/dashboard").expect(401);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
  });

  it.each([
    ["range=9", "range"],
    ["range=abc", "range"],
    ["range=0", "range"],
    ["date=2026-02-31", "date"],
    ["date=12/18", "date"],
  ])("잘못된 쿼리 %s는 400 VALIDATION_ERROR와 details예요", async (query, field) => {
    const res = await get(`?${query}`).expect(400);
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details?.[0]?.path).toEqual([field]);
  });
});
