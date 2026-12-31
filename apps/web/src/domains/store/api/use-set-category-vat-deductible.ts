import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ExpenseCategoryEntitySchema } from "@chagok/contracts";

import { expenseCategoryKeys } from "@/domains/expenses";
import { apiFetch, getErrorMessage, invalidateKeys } from "@/shared/api";
import { toast } from "@/shared/ui";

/**
 * 카테고리의 "부가세 공제 대상" 스위치 (`PATCH /expense-categories/:id { vatDeductible }`). 행마다 하나씩 써요.
 * 이름 변경 토스트(`useUpdateExpenseCategory`)가 뜨면 안 돼서 별도 훅이고, 성공 토스트는 없어요 (스위치 상태가 알려줘요).
 * 요청 중에는 `variables`로 새 값을 보여주고, 목록 갱신이 끝날 때까지 pending을 유지해서 옛 값이 깜빡이지 않아요.
 * 실패하면 `variables`가 사라져 저장된 값으로 되돌아가고, 오류 토스트로 알려요.
 */
export function useSetCategoryVatDeductible() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, vatDeductible }: { id: string; vatDeductible: boolean }) =>
      apiFetch(`/expense-categories/${id}`, ExpenseCategoryEntitySchema, {
        method: "PATCH",
        body: { vatDeductible },
      }),
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => invalidateKeys(queryClient, [expenseCategoryKeys.all]),
  });
}
