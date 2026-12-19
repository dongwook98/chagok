import type { FieldErrors, Resolver } from "react-hook-form";

import type { CreateExpenseInput, Expense, IsoDate, UpdateExpenseInput } from "@chagok/contracts";
import { CreateExpenseInputSchema, VAL } from "@chagok/contracts";

/** 지출 폼 값. 금액은 정수 원(빈 값 = 0), 메모는 빈 문자열이 "메모 없음"이에요 */
export type ExpenseFormValues = {
  businessDate: IsoDate;
  /** 빈 문자열이면 아직 고르지 않은 상태 = 화면이 기본 카테고리를 보여줘요 (dirty가 아니에요) */
  categoryId: string;
  amount: number;
  memo: string;
};

const FIELDS = ["businessDate", "categoryId", "amount", "memo"] as const;
export type ExpenseFormField = (typeof FIELDS)[number];

export function isExpenseFormField(value: unknown): value is ExpenseFormField {
  return FIELDS.some((field) => field === value);
}

export function toCreateInput(values: ExpenseFormValues): CreateExpenseInput {
  const memo = values.memo.trim();
  return {
    businessDate: values.businessDate,
    categoryId: values.categoryId,
    amount: values.amount,
    memo: memo === "" ? null : memo,
  };
}

/** 수정은 바뀐 필드만 보내요 (`memo: null`은 메모 지우기). 바뀐 게 없으면 `null` */
export function toUpdateInput(
  original: Expense,
  values: ExpenseFormValues,
): UpdateExpenseInput | null {
  const next = toCreateInput(values);
  const input: UpdateExpenseInput = {};
  if (next.businessDate !== original.businessDate) input.businessDate = next.businessDate;
  if (next.categoryId !== original.categoryId) input.categoryId = next.categoryId;
  if (next.amount !== original.amount) input.amount = next.amount;
  if ((next.memo ?? null) !== original.memo) input.memo = next.memo ?? null;
  return Object.keys(input).length > 0 ? input : null;
}

export function formValuesFromExpense(expense: Expense): ExpenseFormValues {
  return {
    businessDate: expense.businessDate,
    categoryId: expense.categoryId,
    amount: expense.amount,
    memo: expense.memo ?? "",
  };
}

/**
 * contracts `CreateExpenseInputSchema`로 검사하고, 화면 규칙인 "오늘 이후 날짜 불가"(`VAL.date.future`)를 더해요.
 * 필드마다 첫 오류 하나만 보여줘요.
 */
export function expenseFormResolver(today: IsoDate): Resolver<ExpenseFormValues> {
  return (values) => {
    const errors: FieldErrors<ExpenseFormValues> = {};
    const parsed = CreateExpenseInputSchema.safeParse(toCreateInput(values));
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (isExpenseFormField(field) && !errors[field])
          errors[field] = { type: issue.code, message: issue.message };
      }
    }
    if (!errors.businessDate && values.businessDate > today)
      errors.businessDate = { type: "future", message: VAL.date.future };
    return Object.keys(errors).length > 0 ? { values: {}, errors } : { values, errors: {} };
  };
}

/** 기본 카테고리: 마지막으로 쓴 카테고리가 목록에 있으면 그것, 아니면 첫 카테고리 (FR-EXP-01) */
export function resolveDefaultCategoryId(
  categories: readonly { id: string }[],
  preferred: string | null,
): string {
  if (preferred && categories.some((category) => category.id === preferred)) return preferred;
  return categories[0]?.id ?? "";
}
