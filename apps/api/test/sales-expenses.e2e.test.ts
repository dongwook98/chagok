import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  type ErrorCode,
  ExpenseCategoryEntitySchema,
  ExpenseCategoryListSchema,
  ExpenseListSchema,
  ExpenseSchema,
  SalesEntrySchema,
  SalesListSchema,
  SalesSummarySchema,
  SESSION_COOKIE,
  SessionSchema,
} from "@chagok/contracts";
import { todayKst } from "@chagok/domain";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

type Owner = {
  cookie: string;
  storeId: string;
  categories: {
    id: string;
    name: string;
    sortOrder: number;
    isDefault: boolean;
    vatDeductible: boolean;
  }[];
};

describe("매출·지출·지출 카테고리 (e2e)", () => {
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
  const api = "/api/v1";

  async function signup(email: string): Promise<Owner> {
    const res = await http()
      .post(`${api}/auth/signup`)
      .send({ email, password: "pass1234!", storeName: "민지네 카페", businessType: "cafe" })
      .expect(201);
    const setCookie = res.headers["set-cookie"] as unknown as string[];
    const cookie = (setCookie.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "").split(";")[0];
    const storeId = SessionSchema.parse(res.body).store.id;
    const categories = await ctx.prisma.expenseCategory.findMany({
      where: { storeId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, sortOrder: true, isDefault: true, vatDeductible: true },
    });
    return { cookie: cookie ?? "", storeId, categories };
  }

  let a: Owner;
  let b: Owner;
  beforeEach(async () => {
    a = await signup("a@example.com");
    b = await signup("b@example.com");
  });

  const get = (owner: Owner, path: string) =>
    http().get(`${api}${path}`).set("Cookie", owner.cookie);
  const post = (owner: Owner, path: string, body: object) =>
    http().post(`${api}${path}`).set("Cookie", owner.cookie).send(body);
  const patch = (owner: Owner, path: string, body: object) =>
    http().patch(`${api}${path}`).set("Cookie", owner.cookie).send(body);
  const del = (owner: Owner, path: string) =>
    http().delete(`${api}${path}`).set("Cookie", owner.cookie);

  function expectError(res: request.Response, status: number, code: ErrorCode) {
    expect(res.status).toBe(status);
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe(code);
    return error;
  }

  /** 그날을 마감 상태(또는 다시 연 상태)로 저장해요. 마감 스냅샷 계산은 이 슬라이스 밖이라 값은 0이에요 */
  async function closeDay(owner: Owner, date: string, status: "closed" | "reopened" = "closed") {
    await ctx.prisma.dailyClosing.create({
      data: {
        storeId: owner.storeId,
        businessDate: new Date(`${date}T00:00:00.000Z`),
        status,
        salesCard: 0,
        salesCash: 0,
        salesTransfer: 0,
        salesDelivery: 0,
        expenseTotal: 0,
        startingCash: 0,
        cashExpected: 0,
        cashCounted: 0,
        cashDiff: 0,
        closedAt: new Date(),
      },
    });
  }

  const sale = (overrides: object = {}) => ({
    businessDate: "2026-12-18",
    card: 120000,
    cash: 30000,
    transfer: 0,
    delivery: 0,
    memo: "점심",
    ...overrides,
  });

  async function createSale(owner: Owner, overrides: object = {}) {
    const res = await post(owner, "/sales", sale(overrides)).expect(201);
    return SalesEntrySchema.parse(res.body);
  }

  const firstCategory = (owner: Owner) => owner.categories[0]?.id ?? "";

  async function createExpense(owner: Owner, overrides: object = {}) {
    const res = await post(owner, "/expenses", {
      businessDate: "2026-12-18",
      categoryId: firstCategory(owner),
      amount: 85000,
      memo: "원두",
      ...overrides,
    }).expect(201);
    return ExpenseSchema.parse(res.body);
  }

  describe("인증 없음", () => {
    it.each([
      ["get", "/sales?from=2026-12-01&to=2026-12-18"],
      ["get", "/sales/summary?date=2026-12-18"],
      ["post", "/sales"],
      ["patch", "/sales/x"],
      ["delete", "/sales/x"],
      ["get", "/expenses?from=2026-12-01&to=2026-12-18"],
      ["post", "/expenses"],
      ["patch", "/expenses/x"],
      ["delete", "/expenses/x"],
      ["get", "/expense-categories"],
      ["post", "/expense-categories"],
      ["patch", "/expense-categories/x"],
      ["delete", "/expense-categories/x"],
    ] as const)("%s %s → 401 UNAUTHORIZED", async (method, path) => {
      const res = await http()[method](`${api}${path}`).send({});
      expectError(res, 401, "UNAUTHORIZED");
    });
  });

  describe("매출", () => {
    it("POST /sales: 201과 SalesEntrySchema, 합계·메모 정리, 운영 기록을 같이 남겨요", async () => {
      const res = await post(a, "/sales", sale({ memo: "  점심  " })).expect(201);
      const created = SalesEntrySchema.parse(res.body);
      expect(created).toMatchObject({
        businessDate: "2026-12-18",
        card: 120000,
        cash: 30000,
        total: 150000,
        memo: "점심",
      });

      const activities = await ctx.prisma.activity.findMany({ where: { storeId: a.storeId } });
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        type: "sale_created",
        refId: created.id,
        summary: "매출 150,000원을 입력했어요",
      });
    });

    it("결제수단이 하나면 요약에 결제수단을 넣어요", async () => {
      await createSale(a, { card: 0, cash: 0, transfer: 50000, delivery: 0, memo: "" });
      const [activity] = await ctx.prisma.activity.findMany({ where: { storeId: a.storeId } });
      expect(activity?.summary).toBe("계좌이체 매출 50,000원을 입력했어요");
    });

    it("POST /sales: 검증 오류는 400 details, 금액이 모두 0이면 total 사유예요", async () => {
      const bad = await post(a, "/sales", { businessDate: "nope", card: -1 }).expect(400);
      const error = expectError(bad, 400, "VALIDATION_ERROR");
      expect(error.details?.length).toBeGreaterThan(0);

      const zero = await post(a, "/sales", sale({ card: 0, cash: 0 }));
      const zeroError = expectError(zero, 400, "VALIDATION_ERROR");
      expect(zeroError.details?.[0]?.path).toEqual(["total"]);
      expect(await ctx.prisma.salesEntry.count()).toBe(0);
    });

    it("POST /sales: 마감한 날은 409 DAY_CLOSED, 다시 연 날은 돼요", async () => {
      await closeDay(a, "2026-12-18");
      expectError(await post(a, "/sales", sale()), 409, "DAY_CLOSED");
      expect(await ctx.prisma.salesEntry.count()).toBe(0);
      expect(await ctx.prisma.activity.count()).toBe(0);

      await closeDay(a, "2026-12-17", "reopened");
      await createSale(a, { businessDate: "2026-12-17" });
    });

    it("마감은 매장별이라 다른 매장의 같은 날은 막지 않아요", async () => {
      await closeDay(a, "2026-12-18");
      await createSale(b);
    });

    it("GET /sales: 기간 안의 내 매출만 최신순으로 줘요", async () => {
      const old = await createSale(a, { businessDate: "2026-12-10" });
      const first = await createSale(a, { businessDate: "2026-12-18", memo: "1" });
      const second = await createSale(a, { businessDate: "2026-12-18", memo: "2" });
      await createSale(a, { businessDate: "2026-11-01" });
      await createSale(b, { businessDate: "2026-12-18" });

      const res = await get(a, "/sales?from=2026-12-10&to=2026-12-18").expect(200);
      const list = SalesListSchema.parse(res.body);
      expect(list.items.map((s) => s.id)).toEqual([second.id, first.id, old.id]);
    });

    it("GET /sales: from·to 검증 (누락·순서·92일 초과)", async () => {
      for (const query of [
        "",
        "?from=2026-12-01",
        "?from=2026-12-18&to=2026-12-01",
        "?from=2026-09-01&to=2026-12-31",
        "?from=a&to=b",
      ]) {
        expectError(await get(a, `/sales${query}`), 400, "VALIDATION_ERROR");
      }
      // 양 끝 포함 92일은 통과
      await get(a, "/sales?from=2026-09-30&to=2026-12-30").expect(200);
    });

    it("GET /sales/summary: 하루 합계를 계산하고, date를 생략하면 KST 오늘이에요", async () => {
      await createSale(a, { card: 100, cash: 200, transfer: 300, delivery: 400 });
      await createSale(a, { card: 1000, cash: 0, transfer: 0, delivery: 0 });
      await createSale(a, { businessDate: "2026-12-17" });
      await createSale(b, { card: 777 });

      const res = await get(a, "/sales/summary?date=2026-12-18").expect(200);
      expect(SalesSummarySchema.parse(res.body)).toEqual({
        date: "2026-12-18",
        total: 2000,
        salesByMethod: { card: 1100, cash: 200, transfer: 300, delivery: 400 },
      });

      const empty = SalesSummarySchema.parse((await get(a, "/sales/summary?date=2026-01-01")).body);
      expect(empty.total).toBe(0);

      await createSale(a, { businessDate: todayKst(), card: 5000, cash: 0 });
      const today = SalesSummarySchema.parse((await get(a, "/sales/summary").expect(200)).body);
      expect(today).toMatchObject({ date: todayKst(), total: 5000 });

      expectError(await get(a, "/sales/summary?date=nope"), 400, "VALIDATION_ERROR");
    });

    it("PATCH /sales/:id: 보낸 필드만 바꾸고 합계·운영 기록을 갱신해요", async () => {
      const created = await createSale(a);
      const res = await patch(a, `/sales/${created.id}`, { cash: 0, memo: null }).expect(200);
      const updated = SalesEntrySchema.parse(res.body);
      expect(updated).toMatchObject({
        id: created.id,
        card: 120000,
        cash: 0,
        total: 120000,
        memo: null,
        businessDate: "2026-12-18",
      });
      const activities = await ctx.prisma.activity.findMany({
        where: { type: "sale_updated" },
      });
      expect(activities.map((x) => x.summary)).toEqual(["카드 매출 120,000원을 수정했어요"]);
    });

    it("PATCH /sales/:id: 검증 오류와 합쳐서 본 금액 0 거부", async () => {
      const created = await createSale(a, { card: 1000, cash: 0 });
      expectError(await patch(a, `/sales/${created.id}`, {}), 400, "VALIDATION_ERROR");
      expectError(await patch(a, `/sales/${created.id}`, { card: -5 }), 400, "VALIDATION_ERROR");
      // card만 0으로 보내면 기존 값과 합쳐서 전부 0이 돼요
      const zero = await patch(a, `/sales/${created.id}`, { card: 0 });
      expect(expectError(zero, 400, "VALIDATION_ERROR").details?.[0]?.path).toEqual(["total"]);
      const row = await ctx.prisma.salesEntry.findUniqueOrThrow({ where: { id: created.id } });
      expect(row.card).toBe(1000n);
    });

    it("PATCH /sales/:id: 원래 날짜나 옮길 날짜가 마감이면 DAY_CLOSED예요", async () => {
      const created = await createSale(a, { businessDate: "2026-12-18" });
      await closeDay(a, "2026-12-20");
      expectError(
        await patch(a, `/sales/${created.id}`, { businessDate: "2026-12-20" }),
        409,
        "DAY_CLOSED",
      );

      const other = await createSale(a, { businessDate: "2026-12-19" });
      await closeDay(a, "2026-12-19");
      expectError(await patch(a, `/sales/${other.id}`, { cash: 1 }), 409, "DAY_CLOSED");
      expectError(
        await patch(a, `/sales/${other.id}`, { businessDate: "2026-12-17" }),
        409,
        "DAY_CLOSED",
      );

      const moved = await patch(a, `/sales/${created.id}`, { businessDate: "2026-12-17" }).expect(
        200,
      );
      expect(SalesEntrySchema.parse(moved.body).businessDate).toBe("2026-12-17");
    });

    it("PATCH·DELETE /sales/:id: 없거나 다른 매장 것이면 404 NOT_FOUND이고 건드리지 않아요", async () => {
      const mine = await createSale(a);
      expectError(await patch(b, `/sales/${mine.id}`, { cash: 1 }), 404, "NOT_FOUND");
      expectError(await del(b, `/sales/${mine.id}`), 404, "NOT_FOUND");
      expectError(await patch(a, "/sales/nope", { cash: 1 }), 404, "NOT_FOUND");
      expectError(await del(a, "/sales/nope"), 404, "NOT_FOUND");
      const row = await ctx.prisma.salesEntry.findUniqueOrThrow({ where: { id: mine.id } });
      expect(row.cash).toBe(30000n);
      expect(await ctx.prisma.activity.count({ where: { storeId: b.storeId } })).toBe(0);
    });

    it("DELETE /sales/:id: 204, 행을 지우고 삭제 기록을 남겨요. 마감한 날은 409", async () => {
      const created = await createSale(a);
      await del(a, `/sales/${created.id}`).expect(204);
      expect(await ctx.prisma.salesEntry.count()).toBe(0);
      const deleted = await ctx.prisma.activity.findMany({ where: { type: "sale_deleted" } });
      expect(deleted.map((x) => x.summary)).toEqual(["매출 150,000원을 삭제했어요"]);
      expect(deleted[0]?.refId).toBe(created.id);

      const other = await createSale(a, { businessDate: "2026-12-19" });
      await closeDay(a, "2026-12-19");
      expectError(await del(a, `/sales/${other.id}`), 409, "DAY_CLOSED");
      expect(await ctx.prisma.salesEntry.count()).toBe(1);
    });

    it("같은 매출을 동시에 두 번 지우면 하나는 204, 하나는 404예요 (500 아님)", async () => {
      const created = await createSale(a);
      const results = await Promise.all([
        del(a, `/sales/${created.id}`),
        del(a, `/sales/${created.id}`),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 404]);
    });

    it("동시 부분 수정이 합쳐져 금액이 모두 0이 되지 않아요", async () => {
      const created = await createSale(a);
      const results = await Promise.all([
        patch(a, `/sales/${created.id}`, { card: 0 }),
        patch(a, `/sales/${created.id}`, { cash: 0 }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
      const row = await ctx.prisma.salesEntry.findUniqueOrThrow({ where: { id: created.id } });
      expect(row.card + row.cash).toBeGreaterThan(0n);
    });
  });

  describe("지출", () => {
    it("POST /expenses: 201과 ExpenseSchema(categoryName), 운영 기록", async () => {
      const res = await post(a, "/expenses", {
        businessDate: "2026-12-18",
        categoryId: firstCategory(a),
        amount: 85000,
        memo: " 원두 ",
      }).expect(201);
      const created = ExpenseSchema.parse(res.body);
      expect(created).toMatchObject({
        categoryId: firstCategory(a),
        categoryName: a.categories[0]?.name,
        amount: 85000,
        memo: "원두",
      });
      const [activity] = await ctx.prisma.activity.findMany({ where: { storeId: a.storeId } });
      expect(activity).toMatchObject({
        type: "expense_created",
        refId: created.id,
        summary: `${created.categoryName} 지출 85,000원을 입력했어요`,
      });
    });

    it("POST /expenses: 검증 오류 400 (금액 0·카테고리 누락)", async () => {
      const zero = await post(a, "/expenses", {
        businessDate: "2026-12-18",
        categoryId: firstCategory(a),
        amount: 0,
      });
      expect(expectError(zero, 400, "VALIDATION_ERROR").details?.[0]?.path).toEqual(["amount"]);
      const missing = await post(a, "/expenses", { businessDate: "2026-12-18", amount: 100 });
      expect(expectError(missing, 400, "VALIDATION_ERROR").details?.[0]?.path).toEqual([
        "categoryId",
      ]);
    });

    it("POST /expenses: 마감한 날은 409 DAY_CLOSED", async () => {
      await closeDay(a, "2026-12-18");
      expectError(
        await post(a, "/expenses", {
          businessDate: "2026-12-18",
          categoryId: firstCategory(a),
          amount: 100,
        }),
        409,
        "DAY_CLOSED",
      );
      expect(await ctx.prisma.expense.count()).toBe(0);
    });

    it("POST /expenses: 보관된 카테고리와 다른 매장·없는 카테고리는 categoryId 검증 오류예요 (목업과 같아요)", async () => {
      const archivedId = firstCategory(a);
      await ctx.prisma.expenseCategory.update({
        where: { id: archivedId },
        data: { archivedAt: new Date() },
      });
      for (const categoryId of [archivedId, firstCategory(b), "nope"]) {
        const res = await post(a, "/expenses", {
          businessDate: "2026-12-18",
          categoryId,
          amount: 100,
        });
        expect(expectError(res, 400, "VALIDATION_ERROR").details?.[0]?.path).toEqual([
          "categoryId",
        ]);
      }
      expect(await ctx.prisma.expense.count()).toBe(0);
    });

    it("GET /expenses: 기간·카테고리 필터와 최신순, 다른 매장은 안 보여요", async () => {
      const c0 = firstCategory(a);
      const c1 = a.categories[1]?.id ?? "";
      const e1 = await createExpense(a, { businessDate: "2026-12-10", categoryId: c0 });
      const e2 = await createExpense(a, { businessDate: "2026-12-18", categoryId: c1 });
      const e3 = await createExpense(a, { businessDate: "2026-12-18", categoryId: c0 });
      await createExpense(a, { businessDate: "2026-11-01" });
      await createExpense(b, { businessDate: "2026-12-18" });

      const all = ExpenseListSchema.parse(
        (await get(a, "/expenses?from=2026-12-10&to=2026-12-18").expect(200)).body,
      );
      expect(all.items.map((e) => e.id)).toEqual([e3.id, e2.id, e1.id]);

      const filtered = ExpenseListSchema.parse(
        (await get(a, `/expenses?from=2026-12-10&to=2026-12-18&categoryId=${c0}`).expect(200)).body,
      );
      expect(filtered.items.map((e) => e.id)).toEqual([e3.id, e1.id]);

      // 다른 매장 카테고리로 걸러도 내 지출은 안 나와요
      const none = ExpenseListSchema.parse(
        (
          await get(
            a,
            `/expenses?from=2026-12-10&to=2026-12-18&categoryId=${firstCategory(b)}`,
          ).expect(200)
        ).body,
      );
      expect(none.items).toEqual([]);

      expectError(await get(a, "/expenses?from=2026-09-01&to=2026-12-31"), 400, "VALIDATION_ERROR");
      expectError(await get(a, "/expenses"), 400, "VALIDATION_ERROR");
    });

    it("PATCH /expenses/:id: 금액·메모·카테고리를 바꾸고 기록을 남겨요", async () => {
      const created = await createExpense(a);
      const target = a.categories[2];
      const res = await patch(a, `/expenses/${created.id}`, {
        amount: 90000,
        memo: null,
        categoryId: target?.id,
      }).expect(200);
      const updated = ExpenseSchema.parse(res.body);
      expect(updated).toMatchObject({
        amount: 90000,
        memo: null,
        categoryId: target?.id,
        categoryName: target?.name,
      });
      const [activity] = await ctx.prisma.activity.findMany({ where: { type: "expense_updated" } });
      expect(activity?.summary).toBe(`${target?.name} 지출 90,000원을 수정했어요`);
    });

    it("PATCH /expenses/:id: 빈 본문·금액 0은 400, 보관·다른 매장 카테고리로는 못 바꿔요", async () => {
      const created = await createExpense(a);
      expectError(await patch(a, `/expenses/${created.id}`, {}), 400, "VALIDATION_ERROR");
      expectError(
        await patch(a, `/expenses/${created.id}`, { amount: 0 }),
        400,
        "VALIDATION_ERROR",
      );

      const archived = a.categories[3]?.id ?? "";
      await ctx.prisma.expenseCategory.update({
        where: { id: archived },
        data: { archivedAt: new Date() },
      });
      for (const categoryId of [archived, firstCategory(b)]) {
        const res = await patch(a, `/expenses/${created.id}`, { categoryId });
        expect(expectError(res, 400, "VALIDATION_ERROR").details?.[0]?.path).toEqual([
          "categoryId",
        ]);
      }
    });

    it("PATCH /expenses/:id: 이미 보관된 카테고리의 기록은 다른 필드를 그대로 고칠 수 있어요", async () => {
      const created = await createExpense(a);
      await ctx.prisma.expenseCategory.update({
        where: { id: created.categoryId },
        data: { archivedAt: new Date() },
      });
      const res = await patch(a, `/expenses/${created.id}`, {
        amount: 1,
        categoryId: created.categoryId,
      }).expect(200);
      expect(ExpenseSchema.parse(res.body)).toMatchObject({
        amount: 1,
        categoryName: created.categoryName,
      });
    });

    it("PATCH /expenses/:id: 원래 날짜나 옮길 날짜가 마감이면 DAY_CLOSED예요", async () => {
      const created = await createExpense(a);
      await closeDay(a, "2026-12-20");
      expectError(
        await patch(a, `/expenses/${created.id}`, { businessDate: "2026-12-20" }),
        409,
        "DAY_CLOSED",
      );
      const other = await createExpense(a, { businessDate: "2026-12-19" });
      await closeDay(a, "2026-12-19");
      expectError(await patch(a, `/expenses/${other.id}`, { amount: 5 }), 409, "DAY_CLOSED");
      expectError(
        await patch(a, `/expenses/${other.id}`, { businessDate: "2026-12-17" }),
        409,
        "DAY_CLOSED",
      );
    });

    it("PATCH·DELETE /expenses/:id: 없거나 다른 매장 것이면 404", async () => {
      const mine = await createExpense(a);
      expectError(await patch(b, `/expenses/${mine.id}`, { amount: 1 }), 404, "NOT_FOUND");
      expectError(await del(b, `/expenses/${mine.id}`), 404, "NOT_FOUND");
      expectError(await del(a, "/expenses/nope"), 404, "NOT_FOUND");
      expect(await ctx.prisma.expense.count()).toBe(1);
    });

    it("DELETE /expenses/:id: 204와 삭제 기록. 마감한 날은 409", async () => {
      const created = await createExpense(a);
      await del(a, `/expenses/${created.id}`).expect(204);
      expect(await ctx.prisma.expense.count()).toBe(0);
      const [activity] = await ctx.prisma.activity.findMany({ where: { type: "expense_deleted" } });
      expect(activity).toMatchObject({
        refId: created.id,
        summary: `${created.categoryName} 지출 85,000원을 삭제했어요`,
      });

      const other = await createExpense(a, { businessDate: "2026-12-19" });
      await closeDay(a, "2026-12-19");
      expectError(await del(a, `/expenses/${other.id}`), 409, "DAY_CLOSED");
    });
  });

  describe("지출 카테고리", () => {
    it("GET: 가입 때 만든 6개를 sortOrder 순으로, 보관된 건 빼고 줘요", async () => {
      const list = ExpenseCategoryListSchema.parse(
        (await get(a, "/expense-categories").expect(200)).body,
      );
      expect(list.items.map((c) => c.id)).toEqual(a.categories.map((c) => c.id));
      expect(list.items).toHaveLength(6);

      await ctx.prisma.expenseCategory.update({
        where: { id: firstCategory(a) },
        data: { archivedAt: new Date() },
      });
      const after = ExpenseCategoryListSchema.parse((await get(a, "/expense-categories")).body);
      expect(after.items).toHaveLength(5);
      // 다른 매장 것은 섞이지 않아요
      expect(after.items.some((c) => c.id === firstCategory(b))).toBe(false);
    });

    it("POST: 201, 맨 뒤 sortOrder, 이름은 앞뒤 공백을 지워요", async () => {
      const res = await post(a, "/expense-categories", { name: "  포장재  " }).expect(201);
      expect(ExpenseCategoryEntitySchema.parse(res.body)).toMatchObject({
        name: "포장재",
        sortOrder: 6,
        isDefault: false,
        vatDeductible: false,
      });
    });

    it("POST: 검증 오류는 400, 이름이 겹치면 409 CONFLICT (대소문자·공백 무시)", async () => {
      expectError(await post(a, "/expense-categories", { name: "  " }), 400, "VALIDATION_ERROR");
      expectError(
        await post(a, "/expense-categories", { name: "가".repeat(21) }),
        400,
        "VALIDATION_ERROR",
      );
      const first = a.categories[0]?.name ?? "";
      for (const name of [first, ` ${first} `]) {
        const error = expectError(await post(a, "/expense-categories", { name }), 409, "CONFLICT");
        expect(error.message).toBe("이미 있는 카테고리예요");
        expect(error.details?.[0]?.path).toEqual(["name"]);
      }
      await post(a, "/expense-categories", { name: "포장재" }).expect(201);
      expectError(await post(a, "/expense-categories", { name: "포장재" }), 409, "CONFLICT");
      // 다른 매장은 같은 이름을 써도 돼요
      await post(b, "/expense-categories", { name: "포장재" }).expect(201);
      expect(await ctx.prisma.expenseCategory.count({ where: { storeId: a.storeId } })).toBe(7);
    });

    it("POST: 보관된 카테고리와 같은 이름은 다시 쓸 수 있어요", async () => {
      const first = a.categories[0];
      await del(a, `/expense-categories/${first?.id}`).expect(204);
      await post(a, "/expense-categories", { name: first?.name }).expect(201);
    });

    it("동시에 같은 이름으로 만들면 하나만 만들어요", async () => {
      const results = await Promise.all(
        [1, 2, 3].map(() => post(a, "/expense-categories", { name: "포장재" })),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    });

    it("PATCH: 이름·순서를 바꾸고, 지출의 categoryName이 따라 바뀌어요", async () => {
      const expense = await createExpense(a);
      const res = await patch(a, `/expense-categories/${expense.categoryId}`, {
        name: "원재료",
        sortOrder: 9,
      }).expect(200);
      expect(ExpenseCategoryEntitySchema.parse(res.body)).toMatchObject({
        id: expense.categoryId,
        name: "원재료",
        sortOrder: 9,
      });
      const list = ExpenseListSchema.parse(
        (await get(a, "/expenses?from=2026-12-18&to=2026-12-18")).body,
      );
      expect(list.items[0]?.categoryName).toBe("원재료");

      // 자기 이름 그대로 보내는 건 중복이 아니에요
      await patch(a, `/expense-categories/${expense.categoryId}`, { name: "원재료" }).expect(200);
    });

    it("PATCH: vatDeductible만 보내면 그것만 바뀌고, 이름을 바꿔도 값이 남아요", async () => {
      const target = a.categories[0];
      expect(target?.vatDeductible).toBe(true);
      const res = await patch(a, `/expense-categories/${target?.id}`, {
        vatDeductible: false,
      }).expect(200);
      expect(ExpenseCategoryEntitySchema.parse(res.body)).toEqual({
        ...target,
        vatDeductible: false,
      });
      const renamed = await patch(a, `/expense-categories/${target?.id}`, {
        name: "원재료",
      }).expect(200);
      expect(ExpenseCategoryEntitySchema.parse(renamed.body)).toMatchObject({
        name: "원재료",
        vatDeductible: false,
      });
      // 이름만 보낸 쪽은 반대로 켜져 있던 값을 건드리지 않아요
      const other = a.categories[2];
      await patch(a, `/expense-categories/${other?.id}`, { name: "월세" }).expect(200);
      const list = ExpenseCategoryListSchema.parse((await get(a, "/expense-categories")).body);
      expect(list.items.find((c) => c.id === other?.id)?.vatDeductible).toBe(true);
      expectError(
        await patch(a, `/expense-categories/${target?.id}`, { vatDeductible: "yes" }),
        400,
        "VALIDATION_ERROR",
      );
      // 다른 매장 카테고리는 공제 대상도 바꿀 수 없어요
      expectError(
        await patch(b, `/expense-categories/${target?.id}`, { vatDeductible: true }),
        404,
        "NOT_FOUND",
      );
    });

    it("PATCH: 검증 오류 400, 다른 카테고리 이름과 겹치면 409, 없거나 다른 매장·보관된 것은 404", async () => {
      const [c0, c1] = a.categories;
      expectError(await patch(a, `/expense-categories/${c0?.id}`, {}), 400, "VALIDATION_ERROR");
      expectError(
        await patch(a, `/expense-categories/${c0?.id}`, { sortOrder: -1 }),
        400,
        "VALIDATION_ERROR",
      );
      // DB int4를 넘는 값도 500이 아니라 400이에요
      expectError(
        await patch(a, `/expense-categories/${c0?.id}`, { sortOrder: 3_000_000_000 }),
        400,
        "VALIDATION_ERROR",
      );
      expectError(
        await patch(a, `/expense-categories/${c0?.id}`, { name: c1?.name }),
        409,
        "CONFLICT",
      );
      expectError(await patch(b, `/expense-categories/${c0?.id}`, { name: "x" }), 404, "NOT_FOUND");
      expectError(await patch(a, "/expense-categories/nope", { name: "x" }), 404, "NOT_FOUND");

      await del(a, `/expense-categories/${c0?.id}`).expect(204);
      expectError(await patch(a, `/expense-categories/${c0?.id}`, { name: "x" }), 404, "NOT_FOUND");
    });

    it("DELETE: 204로 보관하고, 과거 지출은 보관 당시 이름을 유지해요", async () => {
      const expense = await createExpense(a);
      await del(a, `/expense-categories/${expense.categoryId}`).expect(204);
      const row = await ctx.prisma.expenseCategory.findUniqueOrThrow({
        where: { id: expense.categoryId },
      });
      expect(row.archivedAt).not.toBeNull();

      const list = ExpenseListSchema.parse(
        (await get(a, "/expenses?from=2026-12-18&to=2026-12-18")).body,
      );
      expect(list.items[0]?.categoryName).toBe(expense.categoryName);
      // 이미 보관한 카테고리를 다시 보관하면 404
      expectError(await del(a, `/expense-categories/${expense.categoryId}`), 404, "NOT_FOUND");
    });

    it("DELETE: 마지막 하나는 409 CONFLICT, 없거나 다른 매장 것은 404", async () => {
      for (const category of a.categories.slice(0, 5)) {
        await del(a, `/expense-categories/${category.id}`).expect(204);
      }
      const last = a.categories[5]?.id ?? "";
      const error = expectError(await del(a, `/expense-categories/${last}`), 409, "CONFLICT");
      expect(error.message).toBe("카테고리는 하나 이상 있어야 해요");
      expectError(await del(b, `/expense-categories/${last}`), 404, "NOT_FOUND");
      expectError(await del(a, "/expense-categories/nope"), 404, "NOT_FOUND");
      expect(
        await ctx.prisma.expenseCategory.count({ where: { storeId: a.storeId, archivedAt: null } }),
      ).toBe(1);
    });

    it("동시에 마지막 두 개를 보관해도 하나는 남아요", async () => {
      for (const category of a.categories.slice(0, 4)) {
        await del(a, `/expense-categories/${category.id}`).expect(204);
      }
      const rest = a.categories.slice(4);
      const results = await Promise.all(rest.map((c) => del(a, `/expense-categories/${c.id}`)));
      expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    });
  });
});
