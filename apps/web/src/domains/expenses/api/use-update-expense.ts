import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateExpenseInput } from "@chagok/contracts";
import { ExpenseSchema } from "@chagok/contracts";

import { closingKeys, isDayClosedError } from "@/domains/closing";
import { ACTIVITIES_QUERY_KEY, apiFetch, DASHBOARD_QUERY_KEY, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { expensesKeys } from "./expenses.queries";

/** 지출 수정 (`PATCH /expenses/:id`). `mutate({ id, input })`. 무효화·오류 처리는 `useAddExpense`와 같아요 */
export function useUpdateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateExpenseInput }) =>
      apiFetch(`/expenses/${id}`, ExpenseSchema, { method: "PATCH", body: input }),
    onSuccess: () => {
      toast.success(TOAST.expense.updated);
      return invalidateKeys(queryClient, [
        expensesKeys.all,
        closingKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
    onError: (error) =>
      isDayClosedError(error)
        ? invalidateKeys(queryClient, [closingKeys.all, expensesKeys.all])
        : undefined,
  });
}
