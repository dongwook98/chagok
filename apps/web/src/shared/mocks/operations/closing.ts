import type { Closing, IsoDate } from "@chagok/contracts";

import { inRange, sumByMethod } from "../aggregate";
import type { MockDb } from "../db";

/**
 * `GET /closings/:date` (읽기 전용 — 마감·재오픈 mutation은 마감 슬라이스에서 만들어요).
 * - 마감한 날(`closed`): 저장된 스냅샷 그대로
 * - 다시 연 날(`reopened`): 매출·지출·예상 현금은 지금 기록으로 다시 계산하고, 시재·메모·시각은 저장된 값
 * - 기록 없는 날(`open`): 미리보기. 시작 시재는 `Store.defaultStartingCash`, `cashExpected = 시작 시재 + 현금 매출`
 */
export function getClosing(db: MockDb, date: IsoDate): Closing {
  const stored = db.closings.find((closing) => closing.date === date);
  if (stored?.status === "closed") return stored;

  const sales = inRange(db.salesEntries, date, date);
  const salesByMethod = sumByMethod(sales);
  const expenseTotal = inRange(db.expenses, date, date).reduce((sum, e) => sum + e.amount, 0);
  const startingCash = stored?.startingCash ?? db.store.defaultStartingCash;
  const cashExpected = startingCash + salesByMethod.cash;
  const cashCounted = stored?.cashCounted ?? null;

  return {
    date,
    status: stored?.status ?? "open",
    salesByMethod,
    expenseTotal,
    startingCash,
    cashExpected,
    cashCounted,
    cashDiff: cashCounted === null ? null : cashCounted - cashExpected,
    memo: stored?.memo ?? null,
    closedAt: stored?.closedAt ?? null,
    reopenedAt: stored?.reopenedAt ?? null,
  };
}
