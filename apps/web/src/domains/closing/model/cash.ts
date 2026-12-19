import type { IsoDate } from "@chagok/contracts";
import { IsoDateSchema } from "@chagok/contracts";

/** 예상 현금 = 시작 시재 + 현금 매출 (현금 지출은 빼지 않아요, CLOSING 6). 서버 스냅샷도 같은 규칙이에요 */
export function cashExpectedOf(startingCash: number, cashSales: number): number {
  return startingCash + cashSales;
}

/** 차액 = 실제 현금 − 예상 현금. 실제 현금을 아직 안 셌으면 `null` */
export function cashDiffOf(cashCounted: number | null, cashExpected: number): number | null {
  return cashCounted === null ? null : cashCounted - cashExpected;
}

/** 차액 문구 종류: 딱 맞음 / 부족 / 남음 (TEXT.closing.diff.*) */
export type CashDiffKind = "zero" | "minus" | "plus";

export function cashDiffKind(diff: number): CashDiffKind {
  if (diff === 0) return "zero";
  return diff < 0 ? "minus" : "plus";
}

/**
 * `?date=`로 받은 마감 날짜. 형식이 틀렸거나 오늘보다 뒤(미래)면 오늘이에요 (CLOSING 1: 미래 날짜 불가).
 */
export function resolveClosingDate(raw: string | undefined, today: IsoDate): IsoDate {
  const parsed = IsoDateSchema.safeParse(raw);
  return parsed.success && parsed.data <= today ? parsed.data : today;
}
