import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  decimalToNumber,
} from "../src/shared/serialize";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";

describe("Prisma 스키마 (e2e)", () => {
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

  it("금액·수량·영업일이 직렬화 helper로 왕복해요", async () => {
    const { prisma } = ctx;
    const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
    const store = await prisma.store.create({
      data: { userId: user.id, name: "테스트 카페", businessType: "cafe" },
    });
    await prisma.salesEntry.create({
      data: {
        storeId: store.id,
        businessDate: businessDateToDate("2026-12-31"),
        card: 9_999_999_999n,
      },
    });
    const item = await prisma.inventoryItem.create({
      data: { storeId: store.id, name: "원두", unit: "kg", quantity: "12.34", minQuantity: 5 },
    });

    const sale = await prisma.salesEntry.findFirstOrThrow({ where: { storeId: store.id } });
    expect(dateToBusinessDate(sale.businessDate)).toBe("2026-12-31");
    expect(bigintToNumber(sale.card)).toBe(9_999_999_999);
    expect(decimalToNumber(item.quantity)).toBe(12.34);
  });

  it("같은 날 마감은 매장당 하나만 가능해요", async () => {
    const { prisma } = ctx;
    const user = await prisma.user.create({ data: { email: "b@example.com", passwordHash: "x" } });
    const store = await prisma.store.create({
      data: { userId: user.id, name: "테스트 카페", businessType: "cafe" },
    });
    const closing = {
      storeId: store.id,
      businessDate: businessDateToDate("2026-12-31"),
      status: "closed",
      salesCard: 0n,
      salesCash: 0n,
      salesTransfer: 0n,
      salesDelivery: 0n,
      expenseTotal: 0n,
      startingCash: 0n,
      cashExpected: 0n,
      cashCounted: 0n,
      cashDiff: 0n,
      closedAt: new Date(),
    } as const;
    await prisma.dailyClosing.create({ data: closing });
    await expect(prisma.dailyClosing.create({ data: closing })).rejects.toThrow();
  });

  it("truncateAll은 모든 테이블을 비워요", async () => {
    const { prisma } = ctx;
    await prisma.user.create({ data: { email: "c@example.com", passwordHash: "x" } });
    await truncateAll(prisma);
    expect(await prisma.user.count()).toBe(0);
  });
});
