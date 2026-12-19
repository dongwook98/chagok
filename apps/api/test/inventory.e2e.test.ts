import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  type InventoryItem,
  InventoryItemListSchema,
  InventoryItemSchema,
  SESSION_COOKIE,
} from "@chagok/contracts";

import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

const BASE = "/api/v1/inventory-items";

describe("재고 (e2e)", () => {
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

  /** 가입하고 세션 쿠키와 매장 id를 돌려줘요 */
  async function signup(email = "owner@example.com") {
    const res = await http()
      .post("/api/v1/auth/signup")
      .send({ email, password: "pass1234!", storeName: "민지네 카페", businessType: "cafe" })
      .expect(201);
    const setCookie = res.headers["set-cookie"] as unknown as string[];
    const line = setCookie.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "";
    return { cookie: line.split(";")[0] ?? "", storeId: res.body.store.id as string };
  }

  async function createItem(
    cookie: string,
    body: Record<string, unknown> = { name: "우유", unit: "L", quantity: 10, minQuantity: 5 },
  ): Promise<InventoryItem> {
    const res = await http().post(BASE).set("Cookie", cookie).send(body).expect(201);
    return InventoryItemSchema.parse(res.body);
  }

  function expectError(res: request.Response, code: string) {
    const { error } = ApiErrorBodySchema.parse(res.body);
    expect(error.code).toBe(code);
    return error;
  }

  describe("인증", () => {
    it("쿠키가 없으면 모든 엔드포인트가 401이에요", async () => {
      const calls = [
        http().get(BASE),
        http().post(BASE).send({ name: "우유", unit: "L", quantity: 1, minQuantity: 1 }),
        http().patch(`${BASE}/x`).send({ name: "a" }),
        http().delete(`${BASE}/x`),
        http().post(`${BASE}/x/adjustments`).send({ delta: 1 }),
      ];
      for (const call of calls) {
        expectError(await call.expect(401), "UNAUTHORIZED");
      }
    });
  });

  describe("POST /inventory-items", () => {
    it("201과 InventoryItemSchema를 주고 DB·운영 기록에 남아요", async () => {
      const { cookie, storeId } = await signup();
      const item = await createItem(cookie, {
        name: "  우유  ",
        unit: "L",
        quantity: 10.5,
        minQuantity: 5,
      });
      expect(item).toMatchObject({
        name: "우유",
        unit: "L",
        quantity: 10.5,
        minQuantity: 5,
        isLow: false,
      });

      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.storeId).toBe(storeId);
      expect(row.archivedAt).toBeNull();
      expect(await ctx.prisma.stockAdjustment.count()).toBe(0);

      const activities = await ctx.prisma.activity.findMany({ where: { storeId } });
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        type: "item_created",
        summary: "우유 품목을 추가했어요",
        refId: item.id,
      });
    });

    it("수량이 최소 수량보다 적으면 isLow예요 (같으면 아니에요)", async () => {
      const { cookie } = await signup();
      const low = await createItem(cookie, {
        name: "원두",
        unit: "kg",
        quantity: 1,
        minQuantity: 2,
      });
      const equal = await createItem(cookie, {
        name: "설탕",
        unit: "kg",
        quantity: 2,
        minQuantity: 2,
      });
      expect(low.isLow).toBe(true);
      expect(equal.isLow).toBe(false);
    });

    it("검증 오류는 400 VALIDATION_ERROR와 details를 줘요", async () => {
      const { cookie, storeId } = await signup();
      const res = await http()
        .post(BASE)
        .set("Cookie", cookie)
        .send({ name: " ", unit: "box", quantity: -1, minQuantity: 1.234 })
        .expect(400);
      const error = expectError(res, "VALIDATION_ERROR");
      expect(error.details?.map((d) => d.path[0])).toEqual(
        expect.arrayContaining(["name", "unit", "quantity", "minQuantity"]),
      );
      expect(await ctx.prisma.inventoryItem.count()).toBe(0);
      expect(await ctx.prisma.activity.count({ where: { storeId } })).toBe(0);
    });
  });

  describe("GET /inventory-items", () => {
    it("추가한 순서로 { items }를 줘요 (보관·다른 매장 제외)", async () => {
      const a = await signup("a@example.com");
      const b = await signup("b@example.com");
      const milk = await createItem(a.cookie);
      const beans = await createItem(a.cookie, {
        name: "원두",
        unit: "kg",
        quantity: 3,
        minQuantity: 1,
      });
      const archived = await createItem(a.cookie, {
        name: "컵",
        unit: "ea",
        quantity: 1,
        minQuantity: 0,
      });
      await createItem(b.cookie, { name: "남의 품목", unit: "ea", quantity: 1, minQuantity: 0 });
      await http().delete(`${BASE}/${archived.id}`).set("Cookie", a.cookie).expect(204);

      const res = await http().get(BASE).set("Cookie", a.cookie).expect(200);
      const { items } = InventoryItemListSchema.parse(res.body);
      expect(items.map((i) => i.id)).toEqual([milk.id, beans.id]);
    });

    it("lowStock=true는 부족한 품목만, false·생략은 전체예요", async () => {
      const { cookie } = await signup();
      const ok = await createItem(cookie);
      const low = await createItem(cookie, {
        name: "원두",
        unit: "kg",
        quantity: 1,
        minQuantity: 2,
      });

      const lowRes = await http().get(`${BASE}?lowStock=true`).set("Cookie", cookie).expect(200);
      expect(InventoryItemListSchema.parse(lowRes.body).items.map((i) => i.id)).toEqual([low.id]);

      for (const query of ["?lowStock=false", ""]) {
        const res = await http().get(`${BASE}${query}`).set("Cookie", cookie).expect(200);
        expect(InventoryItemListSchema.parse(res.body).items.map((i) => i.id)).toEqual([
          ok.id,
          low.id,
        ]);
      }
    });

    it("lowStock이 true·false가 아니면 400이에요", async () => {
      const { cookie } = await signup();
      const res = await http().get(`${BASE}?lowStock=yes`).set("Cookie", cookie).expect(400);
      const error = expectError(res, "VALIDATION_ERROR");
      expect(error.details?.[0]?.path).toEqual(["lowStock"]);
    });
  });

  describe("PATCH /inventory-items/:id", () => {
    it("이름·단위·최소 수량을 바꾸고 isLow를 다시 계산해요 (수량은 그대로)", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);

      const res = await http()
        .patch(`${BASE}/${item.id}`)
        .set("Cookie", cookie)
        .send({ name: " 두유 ", unit: "ea", minQuantity: 12 })
        .expect(200);
      const updated = InventoryItemSchema.parse(res.body);
      expect(updated).toMatchObject({
        id: item.id,
        name: "두유",
        unit: "ea",
        quantity: 10,
        minQuantity: 12,
        isLow: true,
      });
    });

    it("보낸 필드만 바꿔요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      const res = await http()
        .patch(`${BASE}/${item.id}`)
        .set("Cookie", cookie)
        .send({ minQuantity: 1 })
        .expect(200);
      expect(InventoryItemSchema.parse(res.body)).toMatchObject({
        name: "우유",
        unit: "L",
        quantity: 10,
        minQuantity: 1,
      });
    });

    it("수량을 보내거나 빈 본문이면 400이에요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      for (const body of [{ quantity: 3 }, {}, { name: "" }]) {
        const res = await http()
          .patch(`${BASE}/${item.id}`)
          .set("Cookie", cookie)
          .send(body)
          .expect(400);
        expectError(res, "VALIDATION_ERROR");
      }
      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.quantity.toNumber()).toBe(10);
    });

    it("없는 품목·보관한 품목은 404 NOT_FOUND예요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      await http().delete(`${BASE}/${item.id}`).set("Cookie", cookie).expect(204);
      for (const id of [item.id, "nope"]) {
        const res = await http()
          .patch(`${BASE}/${id}`)
          .set("Cookie", cookie)
          .send({ name: "x" })
          .expect(404);
        expectError(res, "NOT_FOUND");
      }
    });
  });

  describe("DELETE /inventory-items/:id", () => {
    it("204로 보관하고 목록에서 빠지지만 조정 기록은 남아요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: -1 })
        .expect(201);

      const res = await http().delete(`${BASE}/${item.id}`).set("Cookie", cookie).expect(204);
      expect(res.text).toBe("");
      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.archivedAt).not.toBeNull();
      expect(await ctx.prisma.stockAdjustment.count({ where: { itemId: item.id } })).toBe(1);

      const list = await http().get(BASE).set("Cookie", cookie).expect(200);
      expect(InventoryItemListSchema.parse(list.body).items).toEqual([]);
    });

    it("이미 보관했거나 없는 품목은 404예요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      await http().delete(`${BASE}/${item.id}`).set("Cookie", cookie).expect(204);
      for (const id of [item.id, "nope"]) {
        expectError(
          await http().delete(`${BASE}/${id}`).set("Cookie", cookie).expect(404),
          "NOT_FOUND",
        );
      }
    });
  });

  describe("POST /inventory-items/:id/adjustments", () => {
    it("201로 갱신된 품목을 주고 조정 기록·운영 기록을 남겨요", async () => {
      const { cookie, storeId } = await signup();
      const item = await createItem(cookie);

      const res = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: -3 })
        .expect(201);
      expect(InventoryItemSchema.parse(res.body)).toMatchObject({
        id: item.id,
        quantity: 7,
        isLow: false,
      });

      const adjustments = await ctx.prisma.stockAdjustment.findMany({ where: { itemId: item.id } });
      expect(adjustments).toHaveLength(1);
      expect(adjustments[0]?.delta.toNumber()).toBe(-3);
      expect(adjustments[0]?.quantityAfter.toNumber()).toBe(7);

      const activities = await ctx.prisma.activity.findMany({
        where: { storeId, type: "stock_adjusted" },
      });
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        summary: "우유 재고를 3L 줄였어요",
        refId: item.id,
      });
    });

    it("늘리기도 되고, 최소 수량 아래로 내리면 isLow예요", async () => {
      const { cookie, storeId } = await signup();
      const item = await createItem(cookie);
      const up = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: 2.5 })
        .expect(201);
      expect(InventoryItemSchema.parse(up.body).quantity).toBe(12.5);
      const down = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: -10 })
        .expect(201);
      expect(InventoryItemSchema.parse(down.body)).toMatchObject({ quantity: 2.5, isLow: true });
      const summaries = (
        await ctx.prisma.activity.findMany({
          where: { storeId, type: "stock_adjusted" },
          orderBy: { createdAt: "asc" },
        })
      ).map((a) => a.summary);
      expect(summaries).toEqual(["우유 재고를 2.5L 늘렸어요", "우유 재고를 10L 줄였어요"]);
    });

    it("소수 오차 없이 계산해요 (0.1 + 0.2 = 0.3)", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie, {
        name: "시럽",
        unit: "L",
        quantity: 0.1,
        minQuantity: 0,
      });
      const res = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: 0.2 })
        .expect(201);
      expect(InventoryItemSchema.parse(res.body).quantity).toBe(0.3);
    });

    it("0 미만이 되는 조정은 409 INSUFFICIENT_STOCK이고 아무것도 바꾸지 않아요", async () => {
      const { cookie, storeId } = await signup();
      const item = await createItem(cookie);
      const res = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: -10.01 })
        .expect(409);
      const error = expectError(res, "INSUFFICIENT_STOCK");
      expect(error.message).toBe("재고가 부족해서 줄일 수 없어요");

      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.quantity.toNumber()).toBe(10);
      expect(await ctx.prisma.stockAdjustment.count()).toBe(0);
      expect(await ctx.prisma.activity.count({ where: { storeId, type: "stock_adjusted" } })).toBe(
        0,
      );

      // 딱 0까지는 내릴 수 있어요
      const zero = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: -10 })
        .expect(201);
      expect(InventoryItemSchema.parse(zero.body).quantity).toBe(0);
    });

    it("최대 수량을 넘기면 400이에요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie, {
        name: "쌀",
        unit: "kg",
        quantity: 99_999_999.99,
        minQuantity: 0,
      });
      const res = await http()
        .post(`${BASE}/${item.id}/adjustments`)
        .set("Cookie", cookie)
        .send({ delta: 0.01 })
        .expect(400);
      expectError(res, "VALIDATION_ERROR");
      expect(await ctx.prisma.stockAdjustment.count()).toBe(0);
    });

    it("delta가 0이거나 숫자가 아니거나 소수 셋째 자리면 400이에요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      for (const body of [{ delta: 0 }, { delta: "3" }, { delta: 1.234 }, {}]) {
        const res = await http()
          .post(`${BASE}/${item.id}/adjustments`)
          .set("Cookie", cookie)
          .send(body)
          .expect(400);
        const error = expectError(res, "VALIDATION_ERROR");
        expect(error.details?.[0]?.path).toEqual(["delta"]);
      }
      expect(await ctx.prisma.stockAdjustment.count()).toBe(0);
    });

    it("없는 품목·보관한 품목은 404예요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie);
      await http().delete(`${BASE}/${item.id}`).set("Cookie", cookie).expect(204);
      for (const id of [item.id, "nope"]) {
        const res = await http()
          .post(`${BASE}/${id}/adjustments`)
          .set("Cookie", cookie)
          .send({ delta: 1 })
          .expect(404);
        expectError(res, "NOT_FOUND");
      }
    });

    it("동시에 줄여도 0 미만이 되지 않고 성공한 만큼만 기록해요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie, {
        name: "컵",
        unit: "ea",
        quantity: 5,
        minQuantity: 0,
      });
      const results = await Promise.all(
        Array.from({ length: 12 }, () =>
          http().post(`${BASE}/${item.id}/adjustments`).set("Cookie", cookie).send({ delta: -1 }),
        ),
      );
      const statuses = results.map((r) => r.status);
      expect(statuses.filter((s) => s === 201)).toHaveLength(5);
      expect(statuses.filter((s) => s === 409)).toHaveLength(7);

      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.quantity.toNumber()).toBe(0);
      const adjustments = await ctx.prisma.stockAdjustment.findMany({
        where: { itemId: item.id },
        orderBy: { createdAt: "asc" },
      });
      expect(adjustments).toHaveLength(5);
      expect(adjustments.map((a) => a.quantityAfter.toNumber()).sort()).toEqual([0, 1, 2, 3, 4]);
    });

    it("동시에 늘리고 줄여도 조정이 하나도 사라지지 않아요", async () => {
      const { cookie } = await signup();
      const item = await createItem(cookie, {
        name: "컵",
        unit: "ea",
        quantity: 10,
        minQuantity: 0,
      });
      const deltas = [1, -2, 3, -1, 2, 5, -3, 1];
      await Promise.all(
        deltas.map((delta) =>
          http()
            .post(`${BASE}/${item.id}/adjustments`)
            .set("Cookie", cookie)
            .send({ delta })
            .expect(201),
        ),
      );
      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.quantity.toNumber()).toBe(10 + deltas.reduce((a, b) => a + b, 0));
    });
  });

  describe("매장 범위 제한", () => {
    it("다른 매장의 품목은 수정·보관·조정 모두 404이고 그대로 남아요", async () => {
      const a = await signup("a@example.com");
      const b = await signup("b@example.com");
      const item = await createItem(a.cookie);

      const calls = [
        http().patch(`${BASE}/${item.id}`).set("Cookie", b.cookie).send({ name: "해킹" }),
        http().delete(`${BASE}/${item.id}`).set("Cookie", b.cookie),
        http().post(`${BASE}/${item.id}/adjustments`).set("Cookie", b.cookie).send({ delta: -1 }),
      ];
      for (const call of calls) {
        expectError(await call.expect(404), "NOT_FOUND");
      }

      const row = await ctx.prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
      expect(row).toMatchObject({ name: "우유", archivedAt: null });
      expect(row.quantity.toNumber()).toBe(10);
      expect(await ctx.prisma.stockAdjustment.count()).toBe(0);
      expect(await ctx.prisma.activity.count({ where: { storeId: b.storeId } })).toBe(0);

      const list = await http().get(BASE).set("Cookie", b.cookie).expect(200);
      expect(InventoryItemListSchema.parse(list.body).items).toEqual([]);
    });
  });
});
