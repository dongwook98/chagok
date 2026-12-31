import { describe, expect, it, vi } from "vitest";

import {
  ApiErrorBodySchema,
  DEFAULT_EXPENSE_CATEGORIES,
  DEMO_ACCOUNT_EMAIL,
  SessionSchema,
} from "@chagok/contracts";
import { AUTH_ATTEMPT_POLICIES } from "@chagok/domain";

import { todayKst } from "@/shared/lib";
import { setupMockApi } from "@/shared/test";

import { getDb, getScenario, resetMockDb } from "../db";
import { DEFAULT_OWNER_EMAIL, MOCK_TAKEN_EMAIL, MOCK_WRONG_PASSWORD } from "./auth";

setupMockApi();

const BASE = "http://localhost/api/v1";

function post(path: string, body?: unknown) {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function me(cookie?: string) {
  return fetch(`${BASE}/auth/me`, { headers: cookie ? { cookie } : {} });
}

/** `Set-Cookie`의 `이름=값` 부분 */
function cookiePair(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

const signup = {
  email: "new@example.com",
  password: "pass1234!",
  storeName: "민지네 카페",
  businessType: "dessert",
};

describe("auth 목업 핸들러", () => {
  it("쿠키가 없으면 데모 사장님으로 로그인된 상태예요 (M1 기본값)", async () => {
    const response = await me();
    expect(response.status).toBe(200);
    const session = SessionSchema.parse(await response.json());
    expect(session.user.email).toBe(DEFAULT_OWNER_EMAIL);
    expect(session.store.name).toBe(getDb().store.name);
  });

  it("로그인: 세션 쿠키를 설정하고, 그 쿠키로 me가 같은 이메일을 돌려줘요", async () => {
    const response = await post("/auth/login", { email: "a@b.co", password: "x" });
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);
    const session = SessionSchema.parse(await (await me(cookiePair(response))).json());
    expect(session.user.email).toBe("a@b.co");
  });

  it("로그인 실패용 비밀번호면 UNAUTHORIZED, 형식이 틀리면 VALIDATION_ERROR", async () => {
    const failed = await post("/auth/login", { email: "a@b.co", password: MOCK_WRONG_PASSWORD });
    expect(failed.status).toBe(401);
    const invalid = await post("/auth/login", { email: "nope", password: "x" });
    expect(invalid.status).toBe(400);
  });

  it("가입: 201, 새 매장 빈 상태(기본 카테고리 6개)로 바뀌어요", async () => {
    const response = await post("/auth/signup", signup);
    expect(response.status).toBe(201);
    const session = SessionSchema.parse(await response.json());
    expect(session.store).toMatchObject({ name: "민지네 카페", businessType: "dessert" });
    // 새 가입 매장은 과세 유형을 모름으로 시작하고, 공제 대상은 기본 카테고리 규칙을 따라요
    expect(getDb().store.taxType).toBe("unknown");
    expect(getDb().expenseCategories.map((c) => c.vatDeductible)).toEqual([
      true,
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(getScenario()).toBe("empty");
    expect(getDb().salesEntries).toHaveLength(0);
    expect(getDb().fixedCosts).toEqual([]);
    expect(getDb().expenseCategories).toHaveLength(DEFAULT_EXPENSE_CATEGORIES.length);
  });

  it("이미 가입된 이메일이면 CONFLICT", async () => {
    const response = await post("/auth/signup", { ...signup, email: MOCK_TAKEN_EMAIL });
    expect(response.status).toBe(409);
  });

  it("같은 이메일로 로그인을 계속 틀리면 TOO_MANY_REQUESTS(429)와 Retry-After, 맞아도 잠시 막혀요", async () => {
    const wrong = { email: "a@b.co", password: MOCK_WRONG_PASSWORD };
    for (let i = 0; i < AUTH_ATTEMPT_POLICIES.loginPerAccount.limit; i += 1) {
      expect((await post("/auth/login", wrong)).status).toBe(401);
    }
    const blocked = await post("/auth/login", { email: "A@b.co", password: "x" });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(ApiErrorBodySchema.parse(await blocked.json()).error).toEqual({
      code: "TOO_MANY_REQUESTS",
      message: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요",
    });
    // 다른 이메일은 영향 없고, 목업 초기화로 기록이 비워져요
    expect((await post("/auth/login", { email: "c@d.co", password: "x" })).status).toBe(200);
    resetMockDb();
    expect((await post("/auth/login", { email: "a@b.co", password: "x" })).status).toBe(200);
  });

  it("성공한 로그인은 실패 기록을 지우고 한도를 쓰지 않아요", async () => {
    const { limit } = AUTH_ATTEMPT_POLICIES.loginPerAccount;
    for (let round = 0; round < 3; round += 1) {
      for (let i = 0; i < limit - 1; i += 1) {
        await post("/auth/login", { email: "a@b.co", password: MOCK_WRONG_PASSWORD });
      }
      expect((await post("/auth/login", { email: "a@b.co", password: "x" })).status).toBe(200);
    }
  });

  it("가입은 한도까지 받고 그다음은 TOO_MANY_REQUESTS예요 (중복 이메일도 세요)", async () => {
    const { limit } = AUTH_ATTEMPT_POLICIES.signupPerIp;
    await post("/auth/signup", { ...signup, email: MOCK_TAKEN_EMAIL });
    for (let i = 1; i < limit; i += 1) {
      expect((await post("/auth/signup", { ...signup, email: `n${i}@example.com` })).status).toBe(
        201,
      );
    }
    expect((await post("/auth/signup", signup)).status).toBe(429);
  });

  it("둘러보기: 데모 세션을 주고(isDemo), 쓰기는 DEMO_READ_ONLY, 조회·로그아웃은 돼요", async () => {
    const response = await post("/auth/demo");
    expect(response.status).toBe(200);
    const session = SessionSchema.parse(await response.json());
    expect(session).toMatchObject({ isDemo: true, user: { email: DEMO_ACCOUNT_EMAIL } });
    const cookie = cookiePair(response);
    expect(SessionSchema.parse(await (await me(cookie)).json()).isDemo).toBe(true);

    const write = await fetch(`${BASE}/sales`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        businessDate: todayKst(),
        card: 1000,
        cash: 0,
        transfer: 0,
        delivery: 0,
      }),
    });
    expect(write.status).toBe(403);
    expect(ApiErrorBodySchema.parse(await write.json()).error).toMatchObject({
      code: "DEMO_READ_ONLY",
      message: "둘러보기에서는 저장할 수 없어요. 가입하면 내 매장으로 쓸 수 있어요",
    });
    expect((await fetch(`${BASE}/dashboard`, { headers: { cookie } })).status).toBe(200);
    expect(
      (await fetch(`${BASE}/auth/logout`, { method: "POST", headers: { cookie } })).status,
    ).toBe(204);
  });

  it("비밀번호로 데모 이메일에 로그인해도 둘러보기예요 (api와 같아요): isDemo, 쓰기 403", async () => {
    const response = await post("/auth/login", { email: "Demo@Chagok.app", password: "x" });
    const cookie = cookiePair(response);
    expect(SessionSchema.parse(await response.json()).isDemo).toBe(true);
    expect(SessionSchema.parse(await (await me(cookie)).json()).isDemo).toBe(true);
    const write = await fetch(`${BASE}/sales`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        businessDate: todayKst(),
        card: 1000,
        cash: 0,
        transfer: 0,
        delivery: 0,
      }),
    });
    expect(write.status).toBe(403);
  });

  it("가입으로는 데모 이메일을 쓸 수 없어요 (CONFLICT)", async () => {
    const response = await post("/auth/signup", { ...signup, email: DEMO_ACCOUNT_EMAIL });
    expect(response.status).toBe(409);
    expect(getScenario()).not.toBe("empty");
  });

  it("DEMO_ENABLED=0인 목업은 데모 이메일 로그인이 일반 세션이에요 (parity의 일반 api와 짝)", async () => {
    vi.stubEnv("DEMO_ENABLED", "0");
    try {
      const response = await post("/auth/login", { email: DEMO_ACCOUNT_EMAIL, password: "x" });
      const cookie = cookiePair(response);
      expect(SessionSchema.parse(await response.json()).isDemo).toBe(false);
      expect((await post("/auth/demo")).status).toBe(200);
      const write = await fetch(`${BASE}/sales`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({
          businessDate: todayKst(),
          card: 1000,
          cash: 0,
          transfer: 0,
          delivery: 0,
        }),
      });
      expect(write.status).toBe(201);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("일반 이메일 로그인은 isDemo가 false이고 쓰기가 돼요", async () => {
    const response = await post("/auth/login", { email: "a@b.co", password: "x" });
    const cookie = cookiePair(response);
    expect(SessionSchema.parse(await response.json()).isDemo).toBe(false);
    const write = await fetch(`${BASE}/sales`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        businessDate: todayKst(),
        card: 1000,
        cash: 0,
        transfer: 0,
        delivery: 0,
      }),
    });
    expect(write.status).toBe(201);
  });

  it("둘러보기도 시도 한도가 있어요 (TOO_MANY_REQUESTS)", async () => {
    for (let i = 0; i < AUTH_ATTEMPT_POLICIES.demoPerIp.limit; i += 1) {
      expect((await post("/auth/demo")).status).toBe(200);
    }
    const blocked = await post("/auth/demo");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).not.toBeNull();
  });

  it("로그아웃하면 signed-out 쿠키가 남고, 그 쿠키로는 me가 UNAUTHORIZED예요", async () => {
    const response = await post("/auth/logout");
    expect(response.status).toBe(204);
    const unauthorized = await me(cookiePair(response));
    expect(unauthorized.status).toBe(401);
  });
});
