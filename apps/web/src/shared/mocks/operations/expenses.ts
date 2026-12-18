import type {
  CreateExpenseInput,
  Expense,
  ExpenseListParams,
  UpdateExpenseInput,
} from "@chagok/contracts";
import { VAL } from "@chagok/contracts";

import { inRange } from "../aggregate";
import type { MockDb } from "../db";
import { appendActivity, byNewest, isDayClosed, nextId, normalizeMemo } from "./common";
import { fail, fieldError, ok, type OpResult } from "./result";
import { expenseSummary } from "./summaries";

const ARCHIVED_CATEGORY_MESSAGE = "삭제한 카테고리는 새 지출에 쓸 수 없어요";

/** 새로 고를 수 있는 카테고리(보관 안 된 것)의 이름. 없으면 필드 오류 */
function activeCategoryName(db: MockDb, categoryId: string): OpResult<string> {
  const category = db.expenseCategories.find((c) => c.id === categoryId);
  if (category) return ok(category.name);
  const archived = db.archived.expenseCategories.some((c) => c.id === categoryId);
  return fieldError(
    "categoryId",
    archived ? ARCHIVED_CATEGORY_MESSAGE : VAL.expense.category.required,
  );
}

/** `GET /expenses?from&to&categoryId` — 최신순, `categoryName` 포함 */
export function listExpenses(db: MockDb, { from, to, categoryId }: ExpenseListParams): Expense[] {
  return inRange(db.expenses, from, to)
    .filter((expense) => categoryId === undefined || expense.categoryId === categoryId)
    .sort(byNewest);
}

/** `POST /expenses` — 마감한 날이면 `DAY_CLOSED`, 보관된 카테고리면 `VALIDATION_ERROR` */
export function createExpense(db: MockDb, input: CreateExpenseInput, now: Date): OpResult<Expense> {
  if (isDayClosed(db, input.businessDate)) return fail("DAY_CLOSED");
  const name = activeCategoryName(db, input.categoryId);
  if (!name.ok) return name;

  const at = now.toISOString();
  const expense: Expense = {
    id: nextId(
      "ex",
      db.expenses.map((e) => e.id),
    ),
    businessDate: input.businessDate,
    categoryId: input.categoryId,
    categoryName: name.value,
    amount: input.amount,
    memo: normalizeMemo(input.memo),
    createdAt: at,
    updatedAt: at,
  };
  db.expenses.push(expense);
  appendActivity(
    db,
    { type: "expense.created", summary: expenseSummary(expense, "입력했어요"), refId: expense.id },
    now,
  );
  return ok(expense);
}

/** `PATCH /expenses/:id` — 카테고리를 바꿀 때만 보관 여부를 확인해요 (과거 기록의 보관된 카테고리는 그대로 둘 수 있어요) */
export function updateExpense(
  db: MockDb,
  id: string,
  input: UpdateExpenseInput,
  now: Date,
): OpResult<Expense> {
  const index = db.expenses.findIndex((expense) => expense.id === id);
  const current = db.expenses[index];
  if (!current) return fail("NOT_FOUND");

  const businessDate = input.businessDate ?? current.businessDate;
  if (isDayClosed(db, current.businessDate) || isDayClosed(db, businessDate))
    return fail("DAY_CLOSED");

  let { categoryId, categoryName } = current;
  if (input.categoryId !== undefined && input.categoryId !== current.categoryId) {
    const name = activeCategoryName(db, input.categoryId);
    if (!name.ok) return name;
    categoryId = input.categoryId;
    categoryName = name.value;
  }

  const updated: Expense = {
    ...current,
    businessDate,
    categoryId,
    categoryName,
    amount: input.amount ?? current.amount,
    memo: input.memo === undefined ? current.memo : normalizeMemo(input.memo),
    updatedAt: now.toISOString(),
  };
  db.expenses[index] = updated;
  appendActivity(
    db,
    { type: "expense.updated", summary: expenseSummary(updated, "수정했어요"), refId: id },
    now,
  );
  return ok(updated);
}

/** `DELETE /expenses/:id` */
export function deleteExpense(db: MockDb, id: string, now: Date): OpResult<null> {
  const index = db.expenses.findIndex((expense) => expense.id === id);
  const current = db.expenses[index];
  if (!current) return fail("NOT_FOUND");
  if (isDayClosed(db, current.businessDate)) return fail("DAY_CLOSED");

  db.expenses.splice(index, 1);
  appendActivity(
    db,
    { type: "expense.deleted", summary: expenseSummary(current, "삭제했어요"), refId: id },
    now,
  );
  return ok(null);
}
