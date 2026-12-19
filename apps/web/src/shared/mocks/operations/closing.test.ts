import { beforeEach, describe, expect, it } from "vitest";

import { buildDashboard } from "@chagok/domain";
import { createSeedDb } from "@chagok/domain";

import type { MockDb } from "../db";
import { closeDay, getClosing, reopenDay } from "./closing";
import { createSale } from "./sales";

/** 시드 기준: 어제(12-17)는 마감, 오늘(12-18)은 마감 전, 12-12는 다시 연 날이에요 */
const NOW = new Date("2026-12-18T05:00:00Z");
const TODAY = "2026-12-18";
const CLOSED = "2026-12-17";
const REOPENED = "2026-12-12";

let db: MockDb;
beforeEach(() => {
  db = createSeedDb(NOW);
});

describe("마감 (POST /closings/:date)", () => {
  it("그날 기록으로 스냅샷을 저장하고 차액을 계산해요", () => {
    const preview = getClosing(db, TODAY);
    const result = closeDay(
      db,
      TODAY,
      { startingCash: 30000, cashCounted: 0, memo: " 동전 " },
      NOW,
    );
    if (!result.ok) throw new Error("마감 실패");
    const cashExpected = 30000 + preview.salesByMethod.cash;
    expect(result.value).toMatchObject({
      status: "closed",
      salesByMethod: preview.salesByMethod,
      expenseTotal: preview.expenseTotal,
      startingCash: 30000,
      cashExpected,
      cashCounted: 0,
      cashDiff: -cashExpected,
      memo: "동전",
      closedAt: NOW.toISOString(),
    });
    expect(getClosing(db, TODAY)).toEqual(result.value);
    expect(buildDashboard(db, { date: TODAY, range: 7 }).closing.status).toBe("closed");
    expect(db.activities.at(-1)).toMatchObject({
      type: "day.closed",
      summary: "12월 18일을 마감했어요",
      refId: TODAY,
    });
  });

  it("마감하면 그날 매출 입력이 DAY_CLOSED로 막혀요", () => {
    closeDay(db, TODAY, { startingCash: 0, cashCounted: 0 }, NOW);
    const sale = createSale(
      db,
      { businessDate: TODAY, card: 1000, cash: 0, transfer: 0, delivery: 0 },
      NOW,
    );
    expect(sale).toMatchObject({ ok: false, code: "DAY_CLOSED" });
  });

  it("이미 마감한 날은 CONFLICT(이미 마감한 날이에요)예요", () => {
    expect(closeDay(db, CLOSED, { startingCash: 0, cashCounted: 0 }, NOW)).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: "이미 마감한 날이에요",
    });
  });

  it("미래 날짜는 VALIDATION_ERROR예요", () => {
    expect(closeDay(db, "2026-12-19", { startingCash: 0, cashCounted: 0 }, NOW)).toMatchObject({
      ok: false,
      code: "VALIDATION_ERROR",
    });
  });

  it("다시 연 날을 다시 마감하면 스냅샷을 덮어써요 (한 날에 마감은 하나)", () => {
    const before = db.closings.length;
    const result = closeDay(db, REOPENED, { startingCash: 10000, cashCounted: 99000 }, NOW);
    expect(result).toMatchObject({ ok: true, value: { status: "closed", startingCash: 10000 } });
    expect(db.closings).toHaveLength(before);
  });
});

describe("재오픈 (POST /closings/:date/reopen)", () => {
  it("마감한 날을 reopened로 바꾸고 이전 값을 유지해요", () => {
    const stored = getClosing(db, CLOSED);
    const result = reopenDay(db, CLOSED, NOW);
    expect(result).toMatchObject({
      ok: true,
      value: {
        status: "reopened",
        startingCash: stored.startingCash,
        cashCounted: stored.cashCounted,
        reopenedAt: NOW.toISOString(),
      },
    });
    expect(db.activities.at(-1)).toMatchObject({
      type: "day.reopened",
      summary: "12월 17일 마감을 다시 열었어요",
    });
  });

  it("마감하지 않은 날은 CONFLICT(마감하지 않은 날이에요)예요", () => {
    for (const date of [TODAY, REOPENED]) {
      expect(reopenDay(db, date, NOW)).toMatchObject({
        ok: false,
        code: "CONFLICT",
        message: "마감하지 않은 날이에요",
      });
    }
  });
});
