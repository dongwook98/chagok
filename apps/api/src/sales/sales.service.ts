import { Injectable } from "@nestjs/common";

import {
  type CreateSalesEntryInput,
  type IsoDate,
  type SalesEntry,
  SalesEntrySchema,
  type SalesListParams,
  type SalesSummary,
  SalesSummarySchema,
  type UpdateSalesEntryInput,
} from "@chagok/contracts";
import { applySalesUpdate, newSalesEntry, saleSummary, saleTotal, todayKst } from "@chagok/domain";

import { PrismaService } from "../prisma/prisma.service";
import { assertDaysOpen } from "../shared/closed-days";
import { DomainError, unwrap } from "../shared/domain-error";
import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  numberToBigint,
} from "../shared/serialize";
import { lockStore } from "../shared/store-lock";

type SalesRow = {
  id: string;
  businessDate: Date;
  card: bigint;
  cash: bigint;
  transfer: bigint;
  delivery: bigint;
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toSale(row: SalesRow): SalesEntry {
  const amounts = {
    card: bigintToNumber(row.card),
    cash: bigintToNumber(row.cash),
    transfer: bigintToNumber(row.transfer),
    delivery: bigintToNumber(row.delivery),
  };
  return SalesEntrySchema.parse({
    id: row.id,
    businessDate: dateToBusinessDate(row.businessDate),
    ...amounts,
    total: saleTotal(amounts),
    memo: row.memo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  /** 최신순: 영업일 → 만든 시각 → id (모두 내림차순) */
  async list(storeId: string, { from, to }: SalesListParams): Promise<SalesEntry[]> {
    const rows = await this.prisma.salesEntry.findMany({
      where: {
        storeId,
        businessDate: { gte: businessDateToDate(from), lte: businessDateToDate(to) },
      },
      orderBy: [{ businessDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });
    return rows.map(toSale);
  }

  /** 하루 합계·결제수단별 합계를 SQL 집계로 계산해요 (`date` 생략 시 KST 오늘) */
  async summarize(storeId: string, date: IsoDate = todayKst()): Promise<SalesSummary> {
    const { _sum } = await this.prisma.salesEntry.aggregate({
      where: { storeId, businessDate: businessDateToDate(date) },
      _sum: { card: true, cash: true, transfer: true, delivery: true },
    });
    const salesByMethod = {
      card: bigintToNumber(_sum.card ?? 0n),
      cash: bigintToNumber(_sum.cash ?? 0n),
      transfer: bigintToNumber(_sum.transfer ?? 0n),
      delivery: bigintToNumber(_sum.delivery ?? 0n),
    };
    return SalesSummarySchema.parse({ date, total: saleTotal(salesByMethod), salesByMethod });
  }

  /** 마감한 날이면 `DAY_CLOSED`, 금액이 모두 0이면 `VALIDATION_ERROR` */
  async create(storeId: string, input: CreateSalesEntryInput): Promise<SalesEntry> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      await assertDaysOpen(tx, storeId, input.businessDate);
      // 검증·정규화(메모 공백 처리)는 domain이 해요. id·시각은 DB가 정해서 저장 뒤 행에서 읽어요
      const draft = unwrap(newSalesEntry(input, "pending", new Date()));
      const row = await tx.salesEntry.create({
        data: {
          storeId,
          businessDate: businessDateToDate(draft.businessDate),
          card: numberToBigint(draft.card),
          cash: numberToBigint(draft.cash),
          transfer: numberToBigint(draft.transfer),
          delivery: numberToBigint(draft.delivery),
          memo: draft.memo,
        },
      });
      const sale = toSale(row);
      await tx.activity.create({
        data: {
          storeId,
          type: "sale_created",
          summary: saleSummary(sale, "입력했어요"),
          refId: sale.id,
        },
      });
      return sale;
    });
  }

  /** 원래 날짜와 옮겨 갈 날짜가 모두 열려 있어야 해요 */
  async update(storeId: string, id: string, input: UpdateSalesEntryInput): Promise<SalesEntry> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const found = await tx.salesEntry.findFirst({ where: { id, storeId } });
      if (!found) throw new DomainError("NOT_FOUND");
      const current = toSale(found);

      await assertDaysOpen(
        tx,
        storeId,
        current.businessDate,
        input.businessDate ?? current.businessDate,
      );
      const next = unwrap(applySalesUpdate(current, input, new Date()));
      const row = await tx.salesEntry.update({
        where: { id },
        // 보낸 필드만 써요
        data: {
          ...(input.businessDate !== undefined && {
            businessDate: businessDateToDate(next.businessDate),
          }),
          ...(input.card !== undefined && { card: numberToBigint(next.card) }),
          ...(input.cash !== undefined && { cash: numberToBigint(next.cash) }),
          ...(input.transfer !== undefined && { transfer: numberToBigint(next.transfer) }),
          ...(input.delivery !== undefined && { delivery: numberToBigint(next.delivery) }),
          ...(input.memo !== undefined && { memo: next.memo }),
        },
      });
      const sale = toSale(row);
      await tx.activity.create({
        data: {
          storeId,
          type: "sale_updated",
          summary: saleSummary(sale, "수정했어요"),
          refId: sale.id,
        },
      });
      return sale;
    });
  }

  async remove(storeId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const found = await tx.salesEntry.findFirst({ where: { id, storeId } });
      if (!found) throw new DomainError("NOT_FOUND");
      const current = toSale(found);

      await assertDaysOpen(tx, storeId, current.businessDate);
      await tx.salesEntry.delete({ where: { id } });
      await tx.activity.create({
        data: {
          storeId,
          type: "sale_deleted",
          summary: saleSummary(current, "삭제했어요"),
          refId: id,
        },
      });
    });
  }
}
