import { z } from "zod";

import { IsoDateSchema, WonSchema } from "./primitives";

/** 지출 카테고리 (DATA-MODEL 3.4). 보관된 카테고리는 목록에서 빠지고 `archivedAt`은 응답에 싣지 않아요 */
export const ExpenseCategoryEntitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { error: "카테고리 이름을 입력해 주세요" }).max(20, {
    error: "카테고리 이름은 20자까지 입력할 수 있어요",
  }),
  sortOrder: z.number().int().nonnegative(),
  isDefault: z.boolean(),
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
