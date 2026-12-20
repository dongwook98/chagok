// 로그인·가입 시도 제한 (API-SPEC 3, 이슈 #73). 실제 한도(AUTH_ATTEMPT_POLICIES)로 앱을 띄워요.
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ApiErrorBodySchema, SessionSchema } from "@chagok/contracts";
import { AUTH_ATTEMPT_POLICIES } from "@chagok/domain";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

const { loginPerAccount, signupPerIp } = AUTH_ATTEMPT_POLICIES;
const PASSWORD = "pass1234!";
const TOO_MANY = {
  error: { code: "TOO_MANY_REQUESTS", message: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요" },
};

describe("로그인·가입 시도 제한 (e2e)", () => {
  let ctx: TestApp;

  // 한도 기록이 앱(메모리)에 있어서 테스트마다 새로 띄워요
  beforeEach(async () => {
    ctx = await createTestApp({ authAttemptPolicies: AUTH_ATTEMPT_POLICIES });
    await truncateAll(ctx.prisma);
  });
  afterEach(async () => {
    await ctx.app.close();
  });

  const http = () => request(ctx.app.getHttpServer());

  function signup(email: string, ip?: string) {
    const req = http().post("/api/v1/auth/signup");
    if (ip) req.set("X-Forwarded-For", ip);
    return req.send({ email, password: PASSWORD, storeName: "테스트 카페", businessType: "cafe" });
  }
  const login = (email: string, password: string) =>
    http().post("/api/v1/auth/login").send({ email, password });

  it("같은 IP·이메일로 반복 실패하면 429와 Retry-After, 맞는 비밀번호도 잠시 막혀요", async () => {
    await signup("owner@example.com").expect(201);
    for (let i = 0; i < loginPerAccount.limit; i += 1) {
      await login("owner@example.com", "wrong-pass").expect(401);
    }
    const blocked = await login("Owner@Example.com", PASSWORD).expect(429);
    expect(ApiErrorBodySchema.parse(blocked.body)).toEqual(TOO_MANY);
    const retryAfter = Number(blocked.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(loginPerAccount.windowMs / 1000);
    // 다른 이메일은 영향 없어요 (계정 잠금이 아니에요)
    await login("someone@example.com", "wrong-pass").expect(401);
  });

  it("정상 사용자: 몇 번 틀려도 성공하면 기록이 지워지고, 성공한 로그인은 세지 않아요", async () => {
    await signup("owner@example.com").expect(201);
    for (let round = 0; round < 2; round += 1) {
      for (let i = 0; i < loginPerAccount.limit - 1; i += 1) {
        await login("owner@example.com", "wrong-pass").expect(401);
      }
      const ok = await login("owner@example.com", PASSWORD).expect(200);
      SessionSchema.parse(ok.body);
    }
    for (let i = 0; i < loginPerAccount.limit + 2; i += 1) {
      await login("owner@example.com", PASSWORD).expect(200);
    }
  });

  it("같은 IP의 가입은 한도까지 받고, 그다음은 429예요 (본문 검증 실패는 세지 않아요)", async () => {
    await http().post("/api/v1/auth/signup").send({}).expect(400);
    for (let i = 0; i < signupPerIp.limit; i += 1) {
      await signup(`owner${i}@example.com`).expect(201);
    }
    const blocked = await signup("late@example.com").expect(429);
    expect(blocked.body).toEqual(TOO_MANY);
    expect(blocked.headers["retry-after"]).toBeDefined();
    expect(await ctx.prisma.user.count()).toBe(signupPerIp.limit);
  });

  it("TRUST_PROXY가 꺼져 있으면 X-Forwarded-For를 믿지 않아요 (헤더로 IP를 바꿔 우회할 수 없어요)", async () => {
    for (let i = 0; i < signupPerIp.limit; i += 1) {
      await signup(`owner${i}@example.com`, `10.0.0.${i}`).expect(201);
    }
    await signup("late@example.com", "10.0.1.1").expect(429);
  });
});
