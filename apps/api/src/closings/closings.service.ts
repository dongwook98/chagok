import { Injectable } from "@nestjs/common";

import { type CloseDayInput, type Closing, ClosingSchema, type IsoDate } from "@chagok/contracts";
import {
  closeSnapshot,
  dayClosedSummary,
  dayReopenedSummary,
  type DayTotals,
  ERROR_MESSAGES,
  previewClosing,
  reopenedClosing,
} from "@chagok/domain";

import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { DomainError, unwrap } from "../shared/domain-error";
import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  numberToBigint,
} from "../shared/serialize";
import { lockStore } from "../shared/store-lock";

type Tx = Prisma.TransactionClient;

type ClosingRow = {
  businessDate: Date;
  status: "closed" | "reopened";
  salesCard: bigint;
  salesCash: bigint;
  salesTransfer: bigint;
  salesDelivery: bigint;
  expenseTotal: bigint;
  startingCash: bigint;
  cashCounted: bigint;
  cashDiff: bigint;
  cashExpected: bigint;
  memo: string | null;
  closedAt: Date;
  reopenedAt: Date | null;
};

function toClosing(row: ClosingRow): Closing {
  return ClosingSchema.parse({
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
  });
}

/** 스냅샷 컬럼 (Closing → DB). 시각 두 개는 따로 다뤄요 */
function snapshotData(closing: Closing) {
  if (closing.cashCounted === null || closing.cashDiff === null || closing.closedAt === null) {
    throw new Error("마감 스냅샷에 시재 값이 없어요");
  }
  return {
    salesCard: numberToBigint(closing.salesByMethod.card),
    salesCash: numberToBigint(closing.salesByMethod.cash),
    salesTransfer: numberToBigint(closing.salesByMethod.transfer),
    salesDelivery: numberToBigint(closing.salesByMethod.delivery),
    expenseTotal: numberToBigint(closing.expenseTotal),
    startingCash: numberToBigint(closing.startingCash),
    cashExpected: numberToBigint(closing.cashExpected),
    cashCounted: numberToBigint(closing.cashCounted),
    cashDiff: numberToBigint(closing.cashDiff),
    memo: closing.memo,
    closedAt: new Date(closing.closedAt),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

@Injectable()
export class ClosingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 그날 기록의 합계 (이 매장 것만). 매출·지출 모듈과 따로 SQL 합계로 계산해요 */
  private async totals(tx: Tx, storeId: string, date: IsoDate): Promise<DayTotals> {
    const businessDate = businessDateToDate(date);
    const [sales, expenses] = await Promise.all([
      tx.salesEntry.aggregate({
        where: { storeId, businessDate },
        _sum: { card: true, cash: true, transfer: true, delivery: true },
      }),
      tx.expense.aggregate({ where: { storeId, businessDate }, _sum: { amount: true } }),
    ]);
    const won = (value: bigint | null) => bigintToNumber(value ?? 0n);
    return {
      salesByMethod: {
        card: won(sales._sum.card),
        cash: won(sales._sum.cash),
        transfer: won(sales._sum.transfer),
        delivery: won(sales._sum.delivery),
      },
      expenseTotal: won(expenses._sum.amount),
    };
  }

  private async findStored(tx: Tx, storeId: string, date: IsoDate) {
    return tx.dailyClosing.findUnique({
      where: { storeId_businessDate: { storeId, businessDate: businessDateToDate(date) } },
    });
  }

  private async preview(tx: Tx, storeId: string, date: IsoDate): Promise<Closing> {
    const [stored, totals, store] = await Promise.all([
      this.findStored(tx, storeId, date),
      this.totals(tx, storeId, date),
      tx.store.findUnique({ where: { id: storeId }, select: { defaultStartingCash: true } }),
    ]);
    if (!store) throw new DomainError("NOT_FOUND");
    return ClosingSchema.parse(
      previewClosing(
        date,
        stored ? toClosing(stored) : undefined,
        totals,
        bigintToNumber(store.defaultStartingCash),
      ),
    );
  }

  /** `GET /closings/:date` — 마감 전이면 미리보기, 마감했으면 저장된 스냅샷 */
  get(storeId: string, date: IsoDate): Promise<Closing> {
    return this.prisma.$transaction((tx) => this.preview(tx, storeId, date));
  }

  /** `POST /closings/:date` — 그날 합계로 스냅샷을 저장해요 (다시 연 날이면 덮어써요) */
  close(storeId: string, date: IsoDate, input: CloseDayInput): Promise<Closing> {
    return this.prisma.$transaction(async (tx) => {
      // 매출·지출 쓰기와 같은 잠금: 합계를 읽는 사이 그날 매출·지출이 끼어들지 못해요
      await lockStore(tx, storeId);
      const now = new Date();
      const row = await this.findStored(tx, storeId, date);
      const closing = unwrap(
        closeSnapshot(
          date,
          row ? toClosing(row) : undefined,
          input,
          await this.totals(tx, storeId, date),
          now,
        ),
      );
      const data = snapshotData(closing);

      if (row) {
        // 동시에 두 요청이 와도 한쪽만 reopened → closed로 바꿔요
        const updated = await tx.dailyClosing.updateMany({
          where: { id: row.id, status: "reopened" },
          data: { ...data, status: "closed" },
        });
        if (updated.count === 0)
          throw new DomainError("CONFLICT", ERROR_MESSAGES.CONFLICT_ALREADY_CLOSED);
      } else {
        try {
          await tx.dailyClosing.create({
            data: {
              ...data,
              storeId,
              businessDate: businessDateToDate(date),
              status: "closed",
              reopenedAt: null,
            },
          });
        } catch (error) {
          // (storeId, businessDate) 유니크: 동시에 먼저 마감한 요청이 있어요
          if (isUniqueViolation(error))
            throw new DomainError("CONFLICT", ERROR_MESSAGES.CONFLICT_ALREADY_CLOSED);
          throw error;
        }
      }

      await tx.activity.create({
        data: {
          storeId,
          type: "day_closed",
          summary: dayClosedSummary(date),
          refId: date,
          createdAt: now,
        },
      });
      return closing;
    });
  }

  /** `POST /closings/:date/reopen` — 마감한 날만 다시 열 수 있어요 */
  reopen(storeId: string, date: IsoDate): Promise<Closing> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const now = new Date();
      const row = await this.findStored(tx, storeId, date);
      if (!row) throw new DomainError("CONFLICT", ERROR_MESSAGES.CONFLICT_NOT_CLOSED);
      const reopened = unwrap(reopenedClosing(toClosing(row), now));

      const updated = await tx.dailyClosing.updateMany({
        where: { id: row.id, status: "closed" },
        data: { status: "reopened", reopenedAt: new Date(reopened.reopenedAt ?? now) },
      });
      if (updated.count === 0) {
        // 동시에 이미 다시 연 요청이 있어요
        throw new DomainError("CONFLICT", ERROR_MESSAGES.CONFLICT_NOT_CLOSED);
      }
      await tx.activity.create({
        data: {
          storeId,
          type: "day_reopened",
          summary: dayReopenedSummary(date),
          refId: date,
          createdAt: now,
        },
      });
      return this.preview(tx, storeId, date);
    });
  }
}
