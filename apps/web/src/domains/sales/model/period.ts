import type { IsoDate, SalesListParams } from "@chagok/contracts";
import { daysBetween, MAX_RANGE_DAYS } from "@chagok/contracts";

import { VAL } from "@/shared/config";
import { addDays, formatMonthDay, monthStart } from "@/shared/lib";

export type SalesPeriodPreset = "thisMonth" | "lastMonth" | "custom";

/** 직접 선택한 기간. 입력 중이라 비어 있거나 순서가 틀릴 수 있어요 */
export type CustomRange = { from: string; to: string };

export type ResolvedPeriod =
  { ok: true; params: SalesListParams } | { ok: false; error: string; field: "from" | "to" };

/** 이번 달 = 1일 ~ 오늘 (SALES 2 "기본 이번 달") */
export function thisMonthRange(today: IsoDate): SalesListParams {
  return { from: monthStart(today), to: today };
}

/** 지난 달 = 지난 달 1일 ~ 말일 */
export function lastMonthRange(today: IsoDate): SalesListParams {
  const lastDay = addDays(monthStart(today), -1);
  return { from: monthStart(lastDay), to: lastDay };
}

/**
 * 고른 프리셋·직접 선택 값 → 조회 기간. 직접 선택은 SALES 5의 규칙을 검사해요:
 * 빈 값(`VAL.date.required`), 오늘 이후(`VAL.date.future`), `from ≤ to`(`VAL.range.order`), 92일 이하(`VAL.range.max`).
 */
export function resolvePeriod(
  preset: SalesPeriodPreset,
  custom: CustomRange | null,
  today: IsoDate,
): ResolvedPeriod {
  if (preset === "thisMonth") return { ok: true, params: thisMonthRange(today) };
  if (preset === "lastMonth") return { ok: true, params: lastMonthRange(today) };
  const range = custom ?? thisMonthRange(today);
  if (!range.from) return { ok: false, error: VAL.date.required, field: "from" };
  if (!range.to) return { ok: false, error: VAL.date.required, field: "to" };
  if (range.from > today) return { ok: false, error: VAL.date.future, field: "from" };
  if (range.to > today) return { ok: false, error: VAL.date.future, field: "to" };
  const span = daysBetween(range.from, range.to);
  if (span < 0) return { ok: false, error: VAL.range.order, field: "to" };
  if (span + 1 > MAX_RANGE_DAYS) return { ok: false, error: VAL.range.max, field: "to" };
  return { ok: true, params: { from: range.from, to: range.to } };
}

/** "12월 1일 ~ 12월 18일" (하루면 "12월 18일") */
export function formatPeriod({ from, to }: SalesListParams): string {
  return from === to ? formatMonthDay(to) : `${formatMonthDay(from)} ~ ${formatMonthDay(to)}`;
}
