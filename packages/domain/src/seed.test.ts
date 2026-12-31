import { describe, expect, it } from "vitest";

import {
  ClosingSchema,
  ExpenseSchema,
  FixedCostSchema,
  InventoryItemSchema,
  SalesEntrySchema,
} from "@chagok/contracts";

import { buildDashboard } from "./dashboard";
import { addDays } from "./date";
import { createEmptyDb, createSeedDb } from "./seed";

// KST 2026-12-18 14:30
const NOW = new Date("2026-12-18T05:30:00Z");

describe("createSeedDb", () => {
  const db = createSeedDb(NOW);

  it("같은 날짜면 같은 데이터예요 (결정적)", () => {
    expect(createSeedDb(NOW)).toEqual(db);
  });

  it("모든 레코드가 contracts 스키마를 통과해요", () => {
    for (const entry of db.salesEntries)
      expect(SalesEntrySchema.safeParse(entry).success).toBe(true);
    for (const expense of db.expenses) expect(ExpenseSchema.safeParse(expense).success).toBe(true);
    for (const item of db.inventoryItems)
      expect(InventoryItemSchema.safeParse(item).success).toBe(true);
    for (const closing of db.closings) expect(ClosingSchema.safeParse(closing).success).toBe(true);
    for (const cost of db.fixedCosts) expect(FixedCostSchema.safeParse(cost).success).toBe(true);
  });

  it("30일 중 매출이 없는 날이 하루 있고 오늘·어제는 매출이 있어요", () => {
    const days = new Set(db.salesEntries.map((entry) => entry.businessDate));
    expect(days.size).toBe(29);
    expect(days.has("2026-12-15")).toBe(false); // 3일 전
    expect(days.has("2026-12-18")).toBe(true);
    expect(days.has("2026-12-17")).toBe(true);
    expect([...days].sort()[0]).toBe("2026-11-19");
  });

  it("네 가지 결제수단이 모두 쓰여요", () => {
    for (const method of ["card", "cash", "transfer", "delivery"] as const) {
      expect(db.salesEntries.some((entry) => entry[method] > 0)).toBe(true);
    }
  });

  it("지출은 여러 기본 카테고리에 걸쳐 있어요", () => {
    expect(new Set(db.expenses.map((e) => e.categoryName)).size).toBeGreaterThanOrEqual(4);
    expect(db.expenses.some((e) => e.businessDate === "2026-12-18")).toBe(true);
  });

  it("재고 8개 중 3~6개가 부족하고 수량이 같은 품목은 부족이 아니에요", () => {
    expect(db.inventoryItems).toHaveLength(8);
    const low = db.inventoryItems.filter((item) => item.isLow);
    expect(low.length).toBeGreaterThanOrEqual(3);
    expect(low.length).toBeLessThanOrEqual(6);
    const equal = db.inventoryItems.find((item) => item.quantity === item.minQuantity);
    expect(equal?.isLow).toBe(false);
  });

  it("오늘은 마감 전이고 지난 날은 대부분 마감했어요", () => {
    expect(db.closings.some((c) => c.date === "2026-12-18")).toBe(false);
    expect(db.closings.length).toBeGreaterThanOrEqual(24);
    expect(db.closings.some((c) => c.status === "reopened")).toBe(true);
    for (const closing of db.closings) {
      expect(closing.cashDiff).toBe((closing.cashCounted ?? 0) - closing.cashExpected);
    }
  });

  it("운영 기록은 해요체이고 id는 시간 순서대로예요", () => {
    expect(db.activities.length).toBeGreaterThan(5);
    expect(db.activities.every((a) => /요$/.test(a.summary))).toBe(true);
    const times = db.activities.map((a) => a.createdAt);
    expect([...times].sort()).toEqual(times);
    expect(new Set(db.activities.map((a) => a.id)).size).toBe(db.activities.length);
  });

  it("오늘 기준 대시보드는 오늘 값이 있어요", () => {
    const dashboard = buildDashboard(db, { date: "2026-12-18", range: 7 });
    expect(dashboard.today.sales).toBeGreaterThan(0);
    expect(dashboard.closing.status).toBe("open");
    expect(dashboard.salesTrend.some((point) => point.total === 0)).toBe(true);
    expect(dashboard.recentActivities).toHaveLength(5);
  });

  it("어느 날짜에 시드해도 오늘의 한 줄이 두 개 나와요 (1년)", () => {
    for (let offset = 0; offset < 366; offset += 1) {
      const date = addDays("2026-12-18", offset);
      const seeded = createSeedDb(new Date(`${date}T14:30:00+09:00`));
      const { insights } = buildDashboard(seeded, { date, range: 7 });
      expect(
        insights.map(({ kind, tone }) => [kind, tone]),
        date,
      ).toEqual([
        ["weekdaySales", "positive"],
        ["cashDiffPattern", "caution"],
      ]);
    }
  });
});

describe("월 고정비 시드", () => {
  it("데모에는 세 가지가 있고, 시드 지출의 월세·전기·수도와 겹치지 않아요", () => {
    const db = createSeedDb(NOW);
    expect(db.fixedCosts.map(({ name, amount }) => [name, amount])).toEqual([
      ["인터넷·전화", 44_000],
      ["화재보험", 30_000],
      ["포스기 대여", 33_000],
    ]);
    expect(new Set(db.fixedCosts.map((cost) => cost.id)).size).toBe(3);
    const memos = new Set(db.expenses.map((expense) => expense.memo));
    for (const cost of db.fixedCosts) expect(memos.has(cost.name)).toBe(false);
    expect(memos.has("월세")).toBe(true);
    expect(db.archived.fixedCosts).toEqual([]);
  });
});

describe("createEmptyDb", () => {
  it("기본 카테고리만 있고 비어 있어요", () => {
    const db = createEmptyDb();
    expect(db.expenseCategories).toHaveLength(6);
    expect(db.fixedCosts).toEqual([]);
    expect(db.archived.fixedCosts).toEqual([]);
    expect(db.store.taxType).toBe("unknown");
    expect(db.salesEntries).toEqual([]);
    expect(db.activities).toEqual([]);
  });

  it("자정 직후에 시드해도 오늘 기록 시각이 어제(KST)로 넘어가지 않아요", () => {
    const justAfterMidnight = createSeedDb(new Date("2026-12-18T15:05:00Z")); // KST 12/19 00:05
    const midnight = new Date("2026-12-19T00:00:00+09:00").getTime();
    const todays = justAfterMidnight.salesEntries.filter((e) => e.businessDate === "2026-12-19");
    expect(todays.length).toBeGreaterThan(0);
    for (const entry of todays) {
      expect(new Date(entry.createdAt).getTime()).toBeGreaterThanOrEqual(midnight);
    }
    for (const expense of justAfterMidnight.expenses.filter(
      (e) => e.businessDate === "2026-12-19",
    )) {
      expect(new Date(expense.createdAt).getTime()).toBeGreaterThanOrEqual(midnight);
    }
  });
});
