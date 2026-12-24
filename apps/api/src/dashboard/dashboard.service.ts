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
import type { DailyClosing } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  decimalToNumber,
} from "../shared/serialize";

const RECENT_ACTIVITY_COUNT = 5;
/** 마감 차액 패턴(INS-03, 30일)과 같은 요일 비교의 기준 날(INS-01, 어제−28일)을 모두 덮는 일수 */
const INSIGHT_LOOKBACK_DAYS = 30;

function toClosing(row: DailyClosing): Closing {
  return {
    date: dateToBusinessDate(row.businessDate),
    status: row.status,
    salesByMethod: {
      card: bigintToNumber(row.salesCard),
      cash: bigintToNumber(row.salesCash),
      transfer: bigintToNumber(row.salesTransfer),
      delivery: bigintToNumber(row.salesDelivery),
    },
    expenseTotal: bigintToNumber(row.expenseTotal),
    startingCash: bigintToNumber(row.startingCash),
    cashExpected: bigintToNumber(row.cashExpected),
    cashCounted: bigintToNumber(row.cashCounted),
    cashDiff: bigintToNumber(row.cashDiff),
    memo: row.memo,
    closedAt: row.closedAt.toISOString(),
    reopenedAt: row.reopenedAt?.toISOString() ?? null,
  };
}

/**
 * 집계는 `@chagok/domain`의 `buildDashboard`가 해요 (목업과 같은 코드). 여기서는 필요한 데이터를
 * 범위 조회로 한 번씩만 읽어서 그 입력 모양으로 바꿔 넘겨요. 쿼리 수는 기간 길이와 상관없이 5개예요.
 * 5개를 한 RepeatableRead 트랜잭션에서 읽어서 같은 시점의 숫자만 보여줘요.
 *
 * 읽는 기간은 인사이트(004 B)가 쓰는 날까지 덮어요.
 * - 매출·지출: 월 누적, 추이 `range`일, 같은 요일 비교의 기준(`date`−29일), 지난달 1일 중 가장 이른 날부터 `date`까지
 * - 마감: `date`−29일 ~ `date` (같은 요일 비교의 오늘·어제, 현금 차액 30일). 마감 상태도 여기서 골라요
 */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(storeId: string, query: DashboardQuery): Promise<Dashboard> {
    const date = query.date ?? todayKst();
    const { range } = query;
    const lookbackFrom = addDays(date, -(INSIGHT_LOOKBACK_DAYS - 1));
    // 월 누적·추이·인사이트가 읽는 가장 이른 날부터 `date`까지 (어제 비교도 이 구간 안이에요)
    const from = [
      monthStart(date),
      addDays(date, -(range - 1)),
      lookbackFrom,
      monthStart(addDays(monthStart(date), -1)), // 지난달 1일 (INS-02)
    ].reduce((a, b) => (a < b ? a : b));
    const businessDate = { gte: businessDateToDate(from), lte: businessDateToDate(date) };

    const [sales, expenses, closingRows, items, activities] = await this.prisma.$transaction(
      [
        this.prisma.salesEntry.findMany({ where: { storeId, businessDate } }),
        this.prisma.expense.findMany({
          where: { storeId, businessDate },
          include: { category: { select: { name: true } } },
        }),
        this.prisma.dailyClosing.findMany({
          where: {
            storeId,
            businessDate: { gte: businessDateToDate(lookbackFrom), lte: businessDateToDate(date) },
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
      closings: closingRows.map(toClosing),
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
