import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateExpenseCategoryInput, UpdateExpenseCategoryInput } from "@chagok/contracts";
import { EmptyResponseSchema, ExpenseCategoryEntitySchema } from "@chagok/contracts";

import { apiFetch, DASHBOARD_QUERY_KEY, getErrorMessage, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { expenseCategoryKeys, expensesKeys } from "./expenses.queries";

/** ARCHITECTURE 5.2: 카테고리 추가·수정·보관은 `expense-categories` `expenses` `dashboard`를 무효화해요 */
function useInvalidateAfterCategoryChange() {
  const queryClient = useQueryClient();
  return () =>
    invalidateKeys(queryClient, [expenseCategoryKeys.all, expensesKeys.all, DASHBOARD_QUERY_KEY]);
}

/**
 * 카테고리 추가 (`POST /expense-categories`). 이름 중복은 `CONFLICT`(`ERR.CONFLICT_CATEGORY_NAME`, `details` path `name`)라서
 * 폼이 이름 필드 오류로 보여줘요 (토스트 없음).
 */
export function useAddExpenseCategory() {
  const invalidate = useInvalidateAfterCategoryChange();
  return useMutation({
    mutationFn: (input: CreateExpenseCategoryInput) =>
      apiFetch("/expense-categories", ExpenseCategoryEntitySchema, { method: "POST", body: input }),
    onSuccess: () => {
      toast.success(TOAST.category.created);
      return invalidate();
    },
  });
}

/** 카테고리 이름·순서 변경 (`PATCH`). `mutate({ id, input })`. 중복 이름은 폼이 보여줘요 */
export function useUpdateExpenseCategory() {
  const invalidate = useInvalidateAfterCategoryChange();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateExpenseCategoryInput }) =>
      apiFetch(`/expense-categories/${id}`, ExpenseCategoryEntitySchema, {
        method: "PATCH",
        body: input,
      }),
    onSuccess: () => {
      toast.success(TOAST.category.updated);
      return invalidate();
    },
  });
}

/**
 * 카테고리 삭제 = 보관 (`DELETE`, 204). `mutate(id)`. 확인(`CONFIRM.deleteCategory`)은 호출하는 쪽이 해요.
 * 마지막 하나는 `CONFLICT`(`ERR.CONFLICT_LAST_CATEGORY`)라 오류 토스트로 알려요.
 */
export function useDeleteExpenseCategory() {
  const invalidate = useInvalidateAfterCategoryChange();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/expense-categories/${id}`, EmptyResponseSchema, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(TOAST.category.deleted);
      return invalidate();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      return invalidate();
    },
  });
}
