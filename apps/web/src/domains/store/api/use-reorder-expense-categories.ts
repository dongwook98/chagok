import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ExpenseCategory } from "@chagok/contracts";
import { ExpenseCategoryEntitySchema } from "@chagok/contracts";

import { expenseCategoryKeys, expensesKeys } from "@/domains/expenses";
import { apiFetch, DASHBOARD_QUERY_KEY, invalidateKeys } from "@/shared/api";

function patchSortOrder(category: ExpenseCategory, sortOrder: number) {
  return apiFetch(`/expense-categories/${category.id}`, ExpenseCategoryEntitySchema, {
    method: "PATCH",
    body: { sortOrder },
  });
}

/**
 * 이웃한 두 카테고리의 순서를 맞바꿔요 (`PATCH { sortOrder }` 두 번). `mutate({ first, second })`.
 * 이름 변경 토스트(`useUpdateExpenseCategory`)가 뜨면 안 돼서 별도 훅이에요. 결과는 화면의 `aria-live`가 알려요.
 * 두 요청이 끝난 뒤에 한 번만 무효화해요 (`useUpdateExpenseCategory`와 같은 키).
 */
export function useReorderExpenseCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ first, second }: { first: ExpenseCategory; second: ExpenseCategory }) => {
      await patchSortOrder(first, second.sortOrder);
      await patchSortOrder(second, first.sortOrder);
    },
    onSettled: () =>
      invalidateKeys(queryClient, [expenseCategoryKeys.all, expensesKeys.all, DASHBOARD_QUERY_KEY]),
  });
}
