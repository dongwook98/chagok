import { getResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { ApiErrorBodySchema, DashboardSchema } from "@chagok/contracts";

import { resetMockDb } from "../db";
import { handlers } from "./index";

afterEach(() => resetMockDb());

async function call(path: string, init?: RequestInit): Promise<Response> {
  const response = await getResponse(handlers, new Request(`http://localhost:4000${path}`, init));
  if (!response) throw new Error(`핸들러가 없어요: ${path}`);
  return response;
}

function post(path: string, body: unknown): Promise<Response> {
  return call(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("GET /api/v1/dashboard", () => {
  it("range 7이 기본이고 응답이 DashboardSchema를 통과해요", async () => {
    const res = await call("/api/v1/dashboard");
    expect(res.status).toBe(200);
    const body = DashboardSchema.parse(await res.json());
    expect(body.salesTrend).toHaveLength(7);
  });

  it("range=30이면 30일이고 date는 기준일로 끝나요", async () => {
    const res = await call("/api/v1/dashboard?date=2026-12-18&range=30");
    const body = DashboardSchema.parse(await res.json());
    expect(body.date).toBe("2026-12-18");
    expect(body.salesTrend).toHaveLength(30);
    expect(body.salesTrend.at(-1)?.date).toBe("2026-12-18");
  });

  it("range=9는 VALIDATION_ERROR 400이에요", async () => {
    const res = await call("/api/v1/dashboard?range=9");
    expect(res.status).toBe(400);
    const body = ApiErrorBodySchema.parse(await res.json());
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.message).toBe("range는 7 또는 30이어야 해요");
    expect(body.error.details?.[0]?.path).toEqual(["range"]);
  });

  it("존재하지 않는 날짜는 400이에요", async () => {
    const res = await call("/api/v1/dashboard?date=2026-02-31");
    expect(res.status).toBe(400);
  });
});

describe("?__error", () => {
  it.each([
    ["DAY_CLOSED", 409],
    ["NOT_FOUND", 404],
    ["INTERNAL", 500],
    ["1", 500],
  ])("__error=%s는 %i 오류 envelope이에요", async (code, status) => {
    const res = await call(`/api/v1/dashboard?__error=${code}`);
    expect(res.status).toBe(status);
    expect(ApiErrorBodySchema.safeParse(await res.json()).success).toBe(true);
  });
});

describe("시나리오 전환", () => {
  it("empty는 새 매장처럼 전부 0이에요", async () => {
    expect((await post("/api/v1/__mock/scenario", { scenario: "empty" })).status).toBe(200);
    const body = DashboardSchema.parse(await (await call("/api/v1/dashboard")).json());
    expect(body.today.sales).toBe(0);
    expect(body.monthToDate).toEqual({ sales: 0, expenses: 0 });
    expect(body.salesTrend.every((p) => p.total === 0)).toBe(true);
    expect(body.lowStock).toEqual([]);
    expect(body.recentActivities).toEqual([]);
  });

  it("error는 모든 호출이 INTERNAL 500이지만 제어 API는 동작해요", async () => {
    await post("/api/v1/__mock/scenario", { scenario: "error" });
    const res = await call("/api/v1/dashboard");
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("INTERNAL");
    expect((await post("/api/v1/__mock/reset", {})).status).toBe(200);
    expect((await call("/api/v1/dashboard")).status).toBe(200);
  });

  it("알 수 없는 시나리오는 VALIDATION_ERROR예요", async () => {
    const res = await post("/api/v1/__mock/scenario", { scenario: "slow" });
    expect(res.status).toBe(400);
    expect((await post("/api/v1/__mock/scenario", "nope")).status).toBe(400);
  });
});
