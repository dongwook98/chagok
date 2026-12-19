import { describe, expect, it } from "vitest";

import { DEFAULT_EXPENSE_CATEGORIES, SessionSchema } from "@chagok/contracts";

import { setupMockApi } from "@/shared/test";

import { getDb, getScenario } from "../db";
import { DEMO_EMAIL, MOCK_TAKEN_EMAIL, MOCK_WRONG_PASSWORD } from "./auth";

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
    expect(session.user.email).toBe(DEMO_EMAIL);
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
    expect(getScenario()).toBe("empty");
    expect(getDb().salesEntries).toHaveLength(0);
    expect(getDb().expenseCategories).toHaveLength(DEFAULT_EXPENSE_CATEGORIES.length);
  });

  it("이미 가입된 이메일이면 CONFLICT", async () => {
    const response = await post("/auth/signup", { ...signup, email: MOCK_TAKEN_EMAIL });
    expect(response.status).toBe(409);
  });

  it("로그아웃하면 signed-out 쿠키가 남고, 그 쿠키로는 me가 UNAUTHORIZED예요", async () => {
    const response = await post("/auth/logout");
    expect(response.status).toBe(204);
    const unauthorized = await me(cookiePair(response));
    expect(unauthorized.status).toBe(401);
  });
});
