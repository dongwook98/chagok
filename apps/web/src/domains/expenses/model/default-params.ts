import type { ExpenseListParams, IsoDate } from "@chagok/contracts";

import { monthStart } from "@/shared/lib";

/**
 * 지출 화면이 처음 읽는 목록 = 이번 달 1일 ~ 오늘, 카테고리 전체 (EXPENSES 6 필터 "이번 달").
 * `app/(app)/expenses/page.tsx`가 서버에서 같은 값으로 prefetch해요. 바꾸려면 여기만 고쳐요.
 */
export function defaultExpenseListParams(date: IsoDate): ExpenseListParams {
  return { from: monthStart(date), to: date };
}
