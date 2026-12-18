import { z } from "zod";

import { IsoDateSchema, WonSchema } from "./primitives";
import { SalesByMethodSchema } from "./sales.contract";

/** 저장되는 값은 `closed` `reopened`뿐이고, 기록이 없는 날은 응답에서 `open`이에요 (DATA-MODEL 3.8) */
export const CLOSING_STATUSES = ["open", "closed", "reopened"] as const;
export const ClosingStatusSchema = z.enum(CLOSING_STATUSES);
export type ClosingStatus = z.infer<typeof ClosingStatusSchema>;

/**
 * 일일 마감 응답 (API-SPEC 10). 마감 전(`open`)에는 계산된 미리보기라서
 * `cashCounted`·`cashDiff`·`closedAt`이 `null`이에요. `cashDiff`는 음수일 수 있어요.
 */
export const ClosingSchema = z.object({
  date: IsoDateSchema,
  status: ClosingStatusSchema,
  salesByMethod: SalesByMethodSchema,
  expenseTotal: WonSchema,
  startingCash: WonSchema,
  cashExpected: WonSchema,
  cashCounted: WonSchema.nullable(),
  cashDiff: z.number().int().nullable(),
  memo: z.string().max(200, { error: "메모는 200자까지 입력할 수 있어요" }).nullable(),
  closedAt: z.iso.datetime().nullable(),
  reopenedAt: z.iso.datetime().nullable(),
});
export type Closing = z.infer<typeof ClosingSchema>;
