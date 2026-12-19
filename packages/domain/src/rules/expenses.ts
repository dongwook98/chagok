import type {
  CreateExpenseInput,
  Expense,
  ExpenseCategory,
  UpdateExpenseInput,
} from "@chagok/contracts";
import { VAL } from "@chagok/contracts";

import { ERROR_MESSAGES } from "../messages";
import { type DomainResult, fieldError, ok } from "../result";
import { normalizeMemo } from "./common";

/** 카테고리 목록: 새로 고를 수 있는 것(`active`)과 보관된 것(`archived`) */
export type CategoryLists = { active: ExpenseCategory[]; archived: ExpenseCategory[] };

/** 새로 고를 수 있는 카테고리(보관 안 된 것)의 이름. 없으면 필드 오류 */
export function activeCategoryName(
  categories: CategoryLists,
  categoryId: string,
): DomainResult<string> {
  const category = categories.active.find((c) => c.id === categoryId);
  if (category) return ok(category.name);
  const archived = categories.archived.some((c) => c.id === categoryId);
  return fieldError(
    "categoryId",
    archived ? ERROR_MESSAGES.ARCHIVED_CATEGORY : VAL.expense.category.required,
  );
}

/** 새 지출 한 건. 보관된 카테고리면 `VALIDATION_ERROR`. `id`는 저장소가 정해서 넘겨요 */
export function newExpense(
  input: CreateExpenseInput,
  categories: CategoryLists,
  id: string,
  now: Date,
): DomainResult<Expense> {
  const name = activeCategoryName(categories, input.categoryId);
  if (!name.ok) return name;
  const at = now.toISOString();
  return ok({
    id,
    businessDate: input.businessDate,
    categoryId: input.categoryId,
    categoryName: name.value,
    amount: input.amount,
    memo: normalizeMemo(input.memo),
    createdAt: at,
    updatedAt: at,
  });
}

/** 카테고리를 바꿀 때만 보관 여부를 확인해요 (과거 기록의 보관된 카테고리는 그대로 둘 수 있어요) */
export function applyExpenseUpdate(
  current: Expense,
  input: UpdateExpenseInput,
  categories: CategoryLists,
  now: Date,
): DomainResult<Expense> {
  let { categoryId, categoryName } = current;
  if (input.categoryId !== undefined && input.categoryId !== current.categoryId) {
    const name = activeCategoryName(categories, input.categoryId);
    if (!name.ok) return name;
    categoryId = input.categoryId;
    categoryName = name.value;
  }
  return ok({
    ...current,
    businessDate: input.businessDate ?? current.businessDate,
    categoryId,
    categoryName,
    amount: input.amount ?? current.amount,
    memo: input.memo === undefined ? current.memo : normalizeMemo(input.memo),
    updatedAt: now.toISOString(),
  });
}
