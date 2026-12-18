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

import { expensesKeys } from "./expenses.queries";

/**
 * 지출 삭제 (`DELETE /expenses/:id`, 204). `mutate(id)`. 확인(`CONFIRM.deleteExpense`)은 호출하는 쪽이 해요.
 * `DAY_CLOSED`는 시트가 알림으로 보여주니 토스트 없이 캐시만 맞추고, 그 밖의 오류는 오류 토스트예요.
 */
export function useDeleteExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/expenses/${id}`, EmptyResponseSchema, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(TOAST.expense.deleted);
      return invalidateKeys(queryClient, [
        expensesKeys.all,
        closingKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
    onError: (error) => {
      if (isDayClosedError(error)) {
        return invalidateKeys(queryClient, [closingKeys.all, expensesKeys.all]);
      }
      toast.error(getErrorMessage(error));
      return invalidateKeys(queryClient, [expensesKeys.all]);
    },
  });
}
