// 가입 없이 둘러보기 (API-SPEC 3): 데모 세션, 읽기 전용 차단, 매일 초기화
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  DEMO_ACCOUNT_EMAIL,
  SESSION_COOKIE,
  SessionSchema,
} from "@chagok/contracts";
import { AUTH_ATTEMPT_POLICIES, todayKst } from "@chagok/domain";

import { DemoService } from "../src/demo/demo.service";
import { seedDemoAccount } from "../src/seed/demo-seed";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { signupStore } from "./helpers/store-data";

const READ_ONLY = {
  error: {
    code: "DEMO_READ_ONLY",
    message: "둘러보기에서는 저장할 수 없어요. 가입하면 내 매장으로 쓸 수 있어요",
  },
};

function cookieOf(res: request.Response): string {
  const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
  return (setCookie?.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "").split(";")[0] ?? "";
}

describe("둘러보기 (e2e, DEMO_ENABLED=1)", () => {
  let ctx: TestApp;
  const previous = process.env.DEMO_ENABLED;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    process.env.DEMO_ENABLED = "1";
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
    if (previous === undefined) delete process.env.DEMO_ENABLED;
    else process.env.DEMO_ENABLED = previous;
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
  });

  async function enterDemo(): Promise<string> {
    const res = await http().post("/api/v1/auth/demo").expect(200);
    const session = SessionSchema.parse(res.body);
    expect(session.isDemo).toBe(true);
    expect(session.user.email).toBe(DEMO_ACCOUNT_EMAIL);
    const set = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/Max-Age=2592000/);
    return cookieOf(res);
  }

  it("POST /auth/demo — 데모 계정이 없으면 시드로 만들고 세션을 줘요", async () => {
    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(0);
    const cookie = await enterDemo();
    expect(await ctx.prisma.salesEntry.count()).toBeGreaterThan(0);

    const me = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
    expect(SessionSchema.parse(me.body).isDemo).toBe(true);
    const dashboard = await http().get("/api/v1/dashboard").set("Cookie", cookie).expect(200);
    expect(dashboard.body.date).toBe(todayKst());
  });

  it("이미 있는 데모 계정은 다시 만들지 않고 그대로 써요", async () => {
    await enterDemo();
    const before = await ctx.prisma.user.findUniqueOrThrow({
      where: { email: DEMO_ACCOUNT_EMAIL },
    });
    await enterDemo();
    const after = await ctx.prisma.user.findUniqueOrThrow({ where: { email: DEMO_ACCOUNT_EMAIL } });
    expect(after.id).toBe(before.id);
  });

  it("동시에 처음 들어와도 한 번만 만들어요", async () => {
    await Promise.all([enterDemo(), enterDemo(), enterDemo()]);
    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(1);
  });

  it("쓰기 요청은 모두 403 DEMO_READ_ONLY예요 (매출·지출·재고·마감·매장·카테고리·고정비)", async () => {
    const cookie = await enterDemo();
    const day = todayKst();
    const writes = [
      http().post("/api/v1/sales").send({ businessDate: day, card: 1000 }),
      http().patch("/api/v1/sales/anything").send({ card: 1 }),
      http().delete("/api/v1/sales/anything"),
      http().post("/api/v1/expenses").send({}),
      http().post("/api/v1/inventory-items").send({}),
      http().post(`/api/v1/closings/${day}`).send({}),
      http().patch("/api/v1/store").send({ name: "바꾼 이름" }),
      http().post("/api/v1/expense-categories").send({ name: "새 카테고리" }),
      http().post("/api/v1/fixed-costs").send({ name: "새 고정비", amount: 1000 }),
      http().patch("/api/v1/fixed-costs/anything").send({ amount: 1 }),
      http().delete("/api/v1/fixed-costs/anything"),
    ];
    for (const pending of writes) {
      const res = await pending.set("Cookie", cookie).expect(403);
      expect(ApiErrorBodySchema.parse(res.body)).toEqual(READ_ONLY);
    }
    // 아무것도 바뀌지 않았어요
    const store = await http().get("/api/v1/store").set("Cookie", cookie).expect(200);
    expect(store.body.name).not.toBe("바꾼 이름");
  });

  it("조회는 모두 열려 있어요", async () => {
    const cookie = await enterDemo();
    const day = todayKst();
    for (const path of ["/store", "/dashboard", `/sales?from=${day}&to=${day}`]) {
      await http().get(`/api/v1${path}`).set("Cookie", cookie).expect(200);
    }
    await http().get(`/api/v1/closings/${day}`).set("Cookie", cookie).expect(200);
    await http().get("/api/v1/inventory-items").set("Cookie", cookie).expect(200);
    await http().get("/api/v1/fixed-costs").set("Cookie", cookie).expect(200);
    await http().get("/api/v1/activities").set("Cookie", cookie).expect(200);
  });

  it("로그아웃은 허용해요 (세션이 지워져요)", async () => {
    const cookie = await enterDemo();
    await http().post("/api/v1/auth/logout").set("Cookie", cookie).expect(204);
    await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(401);
  });

  it("세션 없이 쓰기를 보내면 403이 아니라 401이에요", async () => {
    await enterDemo();
    await http().post("/api/v1/sales").send({}).expect(401);
  });

  it("일반 계정은 쓰기가 되고 isDemo는 false예요", async () => {
    const { cookie } = await signupStore(ctx, "owner@example.com");
    const me = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
    expect(SessionSchema.parse(me.body).isDemo).toBe(false);
    await http()
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .send({ businessDate: todayKst(), card: 1000, cash: 0, transfer: 0, delivery: 0 })
      .expect(201);
  });

  it("서비스가 만든 데모 계정은 비밀번호로 로그인할 수 없어요", async () => {
    await enterDemo();
    await http()
      .post("/api/v1/auth/login")
      .send({ email: DEMO_ACCOUNT_EMAIL, password: "chagok1234" })
      .expect(401);
  });

  it("가입으로는 데모 이메일을 쓸 수 없어요 (대소문자 무시, 계정이 있든 없든)", async () => {
    const body = { password: "pass1234!", storeName: "내 카페", businessType: "cafe" };
    for (const email of [DEMO_ACCOUNT_EMAIL, "Demo@Chagok.app"]) {
      const res = await http()
        .post("/api/v1/auth/signup")
        .send({ ...body, email })
        .expect(409);
      expect(ApiErrorBodySchema.parse(res.body).error).toMatchObject({
        code: "CONFLICT",
        message: "이미 가입된 이메일이에요",
      });
    }
    await enterDemo();
    await http()
      .post("/api/v1/auth/signup")
      .send({ ...body, email: DEMO_ACCOUNT_EMAIL })
      .expect(409);
    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(1);
  });

  it("초기화와 동시에 둘러보기를 열어도 모두 성공해요", async () => {
    await enterDemo();
    const reset = ctx.app.get(DemoService).reset();
    await Promise.all([enterDemo(), enterDemo(), reset]);
    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(1);
  });

  it("개발 시드(비밀번호 있는 데모 계정)로 일반 로그인해도 읽기 전용이에요", async () => {
    await seedDemoAccount(ctx.prisma);
    const res = await http()
      .post("/api/v1/auth/login")
      .send({ email: DEMO_ACCOUNT_EMAIL, password: "chagok1234" })
      .expect(200);
    expect(SessionSchema.parse(res.body).isDemo).toBe(true);
    await http().post("/api/v1/sales").set("Cookie", cookieOf(res)).send({}).expect(403);
  });

  it("초기화는 데모 계정만 다시 만들고 다른 계정의 데이터는 그대로예요", async () => {
    const owner = await signupStore(ctx, "owner@example.com");
    await http()
      .post("/api/v1/sales")
      .set("Cookie", owner.cookie)
      .send({ businessDate: todayKst(), card: 5000, cash: 0, transfer: 0, delivery: 0 })
      .expect(201);
    const demoCookie = await enterDemo();
    const demoBefore = await ctx.prisma.user.findUniqueOrThrow({
      where: { email: DEMO_ACCOUNT_EMAIL },
      select: { id: true, store: { select: { id: true } } },
    });
    const otherBefore = await ctx.prisma.user.findUniqueOrThrow({
      where: { email: "owner@example.com" },
      include: { sessions: true },
    });
    const ownerSales = await ctx.prisma.salesEntry.count({ where: { storeId: owner.storeId } });

    await ctx.app.get(DemoService).reset();

    // 데모: 새 계정·새 매장, 이전 세션은 끝났어요
    const demoAfter = await ctx.prisma.user.findUniqueOrThrow({
      where: { email: DEMO_ACCOUNT_EMAIL },
      select: { id: true, store: { select: { id: true } } },
    });
    expect(demoAfter.id).not.toBe(demoBefore.id);
    expect(demoAfter.store?.id).not.toBe(demoBefore.store?.id);
    await http().get("/api/v1/auth/me").set("Cookie", demoCookie).expect(401);
    expect(
      await ctx.prisma.salesEntry.count({ where: { storeId: demoAfter.store?.id } }),
    ).toBeGreaterThan(0);
    // 다른 계정: 그대로 (같은 사용자·매장·매출·세션)
    const otherAfter = await ctx.prisma.user.findUniqueOrThrow({
      where: { email: "owner@example.com" },
      include: { sessions: true },
    });
    expect(otherAfter.id).toBe(otherBefore.id);
    expect(otherAfter.sessions.map((s) => s.id)).toEqual(otherBefore.sessions.map((s) => s.id));
    expect(await ctx.prisma.salesEntry.count({ where: { storeId: owner.storeId } })).toBe(
      ownerSales,
    );
    await http().get("/api/v1/auth/me").set("Cookie", owner.cookie).expect(200);
    expect(await ctx.prisma.user.count()).toBe(2);
    expect(await ctx.prisma.store.count()).toBe(2);
  });

  it("초기화한 데모 매장의 데이터는 시드와 같아요 (두 번 돌려도 한 계정)", async () => {
    await ctx.app.get(DemoService).reset();
    await ctx.app.get(DemoService).reset();
    expect(await ctx.prisma.user.count({ where: { email: DEMO_ACCOUNT_EMAIL } })).toBe(1);
    expect(await ctx.prisma.store.count()).toBe(1);
  });
});

