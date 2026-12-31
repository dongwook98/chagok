import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ActivityPageSchema,
  ClosingSchema,
  DashboardSchema,
  DEMO_ACCOUNT_EMAIL,
  FixedCostListSchema,
  SESSION_COOKIE,
  SessionSchema,
} from "@chagok/contracts";
import { addDays, buildDashboard, createSeedDb, todayKst } from "@chagok/domain";

import { DEMO_PASSWORD, seedDemoAccount } from "../src/seed/demo-seed";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { signupStore } from "./helpers/store-data";

describe("개발 시드 (e2e)", () => {
  let ctx: TestApp;
  const now = new Date();
  const today = todayKst(now);
  const expected = createSeedDb(now);

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
  });

  const http = () => request(ctx.app.getHttpServer());

  async function loginDemo(): Promise<string> {
    const res = await http()
      .post("/api/v1/auth/login")
      .send({ email: DEMO_ACCOUNT_EMAIL, password: DEMO_PASSWORD })
      .expect(200);
    expect(SessionSchema.parse(res.body).store.name).toBe(expected.store.name);
    const setCookie = res.headers["set-cookie"] as unknown as string[];
    return (setCookie.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "").split(";")[0] ?? "";
  }

  it("데모 계정으로 로그인하고, 대시보드가 목업 시드와 같은 값이에요", async () => {
    await seedDemoAccount(ctx.prisma, now);
    const cookie = await loginDemo();

    const res = await http()
      .get(`/api/v1/dashboard?date=${today}&range=30`)
      .set("Cookie", cookie)
      .expect(200);
    const actual = DashboardSchema.parse(res.body);
    const mock = buildDashboard(expected, { date: today, range: 30 });

    // id는 저장소가 정하는 값이라 빼고, 집계 값은 목업과 똑같아야 해요
    const withoutIds = (value: typeof actual) => ({
      ...value,
      expenseByCategory: value.expenseByCategory.map(({ name, amount }) => ({ name, amount })),
      lowStock: value.lowStock.map(({ name, unit, quantity, minQuantity }) => ({
        name,
        unit,
        quantity,
        minQuantity,
      })),
      recentActivities: value.recentActivities.map(({ type, summary, createdAt }) => ({
        type,
        summary,
        createdAt,
      })),
    });
    expect(withoutIds(actual)).toEqual(withoutIds(mock));
    expect(actual.today.sales).toBeGreaterThan(0);
    expect(actual.lowStock).toHaveLength(4);
  });

  it("월 고정비가 목업 시드와 같은 순서로 들어가요", async () => {
    await seedDemoAccount(ctx.prisma, now);
    const cookie = await loginDemo();
    const res = await http().get("/api/v1/fixed-costs").set("Cookie", cookie).expect(200);
    const items = FixedCostListSchema.parse(res.body).items;
    expect(items.map(({ name, amount }) => ({ name, amount }))).toEqual(
      expected.fixedCosts.map(({ name, amount }) => ({ name, amount })),
    );
    expect(items).toHaveLength(3);
  });

  it("재고 목록이 목업과 같은 순서(추가한 순서)예요", async () => {
    await seedDemoAccount(ctx.prisma, now);
    const cookie = await loginDemo();
    const res = await http().get("/api/v1/inventory-items").set("Cookie", cookie).expect(200);
    const names = (res.body as { items: { name: string }[] }).items.map((item) => item.name);
    expect(names).toEqual(expected.inventoryItems.map((item) => item.name));
  });

  it("운영 기록 전체가 최신순으로 이어지고, 마감·다시 연 날도 그대로예요", async () => {
    await seedDemoAccount(ctx.prisma, now);
    const cookie = await loginDemo();

    const items = [];
    let cursor: string | null = null;
    do {
      const query: string = `?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const res = await http().get(`/api/v1/activities${query}`).set("Cookie", cookie).expect(200);
      const page = ActivityPageSchema.parse(res.body);
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(items).toHaveLength(expected.activities.length);
    const summaries = (list: { createdAt: string; summary: string }[]) =>
      list.map(({ createdAt, summary }) => `${createdAt} ${summary}`);
    expect(summaries(items).sort()).toEqual(summaries(expected.activities).sort());
    expect(items.map((a) => a.createdAt)).toEqual(
      [...items.map((a) => a.createdAt)].sort().reverse(),
    );

    for (const closing of expected.closings.slice(-3)) {
      const res = await http()
        .get(`/api/v1/closings/${closing.date}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(ClosingSchema.parse(res.body)).toEqual(closing);
    }
    const openDay = addDays(today, -14); // 마감을 깜빡한 날
    const open = await http().get(`/api/v1/closings/${openDay}`).set("Cookie", cookie).expect(200);
    expect(ClosingSchema.parse(open.body).status).toBe("open");
  });

  it("여러 번 실행해도 데모 계정은 하나이고 데이터가 쌓이지 않아요", async () => {
    await seedDemoAccount(ctx.prisma, now);
    await seedDemoAccount(ctx.prisma, now);

    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(1);
    expect(await ctx.prisma.store.count()).toBe(1);
    expect(await ctx.prisma.salesEntry.count()).toBe(expected.salesEntries.length);
    expect(await ctx.prisma.expense.count()).toBe(expected.expenses.length);
    expect(await ctx.prisma.activity.count()).toBe(expected.activities.length);
    expect(await ctx.prisma.inventoryItem.count()).toBe(expected.inventoryItems.length);
    expect(await ctx.prisma.stockAdjustment.count()).toBe(expected.stockAdjustments.length);
    expect(await ctx.prisma.dailyClosing.count()).toBe(expected.closings.length);
    expect(await ctx.prisma.expenseCategory.count()).toBe(expected.expenseCategories.length);
    expect(await ctx.prisma.fixedCost.count()).toBe(expected.fixedCosts.length);
  });

  it("다시 실행하면 데모 계정의 이전 세션·변경은 지워지고, 다른 계정은 그대로예요", async () => {
    const other = await signupStore(ctx, "other@example.com");
    await seedDemoAccount(ctx.prisma, now);
    const oldCookie = await loginDemo();

    await seedDemoAccount(ctx.prisma, now);

    await http().get("/api/v1/auth/me").set("Cookie", oldCookie).expect(401);
    await http().get("/api/v1/auth/me").set("Cookie", other.cookie).expect(200);
    expect(await ctx.prisma.user.count()).toBe(2);
    expect(await ctx.prisma.expenseCategory.count({ where: { storeId: other.storeId } })).toBe(6);
  });
});
