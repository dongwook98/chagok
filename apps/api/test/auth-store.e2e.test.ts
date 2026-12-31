import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  DEFAULT_EXPENSE_CATEGORIES,
  SESSION_COOKIE,
  SessionSchema,
  StoreSchema,
} from "@chagok/contracts";

import { hashSessionToken } from "../src/auth/session";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

const SIGNUP = {
  email: "owner@example.com",
  password: "pass1234!",
  storeName: "민지네 카페",
  businessType: "cafe",
};

describe("인증·매장 (e2e)", () => {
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

  function cookieOf(res: request.Response): string {
    const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
    const line = setCookie?.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
    if (!line) throw new Error("세션 쿠키가 없어요");
    return line;
  }
  const pair = (setCookie: string) => setCookie.split(";")[0] ?? "";

  async function signup(overrides: Partial<typeof SIGNUP> = {}) {
    const res = await http()
      .post("/api/v1/auth/signup")
      .send({ ...SIGNUP, ...overrides })
      .expect(201);
    return { res, session: SessionSchema.parse(res.body), cookie: pair(cookieOf(res)) };
  }

  describe("POST /auth/signup", () => {
    it("201과 SessionSchema, 세션 쿠키를 줘요", async () => {
      const { res, session } = await signup();
      expect(session.user.email).toBe("owner@example.com");
      expect(session.store).toMatchObject({ name: "민지네 카페", businessType: "cafe" });
      expect(JSON.stringify(res.body)).not.toContain("pass1234");

      const set = cookieOf(res);
      expect(set).toMatch(/HttpOnly/i);
      expect(set).toMatch(/SameSite=Lax/i);
      expect(set).toMatch(/Path=\//);
      expect(set).toMatch(/Max-Age=2592000/);
      expect(set).not.toMatch(/Secure/i); // 테스트는 production이 아니에요
    });

    it("기본 카테고리 6개만 그 매장에 만들어요", async () => {
      const { session } = await signup();
      const categories = await ctx.prisma.expenseCategory.findMany({
        where: { storeId: session.store.id },
        orderBy: { sortOrder: "asc" },
      });
      expect(categories.map((c) => c.name)).toEqual([...DEFAULT_EXPENSE_CATEGORIES]);
      expect(categories).toHaveLength(6);
      expect(categories.every((c) => c.isDefault && c.archivedAt === null)).toBe(true);
    });

    it("가입 직후 과세 유형은 unknown, 공제 대상은 재료비·임대료·공과금·소모품만 켜져 있어요", async () => {
      const { session } = await signup();
      const store = await ctx.prisma.store.findUniqueOrThrow({ where: { id: session.store.id } });
      expect(store.taxType).toBe("unknown");
      const categories = await ctx.prisma.expenseCategory.findMany({
        where: { storeId: session.store.id },
        orderBy: { sortOrder: "asc" },
      });
      expect(categories.map((c) => [c.name, c.vatDeductible])).toEqual([
        ["재료비", true],
        ["인건비", false],
        ["임대료", true],
        ["공과금", true],
        ["소모품", true],
        ["기타", false],
      ]);
    });

    it("DB에는 해시만 저장해요 (비밀번호·토큰 원문 없음)", async () => {
      const { cookie } = await signup();
      const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: SIGNUP.email } });
      expect(user.passwordHash.startsWith("scrypt$")).toBe(true);
      expect(user.passwordHash).not.toContain(SIGNUP.password);
      const token = cookie.split("=")[1] ?? "";
      const sessions = await ctx.prisma.session.findMany();
      expect(sessions.map((s) => s.id)).toEqual([hashSessionToken(token)]);
    });

    it("이메일 중복은 409 CONFLICT이고 대소문자도 같은 이메일로 봐요", async () => {
      await signup();
      for (const email of ["owner@example.com", "OWNER@Example.com"]) {
        const res = await http()
          .post("/api/v1/auth/signup")
          .send({ ...SIGNUP, email })
          .expect(409);
        const { error } = ApiErrorBodySchema.parse(res.body);
        expect(error.code).toBe("CONFLICT");
        expect(error.message).toBe("이미 가입된 이메일이에요");
      }
      expect(await ctx.prisma.user.count()).toBe(1);
      expect(await ctx.prisma.store.count()).toBe(1);
    });

    it("동시에 같은 이메일로 가입해도 하나만 만들어요", async () => {
      const results = await Promise.all(
        [1, 2, 3].map(() => http().post("/api/v1/auth/signup").send(SIGNUP)),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
      expect(await ctx.prisma.user.count()).toBe(1);
      expect(await ctx.prisma.expenseCategory.count()).toBe(6);
    });

    it("검증 오류는 400 VALIDATION_ERROR와 details를 줘요", async () => {
      const res = await http()
        .post("/api/v1/auth/signup")
        .send({ ...SIGNUP, email: "nope", password: "short" })
        .expect(400);
      const { error } = ApiErrorBodySchema.parse(res.body);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.details?.map((d) => d.path[0])).toEqual(
        expect.arrayContaining(["email", "password"]),
      );
      expect(await ctx.prisma.user.count()).toBe(0);
    });
  });

  describe("POST /auth/login", () => {
    it("200과 SessionSchema, 쿠키를 줘요", async () => {
      const { session } = await signup();
      const res = await http()
        .post("/api/v1/auth/login")
        .send({ email: SIGNUP.email, password: SIGNUP.password })
        .expect(200);
      expect(SessionSchema.parse(res.body)).toEqual(session);
      expect(cookieOf(res)).toMatch(/HttpOnly/i);
      expect(await ctx.prisma.session.count()).toBe(2);
    });

    it("틀린 비밀번호와 없는 이메일은 똑같은 401이에요", async () => {
      await signup();
      const wrongPassword = await http()
        .post("/api/v1/auth/login")
        .send({ email: SIGNUP.email, password: "wrong-password" })
        .expect(401);
      const unknownEmail = await http()
        .post("/api/v1/auth/login")
        .send({ email: "nobody@example.com", password: "pass1234!" })
        .expect(401);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(ApiErrorBodySchema.parse(wrongPassword.body).error).toEqual({
        code: "UNAUTHORIZED",
        message: "이메일 또는 비밀번호를 확인해 주세요",
      });
      expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
    });

    it("검증 오류는 400이에요", async () => {
      const res = await http().post("/api/v1/auth/login").send({ email: "x" }).expect(400);
      const { error } = ApiErrorBodySchema.parse(res.body);
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.details?.length).toBeGreaterThan(0);
    });
  });

  describe("GET /auth/me · POST /auth/logout", () => {
    it("me는 쿠키가 있으면 세션을 줘요", async () => {
      const { session, cookie } = await signup();
      const res = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
      expect(SessionSchema.parse(res.body)).toEqual(session);
    });

    it("쿠키가 없거나 엉터리면 401 UNAUTHORIZED envelope이에요", async () => {
      for (const cookie of [undefined, `${SESSION_COOKIE}=garbage`, `${SESSION_COOKIE}=`]) {
        const req = http().get("/api/v1/auth/me");
        const res = await (cookie ? req.set("Cookie", cookie) : req).expect(401);
        expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
      }
    });

    it("만료된 세션은 401이고 행을 지워요", async () => {
      const { cookie } = await signup();
      await ctx.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(401);
      expect(await ctx.prisma.session.count()).toBe(0);
    });

    it("갓 만든 세션은 갱신하지 않아요 (Set-Cookie 없음)", async () => {
      const { cookie } = await signup();
      const res = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("하루 이상 지난 세션은 만료를 30일 뒤로 미루고 쿠키를 다시 내려요 (슬라이딩)", async () => {
      const { cookie } = await signup();
      const soon = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
      await ctx.prisma.session.updateMany({ data: { expiresAt: soon } });
      const res = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
      const renewed = cookieOf(res);
      expect(pair(renewed)).toBe(cookie);
      expect(renewed).toMatch(/Max-Age=2592000/);
      const row = await ctx.prisma.session.findFirstOrThrow();
      expect(row.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);
    });

    it("로그아웃은 204, 세션을 지우고 쿠키를 비워요. 이후 me는 401", async () => {
      const { cookie } = await signup();
      const res = await http().post("/api/v1/auth/logout").set("Cookie", cookie).expect(204);
      expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970/i);
      expect(await ctx.prisma.session.count()).toBe(0);
      await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(401);
    });

    it("세션이 없거나 만료돼도 로그아웃은 204예요", async () => {
      await http().post("/api/v1/auth/logout").expect(204);
      const { cookie } = await signup();
      await ctx.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      const res = await http().post("/api/v1/auth/logout").set("Cookie", cookie).expect(204);
      expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970/i);
    });

    it("한 기기 로그아웃은 다른 세션에 영향이 없어요", async () => {
      const { cookie } = await signup();
      const second = await http()
        .post("/api/v1/auth/login")
        .send({ email: SIGNUP.email, password: SIGNUP.password })
        .expect(200);
      await http().post("/api/v1/auth/logout").set("Cookie", cookie).expect(204);
      await http()
        .get("/api/v1/auth/me")
        .set("Cookie", pair(cookieOf(second)))
        .expect(200);
    });
  });

  describe("GET·PATCH /store", () => {
    it("인증 없이는 401이에요", async () => {
      await http().get("/api/v1/store").expect(401);
      const res = await http().patch("/api/v1/store").send({ name: "x" }).expect(401);
      expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("UNAUTHORIZED");
    });

    it("GET은 StoreSchema를 줘요", async () => {
      const { session, cookie } = await signup();
      const res = await http().get("/api/v1/store").set("Cookie", cookie).expect(200);
      expect(StoreSchema.parse(res.body)).toEqual({
        id: session.store.id,
        name: "민지네 카페",
        businessType: "cafe",
        taxType: "unknown",
        defaultStartingCash: 0,
      });
    });

    it("PATCH는 과세 유형 하나만 보내도 바꾸고 다른 필드는 그대로예요", async () => {
      const { cookie } = await signup();
      await http()
        .patch("/api/v1/store")
        .set("Cookie", cookie)
        .send({ defaultStartingCash: 5000 })
        .expect(200);
      const res = await http()
        .patch("/api/v1/store")
        .set("Cookie", cookie)
        .send({ taxType: "simplified" })
        .expect(200);
      expect(StoreSchema.parse(res.body)).toMatchObject({
        name: "민지네 카페",
        businessType: "cafe",
        taxType: "simplified",
        defaultStartingCash: 5000,
      });
      const again = await http().get("/api/v1/store").set("Cookie", cookie).expect(200);
      expect(again.body).toEqual(res.body);
    });

    it("PATCH는 보낸 필드만 바꿔요 (이름 공백 제거, 금액은 number)", async () => {
      const { cookie } = await signup();
      const res = await http()
        .patch("/api/v1/store")
        .set("Cookie", cookie)
        .send({ name: "  민지네 베이커리  ", defaultStartingCash: 9_999_999_999 })
        .expect(200);
      expect(StoreSchema.parse(res.body)).toMatchObject({
        name: "민지네 베이커리",
        businessType: "cafe",
        defaultStartingCash: 9_999_999_999,
      });
      const again = await http().get("/api/v1/store").set("Cookie", cookie).expect(200);
      expect(again.body).toEqual(res.body);
      expect(await ctx.prisma.activity.count()).toBe(0);
    });

    it("PATCH 검증 오류는 400이에요 (빈 본문·잘못된 값)", async () => {
      const { cookie } = await signup();
      for (const body of [
        {},
        { name: "" },
        { defaultStartingCash: -1 },
        { businessType: "x" },
        { taxType: "x" },
      ]) {
        const res = await http()
          .patch("/api/v1/store")
          .set("Cookie", cookie)
          .send(body)
          .expect(400);
        const { error } = ApiErrorBodySchema.parse(res.body);
        expect(error.code).toBe("VALIDATION_ERROR");
        expect(error.details?.length).toBeGreaterThan(0);
      }
    });

    it("사용자마다 자기 매장만 봐요", async () => {
      const a = await signup();
      const b = await signup({ email: "b@example.com", storeName: "B 매장" });
      expect(a.session.store.id).not.toBe(b.session.store.id);

      await http()
        .patch("/api/v1/store")
        .set("Cookie", a.cookie)
        .send({ name: "A 수정", defaultStartingCash: 1000 })
        .expect(200);

      const bStore = await http().get("/api/v1/store").set("Cookie", b.cookie).expect(200);
      expect(bStore.body).toMatchObject({
        id: b.session.store.id,
        name: "B 매장",
        defaultStartingCash: 0,
      });
      const aStore = await http().get("/api/v1/store").set("Cookie", a.cookie).expect(200);
      expect(aStore.body).toMatchObject({ id: a.session.store.id, name: "A 수정" });
    });
  });
});
