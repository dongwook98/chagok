import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateSalesEntryInput } from "@chagok/contracts";
import { SalesEntrySchema } from "@chagok/contracts";

import { closingKeys, isDayClosedError } from "@/domains/closing";
import { ACTIVITIES_QUERY_KEY, apiFetch, DASHBOARD_QUERY_KEY, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { salesKeys } from "./sales.queries";

/**
 * 매출 추가 (`POST /sales`). 성공하면 `sales` `closings` `dashboard` `activities`를 무효화하고
 * `TOAST.sale.created`를 띄워요 (ARCHITECTURE 5.2). 시트 닫기·포커스 복귀는 `mutate(input, { onSuccess })`로 붙여요.
 * 오류는 토스트로 띄우지 않아요 — 폼이 `ApiError`를 보고 필드·알림으로 보여줘요 (INPUT-UX 3).
 * `DAY_CLOSED`면 마감·매출 캐시를 최신으로 맞춰서 UI 겹이 같은 상태가 되게 해요 (DOMAIN 5).
 */
export function useAddSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSalesEntryInput) =>
      apiFetch("/sales", SalesEntrySchema, { method: "POST", body: input }),
    onSuccess: () => {
      toast.success(TOAST.sale.created);
      return invalidateKeys(queryClient, [
        salesKeys.all,
        closingKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
    onError: (error) =>
      isDayClosedError(error)
        ? invalidateKeys(queryClient, [closingKeys.all, salesKeys.all])
        : undefined,
  });
}
