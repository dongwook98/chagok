import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { HealthSchema } from "@chagok/contracts";

import { API_ORIGIN } from "../config";
import { ApiError } from "./ApiError";
import { apiFetch } from "./apiFetch";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

const health = { ok: true, serverTime: "2026-12-18T00:00:00.000Z" };

describe("apiFetch", () => {
  it("브라우저에서는 같은 출처 /api/v1로 보내고 스키마로 파싱해요", async () => {
    let url = "";
    server.use(
      http.get("*/api/v1/health", ({ request }) => {
        url = request.url;
        return HttpResponse.json(health);
      }),
    );
    await expect(
      apiFetch("/health", HealthSchema, { query: { a: 1, b: undefined } }),
    ).resolves.toEqual(health);
    expect(new URL(url).pathname + new URL(url).search).toBe("/api/v1/health?a=1");
  });

  it("서버에서는 API_ORIGIN 절대 주소로 보내요", async () => {
    vi.stubGlobal("window", undefined);
    let url = "";
    server.use(
      http.get("*/api/v1/health", ({ request }) => {
        url = request.url;
        return HttpResponse.json(health);
      }),
    );
    await apiFetch("/health", HealthSchema);
    expect(url).toBe(`${API_ORIGIN}/api/v1/health`);
  });

  it("headers(전달할 쿠키)를 그대로 보내요", async () => {
    let cookie: string | null = null;
    server.use(
      http.get("*/api/v1/health", ({ request }) => {
        cookie = request.headers.get("cookie");
        return HttpResponse.json(health);
      }),
    );
    vi.stubGlobal("window", undefined);
    await apiFetch("/health", HealthSchema, { headers: { cookie: "sid=1" } });
    expect(cookie).toBe("sid=1");
  });

  it("본문은 JSON으로 보내요", async () => {
    let received: unknown;
    server.use(
      http.post("*/api/v1/echo", async ({ request }) => {
        received = await request.json();
        expect(request.headers.get("content-type")).toBe("application/json");
        return HttpResponse.json({ ok: 1 });
      }),
    );
    await apiFetch("/echo", z.object({ ok: z.number() }), { method: "POST", body: { amount: 3 } });
    expect(received).toEqual({ amount: 3 });
  });

  it("오류 envelope를 ApiError로 바꿔요", async () => {
    server.use(
      http.get("*/api/v1/x", () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "금액은 0보다 커야 해요",
              details: [{ path: ["amount"], message: "금액은 0보다 커야 해요" }],
            },
          },
          { status: 400 },
        ),
      ),
    );
    const error = await apiFetch("/x", HealthSchema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
      message: "금액은 0보다 커야 해요",
      details: [{ path: ["amount"], message: "금액은 0보다 커야 해요" }],
    });
  });

  it("envelope가 아닌 오류 응답은 INTERNAL이에요", async () => {
    server.use(http.get("*/api/v1/x", () => new HttpResponse("boom", { status: 502 })));
    await expect(apiFetch("/x", HealthSchema)).rejects.toMatchObject({
      code: "INTERNAL",
      status: 502,
    });
  });

  it("연결 실패는 NETWORK(status 0)예요", async () => {
    server.use(http.get("*/api/v1/x", () => HttpResponse.error()));
    await expect(apiFetch("/x", HealthSchema)).rejects.toMatchObject({
      code: "NETWORK",
      status: 0,
    });
  });

  it("취소는 AbortError 그대로 던져요", async () => {
    server.use(http.get("*/api/v1/x", () => HttpResponse.json(health)));
    const controller = new AbortController();
    controller.abort();
    await expect(apiFetch("/x", HealthSchema, { signal: controller.signal })).rejects.toMatchObject(
      { name: "AbortError" },
    );
  });
});
