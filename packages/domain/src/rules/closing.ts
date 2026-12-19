import type { CloseDayInput, Closing, IsoDate, SalesByMethod } from "@chagok/contracts";
import { VAL } from "@chagok/contracts";

import { isDayClosed } from "../aggregate";
import { todayKst } from "../date";
import { ERROR_MESSAGES } from "../messages";
import { type DomainResult, fail, fieldError, ok } from "../result";
import { normalizeMemo } from "./common";

/** 마감한(`closed`) 날이 하나라도 있으면 `DAY_CLOSED`. 다시 연 날과 기록 없는 날은 통과해요 */
export function checkDaysOpen(closings: Closing[], ...dates: IsoDate[]): DomainResult<null> {
  return dates.some((date) => isDayClosed(closings, date)) ? fail("DAY_CLOSED") : ok(null);
}

/** 그날 지금 기록의 합계 */
export type DayTotals = { salesByMethod: SalesByMethod; expenseTotal: number };

/**
 * `GET /closings/:date`의 계산.
 * - 마감한 날(`closed`): 저장된 스냅샷 그대로
 * - 다시 연 날(`reopened`): 매출·지출·예상 현금은 지금 기록으로 다시 계산하고, 시재·메모·시각은 저장된 값
 * - 기록 없는 날(`open`): 미리보기. 시작 시재는 `defaultStartingCash`, `cashExpected = 시작 시재 + 현금 매출`
 */
export function previewClosing(
  date: IsoDate,
  stored: Closing | undefined,
  totals: DayTotals,
  defaultStartingCash: number,
): Closing {
  if (stored?.status === "closed") return stored;

  const startingCash = stored?.startingCash ?? defaultStartingCash;
  const cashExpected = startingCash + totals.salesByMethod.cash;
  const cashCounted = stored?.cashCounted ?? null;
  return {
    date,
    status: stored?.status ?? "open",
    salesByMethod: totals.salesByMethod,
    expenseTotal: totals.expenseTotal,
    startingCash,
    cashExpected,
    cashCounted,
    cashDiff: cashCounted === null ? null : cashCounted - cashExpected,
    memo: stored?.memo ?? null,
    closedAt: stored?.closedAt ?? null,
    reopenedAt: stored?.reopenedAt ?? null,
  };
}

/**
 * `POST /closings/:date`의 스냅샷. 다시 연 날이면 `reopenedAt`을 이어받아요.
 * 이미 마감한 날은 `CONFLICT`, 미래 날짜는 `VALIDATION_ERROR`예요.
 */
export function closeSnapshot(
  date: IsoDate,
  stored: Closing | undefined,
  input: CloseDayInput,
  totals: DayTotals,
  now: Date,
): DomainResult<Closing> {
  if (date > todayKst(now)) return fieldError("date", VAL.date.future);
  if (stored?.status === "closed") {
    return fail("CONFLICT", { message: ERROR_MESSAGES.CONFLICT_ALREADY_CLOSED });
  }
  const cashExpected = input.startingCash + totals.salesByMethod.cash;
  return ok({
    date,
    status: "closed",
    salesByMethod: totals.salesByMethod,
    expenseTotal: totals.expenseTotal,
    startingCash: input.startingCash,
    cashExpected,
    cashCounted: input.cashCounted,
    cashDiff: input.cashCounted - cashExpected,
    memo: normalizeMemo(input.memo),
    closedAt: now.toISOString(),
    reopenedAt: stored?.reopenedAt ?? null,
  });
}

/** `POST /closings/:date/reopen` — 마감한 날만 다시 열 수 있어요. 아니면 `CONFLICT` */
export function reopenedClosing(stored: Closing | undefined, now: Date): DomainResult<Closing> {
  if (stored?.status !== "closed") {
    return fail("CONFLICT", { message: ERROR_MESSAGES.CONFLICT_NOT_CLOSED });
  }
  return ok({ ...stored, status: "reopened", reopenedAt: now.toISOString() });
}
