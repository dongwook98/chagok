import type {
  CreateExpenseCategoryInput,
  ExpenseCategory,
  UpdateExpenseCategoryInput,
} from "@chagok/contracts";
import { checkCanArchiveCategory, checkCategoryName, nextCategorySortOrder } from "@chagok/domain";

import type { MockDb } from "../db";
import { nextId } from "./common";
import { fail, ok, type OpResult } from "./result";

/** `GET /expense-categories` — 보관 제외, `sortOrder` 순 */
export function listExpenseCategories(db: MockDb): ExpenseCategory[] {
  return [...db.expenseCategories].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** `POST /expense-categories` — 이름이 겹치면 `CONFLICT` */
export function createExpenseCategory(
  db: MockDb,
  input: CreateExpenseCategoryInput,
): OpResult<ExpenseCategory> {
  const checked = checkCategoryName(db.expenseCategories, input.name);
  if (!checked.ok) return checked;
  const category: ExpenseCategory = {
    id: nextId("c", [
      ...db.expenseCategories.map((c) => c.id),
      ...db.archived.expenseCategories.map((c) => c.id),
    ]),
    name: checked.value,
    sortOrder: nextCategorySortOrder(db.expenseCategories),
    isDefault: false,
    vatDeductible: false,
  };
  db.expenseCategories.push(category);
  return ok(category);
}

/**
 * `PATCH /expense-categories/:id` — 이름 변경·표시 순서·부가세 공제 대상.
 * 이름을 바꾸면 그 카테고리의 지출 `categoryName`도 따라 바뀌어요 (보관된 카테고리는 보관 당시 이름이 그대로 남아요).
 */
export function updateExpenseCategory(
  db: MockDb,
  id: string,
  input: UpdateExpenseCategoryInput,
): OpResult<ExpenseCategory> {
  const index = db.expenseCategories.findIndex((category) => category.id === id);
  const current = db.expenseCategories[index];
  if (!current) return fail("NOT_FOUND");

  const checked = checkCategoryName(db.expenseCategories, input.name ?? current.name, id);
  if (!checked.ok) return checked;
  const name = checked.value;

  const updated: ExpenseCategory = {
    ...current,
    name,
    sortOrder: input.sortOrder ?? current.sortOrder,
    vatDeductible: input.vatDeductible ?? current.vatDeductible,
  };
  db.expenseCategories[index] = updated;
  if (name !== current.name) {
    db.expenses = db.expenses.map((expense) =>
      expense.categoryId === id ? { ...expense, categoryName: name } : expense,
    );
  }
  return ok(updated);
}

/** `DELETE /expense-categories/:id` — 삭제 = 보관. 마지막 하나는 보관할 수 없어요 */
export function archiveExpenseCategory(db: MockDb, id: string): OpResult<null> {
  const index = db.expenseCategories.findIndex((category) => category.id === id);
  const current = db.expenseCategories[index];
  if (!current) return fail("NOT_FOUND");
  const archivable = checkCanArchiveCategory(db.expenseCategories);
  if (!archivable.ok) return archivable;

  db.expenseCategories.splice(index, 1);
  db.archived.expenseCategories.push(current);
  return ok(null);
}
