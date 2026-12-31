// 조회 동등성: 시드 상태에서 같은 GET을 두 서버에 보내 응답이 같은지 봐요 (목업이 기준).
import { describe, expect, it } from "vitest";

import {
  CLOSED_DAY,
  day,
  EMPTY_DAY,
  NO_SALES_DAY,
  REOPENED_DAY,
  TODAY,
  UNCLOSED_DAY,
  useParity,
} from "./support";

const parity = useParity();

describe("인증·매장", () => {
  it("GET /auth/me", async () => {
    await parity.call({ method: "GET", path: "/auth/me" });
  });

  it("GET /store", async () => {
    await parity.call({ method: "GET", path: "/store" });
  });
});

describe("대시보드", () => {
  it.each([
    ["기본(오늘, range 7)", ""],
    ["range=7", "?range=7"],
    ["range=30", "?range=30"],
    ["지난 날짜", `?date=${day(-3)}&range=7`],
    ["다시 연 날", `?date=${REOPENED_DAY}&range=30`],
    ["마감 깜빡한 날", `?date=${UNCLOSED_DAY}&range=7`],
    ["기록 없는 날", `?date=${EMPTY_DAY}&range=7`],
  ])("GET /dashboard — %s", async (_label, query) => {
    await parity.call({ method: "GET", path: `/dashboard${query}` });
  });
});

describe("매출", () => {
  it.each([
    ["이번 주", `?from=${day(-6)}&to=${TODAY}`],
    ["30일", `?from=${day(-29)}&to=${TODAY}`],
    ["하루(오늘)", `?from=${TODAY}&to=${TODAY}`],
    ["매출 없는 날", `?from=${NO_SALES_DAY}&to=${NO_SALES_DAY}`],
    ["92일(최대)", `?from=${day(-91)}&to=${TODAY}`],
    ["기록 없는 기간", `?from=${EMPTY_DAY}&to=${EMPTY_DAY}`],
  ])("GET /sales — %s", async (_label, query) => {
    await parity.call({ method: "GET", path: `/sales${query}` });
  });

  it.each([
    ["오늘", `?date=${TODAY}`],
    ["날짜 생략(서버 오늘)", ""],
    ["매출 없는 날", `?date=${NO_SALES_DAY}`],
    ["기록 없는 날", `?date=${EMPTY_DAY}`],
  ])("GET /sales/summary — %s", async (_label, query) => {
    await parity.call({ method: "GET", path: `/sales/summary${query}` });
  });
});

describe("월 고정비", () => {
  it("GET /fixed-costs", async () => {
    await parity.call({ method: "GET", path: "/fixed-costs" });
  });
});

describe("지출·카테고리", () => {
  it("GET /expense-categories", async () => {
    await parity.call({
      method: "GET",
      path: "/expense-categories",
      capture: { cat1: "items.0.id", cat6: "items.5.id" },
    });
  });

  it.each([
    ["30일", `from=${day(-29)}&to=${TODAY}`],
    ["하루(오늘)", `from=${TODAY}&to=${TODAY}`],
    ["기록 없는 기간", `from=${EMPTY_DAY}&to=${EMPTY_DAY}`],
  ])("GET /expenses — %s", async (_label, query) => {
    await parity.call({ method: "GET", path: `/expenses?${query}` });
  });

  it("GET /expenses?categoryId — 카테고리로 거르기", async () => {
    await parity.call({
      method: "GET",
      path: `/expenses?from=${day(-29)}&to=${TODAY}&categoryId={cat1}`,
    });
    await parity.call({
      method: "GET",
      path: `/expenses?from=${day(-29)}&to=${TODAY}&categoryId={cat6}`,
    });
  });
});

describe("재고", () => {
  it("GET /inventory-items", async () => {
    await parity.call({ method: "GET", path: "/inventory-items" });
  });

  it.each([["true"], ["false"]])("GET /inventory-items?lowStock=%s", async (value) => {
    await parity.call({ method: "GET", path: `/inventory-items?lowStock=${value}` });
  });
});

describe("마감", () => {
  it.each([
    ["오늘(마감 전 미리보기)", TODAY],
    ["어제(마감)", CLOSED_DAY],
    ["6일 전(다시 연 날)", REOPENED_DAY],
    ["14일 전(마감 깜빡한 날)", UNCLOSED_DAY],
    ["매출 없이 마감한 날", NO_SALES_DAY],
    ["기록 없는 날", EMPTY_DAY],
  ])("GET /closings/:date — %s", async (_label, date) => {
    await parity.call({ method: "GET", path: `/closings/${date}` });
  });
});

describe("운영 기록", () => {
  it("GET /activities — 끝까지 넘겨 보기 (기본 20건씩)", async () => {
    let pages = 0;
    let reply = await parity.call({
      method: "GET",
      path: "/activities",
      capture: { cursor: "nextCursor" },
    });
    pages += 1;
    while (nextCursorOf(reply.mock.body) !== null) {
      reply = await parity.call({
        method: "GET",
        path: "/activities?cursor={cursor}",
        capture: { cursor: "nextCursor" },
      });
      pages += 1;
      expect(pages, "페이지가 끝나지 않아요").toBeLessThan(100);
    }
    expect(pages).toBeGreaterThan(1);
  });

  it("GET /activities?limit=50 — 끝까지", async () => {
    let reply = await parity.call({
      method: "GET",
      path: "/activities?limit=50",
      capture: { cursor: "nextCursor" },
    });
    while (nextCursorOf(reply.mock.body) !== null) {
      reply = await parity.call({
        method: "GET",
        path: "/activities?limit=50&cursor={cursor}",
        capture: { cursor: "nextCursor" },
      });
    }
  });

  it("GET /activities?limit=1 — 한 건씩 몇 번", async () => {
    let reply = await parity.call({
      method: "GET",
      path: "/activities?limit=1",
      capture: { cursor: "nextCursor" },
    });
    for (let i = 0; i < 3; i += 1) {
      reply = await parity.call({
        method: "GET",
        path: "/activities?limit=1&cursor={cursor}",
        capture: { cursor: "nextCursor" },
      });
    }
    expect(nextCursorOf(reply.mock.body)).not.toBeNull();
  });
});

function nextCursorOf(body: unknown): string | null {
  const cursor = (body as { nextCursor?: string | null }).nextCursor;
  return cursor ?? null;
}
