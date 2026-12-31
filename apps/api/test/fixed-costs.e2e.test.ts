import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  type ErrorCode,
  FixedCostListSchema,
  FixedCostSchema,
  MAX_WON,
} from "@chagok/contracts";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { signupStore } from "./helpers/store-data";

type Owner = { cookie: string; storeId: string };

describe("월 고정비 (e2e)", () => {
  let ctx: TestApp;
  let a: Owner;
  let b: Owner;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
    a = await signupStore(ctx, "a@example.com");
    b = await signupStore(ctx, "b@example.com");
  });

  const http = () => request(ctx.app.getHttpServer());
  const api = "/api/v1/fixed-costs";
  const list = async (owner: Owner) =>
    FixedCostListSchema.parse((await http().get(api).set("Cookie", owner.cookie).expect(200)).body)
      .items;
  const create = (owner: Owner, body: object) =>
    http().post(api).set("Cookie", owner.cookie).send(body);
  const patch = (owner: Owner, id: string, body: object) =>
    http().patch(`${api}/${id}`).set("Cookie", owner.cookie).send(body);
  const del = (owner: Owner, id: string) =>
    http().delete(`${api}/${id}`).set("Cookie", owner.cookie);

  async function add(owner: Owner, name = "인터넷·전화", amount = 44_000) {
    const res = await create(owner, { name, amount }).expect(201);
    return FixedCostSchema.parse(res.body);
  }

  function expectError(res: request.Response, status: number, code: ErrorCode) {
    expect(res.status).toBe(status);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe(code);
  }

  it.each([
    ["get", ""],
    ["post", ""],
    ["patch", "/x"],
    ["delete", "/x"],
  ] as const)("로그인 없이 %s %s → 401", async (method, suffix) => {
    expectError(await http()[method](`${api}${suffix}`).send({}), 401, "UNAUTHORIZED");
  });

  it("가입한 새 매장은 고정비가 없어요", async () => {
    expect(await list(a)).toEqual([]);
  });

  it("POST: 201과 FixedCostSchema, 이름은 앞뒤 공백을 지우고 같은 이름도 허용해요", async () => {
    const first = await add(a, "  화재보험 ", 30_000);
    expect(first).toMatchObject({ name: "화재보험", amount: 30_000 });
    await add(a, "화재보험", 30_000);
    expect(await list(a)).toHaveLength(2);
    await add(a, "상한", MAX_WON);
  });

  it("GET: 등록한 순서로 주고, 다른 매장 것은 섞이지 않아요", async () => {
    const one = await add(a, "인터넷·전화", 44_000);
    const two = await add(a, "화재보험", 30_000);
    const three = await add(a, "포스기 대여", 33_000);
    await add(b, "다른 매장", 1_000);
    expect((await list(a)).map((cost) => cost.id)).toEqual([one.id, two.id, three.id]);
    expect(await list(b)).toHaveLength(1);
  });

  it("GET: 만든 시각이 같으면 id 순이에요", async () => {
    const at = new Date("2026-12-01T00:00:00.000Z");
    await ctx.prisma.fixedCost.createMany({
      data: ["fc_b", "fc_c", "fc_a"].map((id) => ({
        id,
        storeId: a.storeId,
        name: id,
        amount: 1000n,
        createdAt: at,
      })),
    });
    expect((await list(a)).map((cost) => cost.id)).toEqual(["fc_a", "fc_b", "fc_c"]);
  });

  it("POST: 검증 오류는 400이고 필드 경로가 와요", async () => {
    const cases: [object, string][] = [
      [{ name: "  ", amount: 1000 }, "name"],
      [{ name: "가".repeat(21), amount: 1000 }, "name"],
      [{ name: "월세", amount: 0 }, "amount"],
      [{ name: "월세", amount: -1 }, "amount"],
      [{ name: "월세", amount: 1.5 }, "amount"],
      [{ name: "월세", amount: MAX_WON + 1 }, "amount"],
      [{ name: "월세" }, "amount"],
      [{ amount: 1000 }, "name"],
    ];
    for (const [body, path] of cases) {
      const res = await create(a, body);
      expectError(res, 400, "VALIDATION_ERROR");
      expect(ApiErrorBodySchema.parse(res.body).error.details?.[0]?.path).toEqual([path]);
    }
    expect(await ctx.prisma.fixedCost.count()).toBe(0);
  });

  it("PATCH: 보낸 필드만 바꿔요", async () => {
    const created = await add(a, "화재보험", 30_000);
    const renamed = FixedCostSchema.parse(
      (await patch(a, created.id, { name: " 상해보험 " }).expect(200)).body,
    );
    expect(renamed).toEqual({ id: created.id, name: "상해보험", amount: 30_000 });
    const repriced = FixedCostSchema.parse(
      (await patch(a, created.id, { amount: 35_000 }).expect(200)).body,
    );
    expect(repriced).toEqual({ id: created.id, name: "상해보험", amount: 35_000 });
    expect(await list(a)).toEqual([repriced]);
  });

  it("PATCH: 빈 본문·잘못된 값은 400이에요", async () => {
    const created = await add(a);
    expectError(await patch(a, created.id, {}), 400, "VALIDATION_ERROR");
    expectError(await patch(a, created.id, { amount: 0 }), 400, "VALIDATION_ERROR");
    expectError(await patch(a, created.id, { name: "" }), 400, "VALIDATION_ERROR");
    expect(await list(a)).toEqual([created]);
  });

  it("DELETE: 204 후 목록에서 빠지고 행은 보관돼요", async () => {
    const created = await add(a);
    await del(a, created.id).expect(204);
    expect(await list(a)).toEqual([]);
    const row = await ctx.prisma.fixedCost.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.archivedAt).not.toBeNull();
  });

  it("보관한 고정비는 PATCH·DELETE 모두 404예요 (보관 시각도 그대로)", async () => {
    const created = await add(a);
    await del(a, created.id).expect(204);
    const before = await ctx.prisma.fixedCost.findUniqueOrThrow({ where: { id: created.id } });
    expectError(await patch(a, created.id, { name: "다시" }), 404, "NOT_FOUND");
    expectError(await del(a, created.id), 404, "NOT_FOUND");
    const after = await ctx.prisma.fixedCost.findUniqueOrThrow({ where: { id: created.id } });
    expect(after).toEqual(before);
  });

  it("없는 id는 404예요", async () => {
    expectError(await patch(a, "nope", { name: "x" }), 404, "NOT_FOUND");
    expectError(await del(a, "nope"), 404, "NOT_FOUND");
  });

  it("다른 매장의 고정비는 보이지 않고 바꾸거나 지울 수 없어요", async () => {
    const mine = await add(a, "화재보험", 30_000);
    expect(await list(b)).toEqual([]);
    expectError(await patch(b, mine.id, { name: "가로채기", amount: 1 }), 404, "NOT_FOUND");
    expectError(await del(b, mine.id), 404, "NOT_FOUND");
    expect(await list(a)).toEqual([mine]);
    const row = await ctx.prisma.fixedCost.findUniqueOrThrow({ where: { id: mine.id } });
    expect(row.archivedAt).toBeNull();
  });

  it("고정비는 운영 기록을 남기지 않아요", async () => {
    const created = await add(a);
    await patch(a, created.id, { amount: 50_000 }).expect(200);
    await del(a, created.id).expect(204);
    expect(await ctx.prisma.activity.count()).toBe(0);
  });

  it("매장을 지우면 고정비도 같이 지워져요 (cascade)", async () => {
    await add(a);
    await ctx.prisma.store.delete({ where: { id: a.storeId } });
    expect(await ctx.prisma.fixedCost.count()).toBe(0);
  });
});
