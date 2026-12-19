import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ExpenseCategory } from "@chagok/contracts";
import { ExpenseCategoryEntitySchema } from "@chagok/contracts";

import { expenseCategoryKeys, expensesKeys } from "@/domains/expenses";
import { apiFetch, DASHBOARD_QUERY_KEY, getErrorMessage, invalidateKeys } from "@/shared/api";
import { toast } from "@/shared/ui";

function patchSortOrder(category: ExpenseCategory, sortOrder: number) {
  return apiFetch(`/expense-categories/${category.id}`, ExpenseCategoryEntitySchema, {
    method: "PATCH",
    body: { sortOrder },
  });
}

/** `index` 항목을 한 칸 옮긴 새 순서. 옮길 수 없으면 원래 순서 그대로예요 */
function moveItem(
  categories: readonly ExpenseCategory[],
  index: number,
  direction: "up" | "down",
): ExpenseCategory[] {
  const target = direction === "up" ? index - 1 : index + 1;
  const next = [...categories];
  const current = next[index];
  if (!current || target < 0 || target >= next.length) return next;
  next.splice(index, 1);
  next.splice(target, 0, current);
  return next;
}

/**
 * 카테고리를 위·아래로 한 칸 옮겨요. `mutate({ categories, index, direction })`에서 `categories`는 지금 보이는 순서예요.
 * 새 순서를 계산해서 `sortOrder`가 새 위치(index)와 다른 카테고리만 차례로 `PATCH { sortOrder: index }` 해요.
 * 이미 `sortOrder`가 겹쳐 있어도 다음 이동에서 0..n-1로 정리돼요.
 * 이름 변경 토스트(`useUpdateExpenseCategory`)가 뜨면 안 돼서 별도 훅이고, 성공 결과는 화면의 `aria-live`가 알려요.
 * 끝난 뒤(성공·실패 모두) 한 번만 무효화해요. 실패하면 토스트로 알려요.
 */
export function useReorderExpenseCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      categories,
      index,
      direction,
    }: {
      categories: readonly ExpenseCategory[];
      index: number;
      direction: "up" | "down";
    }) => {
      const ordered = moveItem(categories, index, direction);
      for (const [position, category] of ordered.entries()) {
        if (category.sortOrder !== position) await patchSortOrder(category, position);
      }
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () =>
      invalidateKeys(queryClient, [expenseCategoryKeys.all, expensesKeys.all, DASHBOARD_QUERY_KEY]),
  });
}
