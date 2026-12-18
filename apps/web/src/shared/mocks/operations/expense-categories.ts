import type {
  CreateExpenseCategoryInput,
  ExpenseCategory,
  UpdateExpenseCategoryInput,
} from "@chagok/contracts";

import type { MockDb } from "../db";
import { nextId } from "./common";
import { fail, ok, type OpResult } from "./result";

const DUPLICATE_MESSAGE = "이미 있는 카테고리예요";
const LAST_CATEGORY_MESSAGE = "카테고리는 하나 이상 있어야 해요";

/** 이름 중복은 보관되지 않은 카테고리끼리만 따져요 (대소문자·앞뒤 공백 무시) */
function isDuplicateName(db: MockDb, name: string, exceptId?: string): boolean {
  const key = name.trim().toLowerCase();
  return db.expenseCategories.some(
    (category) => category.id !== exceptId && category.name.trim().toLowerCase() === key,
  );
}

function duplicateFailure() {
  return fail("CONFLICT", {
    message: DUPLICATE_MESSAGE,
    details: [{ path: ["name"], message: DUPLICATE_MESSAGE }],
  });
}

/** `GET /expense-categories` — 보관 제외, `sortOrder` 순 */
export function listExpenseCategories(db: MockDb): ExpenseCategory[] {
  return [...db.expenseCategories].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** `POST /expense-categories` — 이름이 겹치면 `CONFLICT` */
export function createExpenseCategory(
  db: MockDb,
  input: CreateExpenseCategoryInput,
): OpResult<ExpenseCategory> {
  const name = input.name.trim();
  if (isDuplicateName(db, name)) return duplicateFailure();
  const category: ExpenseCategory = {
    id: nextId("c", [
      ...db.expenseCategories.map((c) => c.id),
      ...db.archived.expenseCategories.map((c) => c.id),
    ]),
    name,
    sortOrder: Math.max(-1, ...db.expenseCategories.map((c) => c.sortOrder)) + 1,
    isDefault: false,
  };
  db.expenseCategories.push(category);
  return ok(category);
}

/**
 * `PATCH /expense-categories/:id` — 이름 변경·표시 순서.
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

  const name = input.name?.trim() ?? current.name;
  if (isDuplicateName(db, name, id)) return duplicateFailure();

  const updated: ExpenseCategory = {
    ...current,
    name,
    sortOrder: input.sortOrder ?? current.sortOrder,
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
  if (db.expenseCategories.length <= 1) return fail("CONFLICT", { message: LAST_CATEGORY_MESSAGE });

  db.expenseCategories.splice(index, 1);
  db.archived.expenseCategories.push(current);
  return ok(null);
}
