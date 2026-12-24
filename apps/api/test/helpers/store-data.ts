import request from "supertest";

import {
  type Activity,
  type Closing,
  type Expense,
  type InventoryItem,
  type SalesEntry,
  SESSION_COOKIE,
  SessionSchema,
} from "@chagok/contracts";
import { isLowQuantity } from "@chagok/domain";

import type { PrismaService } from "../../src/prisma/prisma.service";
import { businessDateToDate } from "../../src/shared/serialize";
import type { TestApp } from "./app";

/** 가입해서 매장 하나와 로그인 쿠키를 만들어요 */
export async function signupStore(
  ctx: TestApp,
  email: string,
): Promise<{ storeId: string; cookie: string }> {
  const res = await request(ctx.app.getHttpServer())
    .post("/api/v1/auth/signup")
    .send({ email, password: "pass1234!", storeName: "테스트 카페", businessType: "cafe" })
    .expect(201);
  const setCookie = res.headers["set-cookie"] as unknown as string[];
  const line = setCookie.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) ?? "";
  return { storeId: SessionSchema.parse(res.body).store.id, cookie: line.split(";")[0] ?? "" };
}

const STAMP = "2026-12-01T00:00:00.000Z";

/** domain 입력 모양(contracts 응답 타입)으로 만드는 fixture 빌더. 같은 값을 DB에도 넣어요 */
export function sale(
  id: string,
  businessDate: string,
  amounts: Partial<Record<"card" | "cash" | "transfer" | "delivery", number>> = {},
): SalesEntry {
  const { card = 0, cash = 0, transfer = 0, delivery = 0 } = amounts;
  return {
    id,
    businessDate,
    card,
    cash,
    transfer,
    delivery,
    total: card + cash + transfer + delivery,
    memo: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

export function expense(
  id: string,
  businessDate: string,
  categoryId: string,
  categoryName: string,
  amount: number,
): Expense {
  return {
    id,
    businessDate,
    categoryId,
    categoryName,
    amount,
    memo: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

export function item(
  id: string,
  name: string,
  unit: InventoryItem["unit"],
  quantity: number,
  minQuantity: number,
): InventoryItem {
  return {
    id,
    name,
    unit,
    quantity,
    minQuantity,
    isLow: isLowQuantity(quantity, minQuantity),
    updatedAt: STAMP,
  };
}

export function activity(
  id: string,
  type: Activity["type"],
  createdAt: string,
  summary = "기록",
): Activity {
  return { id, type, summary, refId: null, createdAt };
}

export async function insertSales(prisma: PrismaService, storeId: string, rows: SalesEntry[]) {
  await prisma.salesEntry.createMany({
    data: rows.map((row) => ({
      id: row.id,
      storeId,
      businessDate: businessDateToDate(row.businessDate),
      card: BigInt(row.card),
      cash: BigInt(row.cash),
      transfer: BigInt(row.transfer),
      delivery: BigInt(row.delivery),
      memo: row.memo,
      createdAt: new Date(row.createdAt),
    })),
  });
}

export async function insertExpenses(prisma: PrismaService, storeId: string, rows: Expense[]) {
  await prisma.expense.createMany({
    data: rows.map((row) => ({
      id: row.id,
      storeId,
      categoryId: row.categoryId,
      businessDate: businessDateToDate(row.businessDate),
      amount: BigInt(row.amount),
      memo: row.memo,
      createdAt: new Date(row.createdAt),
    })),
  });
}

export async function insertItems(
  prisma: PrismaService,
  storeId: string,
  rows: InventoryItem[],
  archivedIds: string[] = [],
) {
  await prisma.inventoryItem.createMany({
    data: rows.map((row) => ({
      id: row.id,
      storeId,
      name: row.name,
      unit: row.unit,
      quantity: row.quantity,
      minQuantity: row.minQuantity,
      archivedAt: archivedIds.includes(row.id) ? new Date(STAMP) : null,
    })),
  });
}

/** 마감 한 건. 대시보드는 상태와 현금 차액(`cashDiff`, 기본 0)만 써요 */
export async function insertClosing(
  prisma: PrismaService,
  storeId: string,
  date: string,
  status: Closing["status"] & ("closed" | "reopened"),
  cashDiff = 0,
) {
  await prisma.dailyClosing.create({
    data: {
      storeId,
      businessDate: businessDateToDate(date),
      status,
      salesCard: 0n,
      salesCash: 0n,
      salesTransfer: 0n,
      salesDelivery: 0n,
      expenseTotal: 0n,
      startingCash: 0n,
      cashExpected: 0n,
      cashCounted: 0n,
      cashDiff: BigInt(cashDiff),
      closedAt: new Date(STAMP),
      reopenedAt: status === "reopened" ? new Date(STAMP) : null,
    },
  });
}

const DB_TYPE = {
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

export async function insertActivities(prisma: PrismaService, storeId: string, rows: Activity[]) {
  await prisma.activity.createMany({
    data: rows.map((row) => ({
      id: row.id,
      storeId,
      type: DB_TYPE[row.type],
      summary: row.summary,
      refId: row.refId,
      createdAt: new Date(row.createdAt),
    })),
  });
}
