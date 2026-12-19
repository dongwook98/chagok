import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type Activity, ActivityPageSchema, ApiErrorBodySchema } from "@chagok/contracts";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { activity, insertActivities, signupStore } from "./helpers/store-data";

/** 기대 순서: 최신순, 같은 시각이면 id가 큰 것이 먼저 */
function newestFirst(rows: Activity[]): Activity[] {
  return [...rows].sort(
    (x, y) => y.createdAt.localeCompare(x.createdAt) || (x.id < y.id ? 1 : x.id > y.id ? -1 : 0),
  );
}

describe("GET /activities (e2e)", () => {
  let ctx: TestApp;
  let a: { storeId: string; cookie: string };
  let b: { storeId: string; cookie: string };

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
  });

  const http = () => request(ctx.app.getHttpServer());
  const get = (query: string, cookie = a.cookie) =>
    http().get(`/api/v1/activities${query}`).set("Cookie", cookie);

  /** 같은 createdAt이 여러 개 섞인 기록 (ids는 소문자·숫자만이라 DB 정렬과 JS 정렬이 같아요) */
  function mixedRows(): Activity[] {
    const t = (hour: number) => `2026-12-18T${String(hour).padStart(2, "0")}:00:00.000Z`;
    return [
      activity("t01", "sale.created", t(1)),
      activity("t02", "sale.created", t(5)),
      activity("t03", "expense.created", t(5)),
      activity("t04", "expense.updated", t(5)),
      activity("t05", "stock.adjusted", t(5)),
      activity("t06", "item.created", t(3)),
      activity("t07", "day.closed", t(5)),
      activity("t08", "day.reopened", t(3)),
      activity("t09", "sale.deleted", t(9)),
      activity("t10", "expense.deleted", t(9)),
      activity("t11", "sale.updated", t(9)),
    ];
  }

  async function pageThrough(limit: number): Promise<Activity[][]> {
    const pages: Activity[][] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 50; guard++) {
      const query: string = `?limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const res = await get(query).expect(200);
      const page = ActivityPageSchema.parse(res.body);
      pages.push(page.items);
      if (page.nextCursor === null) return pages;
      cursor = page.nextCursor;
    }
    throw new Error("페이지가 끝나지 않아요");
  }

  it("기록이 없으면 빈 목록과 nextCursor null이에요", async () => {
    const res = await get("").expect(200);
    expect(ActivityPageSchema.parse(res.body)).toEqual({ items: [], nextCursor: null });
  });

  it("최신순으로 주고 type은 점 표기, 시각은 ISO UTC로 내려가요", async () => {
    await insertActivities(ctx.prisma, a.storeId, [
      {
        ...activity("x1", "day.closed", "2026-12-17T14:00:00.000Z", "12월 17일을 마감했어요"),
        refId: "2026-12-17",
      },
      activity("x2", "sale.created", "2026-12-18T05:12:00.000Z"),
    ]);
    const res = await get("").expect(200);
    expect(ActivityPageSchema.parse(res.body)).toEqual({
      items: [
        {
          id: "x2",
          type: "sale.created",
          summary: "기록",
          refId: null,
          createdAt: "2026-12-18T05:12:00.000Z",
        },
        {
          id: "x1",
          type: "day.closed",
          summary: "12월 17일을 마감했어요",
          refId: "2026-12-17",
          createdAt: "2026-12-17T14:00:00.000Z",
        },
      ],
      nextCursor: null,
    });
  });

  it("limit 기본값은 20이고 최대 50이에요", async () => {
    const rows = Array.from({ length: 55 }, (_, i) =>
      activity(
        `r${String(i).padStart(2, "0")}`,
        "sale.created",
        new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
      ),
    );
    await insertActivities(ctx.prisma, a.storeId, rows);

    const byDefault = ActivityPageSchema.parse((await get("").expect(200)).body);
    expect(byDefault.items).toHaveLength(20);
    expect(byDefault.nextCursor).not.toBeNull();

    const max = ActivityPageSchema.parse((await get("?limit=50").expect(200)).body);
    expect(max.items).toHaveLength(50);
    expect(max.nextCursor).not.toBeNull();

    const rest = ActivityPageSchema.parse(
      (await get(`?limit=50&cursor=${encodeURIComponent(max.nextCursor ?? "")}`).expect(200)).body,
    );
    expect(rest.items).toHaveLength(5);
    expect(rest.nextCursor).toBeNull();
  });

  it.each([1, 2, 3, 4, 11, 20])(
    "limit=%i로 끝까지 넘겨도 같은 createdAt이 섞여 있어도 중복·누락이 없어요",
    async (limit) => {
      const rows = mixedRows();
      await insertActivities(ctx.prisma, a.storeId, rows);
      const pages = await pageThrough(limit);

      const flat = pages.flat();
      expect(flat.map((x) => x.id)).toEqual(newestFirst(rows).map((x) => x.id));
      expect(new Set(flat.map((x) => x.id)).size).toBe(rows.length);
      // 마지막 페이지만 덜 찰 수 있어요
      pages.slice(0, -1).forEach((page) => expect(page).toHaveLength(limit));
      expect(pages.at(-1)?.length).toBeGreaterThan(0);
    },
  );

  it("딱 맞아떨어지는 페이지 다음은 빈 페이지가 아니라 nextCursor null이에요", async () => {
    await insertActivities(ctx.prisma, a.storeId, mixedRows().slice(0, 6));
    const first = ActivityPageSchema.parse((await get("?limit=3").expect(200)).body);
    expect(first.nextCursor).not.toBeNull();
    const second = ActivityPageSchema.parse(
      (await get(`?limit=3&cursor=${encodeURIComponent(first.nextCursor ?? "")}`).expect(200)).body,
    );
    expect(second.items).toHaveLength(3);
    expect(second.nextCursor).toBeNull();
  });

  it("넘기는 사이에 새 기록이 생겨도 이미 본 것을 다시 주지 않아요", async () => {
    const rows = mixedRows();
    await insertActivities(ctx.prisma, a.storeId, rows);
    const first = ActivityPageSchema.parse((await get("?limit=4").expect(200)).body);

    await insertActivities(ctx.prisma, a.storeId, [
      activity("new1", "sale.created", "2026-12-19T00:00:00.000Z"),
    ]);
    const second = ActivityPageSchema.parse(
      (await get(`?limit=50&cursor=${encodeURIComponent(first.nextCursor ?? "")}`).expect(200))
        .body,
    );
    const seen = new Set(first.items.map((x) => x.id));
    expect(second.items.some((x) => seen.has(x.id))).toBe(false);
    expect([...first.items, ...second.items].map((x) => x.id)).toEqual(
      newestFirst(rows).map((x) => x.id),
    );
  });

  it("커서는 불투명 문자열이에요 (id가 그대로 보이지 않아요)", async () => {
    await insertActivities(ctx.prisma, a.storeId, mixedRows());
    const page = ActivityPageSchema.parse((await get("?limit=2").expect(200)).body);
    expect(page.nextCursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(page.nextCursor).not.toContain("t10");
  });

  it("다른 매장의 기록이 섞이지 않아요", async () => {
    await insertActivities(ctx.prisma, a.storeId, mixedRows());
    await insertActivities(ctx.prisma, b.storeId, [
      activity("zz1", "sale.created", "2026-12-30T00:00:00.000Z", "B 매장 기록"),
      activity("zz2", "sale.created", "2026-12-05T05:00:00.000Z", "B 매장 기록"),
    ]);

    const idsA = (await pageThrough(3)).flat().map((x) => x.id);
    expect(idsA).toHaveLength(11);
    expect(idsA.some((id) => id.startsWith("zz"))).toBe(false);

    const resB = ActivityPageSchema.parse((await get("", b.cookie).expect(200)).body);
    expect(resB.items.map((x) => x.id)).toEqual(["zz1", "zz2"]);

    // 다른 매장의 커서를 가져와도 내 매장 기록만 나와요
    const cursorFromA = ActivityPageSchema.parse(
      (await get("?limit=2").expect(200)).body,
    ).nextCursor;
    const resB2 = ActivityPageSchema.parse(
      (await get(`?cursor=${encodeURIComponent(cursorFromA ?? "")}`, b.cookie).expect(200)).body,
    );
    expect(resB2.items.every((x) => x.summary === "B 매장 기록")).toBe(true);
  });

  it("쿠키가 없으면 401이에요", async () => {
    const res = await http().get("/api/v1/activities").expect(401);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
  });

  it.each(["0", "51", "-1", "2.5", "abc", ""])(
    "limit=%j는 400 VALIDATION_ERROR와 details예요",
    async (limit) => {
      const res = await get(`?limit=${limit}`).expect(400);
      const { error } = ApiErrorBodySchema.parse(res.body);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.message).toBe("limit은 1~50 사이의 정수여야 해요");
      expect(error.details?.[0]?.path).toEqual(["limit"]);
    },
  );

  it.each([
    ["문자열", "garbage!!"],
    ["base64지만 JSON이 아님", Buffer.from("hello").toString("base64url")],
    ["JSON이지만 모양이 다름", Buffer.from(JSON.stringify({ id: "a" })).toString("base64url")],
    [
      "시각이 형식에 안 맞음",
      Buffer.from(JSON.stringify({ t: "2026-12-18", i: "a" })).toString("base64url"),
    ],
    ["시각이 잘못됨", Buffer.from(JSON.stringify({ t: "nope", i: "a" })).toString("base64url")],
    [
      "id가 비어 있음",
      Buffer.from(JSON.stringify({ t: "2026-12-18T00:00:00.000Z", i: "" })).toString("base64url"),
    ],
    ["빈 cursor", ""],
  ])("잘못된 cursor(%s)는 400 VALIDATION_ERROR예요", async (_label, cursor) => {
    const res = await get(`?cursor=${encodeURIComponent(cursor)}`).expect(400);
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details?.[0]?.path).toEqual(["cursor"]);
  });
});
