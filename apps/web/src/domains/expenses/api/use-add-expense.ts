import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateExpenseInput } from "@chagok/contracts";
import { ExpenseSchema } from "@chagok/contracts";

import { closingKeys, isDayClosedError } from "@/domains/closing";
import { ACTIVITIES_QUERY_KEY, apiFetch, DASHBOARD_QUERY_KEY, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { expensesKeys } from "./expenses.queries";

/**
 * 지출 추가 (`POST /expenses`). 성공하면 `expenses` `closings` `dashboard` `activities`를 무효화하고
 * `TOAST.expense.created`를 띄워요. 오류는 폼이 보여줘요 (토스트 없음). `DAY_CLOSED`면 캐시를 맞춰요 (DOMAIN 5).
 */
export function useAddExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) =>
      apiFetch("/expenses", ExpenseSchema, { method: "POST", body: input }),
    onSuccess: () => {
      toast.success(TOAST.expense.created);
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
