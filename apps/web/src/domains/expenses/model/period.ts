import type { ExpenseListParams, IsoDate } from "@chagok/contracts";
import { ExpenseListParamsSchema } from "@chagok/contracts";

import { addDays, monthStart } from "@/shared/lib";

/** 기간 필터 (EXPENSES 6: 이번 달 · 지난 달 · 직접 선택) */
export const PERIOD_PRESETS = ["thisMonth", "lastMonth", "custom"] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  thisMonth: "이번 달",
  lastMonth: "지난 달",
  custom: "직접 선택",
};

export type CustomRange = { from: IsoDate; to: IsoDate };

/** 지난 달 1일 ~ 말일 */
export function lastMonthRange(today: IsoDate): CustomRange {
  const end = addDays(monthStart(today), -1);
  return { from: monthStart(end), to: end };
}

/** 프리셋·직접 선택 값 → 조회 기간. 직접 선택 값이 없으면 이번 달로 시작해요 */
export function rangeFor(
  preset: PeriodPreset,
  today: IsoDate,
  custom: CustomRange | null,
): CustomRange {
  if (preset === "lastMonth") return lastMonthRange(today);
  if (preset === "custom" && custom) return custom;
  return { from: monthStart(today), to: today };
}

export type ListParamsResult =
  { ok: true; params: ExpenseListParams } | { ok: false; message: string };

/**
 * 조회 파라미터를 contracts 스키마로 검사해요 (`from ≤ to`, 92일 이하).
 * 오늘 이후 날짜는 화면 규칙이라 여기서 막아요 (`VAL.date.future`).
 */
export function toListParams(
  range: CustomRange,
  categoryId: string | null,
  today: IsoDate,
  futureMessage: string,
): ListParamsResult {
  if (range.from > today || range.to > today) return { ok: false, message: futureMessage };
  const parsed = ExpenseListParamsSchema.safeParse({
    from: range.from,
    to: range.to,
    ...(categoryId ? { categoryId } : {}),
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? futureMessage };
  return { ok: true, params: parsed.data };
}
