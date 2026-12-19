import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CloseDayInput, IsoDate } from "@chagok/contracts";
import { ClosingSchema } from "@chagok/contracts";

import {
  ACTIVITIES_QUERY_KEY,
  ApiError,
  apiFetch,
  DASHBOARD_QUERY_KEY,
  EXPENSES_QUERY_KEY,
  invalidateKeys,
  SALES_QUERY_KEY,
} from "@/shared/api";
import { TOAST } from "@/shared/config";
import { formatMonthDay } from "@/shared/lib";
import { toast } from "@/shared/ui";

import { closingKeys } from "./closing.queries";

/** 마감·재오픈 성공 뒤 다시 불러올 것 (ARCHITECTURE 5.2, CLOSING 4) */
const AFTER_CLOSING = [
  closingKeys.all,
  SALES_QUERY_KEY,
  EXPENSES_QUERY_KEY,
  DASHBOARD_QUERY_KEY,
  ACTIVITIES_QUERY_KEY,
] as const;

function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "CONFLICT";
}

/**
 * 마감 (`POST /closings/:date`). 응답 스냅샷을 바로 캐시에 넣어 읽기 전용으로 바꾸고, 관련 쿼리를 무효화해요.
 * `CONFLICT`(다른 기기에서 먼저 마감)면 `closings`를 새로고침해요. 오류 문구는 폼이 보여줘요 (입력값 보존).
 */
export function useCloseDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, input }: { date: IsoDate; input: CloseDayInput }) =>
      apiFetch(`/closings/${date}`, ClosingSchema, { method: "POST", body: input }),
    onSuccess: (closing) => {
      queryClient.setQueryData(closingKeys.status(closing.date), closing);
      toast.success(TOAST.closing.closed(formatMonthDay(closing.date)));
      return invalidateKeys(queryClient, AFTER_CLOSING);
    },
    onError: (error) =>
      isConflict(error) ? invalidateKeys(queryClient, [closingKeys.all]) : undefined,
  });
}

/** 마감 다시 열기 (`POST /closings/:date/reopen`). 실패하면 오류 토스트, `CONFLICT`면 `closings` 새로고침 */
export function useReopenDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (date: IsoDate) =>
      apiFetch(`/closings/${date}/reopen`, ClosingSchema, { method: "POST" }),
    onSuccess: (closing) => {
      queryClient.setQueryData(closingKeys.status(closing.date), closing);
      toast.success(TOAST.closing.reopened);
      return invalidateKeys(queryClient, AFTER_CLOSING);
    },
    onError: (error) =>
      isConflict(error) ? invalidateKeys(queryClient, [closingKeys.all]) : undefined,
  });
}
