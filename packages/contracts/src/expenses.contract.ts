import { z } from "zod";

import {
  BusinessDateInputSchema,
  checkDateRange,
  ExpenseAmountInputSchema,
  MemoInputSchema,
} from "./input-fields";
import { IsoDateSchema, WonSchema } from "./primitives";
import { VAL } from "./validation";

/** 표시 순서 상한. DB int4 안에 넉넉히 들어가서 다음 순서(+1)도 넘치지 않아요 */
export const SORT_ORDER_MAX = 1_000_000;

/** 지출 카테고리 (DATA-MODEL 3.4). 보관된 카테고리는 목록에서 빠지고 `archivedAt`은 응답에 싣지 않아요 */
export const ExpenseCategoryEntitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { error: "카테고리 이름을 입력해 주세요" }).max(20, {
    error: "카테고리 이름은 20자까지 입력할 수 있어요",
  }),
  sortOrder: z.number().int().nonnegative().max(SORT_ORDER_MAX),
  isDefault: z.boolean(),
  /** 부가세 공제 대상 (VAT-ESTIMATE 4절). 직접 만든 카테고리는 꺼진 채로 시작해요 */
  vatDeductible: z.boolean(),
});
export type ExpenseCategory = z.infer<typeof ExpenseCategoryEntitySchema>;

/** 지출 한 건 (DATA-MODEL 3.5). `categoryName`은 보관된 카테고리여도 내려가요 */
export const ExpenseSchema = z.object({
  id: z.string().min(1),
  businessDate: IsoDateSchema,
  categoryId: z.string().min(1),
  categoryName: z.string().min(1),
  amount: WonSchema.positive({ error: "금액은 0보다 커야 해요" }),
  memo: z.string().max(200, { error: "메모는 200자까지 입력할 수 있어요" }).nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Expense = z.infer<typeof ExpenseSchema>;

/** `POST /expenses` (API-SPEC 7). 보관된 카테고리로 새 지출을 만들 수 없는 규칙은 서버가 검사해요 */
export const CreateExpenseInputSchema = z.object({
  businessDate: BusinessDateInputSchema,
  categoryId: z
    .string({ error: VAL.expense.category.required })
    .min(1, { error: VAL.expense.category.required }),
  amount: ExpenseAmountInputSchema,
  memo: MemoInputSchema,
});
export type CreateExpenseInput = z.input<typeof CreateExpenseInputSchema>;

/** `PATCH /expenses/:id`. 보낸 필드만 바꿔요 (`memo: null`은 메모 지우기) */
export const UpdateExpenseInputSchema = z
  .object({
    businessDate: BusinessDateInputSchema.optional(),
    categoryId: z
      .string({ error: VAL.expense.category.required })
      .min(1, { error: VAL.expense.category.required })
      .optional(),
    amount: ExpenseAmountInputSchema.optional(),
    memo: MemoInputSchema,
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: VAL.update.empty,
  });
export type UpdateExpenseInput = z.input<typeof UpdateExpenseInputSchema>;

/** `GET /expenses?from&to&categoryId` 쿼리 */
export const ExpenseListParamsSchema = checkDateRange(
  z.object({
    from: BusinessDateInputSchema,
    to: BusinessDateInputSchema,
    categoryId: z.string().min(1).optional(),
  }),
);
export type ExpenseListParams = z.output<typeof ExpenseListParamsSchema>;

/** `GET /expenses` 응답, 최신순 */
export const ExpenseListSchema = z.object({ items: z.array(ExpenseSchema) });
export type ExpenseList = z.infer<typeof ExpenseListSchema>;

const CategoryNameInputSchema = z
  .string({ error: VAL.categoryName.required })
  .trim()
  .min(1, { error: VAL.categoryName.required })
  .max(20, { error: VAL.categoryName.max });

/** `POST /expense-categories` (API-SPEC 8). 이름은 보관되지 않은 카테고리 사이에서 겹치면 서버가 `CONFLICT`예요 */
export const CreateExpenseCategoryInputSchema = z.object({ name: CategoryNameInputSchema });
export type CreateExpenseCategoryInput = z.input<typeof CreateExpenseCategoryInputSchema>;

/** `PATCH /expense-categories/:id`: 이름 변경, 표시 순서, 부가세 공제 대상 */
export const UpdateExpenseCategoryInputSchema = z
  .object({
    name: CategoryNameInputSchema.optional(),
    sortOrder: z
      .number()
      .int()
      .nonnegative()
      .max(SORT_ORDER_MAX, { error: "표시 순서가 너무 커요" })
      .optional(),
    vatDeductible: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: VAL.update.empty,
  });
export type UpdateExpenseCategoryInput = z.input<typeof UpdateExpenseCategoryInputSchema>;

/** `GET /expense-categories` 응답 (보관 제외, `sortOrder` 순) */
export const ExpenseCategoryListSchema = z.object({ items: z.array(ExpenseCategoryEntitySchema) });
export type ExpenseCategoryList = z.infer<typeof ExpenseCategoryListSchema>;
