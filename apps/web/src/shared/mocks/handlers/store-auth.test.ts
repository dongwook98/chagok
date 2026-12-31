import { getResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { ApiErrorBodySchema, SessionSchema, StoreSchema } from "@chagok/contracts";

import { resetMockDb } from "../db";
import { handlers } from "./index";

beforeEach(() => resetMockDb());

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const response = await getResponse(
    handlers,
    new Request(`http://localhost:4000/api/v1${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  if (!response) throw new Error(`핸들러가 없어요: ${method} ${path}`);
  return response;
}

describe("매장 API", () => {
  it("GET /store는 Store 스키마예요", async () => {
    const store = StoreSchema.parse(await (await call("GET", "/store")).json());
    expect(store.name.length).toBeGreaterThan(0);
  });

  it("PATCH /store는 바꾼 매장을 돌려주고 다음 조회에 반영돼요", async () => {
    const res = await call("PATCH", "/store", { name: "새 이름", defaultStartingCash: 1000 });
    expect(res.status).toBe(200);
    expect(StoreSchema.parse(await res.json())).toMatchObject({
      name: "새 이름",
      defaultStartingCash: 1000,
    });
    const again = StoreSchema.parse(await (await call("GET", "/store")).json());
    expect(again.name).toBe("새 이름");
  });

  it("PATCH /store는 과세 유형 하나만 보내도 바꿔요", async () => {
    const res = await call("PATCH", "/store", { taxType: "simplified" });
    expect(res.status).toBe(200);
    expect(StoreSchema.parse(await res.json())).toMatchObject({
      taxType: "simplified",
      defaultStartingCash: 50000,
    });
  });

  it("빈 본문·잘못된 값은 400이에요", async () => {
    for (const body of [{}, { name: "" }, { defaultStartingCash: -1 }, { taxType: "x" }]) {
      const res = await call("PATCH", "/store", body);
      expect(res.status).toBe(400);
      expect(ApiErrorBodySchema.parse(await res.json()).error.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("인증 API", () => {
  it("GET /auth/me는 이메일과 현재 매장을 돌려줘요", async () => {
    await call("PATCH", "/store", { name: "바뀐 매장" });
    const session = SessionSchema.parse(await (await call("GET", "/auth/me")).json());
    expect(session.user).toEqual({ id: "u_1", email: "owner@example.com" });
    expect(session.store.name).toBe("바뀐 매장");
  });

  it("POST /auth/logout은 204예요", async () => {
    expect((await call("POST", "/auth/logout")).status).toBe(204);
  });
});
