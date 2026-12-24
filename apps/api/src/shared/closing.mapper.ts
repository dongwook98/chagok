import type { Closing } from "@chagok/contracts";

import type { DailyClosing } from "../generated/prisma/client";
import { bigintToNumber, dateToBusinessDate } from "./serialize";

/** 마감 행에서 쓰는 컬럼 (select로 일부만 읽어도 돼요) */
export type ClosingRow = Pick<
  DailyClosing,
  | "businessDate"
  | "status"
  | "salesCard"
  | "salesCash"
  | "salesTransfer"
  | "salesDelivery"
  | "expenseTotal"
  | "startingCash"
  | "cashCounted"
  | "cashDiff"
  | "cashExpected"
  | "memo"
  | "closedAt"
  | "reopenedAt"
>;

/** DB 마감 행 → contracts `Closing`. 마감·대시보드·마감일 확인이 같은 변환을 써요 */
export function closingFromRow(row: ClosingRow): Closing {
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
