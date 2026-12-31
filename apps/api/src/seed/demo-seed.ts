import { DEMO_ACCOUNT_EMAIL } from "@chagok/contracts";
import { createSeedDb, type SeedData } from "@chagok/domain";

import { hashPassword } from "../auth/password";
import type { Prisma, PrismaClient } from "../generated/prisma/client";
import { businessDateToDate, numberToBigint } from "../shared/serialize";

/** 데모 계정의 비밀번호. 이메일은 `DEMO_ACCOUNT_EMAIL`(contracts)이에요. README에도 적어 둬요. 둘러보기는 비밀번호 없이 `/auth/demo`로 들어가요 */
export const DEMO_PASSWORD = "chagok1234";

/** 목업 시드 id(`sl_1`…)에 붙여 DB id로 써요. 같은 데이터를 다시 넣어도 id가 같아서 참조(`refId`)를 그대로 옮길 수 있어요 */
const ID_PREFIX = "demo_";
const demoId = (seedId: string): string => `${ID_PREFIX}${seedId}`;

/** 운영 기록은 `(createdAt, id)` 순서가 전체 순서라서 자릿수를 맞춰 id 문자열 정렬이 생성 순서와 같게 해요 */
function activityId(seedId: string): string {
  const n = Number(seedId.replace(/^a_/, ""));
  return `${ID_PREFIX}a_${String(n).padStart(5, "0")}`;
}

/** 운영 기록의 `refId`는 매출·지출·품목 id(목업 id를 옮긴 값)이거나 마감 날짜예요 */
function refIdOf(refId: string | null): string | null {
  if (refId === null || /^\d{4}-\d{2}-\d{2}$/.test(refId)) return refId;
  return demoId(refId);
}

type Db = Prisma.TransactionClient;

/** 목업 시드(`@chagok/domain`의 `createSeedDb`)를 한 매장의 행으로 넣어요. 사용자·세션은 만들지 않아요 */
export async function insertSeedData(db: Db, storeId: string, data: SeedData): Promise<void> {
  await db.expenseCategory.createMany({
    data: data.expenseCategories.map((category) => ({
      id: demoId(category.id),
      storeId,
      name: category.name,
      sortOrder: category.sortOrder,
      isDefault: category.isDefault,
      vatDeductible: category.vatDeductible,
    })),
  });
  // 만든 시각을 목록 순서(추가한 순서)로 고정해서 목업과 같은 순서로 읽혀요
  const fixedCostBase = Date.now();
  await db.fixedCost.createMany({
    data: data.fixedCosts.map((cost, index) => ({
      id: demoId(cost.id),
      storeId,
      name: cost.name,
      amount: numberToBigint(cost.amount),
      createdAt: new Date(fixedCostBase + index),
    })),
  });
  await db.salesEntry.createMany({
    data: data.salesEntries.map((entry) => ({
      id: demoId(entry.id),
      storeId,
      businessDate: businessDateToDate(entry.businessDate),
      card: numberToBigint(entry.card),
      cash: numberToBigint(entry.cash),
      transfer: numberToBigint(entry.transfer),
      delivery: numberToBigint(entry.delivery),
      memo: entry.memo,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    })),
  });
  await db.expense.createMany({
    data: data.expenses.map((expense) => ({
      id: demoId(expense.id),
      storeId,
      businessDate: businessDateToDate(expense.businessDate),
      categoryId: demoId(expense.categoryId),
      amount: numberToBigint(expense.amount),
      memo: expense.memo,
      createdAt: expense.createdAt,
      updatedAt: expense.updatedAt,
    })),
  });
  // 품목을 만든 시각은 `item.created` 기록에서 가져와요. updatedAt(최근 조정 시각)을 쓰면 추가순 목록에서
  // 최근 조정한 품목이 맨 뒤로 밀려 목업과 순서가 달라져요
  const itemCreatedAt = new Map(
    data.activities
      .filter((activity) => activity.type === "item.created" && activity.refId !== null)
      .map((activity) => [activity.refId, activity.createdAt]),
  );
  await db.inventoryItem.createMany({
    data: data.inventoryItems.map((item) => ({
      id: demoId(item.id),
      storeId,
      name: item.name,
      unit: item.unit,
      quantity: item.quantity,
      minQuantity: item.minQuantity,
      createdAt: itemCreatedAt.get(item.id) ?? item.updatedAt,
      updatedAt: item.updatedAt,
    })),
  });
  await db.stockAdjustment.createMany({
    data: data.stockAdjustments.map((adjustment) => ({
      id: demoId(adjustment.id),
      itemId: demoId(adjustment.itemId),
      delta: adjustment.delta,
      quantityAfter: adjustment.quantityAfter,
      createdAt: adjustment.createdAt,
    })),
  });
  await db.dailyClosing.createMany({
    data: data.closings.map((closing) => {
      // 저장되는 마감(closed·reopened)은 항상 값이 다 있어요
      const { cashCounted, cashDiff, closedAt } = closing;
      if (cashCounted === null || cashDiff === null || closedAt === null) {
        throw new Error(`마감 시드가 덜 채워져 있어요: ${closing.date}`);
      }
      return {
        storeId,
        businessDate: businessDateToDate(closing.date),
        status: closing.status === "reopened" ? "reopened" : "closed",
        salesCard: numberToBigint(closing.salesByMethod.card),
        salesCash: numberToBigint(closing.salesByMethod.cash),
        salesTransfer: numberToBigint(closing.salesByMethod.transfer),
        salesDelivery: numberToBigint(closing.salesByMethod.delivery),
        expenseTotal: numberToBigint(closing.expenseTotal),
        startingCash: numberToBigint(closing.startingCash),
        cashExpected: numberToBigint(closing.cashExpected),
        cashCounted: numberToBigint(cashCounted),
        cashDiff: numberToBigint(cashDiff),
        memo: closing.memo,
        closedAt,
        reopenedAt: closing.reopenedAt,
      };
    }),
  });
  await db.activity.createMany({
    data: data.activities.map((activity) => ({
      id: activityId(activity.id),
      storeId,
      type: ACTIVITY_DB_TYPE[activity.type],
      summary: activity.summary,
      refId: refIdOf(activity.refId),
      createdAt: activity.createdAt,
    })),
  });
}

