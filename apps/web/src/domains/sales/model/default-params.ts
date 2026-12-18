import type { IsoDate, SalesListParams } from "@chagok/contracts";

import { monthStart } from "@/shared/lib";

/**
 * 매출 화면이 처음 읽는 기간 = 이번 달 1일 ~ 오늘 (SALES 6 "이번 달").
 * `app/(app)/sales/page.tsx`가 서버에서 이 값으로 prefetch하니, 화면의 첫 쿼리도 같은 값을 써요.
 * 첫 기간을 바꾸려면 여기만 고치면 돼요 (page.tsx는 건드리지 않아요).
 */
export function defaultSalesListParams(date: IsoDate): SalesListParams {
  return { from: monthStart(date), to: date };
}
