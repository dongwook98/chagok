import { z } from "zod";

import { ExpenseAmountInputSchema } from "./input-fields";
import { WonSchema } from "./primitives";
import { VAL } from "./validation";

/**
 * 월 고정비 (DATA-MODEL 3.12). 이름과 매달 나가는 금액만 가져요.
 * 보관(삭제)된 항목은 목록에서 빠지고 `archivedAt`은 응답에 싣지 않아요.
 */
export const FixedCostSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { error: VAL.fixedCostName.required }).max(20, {
    error: VAL.fixedCostName.max,
  }),
  amount: WonSchema.positive({ error: VAL.expense.amount.positive }),
});
export type FixedCost = z.infer<typeof FixedCostSchema>;

const FixedCostNameInputSchema = z
  .string({ error: VAL.fixedCostName.required })
  .trim()
  .min(1, { error: VAL.fixedCostName.required })
  .max(20, { error: VAL.fixedCostName.max });

/** `POST /fixed-costs` (API-SPEC 8.1). 이름은 겹쳐도 돼요. 금액은 지출 금액과 같은 규칙이에요 (0보다 큰 정수, ≤ 9,999,999,999) */
export const CreateFixedCostInputSchema = z.object({
  name: FixedCostNameInputSchema,
  amount: ExpenseAmountInputSchema,
});
export type CreateFixedCostInput = z.input<typeof CreateFixedCostInputSchema>;

/** `PATCH /fixed-costs/:id`. 보낸 필드만 바꿔요 */
export const UpdateFixedCostInputSchema = z
  .object({
    name: FixedCostNameInputSchema.optional(),
    amount: ExpenseAmountInputSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: VAL.update.empty,
  });
export type UpdateFixedCostInput = z.input<typeof UpdateFixedCostInputSchema>;

/** `GET /fixed-costs` 응답 (보관 제외, 등록한 순서) */
export const FixedCostListSchema = z.object({ items: z.array(FixedCostSchema) });
export type FixedCostList = z.infer<typeof FixedCostListSchema>;