describe("둘러보기 (e2e, DEMO_ENABLED 없음)", () => {
  let ctx: TestApp;
  const previous = process.env.DEMO_ENABLED;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    delete process.env.DEMO_ENABLED;
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
    if (previous !== undefined) process.env.DEMO_ENABLED = previous;
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
  });

  it("POST /auth/demo는 404 NOT_FOUND이고 아무것도 만들지 않아요", async () => {
    const res = await http().post("/api/v1/auth/demo").expect(404);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("NOT_FOUND");
    expect(await ctx.prisma.user.count()).toBe(0);
  });

  it("꺼져 있어도 가입으로 데모 이메일을 만들 수 없어요", async () => {
    await http()
      .post("/api/v1/auth/signup")
      .send({
        email: DEMO_ACCOUNT_EMAIL,
        password: "pass1234!",
        storeName: "내 카페",
        businessType: "cafe",
      })
      .expect(409);
    expect(await ctx.prisma.user.count()).toBe(0);
  });

  it("데모 이메일이어도 읽기 전용이 아니에요 (개발 시드 계정은 그대로 써요)", async () => {
    await seedDemoAccount(ctx.prisma);
    const login = await http()
      .post("/api/v1/auth/login")
      .send({ email: DEMO_ACCOUNT_EMAIL, password: "chagok1234" })
      .expect(200);
    const cookie = cookieOf(login);
    const me = await http().get("/api/v1/auth/me").set("Cookie", cookie).expect(200);
    expect(SessionSchema.parse(me.body).isDemo).toBe(false);
    await http()
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .send({ businessDate: todayKst(), card: 1000, cash: 0, transfer: 0, delivery: 0 })
      .expect(201);
  });
});

describe("둘러보기 시도 제한 (e2e)", () => {
  it(`같은 IP는 ${AUTH_ATTEMPT_POLICIES.demoPerIp.limit}번까지, 그다음은 429 + Retry-After예요`, async () => {
    const previous = process.env.DEMO_ENABLED;
    process.env.DEMO_ENABLED = "1";
    const ctx = await createTestApp({ authAttemptPolicies: AUTH_ATTEMPT_POLICIES });
    try {
      await truncateAll(ctx.prisma);
      const http = () => request(ctx.app.getHttpServer());
      for (let i = 0; i < AUTH_ATTEMPT_POLICIES.demoPerIp.limit; i += 1) {
        await http().post("/api/v1/auth/demo").expect(200);
      }
      const blocked = await http().post("/api/v1/auth/demo").expect(429);
      expect(ApiErrorBodySchema.parse(blocked.body).error.code).toBe("TOO_MANY_REQUESTS");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    } finally {
      await ctx.app.close();
      if (previous === undefined) delete process.env.DEMO_ENABLED;
      else process.env.DEMO_ENABLED = previous;
    }
  });
});
