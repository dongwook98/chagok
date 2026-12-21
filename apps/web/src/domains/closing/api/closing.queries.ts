import { queryOptions } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";
import { ClosingSchema } from "@chagok/contracts";

import { ApiError, apiFetch, getForwardHeaders } from "@/shared/api";

/** ARCHITECTURE 5.1: `['closings', date]`. 마감·재오픈·입력 mutation이 `closingKeys.all`로 무효화해요 */
export const closingKeys = {
  all: ["closings"] as const,
  status: (date: IsoDate) => [...closingKeys.all, date] as const,
};

/**
 * 마감 상태를 새 것으로 보는 시간. 다른 탭·기기에서 먼저 마감했을 수 있어서 마운트마다 다시 확인하지만 (PITFALLS 4, DOMAIN 5),
 * 받은 지 5초 안이면 다시 받지 않아요. 서버가 방금 prefetch해서 hydrate한 데이터를 첫 화면에서 또 받지 않으려고요 (#68).
 * 그 사이 다른 기기에서 마감해도 서버가 `DAY_CLOSED`로 저장을 막아요.
 * 5초는 서버가 받은 시각부터 세요. 첫 로드가 5초를 넘거나 기기 시계가 서버보다 빠르면 hydrate 직후 한 번 더 받는데, 요청이 하나 느는 것뿐이에요.
 */
export const CLOSING_STATUS_STALE_TIME = 5_000;

export const closingQueries = {
  /**
   * 하루의 마감 상태·미리보기 (`GET /closings/:date`, 읽기 전용). 매출·지출 화면이 "마감한 날인가"를 알 때 써요.
   * `staleTime`은 {@link CLOSING_STATUS_STALE_TIME}이에요.
   */
  status: (date: IsoDate) =>
    queryOptions({
      queryKey: closingKeys.status(date),
      queryFn: ({ signal, client }) =>
        apiFetch(`/closings/${date}`, ClosingSchema, {
          signal,
          headers: getForwardHeaders(client),
        }),
      staleTime: CLOSING_STATUS_STALE_TIME,
    }),
};

/** 서버가 `DAY_CLOSED`를 돌려줬는지 (UI 겹이 놓친 경우, DOMAIN 5) */
export function isDayClosedError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "DAY_CLOSED";
}
