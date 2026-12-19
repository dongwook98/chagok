import type {
  CreateExpenseInput,
  Expense,
  ExpenseListParams,
  UpdateExpenseInput,
} from "@chagok/contracts";
import {
  applyExpenseUpdate,
  byNewest,
  type CategoryLists,
  expenseSummary,
  inRange,
  newExpense,
} from "@chagok/domain";

import type { MockDb } from "../db";
import { appendActivity, checkOpen, nextId } from "./common";
import { fail, ok, type OpResult } from "./result";

function categoriesOf(db: MockDb): CategoryLists {
  return { active: db.expenseCategories, archived: db.archived.expenseCategories };
}

/** `GET /expenses?from&to&categoryId` — 최신순, `categoryName` 포함 */
export function listExpenses(db: MockDb, { from, to, categoryId }: ExpenseListParams): Expense[] {
  return inRange(db.expenses, from, to)
    .filter((expense) => categoryId === undefined || expense.categoryId === categoryId)
    .sort(byNewest);
}

/** `POST /expenses` — 마감한 날이면 `DAY_CLOSED`, 보관된 카테고리면 `VALIDATION_ERROR` */
export function createExpense(db: MockDb, input: CreateExpenseInput, now: Date): OpResult<Expense> {
  const open = checkOpen(db, input.businessDate);
  if (!open.ok) return open;
  const result = newExpense(
    input,
    categoriesOf(db),
    nextId(
      "ex",
      db.expenses.map((e) => e.id),
    ),
    now,
  );
  if (!result.ok) return result;
  const expense = result.value;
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
  const open = checkOpen(db, current.businessDate, businessDate);
  if (!open.ok) return open;

  const result = applyExpenseUpdate(current, input, categoriesOf(db), now);
  if (!result.ok) return result;
  const updated = result.value;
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
  const open = checkOpen(db, current.businessDate);
  if (!open.ok) return open;

  db.expenses.splice(index, 1);
  appendActivity(
    db,
    { type: "expense.deleted", summary: expenseSummary(current, "삭제했어요"), refId: id },
    now,
  );
  return ok(null);
}
