import { useMutation, useQueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { closingKeys, isDayClosedError } from "@/domains/closing";
import {
  ACTIVITIES_QUERY_KEY,
  apiFetch,
  DASHBOARD_QUERY_KEY,
  getErrorMessage,
  invalidateKeys,
} from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { salesKeys } from "./sales.queries";

/**
 * 매출 삭제 (`DELETE /sales/:id`, 204). `mutate(id)`. 삭제 확인(`CONFIRM.deleteSale`)은 호출하는 쪽이 해요.
 * `DAY_CLOSED`는 호출한 시트가 알림으로 보여주니 토스트를 띄우지 않고 캐시만 맞춰요. 그 밖의 오류는 오류 토스트예요.
 */
export function useDeleteSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/sales/${id}`, EmptyResponseSchema, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(TOAST.sale.deleted);
      return invalidateKeys(queryClient, [
        salesKeys.all,
        closingKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
    onError: (error) => {
      if (isDayClosedError(error))
        return invalidateKeys(queryClient, [closingKeys.all, salesKeys.all]);
      toast.error(getErrorMessage(error));
      return invalidateKeys(queryClient, [salesKeys.all]);
    },
  });
}