/** API 값(`sale.created`) → Prisma enum 키(`sale_created`) */
const ACTIVITY_DB_TYPE = {
  "sale.created": "sale_created",
  "sale.updated": "sale_updated",
  "sale.deleted": "sale_deleted",
  "expense.created": "expense_created",
  "expense.updated": "expense_updated",
  "expense.deleted": "expense_deleted",
  "stock.adjusted": "stock_adjusted",
  "item.created": "item_created",
  "day.closed": "day_closed",
  "day.reopened": "day_reopened",
} as const;

export type SeedDemoResult = {
  email: string;
  storeName: string;
  counts: Record<
    | "sales"
    | "expenses"
    | "fixedCosts"
    | "inventoryItems"
    | "stockAdjustments"
    | "closings"
    | "activities",
    number
  >;
};

/**
 * 데모 계정과 약 30일치 카페 데이터를 만들어요. 여러 번 실행해도 안전해요:
 * 데모 계정(`DEMO_ACCOUNT_EMAIL`)을 지우면 매장·세션·모든 데이터가 같이 지워지고(cascade) 다시 만들어요. 다른 계정은 건드리지 않아요.
 */
export async function seedDemoAccount(
  prisma: PrismaClient,
  now: Date = new Date(),
  options: { password?: string } = {},
): Promise<SeedDemoResult> {
  const data = createSeedDb(now);
  const passwordHash = await hashPassword(options.password ?? DEMO_PASSWORD);

  await prisma.$transaction(
    async (tx) => {
      await tx.user.deleteMany({ where: { email: DEMO_ACCOUNT_EMAIL } });
      const user = await tx.user.create({
        data: {
          email: DEMO_ACCOUNT_EMAIL,
          passwordHash,
          store: {
            create: {
              name: data.store.name,
              businessType: data.store.businessType,
              taxType: data.store.taxType,
              defaultStartingCash: numberToBigint(data.store.defaultStartingCash),
            },
          },
        },
        select: { store: { select: { id: true } } },
      });
      if (!user.store) throw new Error("데모 매장을 만들지 못했어요");
      await insertSeedData(tx, user.store.id, data);
    },
    { timeout: 60_000 },
  );

  return {
    email: DEMO_ACCOUNT_EMAIL,
    storeName: data.store.name,
    counts: {
      sales: data.salesEntries.length,
      expenses: data.expenses.length,
      fixedCosts: data.fixedCosts.length,
      inventoryItems: data.inventoryItems.length,
      stockAdjustments: data.stockAdjustments.length,
      closings: data.closings.length,
      activities: data.activities.length,
    },
  };
}
