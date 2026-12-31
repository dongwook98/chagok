import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  decimalToNumber,
} from "../src/shared/serialize";
import { createTestApp, type TestApp } from "./helpers/app";
import { truncateAll } from "./helpers/db";
import { assertTestDatabaseName, describeDatabaseUrl } from "./test-env";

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

  async function storeWithCategory(email: string) {
    const { prisma } = ctx;
    const user = await prisma.user.create({ data: { email, passwordHash: "x" } });
    const store = await prisma.store.create({
      data: { userId: user.id, name: "테스트 카페", businessType: "cafe" },
    });
    const category = await prisma.expenseCategory.create({
      data: { storeId: store.id, name: "재료비", sortOrder: 0 },
    });
    return { store, category };
  }

  it("보관되지 않은 카테고리 이름은 매장 안에서 유일하고, 보관하면 같은 이름을 다시 쓸 수 있어요", async () => {
    const { prisma } = ctx;
    const { store, category } = await storeWithCategory("d@example.com");
    await expect(
      prisma.expenseCategory.create({ data: { storeId: store.id, name: "재료비", sortOrder: 1 } }),
    ).rejects.toThrow();

    await prisma.expenseCategory.update({
      where: { id: category.id },
      data: { archivedAt: new Date() },
    });
    await expect(
      prisma.expenseCategory.create({ data: { storeId: store.id, name: "재료비", sortOrder: 1 } }),
    ).resolves.toBeDefined();
  });

  it("마이그레이션의 vatDeductible 백필은 기본 카테고리 네 개만 켜요 (보관된 행 포함)", async () => {
    const { prisma } = ctx;
    const sql = readFileSync(
      join(__dirname, "../prisma/migrations/20261231000000_tax_type_vat_deductible/migration.sql"),
      "utf8",
    );
    const backfill = /UPDATE "ExpenseCategory"[^;]*;/.exec(sql)?.[0] ?? "";
    expect(backfill).not.toBe("");

    const user = await prisma.user.create({ data: { email: "g@example.com", passwordHash: "x" } });
    const store = await prisma.store.create({
      data: { userId: user.id, name: "테스트 카페", businessType: "cafe" },
    });
    const seeds = [
      { name: "재료비", isDefault: true },
      { name: "임대료", isDefault: true, archivedAt: new Date() },
      { name: "공과금", isDefault: true },
      { name: "소모품", isDefault: true },
      { name: "인건비", isDefault: true },
      { name: "기타", isDefault: true },
      // 직접 만든 카테고리는 이름이 같아도 켜지지 않아요
      { name: "포장재", isDefault: false },
    ];
    await prisma.expenseCategory.createMany({
      data: seeds.map((seed, sortOrder) => ({ storeId: store.id, sortOrder, ...seed })),
    });
    await prisma.expenseCategory.create({
      data: {
        storeId: store.id,
        name: "재료비",
        isDefault: false,
        sortOrder: 9,
        archivedAt: new Date(),
      },
    });

    await prisma.$executeRawUnsafe(backfill);

    const rows = await prisma.expenseCategory.findMany({
      where: { storeId: store.id },
      orderBy: { sortOrder: "asc" },
    });
    expect(rows.map((row) => [row.name, row.isDefault, row.vatDeductible])).toEqual([
      ["재료비", true, true],
      ["임대료", true, true],
      ["공과금", true, true],
      ["소모품", true, true],
      ["인건비", true, false],
      ["기타", true, false],
      ["포장재", false, false],
      ["재료비", false, false],
    ]);
  });

  it("다른 매장의 카테고리로는 지출을 만들 수 없어요", async () => {
    const { prisma } = ctx;
    const mine = await storeWithCategory("e@example.com");
    const other = await storeWithCategory("f@example.com");
    const base = { businessDate: businessDateToDate("2026-12-31"), amount: 1000n };

    await expect(
      prisma.expense.create({
        data: { ...base, storeId: mine.store.id, categoryId: other.category.id },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.expense.create({
        data: { ...base, storeId: mine.store.id, categoryId: mine.category.id },
      }),
    ).resolves.toBeDefined();
  });

  it("_test로 끝나지 않는 DB 이름은 거절해요", () => {
    expect(() => assertTestDatabaseName("chagok")).toThrow("_test");
    expect(() => assertTestDatabaseName("chagok_test")).not.toThrow();
    expect(describeDatabaseUrl("not a url")).toBeNull();
    expect(describeDatabaseUrl("postgresql://u:secret@h:5432/db_test")?.label).toBe(
      "h:5432/db_test",
    );
  });

  it("truncateAll은 모든 테이블을 비워요", async () => {
    const { prisma } = ctx;
    await prisma.user.create({ data: { email: "c@example.com", passwordHash: "x" } });
    await truncateAll(prisma);
    expect(await prisma.user.count()).toBe(0);
  });
});
