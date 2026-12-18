import { queryOptions } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";
import { ClosingSchema } from "@chagok/contracts";

import { ApiError, apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['closings', date]`. 마감·재오픈·입력 mutation이 `closingKeys.all`로 무효화해요 */
export const closingKeys = {
  all: ["closings"] as const,
  status: (date: IsoDate) => [...closingKeys.all, date] as const,
};

export const closingQueries = {
  /**
   * 하루의 마감 상태·미리보기 (`GET /closings/:date`, 읽기 전용). 매출·지출 화면이 "마감한 날인가"를 알 때 써요.
   * `staleTime: 0` — 다른 탭·기기에서 먼저 마감했을 수 있어서 마운트마다 다시 확인해요 (PITFALLS 4, DOMAIN 5).
   */
  status: (date: IsoDate) =>
    queryOptions({
      queryKey: closingKeys.status(date),
      queryFn: ({ signal, client }) =>
        apiFetch(`/closings/${date}`, ClosingSchema, {
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: 0,
    }),
};

/** 서버가 `DAY_CLOSED`를 돌려줬는지 (UI 겹이 놓친 경우, DOMAIN 5) */
export function isDayClosedError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "DAY_CLOSED";
}
