import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ApiErrorBodySchema, ClosingSchema, SESSION_COOKIE } from "@chagok/contracts";

import { businessDateToDate } from "../src/shared/serialize";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

const DATE = "2026-12-10";
const OTHER_DATE = "2026-12-11";
const CLOSE_BODY = { startingCash: 50_000, cashCounted: 130_000, memo: "동전 부족" };

describe("마감 (e2e)", () => {
  let ctx: TestApp;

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

  async function signup(email = "owner@example.com") {
    const res = await http()
      .post("/api/v1/auth/signup")
      .send({ email, password: "pass1234!", storeName: "민지네 카페", businessType: "cafe" })
      .expect(201);
    const setCookie = res.headers["set-cookie"] as unknown as string[];
    const cookie =
      (setCookie.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "").split(";")[0] ?? "";
    return { cookie, storeId: (res.body as { store: { id: string } }).store.id };
  }

  /** 매출·지출은 Prisma로 직접 넣어요 (매출·지출 API와 따로 검증해요) */
  async function seedDay(
    storeId: string,
    date: string,
    sales: { card: number; cash: number; transfer: number; delivery: number }[],
    expenses: number[],
  ) {
    const businessDate = businessDateToDate(date);
    for (const s of sales) {
      await ctx.prisma.salesEntry.create({
        data: {
          storeId,
          businessDate,
          card: BigInt(s.card),
          cash: BigInt(s.cash),
          transfer: BigInt(s.transfer),
          delivery: BigInt(s.delivery),
        },
      });
    }
    if (expenses.length === 0) return;
    const category = await ctx.prisma.expenseCategory.findFirstOrThrow({ where: { storeId } });
    for (const amount of expenses) {
      await ctx.prisma.expense.create({
        data: { storeId, businessDate, categoryId: category.id, amount: BigInt(amount) },
      });
    }
  }

  const SALES = [
    { card: 200_000, cash: 50_000, transfer: 0, delivery: 100_000 },
    { card: 100_000, cash: 32_000, transfer: 0, delivery: 0 },
  ];

  describe("GET /closings/:date", () => {
    it("기록이 없는 날은 0으로 채운 미리보기(open)를 줘요", async () => {
      const { cookie } = await signup();
      const res = await http().get(`/api/v1/closings/${DATE}`).set("Cookie", cookie).expect(200);
      expect(ClosingSchema.parse(res.body)).toMatchObject({
        date: DATE,
        status: "open",
        salesByMethod: { card: 0, cash: 0, transfer: 0, delivery: 0 },
        expenseTotal: 0,
        startingCash: 0,
        cashExpected: 0,
        cashCounted: null,
        cashDiff: null,
        closedAt: null,
      });
      expect(await ctx.prisma.dailyClosing.count()).toBe(0);
    });

    it("마감 전에는 그날 합계로 계산하고, 시작 시재는 매장 기본값이에요", async () => {
      const { cookie, storeId } = await signup();
      await ctx.prisma.store.update({
        where: { id: storeId },
        data: { defaultStartingCash: 50_000n },
      });
      await seedDay(storeId, DATE, SALES, [70_000, 50_000]);
      const res = await http().get(`/api/v1/closings/${DATE}`).set("Cookie", cookie).expect(200);
      expect(ClosingSchema.parse(res.body)).toMatchObject({
        status: "open",
        salesByMethod: { card: 300_000, cash: 82_000, transfer: 0, delivery: 100_000 },
        expenseTotal: 120_000,
        startingCash: 50_000,
        cashExpected: 132_000,
      });
    });

    it("마감한 날은 저장된 스냅샷을 줘요 (이후 매출이 바뀌어도 그대로)", async () => {
      const { cookie, storeId } = await signup();
      await seedDay(storeId, DATE, SALES, [120_000]);
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      await seedDay(storeId, DATE, [{ card: 1_000, cash: 1_000, transfer: 0, delivery: 0 }], []);

      const res = await http().get(`/api/v1/closings/${DATE}`).set("Cookie", cookie).expect(200);
      expect(ClosingSchema.parse(res.body)).toMatchObject({
        status: "closed",
        salesByMethod: { card: 300_000, cash: 82_000, transfer: 0, delivery: 100_000 },
        cashCounted: 130_000,
      });
    });

    it("다시 연 날은 지금 기록으로 다시 계산하고 시재·메모는 저장된 값이에요", async () => {
      const { cookie, storeId } = await signup();
      await seedDay(storeId, DATE, SALES, []);
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      await http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", cookie).expect(200);
      await seedDay(storeId, DATE, [{ card: 0, cash: 18_000, transfer: 0, delivery: 0 }], []);

      const res = await http().get(`/api/v1/closings/${DATE}`).set("Cookie", cookie).expect(200);
      expect(ClosingSchema.parse(res.body)).toMatchObject({
        status: "reopened",
        startingCash: 50_000,
        cashExpected: 150_000,
        cashCounted: 130_000,
        cashDiff: -20_000,
        memo: "동전 부족",
      });
    });

    it("다른 매장이나 다른 날의 매출·지출은 합계에 섞이지 않아요", async () => {
      const mine = await signup();
      const other = await signup("other@example.com");
      await seedDay(
        mine.storeId,
        DATE,
        [{ card: 10_000, cash: 5_000, transfer: 0, delivery: 0 }],
        [3_000],
      );
      await seedDay(other.storeId, DATE, SALES, [999_000]);
      await seedDay(mine.storeId, OTHER_DATE, SALES, [888_000]);

      const res = await http()
        .get(`/api/v1/closings/${DATE}`)
        .set("Cookie", mine.cookie)
        .expect(200);
      expect(ClosingSchema.parse(res.body)).toMatchObject({
        salesByMethod: { card: 10_000, cash: 5_000, transfer: 0, delivery: 0 },
        expenseTotal: 3_000,
      });
    });

    it("다른 매장의 마감 기록은 보이지 않아요", async () => {
      const mine = await signup();
      const other = await signup("other@example.com");
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", other.cookie)
        .send(CLOSE_BODY)
        .expect(200);
      const res = await http()
        .get(`/api/v1/closings/${DATE}`)
        .set("Cookie", mine.cookie)
        .expect(200);
      expect(ClosingSchema.parse(res.body).status).toBe("open");
    });

    it.each(["2026-02-31", "hello", "2026-1-5"])(
      "날짜 %s는 400 VALIDATION_ERROR예요",
      async (date) => {
        const { cookie } = await signup();
        const res = await http().get(`/api/v1/closings/${date}`).set("Cookie", cookie).expect(400);
        const body = ApiErrorBodySchema.parse(res.body);
        expect(body.error.code).toBe("VALIDATION_ERROR");
        expect(body.error.details?.length).toBeGreaterThan(0);
      },
    );

    it("쿠키가 없으면 401이에요", async () => {
      const res = await http().get(`/api/v1/closings/${DATE}`).expect(401);
      expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
    });
  });

  describe("POST /closings/:date", () => {
    it("그날 합계로 스냅샷을 저장하고 day.closed 기록을 남겨요", async () => {
      const { cookie, storeId } = await signup();
      await seedDay(storeId, DATE, SALES, [70_000, 50_000]);
      const res = await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      const closing = ClosingSchema.parse(res.body);
      expect(closing).toMatchObject({
        date: DATE,
        status: "closed",
        salesByMethod: { card: 300_000, cash: 82_000, transfer: 0, delivery: 100_000 },
        expenseTotal: 120_000,
        startingCash: 50_000,
        cashExpected: 132_000,
        cashCounted: 130_000,
        cashDiff: -2_000,
        memo: "동전 부족",
        reopenedAt: null,
      });
      expect(closing.closedAt).not.toBeNull();

      const rows = await ctx.prisma.dailyClosing.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ storeId, status: "closed", cashDiff: -2_000n });
      const activities = await ctx.prisma.activity.findMany({
        where: { storeId, type: "day_closed" },
      });
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({ summary: "12월 10일을 마감했어요", refId: DATE });
    });

    it("메모는 공백만 있으면 null이에요", async () => {
      const { cookie } = await signup();
      const res = await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send({ ...CLOSE_BODY, memo: "   " })
        .expect(200);
      expect(ClosingSchema.parse(res.body).memo).toBeNull();
    });

    it("이미 마감한 날은 409 CONFLICT이고 스냅샷은 그대로예요", async () => {
      const { cookie } = await signup();
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      const res = await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send({ ...CLOSE_BODY, cashCounted: 1 })
        .expect(409);
      expect(ApiErrorBodySchema.parse(res.body).error).toMatchObject({
        code: "CONFLICT",
        message: "이미 마감한 날이에요",
      });
      expect(await ctx.prisma.dailyClosing.count()).toBe(1);
      expect(await ctx.prisma.activity.count({ where: { type: "day_closed" } })).toBe(1);
    });

    it("다시 연 날을 다시 마감하면 스냅샷을 덮어쓰고 reopenedAt은 이어받아요", async () => {
      const { cookie, storeId } = await signup();
      await seedDay(storeId, DATE, SALES, []);
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      const reopened = ClosingSchema.parse(
        (await http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", cookie).expect(200))
          .body,
      );
      await seedDay(storeId, DATE, [{ card: 0, cash: 18_000, transfer: 0, delivery: 0 }], [5_000]);

      const res = await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send({ startingCash: 10_000, cashCounted: 110_000, memo: null })
        .expect(200);
      const closing = ClosingSchema.parse(res.body);
      expect(closing).toMatchObject({
        status: "closed",
        salesByMethod: { card: 300_000, cash: 100_000, transfer: 0, delivery: 100_000 },
        expenseTotal: 5_000,
        startingCash: 10_000,
        cashExpected: 110_000,
        cashCounted: 110_000,
        cashDiff: 0,
        memo: null,
        reopenedAt: reopened.reopenedAt,
      });
      expect(await ctx.prisma.dailyClosing.count()).toBe(1);
      expect(await ctx.prisma.activity.count({ where: { type: "day_closed" } })).toBe(2);
    });

    it("동시에 같은 날을 마감해도 한 번만 성공하고 행은 하나예요", async () => {
      const { cookie } = await signup();
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          http().post(`/api/v1/closings/${DATE}`).set("Cookie", cookie).send(CLOSE_BODY),
        ),
      );
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(4);
      expect(await ctx.prisma.dailyClosing.count()).toBe(1);
      expect(await ctx.prisma.activity.count({ where: { type: "day_closed" } })).toBe(1);
    });

    it("다른 매장은 같은 날을 따로 마감할 수 있어요", async () => {
      const a = await signup();
      const b = await signup("other@example.com");
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", a.cookie)
        .send(CLOSE_BODY)
        .expect(200);
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", b.cookie)
        .send(CLOSE_BODY)
        .expect(200);
      expect(await ctx.prisma.dailyClosing.count()).toBe(2);
    });

    it("미래 날짜는 400 VALIDATION_ERROR예요", async () => {
      const { cookie } = await signup();
      const res = await http()
        .post("/api/v1/closings/2099-01-01")
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(400);
      const body = ApiErrorBodySchema.parse(res.body);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.details?.[0]?.path).toEqual(["date"]);
      expect(await ctx.prisma.dailyClosing.count()).toBe(0);
    });

    it.each([
      ["cashCounted가 null", { ...CLOSE_BODY, cashCounted: null }, "cashCounted"],
      ["cashCounted가 음수", { ...CLOSE_BODY, cashCounted: -1 }, "cashCounted"],
      ["startingCash가 소수", { ...CLOSE_BODY, startingCash: 1.5 }, "startingCash"],
      ["startingCash가 없음", { cashCounted: 0 }, "startingCash"],
      ["메모가 200자 초과", { ...CLOSE_BODY, memo: "가".repeat(201) }, "memo"],
    ])("%s이면 400 VALIDATION_ERROR예요", async (_name, body, field) => {
      const { cookie } = await signup();
      const res = await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(body)
        .expect(400);
      const parsed = ApiErrorBodySchema.parse(res.body);
      expect(parsed.error.code).toBe("VALIDATION_ERROR");
      expect(parsed.error.details?.some((d) => d.path[0] === field)).toBe(true);
    });

    it("잘못된 날짜 경로는 400이에요", async () => {
      const { cookie } = await signup();
      const res = await http()
        .post("/api/v1/closings/2026-02-31")
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(400);
      expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("VALIDATION_ERROR");
    });

    it("쿠키가 없으면 401이에요", async () => {
      const res = await http().post(`/api/v1/closings/${DATE}`).send(CLOSE_BODY).expect(401);
      expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
    });
  });

  describe("POST /closings/:date/reopen", () => {
    it("마감한 날을 reopened로 바꾸고 day.reopened 기록을 남겨요", async () => {
      const { cookie, storeId } = await signup();
      await seedDay(storeId, DATE, SALES, [120_000]);
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);

      const res = await http()
        .post(`/api/v1/closings/${DATE}/reopen`)
        .set("Cookie", cookie)
        .expect(200);
      const closing = ClosingSchema.parse(res.body);
      expect(closing).toMatchObject({
        status: "reopened",
        salesByMethod: { card: 300_000, cash: 82_000, transfer: 0, delivery: 100_000 },
        expenseTotal: 120_000,
        startingCash: 50_000,
        cashExpected: 132_000,
        cashCounted: 130_000,
        cashDiff: -2_000,
        memo: "동전 부족",
      });
      expect(closing.reopenedAt).not.toBeNull();

      const activities = await ctx.prisma.activity.findMany({
        where: { storeId, type: "day_reopened" },
      });
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        summary: "12월 10일 마감을 다시 열었어요",
        refId: DATE,
      });
    });

    it("마감하지 않은 날은 409 CONFLICT예요", async () => {
      const { cookie } = await signup();
      const res = await http()
        .post(`/api/v1/closings/${DATE}/reopen`)
        .set("Cookie", cookie)
        .expect(409);
      expect(ApiErrorBodySchema.parse(res.body).error).toMatchObject({
        code: "CONFLICT",
        message: "마감하지 않은 날이에요",
      });
      expect(await ctx.prisma.activity.count({ where: { type: "day_reopened" } })).toBe(0);
    });

    it("이미 다시 연 날은 409 CONFLICT예요", async () => {
      const { cookie } = await signup();
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      await http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", cookie).expect(200);
      await http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", cookie).expect(409);
    });

    it("동시에 다시 열어도 한 번만 성공해요", async () => {
      const { cookie } = await signup();
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", cookie)
        .send(CLOSE_BODY)
        .expect(200);
      const results = await Promise.all(
        Array.from({ length: 4 }, () =>
          http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", cookie),
        ),
      );
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(3);
      expect(await ctx.prisma.activity.count({ where: { type: "day_reopened" } })).toBe(1);
    });

    it("다른 매장의 마감은 다시 열 수 없어요", async () => {
      const mine = await signup();
      const other = await signup("other@example.com");
      await http()
        .post(`/api/v1/closings/${DATE}`)
        .set("Cookie", other.cookie)
        .send(CLOSE_BODY)
        .expect(200);
      await http().post(`/api/v1/closings/${DATE}/reopen`).set("Cookie", mine.cookie).expect(409);
      const row = await ctx.prisma.dailyClosing.findFirstOrThrow({
        where: { storeId: other.storeId },
      });
      expect(row.status).toBe("closed");
    });

    it("잘못된 날짜 경로는 400이에요", async () => {
      const { cookie } = await signup();
      await http().post("/api/v1/closings/hello/reopen").set("Cookie", cookie).expect(400);
    });

    it("쿠키가 없으면 401이에요", async () => {
      const res = await http().post(`/api/v1/closings/${DATE}/reopen`).expect(401);
      expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
    });
  });
});
