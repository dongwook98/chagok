import { getResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { type Activity, ActivityPageSchema, ApiErrorBodySchema } from "@chagok/contracts";

import { getDb, resetMockDb } from "../db";
import { buildActivity } from "../index";
import { handlers } from "./index";

async function get(query: string): Promise<Response> {
  const response = await getResponse(
    handlers,
    new Request(`http://localhost:4000/api/v1/activities${query}`),
  );
  if (!response) throw new Error("핸들러가 없어요: GET /activities");
  return response;
}

async function errorOf(response: Response) {
  return ApiErrorBodySchema.parse(await response.json()).error;
}

/** 같은 createdAt이 여러 개 섞인 기록 (api e2e와 같은 모양) */
function mixedRows(): Activity[] {
  const t = (hour: number) => `2026-12-18T${String(hour).padStart(2, "0")}:00:00.000Z`;
  return [
    buildActivity({ id: "a_1", createdAt: t(1) }),
    buildActivity({ id: "a_2", createdAt: t(5) }),
    buildActivity({ id: "a_3", createdAt: t(5), type: "expense.created" }),
    buildActivity({ id: "a_4", createdAt: t(5), type: "expense.updated" }),
    buildActivity({ id: "a_5", createdAt: t(5), type: "stock.adjusted" }),
    buildActivity({ id: "a_6", createdAt: t(3), type: "item.created" }),
    buildActivity({ id: "a_7", createdAt: t(5), type: "day.closed" }),
    buildActivity({ id: "a_8", createdAt: t(3), type: "day.reopened" }),
    buildActivity({ id: "a_9", createdAt: t(9), type: "sale.deleted" }),
    buildActivity({ id: "a_10", createdAt: t(9), type: "expense.deleted" }),
    buildActivity({ id: "a_11", createdAt: t(9), type: "sale.updated" }),
  ];
}

/** 기대 순서: 최신순, 같은 시각이면 id 번호가 큰 것이 먼저 */
const EXPECTED_IDS = [
  "a_11",
  "a_10",
  "a_9",
  "a_7",
  "a_5",
  "a_4",
  "a_3",
  "a_2",
  "a_8",
  "a_6",
  "a_1",
];

async function pageThrough(limit: number): Promise<Activity[][]> {
  const pages: Activity[][] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 50; guard += 1) {
    const query: string = `?limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const res = await get(query);
    expect(res.status).toBe(200);
    const page = ActivityPageSchema.parse(await res.json());
    pages.push(page.items);
    if (page.nextCursor === null) return pages;
    cursor = page.nextCursor;
  }
  throw new Error("페이지가 끝나지 않아요");
}

beforeEach(() => resetMockDb());

describe("GET /activities (목업)", () => {
  it("시드 기록을 최신순 20건씩 주고 nextCursor로 이어져요", async () => {
    const total = getDb().activities.length;
    expect(total).toBeGreaterThan(20);
    const first = ActivityPageSchema.parse(await (await get("")).json());
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    const times = first.items.map((a) => a.createdAt);
    expect(times).toEqual([...times].sort().reverse());

    const all = (await pageThrough(20)).flat();
    expect(all).toHaveLength(total);
    expect(new Set(all.map((a) => a.id)).size).toBe(total);
  });

  it("기록이 없으면 빈 목록과 nextCursor null이에요", async () => {
    getDb().activities = [];
    expect(ActivityPageSchema.parse(await (await get("")).json())).toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it("같은 시각의 기록이 많아도 페이지 사이에 중복·누락이 없고 id 내림차순이에요", async () => {
    getDb().activities = mixedRows();
    for (const limit of [1, 2, 3, 4, 5, 10, 11, 50]) {
      const pages = await pageThrough(limit);
      expect(pages.flat().map((a) => a.id)).toEqual(EXPECTED_IDS);
      pages.slice(0, -1).forEach((page) => expect(page).toHaveLength(limit));
    }
  });

  it("딱 맞아떨어지는 마지막 페이지는 nextCursor가 null이에요", async () => {
    getDb().activities = mixedRows();
    const page = ActivityPageSchema.parse(await (await get("?limit=11")).json());
    expect(page.items).toHaveLength(11);
    expect(page.nextCursor).toBeNull();
  });

  it("잘못된 cursor는 400 VALIDATION_ERROR(경로 cursor)예요", async () => {
    for (const cursor of [
      "!!!",
      "bm90LWpzb24",
      "e30",
      Buffer.from('{"t":"x","i":"a"}').toString("base64url"),
    ]) {
      const res = await get(`?cursor=${cursor}`);
      expect(res.status).toBe(400);
      const error = await errorOf(res);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.details?.[0]?.path).toEqual(["cursor"]);
    }
  });

  it("범위를 벗어난 limit은 400 VALIDATION_ERROR(경로 limit)예요", async () => {
    for (const limit of ["0", "51", "abc", "1.5"]) {
      const res = await get(`?limit=${limit}`);
      expect(res.status).toBe(400);
      const error = await errorOf(res);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.details?.[0]?.path).toEqual(["limit"]);
      expect(error.message).toBe("limit은 1~50 사이의 정수여야 해요");
    }
  });
});
