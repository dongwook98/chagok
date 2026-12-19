import { Injectable } from "@nestjs/common";

import type {
  Closing,
  Dashboard,
  DashboardQuery,
  Expense,
  InventoryItem,
  SalesEntry,
} from "@chagok/contracts";
import {
  addDays,
  buildDashboard,
  type DashboardSource,
  isLowQuantity,
  monthStart,
  todayKst,
} from "@chagok/domain";

import { ACTIVITY_ORDER, ACTIVITY_SELECT, toActivity } from "../activities/activity.mapper";
import { PrismaService } from "../prisma/prisma.service";
import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  decimalToNumber,
} from "../shared/serialize";

const RECENT_ACTIVITY_COUNT = 5;

/**
 * 집계는 `@chagok/domain`의 `buildDashboard`가 해요 (목업과 같은 코드). 여기서는 필요한 데이터를
 * 범위 조회로 한 번씩만 읽어서 그 입력 모양으로 바꿔 넘겨요. 쿼리 수는 기간 길이와 상관없이 5개예요.
 * 5개를 한 RepeatableRead 트랜잭션에서 읽어서 같은 시점의 숫자만 보여줘요.
 */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(storeId: string, query: DashboardQuery): Promise<Dashboard> {
    const date = query.date ?? todayKst();
    const { range } = query;
    // 월 누적과 추이 중 더 이른 쪽부터 `date`까지 (어제 비교도 추이 구간 안이에요)
    const from = [monthStart(date), addDays(date, -(range - 1))].reduce((a, b) => (a < b ? a : b));
    const businessDate = { gte: businessDateToDate(from), lte: businessDateToDate(date) };

    const [sales, expenses, closing, items, activities] = await this.prisma.$transaction(
      [
        this.prisma.salesEntry.findMany({ where: { storeId, businessDate } }),
        this.prisma.expense.findMany({
          where: { storeId, businessDate },
          include: { category: { select: { name: true } } },
        }),
        this.prisma.dailyClosing.findUnique({
          where: {
            storeId_businessDate: { storeId, businessDate: businessDateToDate(date) },
          },
        }),
        // 보관된 품목은 재고 부족에 넣지 않아요. 순서는 GET /inventory-items와 같은 추가순이에요
        // (ORDER BY가 없으면 행을 고칠 때마다 DB의 물리 순서가 바뀌어서 대시보드 재고 부족 목록 순서가 흔들려요)
        this.prisma.inventoryItem.findMany({
          where: { storeId, archivedAt: null },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        }),
        this.prisma.activity.findMany({
          where: { storeId },
          orderBy: [...ACTIVITY_ORDER],
          take: RECENT_ACTIVITY_COUNT,
          select: ACTIVITY_SELECT,
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );

    const recentActivities = activities.map(toActivity);
    const source: DashboardSource = {
      salesEntries: sales.map((row): SalesEntry => ({
        id: row.id,
        businessDate: dateToBusinessDate(row.businessDate),
        card: bigintToNumber(row.card),
        cash: bigintToNumber(row.cash),
        transfer: bigintToNumber(row.transfer),
        delivery: bigintToNumber(row.delivery),
        total:
          bigintToNumber(row.card) +
          bigintToNumber(row.cash) +
          bigintToNumber(row.transfer) +
          bigintToNumber(row.delivery),
        memo: row.memo,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      expenses: expenses.map((row): Expense => ({
        id: row.id,
        businessDate: dateToBusinessDate(row.businessDate),
        categoryId: row.categoryId,
        categoryName: row.category.name,
        amount: bigintToNumber(row.amount),
        memo: row.memo,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      closings: closing
        ? [
            {
              date: dateToBusinessDate(closing.businessDate),
              status: closing.status,
              salesByMethod: {
                card: bigintToNumber(closing.salesCard),
                cash: bigintToNumber(closing.salesCash),
                transfer: bigintToNumber(closing.salesTransfer),
                delivery: bigintToNumber(closing.salesDelivery),
              },
              expenseTotal: bigintToNumber(closing.expenseTotal),
              startingCash: bigintToNumber(closing.startingCash),
              cashExpected: bigintToNumber(closing.cashExpected),
              cashCounted: bigintToNumber(closing.cashCounted),
              cashDiff: bigintToNumber(closing.cashDiff),
              memo: closing.memo,
              closedAt: closing.closedAt.toISOString(),
              reopenedAt: closing.reopenedAt?.toISOString() ?? null,
            } satisfies Closing,
          ]
        : [],
      inventoryItems: items.map((row): InventoryItem => {
        const quantity = decimalToNumber(row.quantity);
        const minQuantity = decimalToNumber(row.minQuantity);
        return {
          id: row.id,
          name: row.name,
          unit: row.unit,
          quantity,
          minQuantity,
          isLow: isLowQuantity(quantity, minQuantity),
          updatedAt: row.updatedAt.toISOString(),
        };
      }),
      activities: recentActivities,
    };

    // 최근 기록은 DB 순서(createdAt desc, id desc)를 그대로 써요. domain의 재정렬은 id를 숫자 인식
    // 비교해서, 같은 시각 기록이 있으면 GET /activities와 순서가 달라질 수 있어요
    return { ...buildDashboard(source, { date, range }), recentActivities };
  }
}
