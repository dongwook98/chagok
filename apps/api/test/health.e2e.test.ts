import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ApiErrorBodySchema, HealthSchema } from "@chagok/contracts";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { TestController } from "./helpers/test-controller";

const VALID_SALE = { businessDate: "2026-12-18", card: 1000, cash: 0, transfer: 0, delivery: 0 };

describe("api 하네스 (e2e)", () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp({ controllers: [TestController] });
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    await truncateAll(ctx.prisma);
  });

  const http = () => request(ctx.app.getHttpServer());

  it("GET /api/v1/health는 200과 HealthSchema 본문을 줘요", async () => {
    const res = await http().get("/api/v1/health").expect(200);
    expect(HealthSchema.parse(res.body).ok).toBe(true);
  });

  it("접두사 없는 경로와 없는 경로는 NOT_FOUND envelope이에요", async () => {
    for (const path of ["/health", "/api/v1/nope"]) {
      const res = await http().get(path).expect(404);
      const body = ApiErrorBodySchema.parse(res.body);
      expect(body.error.code).toBe("NOT_FOUND");
      expect(body.error.message).toBe("찾을 수 없어요");
      expect(JSON.stringify(res.body)).not.toContain("Cannot GET");
    }
  });

  it("검증 실패는 400 VALIDATION_ERROR와 details를 줘요", async () => {
    const res = await http()
      .post("/api/v1/__test__/echo")
      .send({ ...VALID_SALE, card: -5 })
      .expect(400);
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details?.[0]?.path).toEqual(["card"]);
    expect(error.message).toBe(error.details?.[0]?.message);
  });

  it("검증을 통과하면 값을 그대로 받아요", async () => {
    const res = await http().post("/api/v1/__test__/echo").send(VALID_SALE).expect(201);
    expect(res.body).toMatchObject(VALID_SALE);
  });

  it("깨진 JSON 본문도 VALIDATION_ERROR envelope이에요", async () => {
    const res = await http()
      .post("/api/v1/__test__/echo")
      .set("Content-Type", "application/json")
      .send("{not json")
      .expect(400);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("VALIDATION_ERROR");
  });

  it("100kb를 넘는 JSON 본문은 500이 아니라 413이에요", async () => {
    const res = await http()
      .post("/api/v1/__test__/echo")
      .send({ ...VALID_SALE, memo: "가".repeat(60_000) })
      .expect(413);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("VALIDATION_ERROR");
  });

  it("지원하지 않는 Content-Type도 5xx가 아니에요", async () => {
    const res = await http()
      .post("/api/v1/__test__/echo")
      .set("Content-Type", "text/plain")
      .send("hello");
    // 본문이 파싱되지 않아 검증 단계에서 막혀요
    expect(res.status).toBe(400);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("VALIDATION_ERROR");
  });

  it("DomainError는 코드별 상태와 기본 문구를 써요", async () => {
    const res = await http().get("/api/v1/__test__/domain-error").expect(409);
    expect(ApiErrorBodySchema.parse(res.body).error).toEqual({
      code: "DAY_CLOSED",
      message: "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
    });
  });

  it("DomainError의 문구와 details를 그대로 내보내요", async () => {
    const res = await http().get("/api/v1/__test__/custom-message").expect(409);
    expect(ApiErrorBodySchema.parse(res.body).error).toEqual({
      code: "CONFLICT",
      message: "이미 있는 카테고리예요",
      details: [{ path: ["name"], message: "이미 있는 카테고리예요" }],
    });
  });

  it("domain 규칙의 실패 결과(unwrap)도 envelope이 돼요", async () => {
    const res = await http().get("/api/v1/__test__/unwrap-failure").expect(409);
    expect(ApiErrorBodySchema.parse(res.body).error.code).toBe("INSUFFICIENT_STOCK");
  });

  it("알 수 없는 예외는 INTERNAL 500이고 내부 내용을 내보내지 않아요", async () => {
    const res = await http().get("/api/v1/__test__/boom").expect(500);
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe("INTERNAL");
    expect(JSON.stringify(res.body)).not.toContain("hunter2");
  });
});
