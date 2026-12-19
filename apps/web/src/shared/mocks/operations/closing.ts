import type { CloseDayInput, Closing, IsoDate } from "@chagok/contracts";
import { VAL } from "@chagok/contracts";

import { ERR } from "@/shared/config";
import { formatMonthDay, todayKst } from "@/shared/lib";

import { inRange, sumByMethod } from "../aggregate";
import type { MockDb } from "../db";
import { appendActivity, normalizeMemo } from "./common";
import { fail, fieldError, ok, type OpResult } from "./result";

/**
 * `GET /closings/:date`.
 * - 마감한 날(`closed`): 저장된 스냅샷 그대로
 * - 다시 연 날(`reopened`): 매출·지출·예상 현금은 지금 기록으로 다시 계산하고, 시재·메모·시각은 저장된 값
 * - 기록 없는 날(`open`): 미리보기. 시작 시재는 `Store.defaultStartingCash`, `cashExpected = 시작 시재 + 현금 매출`
 */
export function getClosing(db: MockDb, date: IsoDate): Closing {
  const stored = db.closings.find((closing) => closing.date === date);
  if (stored?.status === "closed") return stored;

  const { salesByMethod, expenseTotal } = dayTotals(db, date);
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

/**
 * `POST /closings/:date` — 그날 기록으로 스냅샷을 만들어 저장해요 (다시 연 날이면 덮어써요).
 * 이미 마감한 날은 `CONFLICT`(`ERR.CONFLICT_ALREADY_CLOSED`), 미래 날짜는 `VALIDATION_ERROR`예요.
 */
export function closeDay(
  db: MockDb,
  date: IsoDate,
  input: CloseDayInput,
  now: Date,
): OpResult<Closing> {
  if (date > todayKst(now)) return fieldError("date", VAL.date.future);
  const index = db.closings.findIndex((closing) => closing.date === date);
  const stored = db.closings[index];
  if (stored?.status === "closed")
    return fail("CONFLICT", { message: ERR.CONFLICT_ALREADY_CLOSED });

  const { salesByMethod, expenseTotal } = dayTotals(db, date);
  const cashExpected = input.startingCash + salesByMethod.cash;
  const closing: Closing = {
    date,
    status: "closed",
    salesByMethod,
    expenseTotal,
    startingCash: input.startingCash,
    cashExpected,
    cashCounted: input.cashCounted,
    cashDiff: input.cashCounted - cashExpected,
    memo: normalizeMemo(input.memo),
    closedAt: now.toISOString(),
    reopenedAt: stored?.reopenedAt ?? null,
  };
  if (stored) db.closings[index] = closing;
  else db.closings.push(closing);
  appendActivity(
    db,
    { type: "day.closed", summary: `${formatMonthDay(date)}을 마감했어요`, refId: date },
    now,
  );
  return ok(closing);
}

/** `POST /closings/:date/reopen` — 마감한 날만 다시 열 수 있어요. 아니면 `CONFLICT`(`ERR.CONFLICT_NOT_CLOSED`) */
export function reopenDay(db: MockDb, date: IsoDate, now: Date): OpResult<Closing> {
  const index = db.closings.findIndex((closing) => closing.date === date);
  const stored = db.closings[index];
  if (stored?.status !== "closed") return fail("CONFLICT", { message: ERR.CONFLICT_NOT_CLOSED });

  db.closings[index] = { ...stored, status: "reopened", reopenedAt: now.toISOString() };
  appendActivity(
    db,
    { type: "day.reopened", summary: `${formatMonthDay(date)} 마감을 다시 열었어요`, refId: date },
    now,
  );
  return ok(getClosing(db, date));
}

/** 그날 지금 기록의 결제수단별 매출과 지출 합계 */
function dayTotals(db: MockDb, date: IsoDate) {
  return {
    salesByMethod: sumByMethod(inRange(db.salesEntries, date, date)),
    expenseTotal: inRange(db.expenses, date, date).reduce((sum, e) => sum + e.amount, 0),
  };
}
