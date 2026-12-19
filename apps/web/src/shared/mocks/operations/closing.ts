import type { CloseDayInput, Closing, IsoDate } from "@chagok/contracts";
import {
  closeSnapshot,
  dayClosedSummary,
  dayReopenedSummary,
  dayTotals,
  previewClosing,
  reopenedClosing,
} from "@chagok/domain";

import type { MockDb } from "../db";
import { appendActivity } from "./common";
import { ok, type OpResult } from "./result";

/** `GET /closings/:date` — 계산 규칙은 domain의 `previewClosing` */
export function getClosing(db: MockDb, date: IsoDate): Closing {
  const stored = db.closings.find((closing) => closing.date === date);
  return previewClosing(date, stored, dayTotals(db, date), db.store.defaultStartingCash);
}

/**
 * `POST /closings/:date` — 그날 기록으로 스냅샷을 만들어 저장해요 (다시 연 날이면 덮어써요).
 * 이미 마감한 날은 `CONFLICT`, 미래 날짜는 `VALIDATION_ERROR`예요.
 */
export function closeDay(
  db: MockDb,
  date: IsoDate,
  input: CloseDayInput,
  now: Date,
): OpResult<Closing> {
  const index = db.closings.findIndex((closing) => closing.date === date);
  const result = closeSnapshot(date, db.closings[index], input, dayTotals(db, date), now);
  if (!result.ok) return result;

  if (index >= 0) db.closings[index] = result.value;
  else db.closings.push(result.value);
  appendActivity(db, { type: "day.closed", summary: dayClosedSummary(date), refId: date }, now);
  return result;
}

/** `POST /closings/:date/reopen` — 마감한 날만 다시 열 수 있어요. 아니면 `CONFLICT` */
export function reopenDay(db: MockDb, date: IsoDate, now: Date): OpResult<Closing> {
  const index = db.closings.findIndex((closing) => closing.date === date);
  const result = reopenedClosing(db.closings[index], now);
  if (!result.ok) return result;

  db.closings[index] = result.value;
  appendActivity(db, { type: "day.reopened", summary: dayReopenedSummary(date), refId: date }, now);
  return ok(getClosing(db, date));
}
